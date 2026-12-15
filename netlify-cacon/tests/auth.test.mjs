import {deflateSync} from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuthHandler,consumeLimit} from '../server/auth.mjs';
class MemoryStore {
 records=new Map(); revision=0;
 async get(key){return structuredClone(this.records.get(key)?.data??null)}
 async getWithMetadata(key){const item=this.records.get(key);return item?structuredClone(item):null}
 async setJSON(key,data,options={}){const old=this.records.get(key);if(options.onlyIfNew&&old||options.onlyIfMatch&&old?.etag!==options.onlyIfMatch)return {modified:false};const etag=String(++this.revision);this.records.set(key,{data:structuredClone(data),etag});return {modified:true,etag}}
 async *list({prefix}){yield {blobs:[...this.records.keys()].filter(key=>key.startsWith(prefix)).map(key=>({key}))}}
 async delete(key){this.records.delete(key)}
}
const origin='https://cacon.example';
const password='Cacon-Test-Only-12345';
function request(action,body,extra={}){return new Request(origin+'/api/auth/'+action,{method:body?'POST':'GET',headers:{...(body?{'Origin':origin,'Content-Type':'application/json'}:{}),...extra},body:body?JSON.stringify(body):undefined})}
function setup(){const store=new MemoryStore();return {store,handle:createAuthHandler(store,{getIP:()=> '203.0.113.10'})}}
test('registration stores salted hashes, issues protected cookie, and loads profile',async()=>{
 const {store,handle}=setup();const result=await handle(request('register',{username:'Fishcon',password}));assert.equal(result.status,200);
 const data=await result.json();assert.equal(data.user.username,'Fishcon');assert.equal(data.user.password,undefined);
 const cookie=result.headers.get('set-cookie');assert.match(cookie,/__Host-cacon_session=/);assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);assert.match(cookie,/SameSite=Lax/);
 const user=[...store.records.entries()].find(([key])=>key.startsWith('users/'))[1].data;
 assert.notEqual(user.password.key,password);assert.equal(user.password.key.length,64);assert.equal(user.password.salt.length,32);assert.ok(!JSON.stringify([...store.records]).includes(password));
 const me=await handle(request('me',undefined,{Cookie:cookie.split(';')[0]}));assert.equal(me.status,200);assert.equal((await me.json()).user.id,data.user.id);
});
test('parallel registration cannot claim the same name twice, ignoring case',async()=>{
 const {handle}=setup();const results=await Promise.all(['Fishcon','FISHCON'].map(username=>handle(request('register',{username,password}))));assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
});
test('wrong password and unknown account fail; successful login can be revoked',async()=>{
 const {handle}=setup();await handle(request('register',{username:'Fishcon',password}));
 for(const body of [{username:'Fishcon',password:'wrong'},{username:'Nobody',password}])assert.equal((await handle(request('login',body))).status,401);
 const login=await handle(request('login',{username:'fishcon',password}));assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const logout=await handle(request('logout',{}, {Cookie:cookie}));assert.equal(logout.status,200);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal((await handle(request('me',undefined,{Cookie:cookie}))).status,401);
});
test('rejects cross-origin submissions, invalid names, weak passwords and oversized bodies',async()=>{
 const {handle}=setup();assert.equal((await handle(request('register',{username:'Fishcon',password},{Origin:'https://evil.example'}))).status,403);
 assert.equal((await handle(request('register',{username:'<script>',password}))).status,400);
 assert.equal((await handle(request('register',{username:'Fishcon',password:'short'}))).status,400);
 assert.equal((await handle(request('register',{username:'Fishcon',password:'a'.repeat(5000)}))).status,413);
 assert.equal((await handle(request('logout'))).status,405);
});
test('expired sessions cannot access an account',async()=>{
 const {store,handle}=setup();const response=await handle(request('register',{username:'Fishcon',password}));const cookie=response.headers.get('set-cookie').split(';')[0];
 for(const [key,value] of store.records)if(key.startsWith('sessions/'))value.data.expires=Date.now()-1;
 assert.equal((await handle(request('me',undefined,{Cookie:cookie}))).status,401);
});
test('rate limiter uses conditional writes and handles window rollover',async()=>{
 const store=new MemoryStore();const attempts=await Promise.allSettled(Array.from({length:5},()=>consumeLimit(store,'limits/test',3,900,1000)));
 assert.equal(attempts.filter(x=>x.status==='fulfilled').length,3);assert.equal(attempts.filter(x=>x.status==='rejected').length,2);
 await consumeLimit(store,'limits/test',3,900,1000000);
});

