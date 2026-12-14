const $ = id => document.getElementById(id);
let deviceId=new URL(location.href).searchParams.get('device');
if(!/^[A-Za-z0-9_-]{43}$/.test(deviceId||''))deviceId=null;
let socialTimer;
const deviceQuery=()=>deviceId?'?device='+encodeURIComponent(deviceId):'';
let mode = location.pathname.endsWith('sign-up') ? 'register' : 'login';
let busy = false;
function message(text, success=false, target='message') { const box=$(target);box.textContent=text;box.hidden=!text;box.classList.toggle('success',success); }
function setMode(next, navigate=true) {
 mode=next;const registering=mode==='register';
 $('auth-title').textContent=registering?'Tạo tài khoản':'Đăng nhập';
 $('auth-description').textContent=registering?'Bắt đầu hành trình cùng cộng đồng Cá Con.':'Một tài khoản, kết nối cả cộng đồng.';
 document.title=(registering?'Tạo tài khoản':'Đăng nhập')+' · Yuno Launcher';
 $('confirm-field').hidden=!registering;$('confirm-password').required=registering;$('password-help').hidden=!registering;
 $('password').autocomplete=registering?'new-password':'current-password';$('password').minLength=registering?12:1;
 $('submit-button').textContent=registering?'Tạo tài khoản →':'Đăng nhập →';
 $('login-tab').setAttribute('aria-selected',String(!registering));$('register-tab').setAttribute('aria-selected',String(registering));
 $('login-tab').tabIndex=registering?-1:0;$('register-tab').tabIndex=registering?0:-1;
 $('switch-line').firstChild.textContent=registering?'Đã có tài khoản? ':'Chưa có tài khoản? ';$('switch-mode').textContent=registering?'Đăng nhập':'Đăng ký ngay';
 $('password').value='';$('confirm-password').value='';message('');
 if(navigate)history.replaceState({},'',(registering?'/auth/sign-up':'/auth/sign-in')+deviceQuery());
}
async function api(action, body) {
 const response=await fetch('/api/auth/'+action,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 let data;try{data=await response.json()}catch{throw new Error(response.status===429?'Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau.':'Dịch vụ tài khoản chưa sẵn sàng. Hãy triển khai cả Netlify Functions.')}
 if(!response.ok){const error=new Error(data.message||'Yêu cầu không thành công.');error.status=response.status;throw error}return data;
}
function showUser(user) {
 $('auth-view').hidden=true;$('profile-view').hidden=false;$('profile-username').textContent=user.username;
 $('profile-title').textContent='Chào '+user.username+'!';$('profile-date').textContent=new Intl.DateTimeFormat('vi-VN',{dateStyle:'long'}).format(new Date(user.createdAt));
 document.title='Tài khoản · Yuno Launcher';history.replaceState({},'','/auth/account'+deviceQuery());
 void loadDevice();void loadFriends();clearInterval(socialTimer);socialTimer=setInterval(()=>{if(!$('profile-view').hidden)void loadFriends()},30000);
 $('password').value='';$('confirm-password').value='';
}
$('login-tab').onclick=()=>{if(!busy)setMode('login')};$('register-tab').onclick=()=>{if(!busy)setMode('register')};$('switch-mode').onclick=()=>{if(!busy)setMode(mode==='login'?'register':'login')};
for(const tab of [$('login-tab'),$('register-tab')])tab.onkeydown=event=>{if(['ArrowLeft','ArrowRight'].includes(event.key)&&!busy){event.preventDefault();setMode(mode==='login'?'register':'login');$(mode==='login'?'login-tab':'register-tab').focus()}};
$('password-toggle').onclick=()=>{const show=$('password').type==='password';$('password').type=show?'text':'password';$('confirm-password').type=show?'text':'password';$('password-toggle').textContent=show?'Ẩn':'Hiện';$('password-toggle').setAttribute('aria-label',show?'Ẩn mật khẩu':'Hiện mật khẩu')};
$('auth-form').onsubmit=async event=>{
 event.preventDefault();if(busy)return;message('');
 const username=$('username').value.trim(),password=$('password').value;
 if(!/^[A-Za-z0-9_]{3,16}$/.test(username)){message('Tên tài khoản gồm 3–16 chữ cái, số hoặc dấu gạch dưới.');$('username').focus();return}
 if(mode==='register'&&(password.length<12||password.length>128)){message('Mật khẩu cần từ 12 đến 128 ký tự.');$('password').focus();return}
 if(!password){message('Vui lòng nhập mật khẩu.');$('password').focus();return}
 if(mode==='register'&&password!==$('confirm-password').value){message('Hai mật khẩu chưa trùng nhau.');$('confirm-password').focus();return}
 busy=true;$('submit-button').disabled=true;$('submit-button').textContent='Đang xử lý…';
 try{const data=await api(mode,{username,password});showUser(data.user)}catch(error){message(error.message||'Không kết nối được dịch vụ tài khoản.');$('password').value='';$('confirm-password').value=''}
 finally{busy=false;$('submit-button').disabled=false;$('submit-button').textContent=mode==='register'?'Tạo tài khoản →':'Đăng nhập →'}
};
$('logout-button').onclick=async()=>{if(busy)return;busy=true;$('logout-button').disabled=true;try{await api('logout',{});clearInterval(socialTimer);$('friend-list').replaceChildren();$('profile-view').hidden=true;$('auth-view').hidden=false;setMode('login');$('username').focus()}catch(error){message(error.message,false,'profile-message')}finally{busy=false;$('logout-button').disabled=false}};
$('copy-server').onclick=async()=>{try{await navigator.clipboard.writeText('cacontaydu.online');message('Đã sao chép địa chỉ máy chủ.',true,'profile-message')}catch{message('Địa chỉ máy chủ: cacontaydu.online',true,'profile-message')}};
try{document.documentElement.classList.toggle('light',localStorage.getItem('cacon-theme')==='light')}catch{}
$('theme-toggle').onclick=()=>{const light=document.documentElement.classList.toggle('light');try{localStorage.setItem('cacon-theme',light?'light':'dark')}catch{}};
$('privacy-open').onclick=()=>$('privacy-dialog').showModal();$('privacy-close').onclick=()=>$('privacy-dialog').close();
setMode(mode);
api('me').then(data=>showUser(data.user)).catch(error=>{if(error.status!==401)message(error.message||'Không kết nối được dịch vụ tài khoản.')});

async function loadDevice(){
 $('device-consent').hidden=!deviceId;if(!deviceId)return;
 try{const flow=await api('device-info?device='+encodeURIComponent(deviceId));$('device-code').textContent=flow.userCode;$('device-status').textContent=flow.status==='pending'?'Tài khoản đang xác nhận: '+$('profile-username').textContent:'Yêu cầu này đã được xử lý.';const done=flow.status!=='pending';$('device-approve').disabled=done;$('device-deny').disabled=done}
 catch(error){$('device-status').textContent=error.message;$('device-approve').disabled=true;$('device-deny').disabled=true}
}
for(const action of ['approve','deny'])$('device-'+action).onclick=async()=>{
 $('device-approve').disabled=true;$('device-deny').disabled=true;
 try{await api('device-'+action,{deviceId});$('device-status').textContent=action==='approve'?'Đã cho phép. Bạn có thể quay lại launcher Cá Con.':'Đã từ chối đăng nhập launcher.';deviceId=null;history.replaceState({},'','/auth/account')}
 catch(error){$('device-status').textContent=error.message;$('device-approve').disabled=false;$('device-deny').disabled=false}
};
async function friendAction(action,userId){try{await api(action,{userId});await loadFriends()}catch(error){message(error.message,false,'profile-message')}}
async function loadFriends(){
 if($('profile-view').hidden)return;
 try{
  const snapshot=await api('friends');const list=$('friend-list');list.replaceChildren();
  for(const [key,title] of [['incoming','Lời mời đến'],['friends','Bạn bè'],['outgoing','Lời mời đã gửi']]){
   const heading=document.createElement('h3');heading.className='friend-heading';heading.textContent=title+' ('+snapshot[key].length+')';list.append(heading);
   for(const entry of snapshot[key]){
    const row=document.createElement('div');row.className='friend-row';const label=document.createElement('span');label.textContent=entry.user.username;row.append(label);
    const button=(text,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=async()=>{b.disabled=true;await friendAction(action,entry.user.id)};row.append(b)};
    if(key==='incoming'){button('Chấp nhận','friend-accept');button('Từ chối','friend-reject')}
    else if(key==='outgoing')button('Hủy','friend-remove');
    else{const state=document.createElement('small');state.textContent=entry.online?'Trực tuyến':'Ngoại tuyến';row.append(state);const remove=document.createElement('button');remove.type='button';remove.textContent='Xóa bạn';remove.onclick=()=>{if(confirm('Xóa '+entry.user.username+' khỏi bạn bè?'))void friendAction('friend-remove',entry.user.id)};row.append(remove)}
    list.append(row);
   }
  }
 }catch(error){message(error.message,false,'profile-message')}
}
$('friend-form').onsubmit=async event=>{event.preventDefault();const username=$('friend-name').value.trim();if(!username)return;try{await api('friend-send',{username});$('friend-name').value='';message('Đã gửi lời mời kết bạn.',true,'profile-message');await loadFriends()}catch(error){message(error.message,false,'profile-message')}};
$('friends-refresh').onclick=()=>loadFriends();

$('device-switch').onclick=()=>$('logout-button').click();
