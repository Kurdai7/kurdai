const $=id=>document.getElementById(id),key='kurdai_session_token';let english=localStorage.getItem('kurdai_site_language')==='en',data=null;
const words={
 videoStudioLink:['🎬 ستۆدیۆی ڤیدیۆ','🎬 Video Studio'],
 manageUsersTitle:['بەڕێوەبردنی هەژمارەکان','Account management'],
 manageEmailHead:['ئیمەیڵ','Email'],manageVerifiedHead:['پشتڕاستکراو','Verified'],manageSessionsHead:['دانیشتنە چالاکەکان','Active sessions'],manageCreditsHead:['کرێدیت','Credits'],manageDateHead:['بەروار','Created'],manageActionHead:['کردار','Action'],userSearchButton:['گەڕان','Search'],

 homeLink:['ماڵەوە ←','Home ←'],videoStudioPrivateLink:['🎬 ستۆدیۆی تایبەتی دروستکردنی ڤیدیۆ','🎬 Private Video Studio'],title:['ستۆدیۆی ئەدمین','Admin Studio'],intro:['چاودێری هەژمارەکان، پڕۆژەکان، کرێدیت و پارەدان.','Monitor accounts, projects, credits and payments.'],refresh:['نوێکردنەوە','Refresh'],
 usersLabel:['کۆی هەژمارەکان','Total accounts'],verifiedLabel:['هەژماری پشتڕاستکراو','Verified accounts'],jobsLabel:['داواکاریی ڤیدیۆ','Video requests'],creditsLabel:['کرێدیتی تۆمارکراو','Credits issued'],
 readyLabel:['ڤیدیۆی ئامادە','Ready videos'],failedLabel:['ڤیدیۆی سەرنەکەوتوو','Failed videos'],ordersLabel:['داواکاریی پارەدان','Payment orders'],revenueLabel:['پارەی وەرگیراو (EUR)','Revenue (EUR)'],
 settingsTitle:['دۆخی خزمەتگوزارییەکان','Service status'],safeNote:['دروستکردنی ڤیدیۆ و پارەدان لەم داشبۆردەوە ناگۆڕدرێن؛ ئەم پەڕەیە تەنها چاودێرییە.','Video generation and payments cannot be changed here; this page is read-only.'],
 usersTitle:['دوایین هەژمارەکان','Recent accounts'],emailHead:['ئیمەیڵ','Email'],verifiedHead:['پشتڕاستکراو','Verified'],dateHead:['بەروار','Date'],videoTitle:['دوایین داواکارییەکانی ڤیدیۆ','Recent video requests'],userHead:['بەکارهێنەر','User'],modelHead:['مۆدێل','Model'],durationHead:['ماوە','Duration'],statusHead:['دۆخ','Status'],jobDateHead:['بەروار','Date']
};
function language(){document.documentElement.lang=english?'en':'ckb';document.documentElement.dir=english?'ltr':'rtl';localStorage.setItem('kurdai_site_language',english?'en':'ckb');for(const [id,pair] of Object.entries(words))$(id).textContent=pair[english?1:0];$('language').textContent=english?'EN / KU':'KU / EN';}
function date(x){return x?new Date(x).toLocaleString(english?'en-GB':'ckb',{dateStyle:'short',timeStyle:'short'}):'—';}
async function loadUsers(){
 const q=$('userSearch').value.trim();
 $('userActionMessage').textContent=english?'Loading accounts…':'هەژمارەکان بار دەکرێن...';
 try{
  const response=await fetch('/api/admin/users?q='+encodeURIComponent(q)+'&limit=100',{headers:{Authorization:'Bearer '+localStorage.getItem(key)},cache:'no-store'});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Request failed');
  const body=$('manageUsersRows');body.replaceChildren();
  for(const user of data.users||[]){
   const tr=document.createElement('tr');
   cell(tr,user.email);
   cell(tr,user.verified?(english?'Yes':'بەڵێ'):(english?'No':'نەخێر'));
   cell(tr,user.activeSessions);
   cell(tr,user.credits);
   cell(tr,date(user.createdAt));
   const td=document.createElement('td');
   const button=document.createElement('button');
   button.type='button';button.textContent=english?'Revoke sessions':'داخستنی دانیشتنەکان';
   button.disabled=user.id===data.currentAdminId;
   button.addEventListener('click',async()=>{
    if(!window.confirm(english?'Sign this user out of all active sessions?':'دڵنیایت دەتەوێت هەموو دانیشتنە چالاکەکانی ئەم بەکارهێنەرە دابخەیت؟'))return;
    button.disabled=true;
    try{
     const result=await fetch('/api/admin/users/revoke-sessions',{method:'POST',headers:{Authorization:'Bearer '+localStorage.getItem(key),'Content-Type':'application/json'},body:JSON.stringify({userId:user.id})});
     const payload=await result.json();if(!result.ok)throw new Error(payload.error||'Request failed');
     $('userActionMessage').textContent=(english?'Sessions revoked: ':'دانیشتنەکان داخرا: ')+payload.revoked;
     await loadUsers();
    }catch(error){$('userActionMessage').textContent=error.message;button.disabled=false;}
   });
   td.append(button);tr.append(td);body.append(tr);
  }
  $('userActionMessage').textContent=english?('Accounts shown: '+(data.users||[]).length):('ژمارەی هەژمارە پیشاندراوەکان: '+(data.users||[]).length);
 }catch(error){$('userActionMessage').textContent=error.message;}
}