test('failed storage writes never become successful signups or sessions',async()=>{
 class LostUserStore extends MemoryStore {async setJSON(key,data,options){return key.startsWith('users/')?{modified:true}:super.setJSON(key,data,options)}}
 class LostSessionStore extends MemoryStore {async setJSON(key,data,options){return key.startsWith('sessions/')?{modified:true}:super.setJSON(key,data,options)}}
 for(const store of [new LostUserStore(),new LostSessionStore()]) {
  const handle=createAuthHandler(store);const response=await handle(request('register',{username:'Fishcon',password}));assert.equal(response.status,503);assert.equal(response.headers.get('set-cookie'),null);
 }
});
test('storage fetch rejects non-412 failed conditional writes',async()=>{
 const {checkedStorageFetch}=await import('../server/storage-fetch.mjs');
 for(const status of [403,429,500])await assert.rejects(()=>checkedStorageFetch(async()=>new Response(null,{status}))('https://storage.example',{method:'PUT'}));
 for(const status of [200,412])assert.equal((await checkedStorageFetch(async()=>new Response(null,{status}))('https://storage.example',{method:'PUT'})).status,status);
 assert.equal((await checkedStorageFetch(async()=>new Response(null,{status:404}))('https://storage.example',{method:'GET'})).status,404);
});

