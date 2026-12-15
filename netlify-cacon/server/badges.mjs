import {randomBytes} from 'node:crypto';
import {inflateSync} from 'node:zlib';

export function validateSkin(skin,hash){
 if(skin==null)return null;
 if(!skin||!['classic','slim'].includes(skin.model)||typeof skin.png!=='string'||skin.png.length>32768||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(skin.png))throw new Error('Invalid skin');
 const png=Buffer.from(skin.png,'base64');
 if(png.length<45||png.length>24576||!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw new Error('Invalid skin PNG');
 let offset=8,header=false,end=false;const idat=[];
 while(offset+12<=png.length){const len=png.readUInt32BE(offset),type=png.toString('ascii',offset+4,offset+8);if(len>24576||offset+len+12>png.length)throw new Error('Invalid PNG chunk');const bytes=png.subarray(offset+8,offset+8+len);if(type==='IHDR'){if(header||offset!==8||len!==13||bytes.readUInt32BE(0)!==64||bytes.readUInt32BE(4)!==64||bytes[8]!==8||![2,6].includes(bytes[9])||bytes[10]||bytes[11]||bytes[12])throw new Error('Skin must be 64x64 RGB/RGBA');header=true;}else if(type==='IDAT')idat.push(bytes);else if(type==='IEND'){end=true;offset+=len+12;break;}offset+=len+12;}
 if(!header||!end||offset!==png.length||!idat.length)throw new Error('Incomplete PNG');
 const data=inflateSync(Buffer.concat(idat),{maxOutputLength:20000});const channels=png[25]===6?4:3;if(data.length!==64*(64*channels+1))throw new Error('Invalid PNG pixels');
 for(let row=0;row<64;row++)if(data[row*(64*channels+1)]>4)throw new Error('Invalid PNG filter');
 return {hash:hash(png),model:skin.model,png:skin.png};
}
export async function handleBadges(request,store,h){
 const {currentUser,readBody,json,HttpError,hash,consumeLimit,getIP}=h;
 const action=new URL(request.url).pathname.split('/').filter(Boolean).at(-1);
 if(!['badge-guest-start','badge-start','badge-sync','badge-leave','badge-skin'].includes(action))return null;
 if(request.method!=='POST')throw new HttpError(405,'POST required');
 const body=await readBody(request);
 if(action==='badge-guest-start'){
  if(!/^[A-Za-z0-9_]{1,16}$/.test(body.minecraftName||''))throw new HttpError(400,'Invalid Minecraft name');
  if(body.skin!=null)throw new HttpError(400,'Guest badges cannot upload skins');
  await consumeLimit(store,'limits/badge-guest/'+hash(getIP(request)),30,900);
  const badgeToken=randomBytes(32).toString('base64url'),expiresAt=Date.now()+12*3600000;
  await store.setJSON('badge-tokens/'+hash(badgeToken),{guest:true,name:body.minecraftName.toLowerCase(),expires:expiresAt,skin:null},{onlyIfNew:true});
  return json({badgeToken,expiresAt});
 }
 if(action==='badge-start'){
  const account=await currentUser(request,store);
  if(!account||!request.headers.has('authorization'))throw new HttpError(401,'Đăng nhập Yuno Launcher để bật huy hiệu TAB.');
  if(!/^[A-Za-z0-9_]{1,16}$/.test(body.minecraftName||''))throw new HttpError(400,'Invalid Minecraft name');
  await consumeLimit(store,'limits/badge-start/'+account.user.id,30,900);
  let skin;try{skin=validateSkin(body.skin,hash)}catch{throw new HttpError(400,'Skin PNG không hợp lệ (64×64).')}
  if(skin)await store.setJSON('skin-blobs/'+skin.hash,{png:skin.png},{onlyIfNew:true});
  const badgeToken=randomBytes(32).toString('base64url'),key='badge-tokens/'+hash(badgeToken),expiresAt=Date.now()+12*3600000;
  await store.setJSON(key,{accountId:account.user.id,name:body.minecraftName.toLowerCase(),expires:expiresAt,skin:skin?{hash:skin.hash,model:skin.model}:null},{onlyIfNew:true});
  return json({badgeToken,expiresAt});
 }
 const token=request.headers.get('x-yuno-badge');
 if(!/^[A-Za-z0-9_-]{43}$/.test(token||''))throw new HttpError(401,'Invalid badge session');
 const tokenKey='badge-tokens/'+hash(token),grant=await store.get(tokenKey,{type:'json'});
 if(!grant||grant.expires<=Date.now())throw new HttpError(401,'Badge session expired');
 const server=body.server;
 if(!/^[a-f0-9]{64}$/.test(server||''))throw new HttpError(400,'Invalid server fingerprint');
 const mine='badge-presence/'+server+'/'+grant.name;
 if(action==='badge-skin'){
  if(grant.guest)throw new HttpError(403,'Guest badges cannot fetch skins');
  if(!/^[A-Za-z0-9_]{1,16}$/.test(body.name||'')||!/^[a-f0-9]{64}$/.test(body.hash||''))throw new HttpError(400,'Invalid skin request');
  await consumeLimit(store,'limits/badge-skin/'+hash(token),120,60);
  const caller=await store.get(mine,{type:'json'});
  if(!caller||caller.owner!==hash(token)||caller.expires<=Date.now())throw new HttpError(403,'Join a server before fetching skins');
  const peer=await store.get('badge-presence/'+server+'/'+body.name.toLowerCase(),{type:'json'});
  if(!peer||peer.expires<=Date.now()||peer.skin?.hash!==body.hash)throw new HttpError(404,'Skin not available');
  const blob=await store.get('skin-blobs/'+body.hash,{type:'json'});
  if(!blob)throw new HttpError(404,'Skin not available');
  return json({...peer.skin,png:blob.png});
 }

 if(action==='badge-leave'){
  const presence=await store.getWithMetadata(mine,{type:'json'});
  if(presence?.data?.owner===hash(token))await store.setJSON(mine,{...presence.data,expires:0},{onlyIfMatch:presence.etag});
  return json({ok:true});
 }
 if(!Array.isArray(body.names)||body.names.length>256||body.names.some(x=>typeof x!=='string'||!/^[A-Za-z0-9_]{1,16}$/.test(x)))throw new HttpError(400,'Invalid TAB players');
 await consumeLimit(store,'limits/badge-sync/'+hash(token),12,60);
 const expires=Date.now()+65000;
 await store.setJSON(mine,{name:grant.name,owner:hash(token),expires,skin:grant.skin??null});
 const active=[];const skins=Object.create(null);
 const names=[...new Set(body.names.map(x=>x.toLowerCase()))];
 for(let i=0;i<names.length;i+=32){const result=await Promise.all(names.slice(i,i+32).map(async name=>{const value=await store.get('badge-presence/'+server+'/'+name,{type:'json'});if(value?.expires>Date.now()){if(value.skin&&!grant.guest)skins[name]=value.skin;return name}return null}));active.push(...result.filter(Boolean))}
 return json({active,skins,ttlSeconds:45});
}