function cell(row,value){const td=document.createElement('td');td.textContent=value??'—';row.append(td);}
async function load(){const token=localStorage.getItem(key);if(!token){$('dashboard').hidden=true;$('message').textContent=english?'Please sign in first.':'تکایە سەرەتا بچۆ ژوورەوە.';return;}
$('message').textContent=english?'Checking administrator access…':'پشکنینی دەستگەیشتنی ئەدمین...';
try{const r=await fetch('/api/admin/overview',{headers:{Authorization:'Bearer '+token},cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(r.status===403?(english?'This account is not an administrator.':'ئەم هەژمارە دەسەڵاتی ئەدمینی نییە.'):d.error||'Request failed');data=d;$('dashboard').hidden=false;$('message').textContent=english?'Administrator access confirmed.':'دەستگەیشتنی ئەدمین پشتڕاست کرایەوە.';
for(const [id,value] of Object.entries({users:d.users.total,verified:d.users.verified,jobs:d.video.total,credits:d.creditsIssued,ready:d.video.ready,failed:d.video.failed,orders:d.billing.orders,revenue:(d.billing.revenueCents/100).toFixed(2)}))$(id).textContent=Number(value).toLocaleString(english?'en':'ckb');
const c=d.controls;$('controls').textContent=(english?['Video generation: '+(c.videoGenerationEnabled?'ON':'OFF'),'Public video: '+(c.publicVideoEnabled?'ON':'OFF'),'Stripe mode: '+c.stripeMode,'Checkout: '+(c.checkoutEnabled?'ON':'OFF'),'Billable requests: '+(c.billableRequestsEnabled?'ON':'OFF'),'API max/job: $'+c.apiMaxJobUSD,'API max/day: $'+c.apiMaxDayUSD].join(' · '):['دروستکردنی ڤیدیۆ: '+(c.videoGenerationEnabled?'چالاک':'ناچالاک'),'ڤیدیۆی گشتی: '+(c.publicVideoEnabled?'چالاک':'ناچالاک'),'دۆخی Stripe: '+c.stripeMode,'Checkout: '+(c.checkoutEnabled?'چالاک':'ناچالاک'),'داواکاریی پارەدار: '+(c.billableRequestsEnabled?'چالاک':'ناچالاک'),'سنووری هەر داواکاری: $'+c.apiMaxJobUSD,'سنووری ڕۆژانە: $'+c.apiMaxDayUSD].join(' · '));
$('usersRows').replaceChildren();for(const u of d.recentUsers){const tr=document.createElement('tr');cell(tr,u.email);cell(tr,u.verified?(english?'Yes':'بەڵێ'):(english?'No':'نەخێر'));cell(tr,date(u.createdAt));$('usersRows').append(tr);}
$('videoRows').replaceChildren();for(const j of d.video.recent){const tr=document.createElement('tr');cell(tr,j.email);cell(tr,j.model);cell(tr,j.duration+'s');cell(tr,j.status);cell(tr,date(j.createdAt));$('videoRows').append(tr);}await loadUsers();
}catch(e){$('dashboard').hidden=true;$('message').textContent=e.message;$('message').classList.add('error');}}
$('language').addEventListener('click',()=>{english=!english;language();if(data)load();});$('refresh').addEventListener('click',load);$('userSearchButton').addEventListener('click',loadUsers);$('userSearch').addEventListener('keydown',event=>{if(event.key==='Enter')loadUsers();});language();load();