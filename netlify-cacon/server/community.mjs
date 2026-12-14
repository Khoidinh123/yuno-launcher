import {randomBytes,createHash} from 'node:crypto';
const opaque=value=>typeof value==='string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const digest=value=>createHash('sha256').update(value).digest('base64url');
async function cas(store,key,change) {
 for(let retry=0;retry<8;retry++) {
  const old=await store.getWithMetadata(key,{type:'json'});
  const data=change(old?.data);
  const result=await store.setJSON(key,data,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
  if(result.modified)return data;
 }
 throw new Error('Concurrent community update failed');
}
export async function handleCommunity(request,store,h) {
 const {currentUser,readBody,publicUser,consumeLimit,json,HttpError,hash}=h;
 const url=new URL(request.url),action=url.pathname.split('/').filter(Boolean).at(-1);
 const actions=['device-start','device-info','device-approve','device-deny','device-poll','friends','friend-send','friend-accept','friend-reject','friend-remove'];
 if(!actions.includes(action))return null;
 const get=['device-info','friends'].includes(action);
 if(request.method!==(get?'GET':'POST'))throw new HttpError(405,'Phương thức không hỗ trợ.');
 const body=get?{}:await readBody(request);
 if(action==='device-start') {
  if(!opaque(body.challenge))throw new HttpError(400,'Mã đăng nhập launcher không hợp lệ.');
  const deviceId=randomBytes(32).toString('base64url'),userCode=randomBytes(3).toString('hex').toUpperCase();
  await store.setJSON('devices/'+hash(deviceId),{challenge:body.challenge,userCode,status:'pending',expires:Date.now()+600000},{onlyIfNew:true});
  return json({deviceId,userCode,expiresIn:600,verificationUrl:url.origin+'/auth/sign-in?device='+deviceId});
 }
 if(action.startsWith('device-')) {
  const deviceId=get?url.searchParams.get('device'):body.deviceId;
  if(!opaque(deviceId))throw new HttpError(400,'Yêu cầu đăng nhập không hợp lệ.');
  const key='devices/'+hash(deviceId),item=await store.getWithMetadata(key,{type:'json'}),flow=item?.data;
  if(!flow||flow.expires<=Date.now())throw new HttpError(410,'Yêu cầu đăng nhập đã hết hạn. Hãy mở lại từ launcher.');
  if(action==='device-poll') {
   if(!opaque(body.verifier)||digest(body.verifier)!==flow.challenge)throw new HttpError(403,'Không xác minh được launcher.');
   if(flow.status==='pending'||flow.status==='denied')return json({status:flow.status});
   if(flow.status!=='approved')throw new HttpError(409,'Yêu cầu đăng nhập đã được sử dụng.');
   const claimed=await store.setJSON(key,{...flow,status:'consumed'},{onlyIfMatch:item.etag});
   if(!claimed.modified)throw new HttpError(409,'Yêu cầu đăng nhập đã được sử dụng.');
   const user=await store.get(flow.userKey,{type:'json'});if(!user)throw new HttpError(401,'Không tìm thấy tài khoản.');
   const accessToken=randomBytes(32).toString('base64url'),expiresAt=Date.now()+30*86400000;
   const sessionKey='sessions/'+hash(accessToken);
   const saved=await store.setJSON(sessionKey,{kind:'desktop',userKey:flow.userKey,expires:expiresAt},{onlyIfNew:true});
   if(!saved.modified||(await store.get(sessionKey,{type:'json'}))?.userKey!==flow.userKey)throw new Error('Desktop session not persisted');
   return json({status:'complete',accessToken,expiresAt,user:publicUser(user)});
  }
  // Approval belongs to the signed-in browser, never to an existing desktop bearer.
  if(request.headers.has('authorization'))throw new HttpError(403,'Hãy xác nhận đăng nhập trên website Cá Con.');
  const session=await currentUser(request,store);if(!session)throw new HttpError(401,'Vui lòng đăng nhập tài khoản Cá Con.');
  if(action==='device-info')return json({userCode:flow.userCode,status:flow.status,expiresAt:flow.expires});
  if(flow.status!=='pending')throw new HttpError(409,'Yêu cầu này đã được xử lý.');
  const saved=await store.setJSON(key,{...flow,status:action==='device-deny'?'denied':'approved',userKey:session.userKey},{onlyIfMatch:item.etag});
  if(!saved.modified)throw new HttpError(409,'Yêu cầu này đã được xử lý.');
  return json({ok:true});
 }
 const session=await currentUser(request,store);if(!session)throw new HttpError(401,'Phiên đăng nhập Cá Con đã hết hạn. Hãy đăng nhập lại.');
 const me=session.user;
 async function activeEdges(actorId) {
  const refs=[];for await(const page of store.list({prefix:'friend-index/'+actorId+'/',paginate:true}))refs.push(...page.blobs);
  const edges=[];
  for(let offset=0;offset<refs.length;offset+=16){
   const batch=await Promise.all(refs.slice(offset,offset+16).map(async ref=>{
    const index=await store.get(ref.key,{type:'json'});if(!index)return null;
    const edge=await store.get(index.edgeKey,{type:'json'});
    return edge&&edge.status!=='removed'&&[edge.from,edge.to].includes(actorId)?edge:null;
   }));edges.push(...batch.filter(Boolean));
  }
  return edges;
 }
 async function listEdges() {
  const edges=await activeEdges(me.id),results=[];
  for(let offset=0;offset<edges.length;offset+=16){
   const batch=await Promise.all(edges.slice(offset,offset+16).map(async edge=>{
    const peer=await store.get(edge.from===me.id?edge.toKey:edge.fromKey,{type:'json'});if(!peer)return null;
    const presence=edge.status==='accepted'?await store.get('presence/'+peer.id,{type:'json'}):null;
    return {user:publicUser(peer),online:!!presence&&presence.seenAt>Date.now()-90000,status:edge.status==='accepted'?'accepted':edge.from===me.id?'outgoing':'incoming'};
   }));results.push(...batch.filter(Boolean));
  }
  return results;
 }
 if(action==='friends') {
  await store.setJSON('presence/'+me.id,{seenAt:Date.now(),expires:Date.now()+86400000});
  const list=await listEdges();return json({friends:list.filter(x=>x.status==='accepted'),incoming:list.filter(x=>x.status==='incoming'),outgoing:list.filter(x=>x.status==='outgoing')});
 }
 await consumeLimit(store,'limits/social/'+me.id,60,900);
 if(action==='friend-send') {
  const name=typeof body.username==='string'?body.username.trim():'';
  if(!/^[A-Za-z0-9_]{3,16}$/.test(name))throw new HttpError(400,'Nhập tên tài khoản Cá Con từ 3–16 ký tự.');
  const peerKey='users/'+hash(name.toLowerCase()),peer=await store.get(peerKey,{type:'json'});
  if(!peer)throw new HttpError(404,'Không tìm thấy tài khoản Cá Con này.');
  if(peer.id===me.id)throw new HttpError(400,'Bạn không thể tự kết bạn với mình.');
  if((await activeEdges(me.id)).length>=100 || (await activeEdges(peer.id)).length>=100)throw new HttpError(409,'Danh sách bạn bè và lời mời đã đầy (100).');
  const edgeKey='friendships/'+[me.id,peer.id].sort().join('_');
  const edge=await cas(store,edgeKey,old=>{
   if(old&&old.status!=='removed')return old;
   return {from:me.id,to:peer.id,fromKey:session.userKey,toKey:peerKey,status:'pending',updatedAt:Date.now()};
  });
  await store.setJSON('friend-index/'+me.id+'/'+peer.id,{edgeKey});
  await store.setJSON('friend-index/'+peer.id+'/'+me.id,{edgeKey});
  if(edge.status==='accepted')return json({ok:true,alreadyFriends:true});
  if(edge.from!==me.id)throw new HttpError(409,'Người này đã gửi lời mời cho bạn. Hãy chấp nhận trong lời mời đến.');
  return json({ok:true});
 }
 const peerId=body.userId;
 if(typeof peerId!=='string'||!/^[-a-f0-9]{36}$/.test(peerId)||peerId===me.id)throw new HttpError(400,'Tài khoản bạn bè không hợp lệ.');
 const edgeKey='friendships/'+[me.id,peerId].sort().join('_');
 await cas(store,edgeKey,edge=>{
  if(!edge||![edge.from,edge.to].includes(me.id)||edge.status==='removed')throw new HttpError(404,'Không tìm thấy lời mời hoặc bạn bè.');
  if(action==='friend-accept') {
   if(edge.to!==me.id||edge.status!=='pending')throw new HttpError(403,'Bạn không thể chấp nhận lời mời này.');
   return {...edge,status:'accepted',updatedAt:Date.now()};
  }
  if(action==='friend-reject'&&(edge.to!==me.id||edge.status!=='pending'))throw new HttpError(403,'Bạn không thể từ chối lời mời này.');
  return {...edge,status:'removed',updatedAt:Date.now()};
 });
 return json({ok:true});
}