async function browserUser(handle,username){const r=await handle(request('register',{username,password}));assert.equal(r.status,200);const data=await r.json();return{user:data.user,cookie:r.headers.get('set-cookie').split(';')[0]};}
const proof=()=>{const verifier=Buffer.from('test-verifier-32-bytes-unique-value').toString('base64url').slice(0,43);return import('node:crypto').then(({createHash})=>({verifier,challenge:createHash('sha256').update(verifier).digest('base64url')}))};
async function deviceFlow(handle,cookie){const p=await proof();const start=await handle(request('device-start',{challenge:p.challenge}));assert.equal(start.status,200);const device=await start.json();const approved=await handle(request('device-approve',{deviceId:device.deviceId},{Cookie:cookie}));assert.equal(approved.status,200);return {...p,...device};}
test('desktop approval requires browser consent and proof, then permits one exchange',async()=>{
 const {handle}=setup();const alice=await browserUser(handle,'CaconAlice');const p=await proof();let r=await handle(request('device-start',{challenge:p.challenge}));const flow=await r.json();
 r=await handle(request('device-poll',{deviceId:flow.deviceId,verifier:p.verifier}));assert.equal((await r.json()).status,'pending');
 assert.equal((await handle(request('device-approve',{deviceId:flow.deviceId}))).status,401);
 r=await handle(request('device-info?device='+flow.deviceId,undefined,{Cookie:alice.cookie}));assert.equal((await r.json()).userCode,flow.userCode);
 assert.equal((await handle(request('device-approve',{deviceId:flow.deviceId},{Cookie:alice.cookie}))).status,200);
 assert.equal((await handle(request('device-poll',{deviceId:flow.deviceId,verifier:'a'.repeat(43)}))).status,403);
 r=await handle(request('device-poll',{deviceId:flow.deviceId,verifier:p.verifier}));assert.equal(r.status,200);const issued=await r.json();assert.equal(issued.user.id,alice.user.id);
 assert.equal((await handle(request('me',undefined,{Authorization:'Bearer '+issued.accessToken}))).status,200);
 assert.equal((await handle(request('device-poll',{deviceId:flow.deviceId,verifier:p.verifier}))).status,409);
 await handle(request('logout',{}, {Authorization:'Bearer '+issued.accessToken}));assert.equal((await handle(request('me',undefined,{Authorization:'Bearer '+issued.accessToken}))).status,401);
});
test('device denial and expiration never issue a desktop session',async()=>{
 const {store,handle}=setup();const alice=await browserUser(handle,'CaconAlice');const p=await proof();let r=await handle(request('device-start',{challenge:p.challenge}));const flow=await r.json();
 await handle(request('device-deny',{deviceId:flow.deviceId},{Cookie:alice.cookie}));r=await handle(request('device-poll',{deviceId:flow.deviceId,verifier:p.verifier}));assert.equal((await r.json()).status,'denied');
 for(const [key,value] of store.records)if(key.startsWith('devices/'))value.data.expires=0;
 assert.equal((await handle(request('device-poll',{deviceId:flow.deviceId,verifier:p.verifier}))).status,410);
 assert.equal([...store.records.values()].filter(x=>x.data.kind==='desktop').length,0);
});
test('friends use Cá Con identities and only the recipient can accept',async()=>{
 const {handle}=setup();const a=await browserUser(handle,'CaconAlice'),b=await browserUser(handle,'CaconBob'),c=await browserUser(handle,'CaconThird');
 assert.equal((await handle(request('friend-send',{username:'caconbob'},{Cookie:a.cookie}))).status,200);
 let snapshot=await (await handle(request('friends',undefined,{Cookie:b.cookie}))).json();assert.equal(snapshot.incoming[0].user.id,a.user.id);
 assert.equal((await handle(request('friend-accept',{userId:b.user.id},{Cookie:a.cookie}))).status,403);
 assert.equal((await handle(request('friend-accept',{userId:b.user.id},{Cookie:c.cookie}))).status,404);
 assert.equal((await handle(request('friend-accept',{userId:a.user.id},{Cookie:b.cookie}))).status,200);
 for(const person of [a,b]){snapshot=await(await handle(request('friends',undefined,{Cookie:person.cookie}))).json();assert.equal(snapshot.friends.length,1);assert.equal(snapshot.incoming.length+snapshot.outgoing.length,0);}
 await handle(request('friend-remove',{userId:b.user.id},{Cookie:a.cookie}));snapshot=await(await handle(request('friends',undefined,{Cookie:b.cookie}))).json();assert.equal(snapshot.friends.length,0);
});
test('reject, cancel, self-invites and unknown users are enforced',async()=>{
 const {handle}=setup();const a=await browserUser(handle,'CaconAlice'),b=await browserUser(handle,'CaconBob');
 assert.equal((await handle(request('friend-send',{username:a.user.username},{Cookie:a.cookie}))).status,400);
 assert.equal((await handle(request('friend-send',{username:'MissingUser'},{Cookie:a.cookie}))).status,404);
 assert.equal((await handle(request('friends'))).status,401);
 await handle(request('friend-send',{username:b.user.username},{Cookie:a.cookie}));assert.equal((await handle(request('friend-reject',{userId:a.user.id},{Cookie:b.cookie}))).status,200);
 await handle(request('friend-send',{username:b.user.username},{Cookie:a.cookie}));assert.equal((await handle(request('friend-remove',{userId:b.user.id},{Cookie:a.cookie}))).status,200);
 const snapshot=await(await handle(request('friends',undefined,{Cookie:b.cookie}))).json();assert.equal(snapshot.incoming.length,0);
});
test('reciprocal friend invitations remain one canonical pending relationship',async()=>{
 const {store,handle}=setup();const a=await browserUser(handle,'CaconAlice'),b=await browserUser(handle,'CaconBob');
 const result=await Promise.all([handle(request('friend-send',{username:b.user.username},{Cookie:a.cookie})),handle(request('friend-send',{username:a.user.username},{Cookie:b.cookie}))]);assert.deepEqual(result.map(x=>x.status).sort(),[200,409]);
 assert.equal([...store.records.keys()].filter(key=>key.startsWith('friendships/')).length,1);
 const snapshots=await Promise.all([a,b].map(async person=>(await handle(request('friends',undefined,{Cookie:person.cookie}))).json()));assert.equal(snapshots.reduce((n,x)=>n+x.incoming.length,0),1);
});
test('desktop bearer can manage friends while browser session cannot masquerade as desktop bearer',async()=>{
 const {handle}=setup();const a=await browserUser(handle,'CaconAlice'),b=await browserUser(handle,'CaconBob');const flow=await deviceFlow(handle,a.cookie);const issued=await(await handle(request('device-poll',{deviceId:flow.deviceId,verifier:flow.verifier}))).json();
 assert.equal((await handle(request('friend-send',{username:b.user.username},{Authorization:'Bearer '+issued.accessToken}))).status,200);
 assert.equal((await handle(request('me',undefined,{Cookie:'__Host-cacon_session='+issued.accessToken}))).status,401);
 assert.equal((await handle(request('friends',undefined,{Authorization:'Bearer '+a.cookie.split('=')[1]}))).status,401);
});

