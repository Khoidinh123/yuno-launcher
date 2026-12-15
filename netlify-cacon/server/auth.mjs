import { randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { handleBadges } from './badges.mjs';
import { handleCommunity } from './community.mjs';
const scrypt = promisify(scryptCallback);
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const hash = value => createHash('sha256').update(value).digest('hex');
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), {status, headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Pragma':'no-cache',...headers}});
function cookieName(request) { return ['localhost','127.0.0.1'].includes(new URL(request.url).hostname) ? 'cacon_session' : '__Host-cacon_session'; }
function sessionCookie(request, token, age=SESSION_SECONDS) {
 const secure = cookieName(request).startsWith('__Host-') ? '; Secure' : '';
 return cookieName(request)+'='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+secure;
}
function tokenFrom(request) { const bearer=request.headers.get("authorization"); if(bearer?.startsWith("Bearer ")) { const token=bearer.slice(7); return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null; } const value = (request.headers.get('cookie') || '').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName(request)+'='))?.split('=')[1]; return /^[A-Za-z0-9_-]{43}$/.test(value||'') ? value : null; }
async function passwordKey(password, salt) { return scrypt(password, salt, 32, {N:131072,r:8,p:1,maxmem:256*1024*1024}); }
async function passwordRecord(password) { const salt = randomBytes(16).toString('hex'); return {salt, key:(await passwordKey(password,salt)).toString('hex')}; }
async function passwordMatches(password, record) { const salt = record?.salt || '00000000000000000000000000000000'; const actual = await passwordKey(password,salt); const expected=Buffer.from(record?.key || '00'.repeat(32),'hex'); return expected.length===actual.length && timingSafeEqual(actual,expected) && !!record; }
export async function consumeLimit(store, key, limit, seconds, now=Date.now()) {
 key += "/"+Math.floor(now/(seconds*1000));
 for(let attempt=0; attempt<8; attempt++) {
  const found = await store.getWithMetadata(key,{type:'json'});
  const current = found?.data;
  if(current && current.expires > now && current.count >= limit) throw new HttpError(429,'Bạn thử quá nhiều lần. Vui lòng chờ 15 phút rồi thử lại.');
  const next = current && current.expires>now ? {...current,count:current.count+1} : {count:1,expires:(Math.floor(now/(seconds*1000))+1)*seconds*1000};
  const options = found ? {onlyIfMatch:found.etag} : {onlyIfNew:true};
  const result = await store.setJSON(key,next,options);
  if(result.modified) return;
 }
 throw new HttpError(429,'Có nhiều yêu cầu cùng lúc. Vui lòng thử lại sau.');
}
async function readBody(request) {
 if(!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415,'Yêu cầu phải dùng JSON.');
 if(request.headers.get('origin') !== new URL(request.url).origin) throw new HttpError(403,'Nguồn yêu cầu không hợp lệ.');
 const reader = request.body?.getReader(); if(!reader) throw new HttpError(400,'Thiếu dữ liệu.');
 let size=0; const chunks=[];
 try { while(true) { const {done,value}=await reader.read(); if(done) break; size+=value.length; if(size>(new URL(request.url).pathname.endsWith('/badge-start')?40000:4096)) { await reader.cancel(); throw new HttpError(413,'Dữ liệu quá lớn.'); } chunks.push(value); } }
 finally { reader.releaseLock(); }
 try { const body=JSON.parse(Buffer.concat(chunks).toString('utf8')); if(!body||Array.isArray(body)||typeof body!=='object') throw Error(); return body; }
 catch {throw new HttpError(400,'Dữ liệu không hợp lệ.');}
}
function validate(body, registering) {
 const username = typeof body.username==='string' ? body.username.trim() : '';
 const password = body.password;
 if(!/^[A-Za-z0-9_]{3,16}$/.test(username)) throw new HttpError(400,'Tên tài khoản gồm 3–16 chữ cái, số hoặc dấu gạch dưới.');
 if(typeof password!=='string'||password.length>128||password.length<(registering?12:1)) throw new HttpError(400,'Mật khẩu cần 12–128 ký tự khi đăng ký.');
 return {username,password,key:'users/'+hash(username.toLowerCase())};
}
async function currentUser(request,store) {
 const token=tokenFrom(request); if(!token) return null;
 const key='sessions/'+hash(token); const session=await store.get(key,{type:'json'});
 if(!session) return null;
 if(session.expires<=Date.now()){await store.delete(key);return null;}
 if(request.headers.has("authorization") && session.kind!=="desktop") return null;
 if(!request.headers.has("authorization") && session.kind==="desktop") return null;
 const user=await store.get(session.userKey,{type:'json'}); return user ? {user,key,userKey:session.userKey} : null;
}
const publicUser = user => ({id:user.id,username:user.username,createdAt:user.createdAt});
async function startSession(request,store,userKey,user) {
 const token=randomBytes(32).toString('base64url');
 const sessionKey='sessions/'+hash(token);
 const result=await store.setJSON(sessionKey,{userKey,expires:Date.now()+SESSION_SECONDS*1000},{onlyIfNew:true});
 if(!result.modified || (await store.get(sessionKey,{type:'json'}))?.userKey!==userKey) throw new Error('Session was not persisted');
 return json({user:publicUser(user)},200,{'Set-Cookie':sessionCookie(request,token)});
}
export function createAuthHandler(store, {getIP=()=> 'local-test'}={}) {
 return async function handle(request) {
  try {
   const action=new URL(request.url).pathname.split('/').filter(Boolean).at(-1);
   if(action==='me' && request.method==='GET') { const result=await currentUser(request,store); return result ? json({user:publicUser(result.user)}) : json({user:null},401); }
   const badge=await handleBadges(request,store,{currentUser,readBody,json,HttpError,hash,consumeLimit,getIP});
   if(badge)return badge;
   const community=await handleCommunity(request,store,{currentUser,readBody,publicUser,consumeLimit,json,HttpError,hash});
   if(community) return community;
   if(!['register','login','logout'].includes(action)) return json({message:'Không tìm thấy API.'},404);
   if(request.method!=='POST') return json({message:'Phương thức không hỗ trợ.'},405,{'Allow':'POST'});
   const body=await readBody(request);
   if(action==='logout') { const token=tokenFrom(request); if(token) await store.delete('sessions/'+hash(token)); return json({ok:true},200,{'Set-Cookie':sessionCookie(request,'',0)}); }
   await consumeLimit(store,'limits/ip/'+hash(getIP(request)),20,900);
   const {username,password,key}=validate(body,action==='register');
   await consumeLimit(store,'limits/user/'+hash(username.toLowerCase()),10,900);
   if(action==='register') {
    const user={id:randomUUID(),username,createdAt:new Date().toISOString(),password:await passwordRecord(password)};
    const result=await store.setJSON(key,user,{onlyIfNew:true});
    if(!result.modified) throw new HttpError(409,'Tên tài khoản đã được sử dụng.');
    if((await store.get(key,{type:'json'}))?.id!==user.id) throw new Error('Account was not persisted');
    return await startSession(request,store,key,user);
   }
   const user=await store.get(key,{type:'json'});
   if(!await passwordMatches(password,user?.password)) throw new HttpError(401,'Tên tài khoản hoặc mật khẩu chưa đúng.');
   return await startSession(request,store,key,user);
  } catch(error) {
   if(error instanceof HttpError) return json({message:error.message},error.status);
   // Never return storage credentials, request bodies or password material.
   console.error('Cá Con account service failed:',error?.name || 'UnknownError');
   return json({message:'Dịch vụ tài khoản tạm thời chưa sẵn sàng. Vui lòng thử lại sau.'},503);
  }
 };
}