test('TAB badge tickets are scoped to a Minecraft name and server, never account APIs',async()=>{
 const {store,handle}=setup();const a=await browserUser(handle,'BadgeAlice');const flow=await deviceFlow(handle,a.cookie);const desktop=(await(await handle(request('device-poll',{deviceId:flow.deviceId,verifier:flow.verifier}))).json()).accessToken;
 let r=await handle(request('badge-start',{minecraftName:'Fishcon'},{Authorization:'Bearer '+desktop}));assert.equal(r.status,200);const ticket=await r.json();
 const server='a'.repeat(64),other='b'.repeat(64),badge={'X-Yuno-Badge':ticket.badgeToken};
 r=await handle(request('badge-sync',{server,names:['Fishcon','Other']},badge));assert.equal(r.status,200);assert.deepEqual((await r.json()).active,['fishcon']);
 r=await handle(request('badge-sync',{server:other,names:['Fishcon']},badge));assert.equal(r.status,200);
 assert.equal((await handle(request('friends',undefined,{Authorization:'Bearer '+ticket.badgeToken}))).status,401);
 assert.equal((await handle(request('badge-start',{minecraftName:'Another'},badge))).status,401);
 assert.equal((await handle(request('badge-sync',{server,names:['x'].fill('x',0,257)}, {'X-Yuno-Badge':'invalid'}))).status,401);
 assert.equal((await handle(request('badge-sync',{server,names:Array(257).fill('X')},badge))).status,400);
 await handle(request('badge-leave',{server},badge));r=await handle(request('badge-sync',{server:other,names:[]},badge));assert.deepEqual((await r.json()).active,[]);
 for(const[key,value]of store.records)if(key.startsWith('badge-tokens/'))value.data.expires=0;
 assert.equal((await handle(request('badge-sync',{server,names:['Fishcon']},badge))).status,401);
});
test('TAB presence is visible across two launcher sessions and stops after leaving',async()=>{
 const {handle}=setup();const a=await browserUser(handle,'BadgeAlice'),b=await browserUser(handle,'BadgeBob');const server='c'.repeat(64),names=['Fishcon','Yuno'];
 async function ticket(person,name){const flow=await deviceFlow(handle,person.cookie);const t=await(await handle(request('device-poll',{deviceId:flow.deviceId,verifier:flow.verifier}))).json();const r=await handle(request('badge-start',{minecraftName:name},{Authorization:'Bearer '+t.accessToken}));return {'X-Yuno-Badge':(await r.json()).badgeToken}}
 const ta=await ticket(a,'Fishcon'),tb=await ticket(b,'Yuno');
 await handle(request('badge-sync',{server,names},ta));
 let r=await handle(request('badge-sync',{server,names},tb));assert.deepEqual((await r.json()).active.sort(),['fishcon','yuno']);
 r=await handle(request('badge-sync',{server,names},ta));assert.deepEqual((await r.json()).active.sort(),['fishcon','yuno']);
 await handle(request('badge-leave',{server},tb));r=await handle(request('badge-sync',{server,names},ta));assert.deepEqual((await r.json()).active,['fishcon']);
 r=await handle(request('badge-sync',{server:'d'.repeat(64),names},ta));assert.deepEqual((await r.json()).active,['fishcon']);
});

function sampleSkin(){
 function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
 function chunk(type,data){const bytes=Buffer.concat([Buffer.from(type),data]);const head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE(crc32(bytes));return Buffer.concat([head,bytes,tail]);}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(64,0);ihdr.writeUInt32BE(64,4);ihdr[8]=8;ihdr[9]=6;
 const pixels=Buffer.alloc(64*(64*4+1));for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=y*257+1+x*4;pixels[i]=255;pixels[i+3]=255;}
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
test('shared offline skins are visible only to active launcher peers on the same server',async()=>{
 const {store,handle}=setup();const a=await browserUser(handle,'SkinAlice'),b=await browserUser(handle,'SkinBob');
 async function start(person,name,skin){const flow=await deviceFlow(handle,person.cookie);const desktop=(await(await handle(request('device-poll',{deviceId:flow.deviceId,verifier:flow.verifier}))).json()).accessToken;const r=await handle(request('badge-start',{minecraftName:name,skin},{Authorization:'Bearer '+desktop}));assert.equal(r.status,200);return {'X-Yuno-Badge':(await r.json()).badgeToken}}
 const png=sampleSkin();const ta=await start(a,'Fishcon',{png,model:'slim'}),tb=await start(b,'Yuno',null);const server='d'.repeat(64),elsewhere='e'.repeat(64),names=['Fishcon','Yuno'];
 await handle(request('badge-sync',{server,names},ta));let response=await handle(request('badge-sync',{server,names},tb));let data=await response.json();assert.equal(data.skins.fishcon.model,'slim');assert.match(data.skins.fishcon.hash,/^[a-f0-9]{64}$/);assert.equal(data.skins.fishcon.png,undefined);
 const hash=data.skins.fishcon.hash;
 response=await handle(request('badge-skin',{server,name:'Fishcon',hash},tb));assert.equal(response.status,200);assert.equal((await response.json()).png,png);
 assert.equal((await handle(request('badge-skin',{server:elsewhere,name:'Fishcon',hash},tb))).status,403);
 assert.equal((await handle(request('badge-skin',{server,name:'Fishcon',hash:'0'.repeat(64)},tb))).status,404);
 assert.equal((await handle(request('badge-skin',{server,name:'../Fishcon',hash},tb))).status,400);
 await handle(request('badge-leave',{server},ta));assert.equal((await handle(request('badge-skin',{server,name:'Fishcon',hash},tb))).status,404);
 const tc=await start(a,'__proto__',{png,model:'classic'});
 await handle(request('badge-sync',{server,names:['__proto__','Yuno']},tc));
 const special=await(await handle(request('badge-sync',{server,names:['__proto__','Yuno']},tb))).json();assert.equal(special.skins['__proto__'].model,'classic');
 assert.equal([...store.records.keys()].filter(key=>key.startsWith('skin-blobs/')).length,1);
});
test('skin upload rejects malformed and oversized PNG before publishing presence',async()=>{
 const {handle}=setup();const person=await browserUser(handle,'SkinInvalid');const flow=await deviceFlow(handle,person.cookie);const desktop=(await(await handle(request('device-poll',{deviceId:flow.deviceId,verifier:flow.verifier}))).json()).accessToken;
 for(const skin of [{png:'notpng',model:'slim'},{png:sampleSkin(),model:'unsafe'},{png:'A'.repeat(32772),model:'classic'}])assert.equal((await handle(request('badge-start',{minecraftName:'Fishcon',skin},{Authorization:'Bearer '+desktop}))).status,400);
});

test('guest launcher TAB sessions see each other without accounts and cannot access skins or account APIs',async()=>{
 const {store,handle}=setup(),server='f'.repeat(64),names=['GuestOne','GuestTwo'];
 async function start(name){const r=await handle(request('badge-guest-start',{minecraftName:name}));assert.equal(r.status,200);return {'X-Yuno-Badge':(await r.json()).badgeToken};}
 const a=await start(names[0]),b=await start(names[1]);await handle(request('badge-sync',{server,names},a));
 const synced=await(await handle(request('badge-sync',{server,names},b))).json();assert.deepEqual(synced.active.sort(),['guestone','guesttwo']);assert.deepEqual(synced.skins,{});
 assert.equal((await handle(request('friends',undefined,{Authorization:'Bearer '+a['X-Yuno-Badge']}))).status,401);
 assert.equal((await handle(request('badge-skin',{server,name:'GuestOne',hash:'a'.repeat(64)},a))).status,403);
 assert.equal((await handle(request('badge-guest-start',{minecraftName:'GuestOne',skin:{png:'x'}}))).status,400);
 assert.equal((await handle(request('badge-guest-start',{minecraftName:'../bad'}))).status,400);
 await handle(request('badge-leave',{server},a));assert.deepEqual((await(await handle(request('badge-sync',{server,names},b))).json()).active,['guesttwo']);
 for(const [key,value] of store.records)if(key.startsWith('badge-tokens/'))value.data.expires=0;
 assert.equal((await handle(request('badge-sync',{server,names},b))).status,401);
});
test('guest TAB ticket creation is rate limited independently from account APIs',async()=>{const {handle}=setup();for(let i=0;i<30;i++)assert.equal((await handle(request('badge-guest-start',{minecraftName:'Guest'}))).status,200);assert.equal((await handle(request('badge-guest-start',{minecraftName:'Guest'}))).status,429);});
