const $=id=>document.getElementById(id),tokenKey='kurdai_session_token';let quoteData=null;
const token=()=>localStorage.getItem(tokenKey);
async function api(path,options={}){const t=token();if(!t)throw new Error('تکایە سەرەتا بچۆ ژوورەوە.');const r=await fetch(path,{...options,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json',...(options.headers||{})},cache:'no-store'});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||('HTTP '+r.status));return d;}
async function check(){
 try{
  await api('/api/admin/overview');
  $('studio').hidden=false;
  try{
   const d=await api('/api/admin/video/capabilities');
   $('access').textContent=d.processorReachable
    ?'دەستگەیشتنی ئەدمین پشتڕاست کراوەتەوە؛ پڕۆسێسەر ئامادەیە. هێشتا دروستکردنی پارەدار بە پشکنینی خەرجی دەبەسترێتەوە.'
    :'دەستگەیشتنی ئەدمین پشتڕاست کراوەتەوە؛ پڕۆسێسەر پەیوەستە بەڵام دروستکردنی پارەدار هێشتا داخراوە.';
  }catch{$('access').textContent='دەستگەیشتنی ئەدمین پشتڕاست کراوەتەوە؛ پشکنینی پڕۆسێسەر ئێستا بەردەست نییە.';}
 }catch(e){$('studio').hidden=true;$('access').textContent=e.message;}
}
function readReferenceImage(){
 const file=$('referenceImage').files?.[0];
 if(!file)return Promise.resolve(null);
 if(!['image/png','image/jpeg'].includes(file.type))return Promise.reject(new Error('تەنها PNG یان JPEG قبوڵ دەکرێت.'));
 if(file.size>4*1024*1024)return Promise.reject(new Error('قەبارەی وێنە نابێت لە 4MB زیاتر بێت.'));
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result));
  reader.onerror=()=>reject(new Error('خوێندنەوەی وێنەکە سەرکەوتوو نەبوو.'));
  reader.readAsDataURL(file);
 });
}
function extractDialogue(text){
 return text.split(/\r?\n/).map(line=>line.trim()).filter(line=>/^[^:：]{1,40}[:：]\s*\S/.test(line)).map(line=>line.replace(/^[^:：]{1,40}[:：]\s*/,'' )).join('\n').slice(0,5000);
}
async function input(){const prompt=$('prompt').value.trim();return {model:'p-video',mode:'new',prompt,identity:'',dialogueText:extractDialogue(prompt),language:'sorani',duration:Number($('duration').value),resolution:'720p',aspectRatio:$('ratio').value,image:await readReferenceImage()};}
$('referenceImage').addEventListener('change',()=>{
 const file=$('referenceImage').files?.[0],preview=$('referencePreview');
 if(!file){preview.hidden=true;preview.removeAttribute('src');$('referenceHint').textContent='وێنەی کارەکتەر یان دیمەن باربکە بۆ پاراستنی شێوە و ناسنامەی وێنەکە.';return;}
 if(!['image/png','image/jpeg'].includes(file.type)||file.size>4*1024*1024){$('referenceHint').textContent='هەڵە: تەنها PNG/JPEG تا 4MB.';preview.hidden=true;return;}
 preview.src=URL.createObjectURL(file);preview.hidden=false;$('referenceHint').textContent='وێنەکە ئامادەیە؛ لە هەژمارکردنی نرخدا بەکاردێت.';
 quoteData=null;$('start').disabled=true;$('quoteBox').hidden=true;
});
$('quote').addEventListener('click',async()=>{
 const b=$('quote');b.disabled=true;b.textContent='چاوەڕێ بکە...';$('start').disabled=true;$('quoteBox').hidden=true;$('quoteError').hidden=true;$('quoteError').textContent='';quoteData=null;
 try{
  if(!$('prompt').value.trim())throw new Error('تکایە چیرۆک و کردار بنووسە.');
  const payload=await input();const q=await api('/api/admin/video/quote',{method:'POST',body:JSON.stringify(payload)});quoteData=q;$('quoteBox').hidden=false;
  $('price').textContent=q.totalEUR==null?(q.planningEstimate?'€'+q.planningEstimate.totalEUR.toFixed(2)+' (تەنها هەڵسەنگاندن)':'نرخ دیاری نەکراوە'):'€'+q.totalEUR.toFixed(4);
  $('details').textContent='مۆدێل: P-Video Draft · '+q.outputSeconds+' چرکە · خەرجی API: '+(q.apiUSD==null?'—':'$'+q.apiUSD.toFixed(4))+' · native resolution: '+q.nativeResolution+' · نرخی هەر چرکەی دەرچوو: $0.005';
  $('blockers').textContent=(q.blockedReasons||[]).join(' ');
  $('start').disabled=!q.canStart;$('approve').checked=false;
  if(q.canStart)$('start').disabled=true;
 }catch(e){$('quoteError').textContent=e.message||'هەڵەیەک ڕوویدا؛ دووبارە هەوڵ بدەرەوە.';$('quoteError').hidden=false;}
 finally{b.disabled=false;b.textContent='هەژمارکردنی نرخ';}
});
$('approve').addEventListener('change',()=>{$('start').disabled=!(quoteData?.canStart&&$('approve').checked);});
$('start').addEventListener('click',async()=>{
 if(!quoteData?.canStart||!$('approve').checked)return;
 if(!window.confirm('ئەم خەرجییە قبوڵ دەکەیت؟ تەنها کاتێک دەست پێ دەکات کە هەموو سنوور و نرخەکان پشتڕاست کرابنەوە.'))return;
 const b=$('start');b.disabled=true;
 try{
  const d=await api('/api/admin/video/start',{method:'POST',body:JSON.stringify({id:quoteData.id,approved:true,approvedTotalEUR:quoteData.totalEUR})});
  $('access').textContent='داواکاری تۆمارکرا: '+d.status+' · ID: '+d.id+' · ئەم داواکارییە تەنها لە ڕێگەی ئەدمینەوە بەڕێوە دەچێت.';
 }catch(e){$('access').textContent=e.message;}
});
for(const id of ['prompt','duration','ratio'])$(id).addEventListener('input',()=>{quoteData=null;$('start').disabled=true;$('quoteBox').hidden=true;$('quoteError').hidden=true;});
check();

const languagePairs=[
['← ستۆدیۆی ئەدمین','← Admin Studio'],
['ستۆدیۆی تایبەتی ڤیدیۆی ئەدمین','Admin Video Studio'],
['مۆدێلی هەرزانتر بۆ تاقیکردنەوە؛ پێش هەر داواکارییەکی پارەدار نرخ و سنووری خەرجی دەبینیت.','Lower-cost model for testing. Review the price and spending limits before any paid request.'],
['پشکنینی دەستگەیشتن...','Checking access...'],
['P-Video Draft — Pruna','P-Video Draft — Pruna'],
['هەرزانترین ڕێگای ئێستای پێداچوونەوەکراو: 720p Draft، $0.005 بۆ هەر چرکەی دەرچوو. بۆ ڤیدیۆی 5–70 چرکە، بەشەکان بە زنجیرە بەردەوام دەبن؛ یەک چرکەی زیادە بۆ هەر بەش لە هەڵسەنگاندنی پارەدا هەژمار دەکرێت.','Current reviewed low-cost option: 720p Draft at $0.005 per output second. Videos of 5–70 seconds are chained from segments; one extra second per segment is included in the cost estimate.'],
['پرۆمپتی تەواوی ڤیدیۆ (هەموو شت لە یەک خانە)','Complete video prompt (everything in one field)'],
['چیرۆک، کردار، ڕووخساری کارەکتەر، جل‌وبەرگ، کامێرا، شێوازی ئەنیمەیشن و دیالۆگی کوردی هەمووی لێرە بنووسە...','Write the story, action, character appearance, clothing, camera, animation style, and Kurdish dialogue here...'],
['بۆ دیالۆگی دەنگدار، هەر قسەیەک بە شێوەی «ناوی کارەکتەر: دەق» بنووسە. نموونە: باوک: سڵاو مێریەم گیان.','For spoken dialogue, write each line as “Character: text”. Example: Father: Hello, dear Merjam.'],
['وێنەی سەرچاوە (Reference Image) — PNG/JPEG، تا 4MB','Reference image — PNG/JPEG, up to 4MB'],
['وێنەی کارەکتەر یان دیمەن باربکە بۆ پاراستنی شێوە و ناسنامەی وێنەکە.','Upload a character or scene image to help preserve its appearance and identity.'],
['ماوە','Duration'],['ڕێژەی وێنە','Aspect ratio'],
['کوالێتیی ئەم مۆدێلە 720p ـە و Draft ـە (کوالێتیی کەمتر بۆ پێشبینین). دەرچوونی دەنگ پشتیوانی دەکرێت، بەڵام کوالێتی و ڕاستیی دیالۆگی سۆرانی/بادینی لە API ـی ئێمەدا هێشتا پشتڕاست نەکراوەتەوە.','This model outputs 720p Draft (lower quality for preview). Audio output is supported, but Sorani/Badini dialogue quality and accuracy have not been verified in our API.'],
['هەژمارکردنی نرخ','Calculate price'],['دەستپێکردنی ڤیدیۆ','Start video'],
['تێبینیی گرنگ','Important note'],
['ئەم مۆدێلە هەرزانترین کاندیدی ئێستای پڕۆژەکەیە، بەڵام نرخەکە هێشتا پسوولەی کۆتایی نییە؛ تاقیکردنەوەی ڕێگای API و کوالێتی دەنگی کوردی هێشتا نەکراوە. خەرجییەکانی میدیا، گۆڕینی دراو و باج دەبێت دیاری و پشتڕاست بکرێنەوە. تا ئەو کاتە هیچ داواکارییەکی پارەدار دەست پێ ناکرێت.','This is the current lowest-cost candidate, not a final invoice. The API route and Kurdish audio quality have not been tested. Media costs, currency conversion, and taxes must be confirmed. No paid request will start before then.'],
['ئەم پەڕەیە تەنها بە API ـی پارێزراوی ئەدمین کار دەکات. هەموو پشکنین و ڕێگەپێدانەکان لە سێرڤەرەوە دەکرێن، نەک تەنها لە وێبگەڕ.','This page works only through the protected admin API. All checks and authorization are enforced server-side, not only in the browser.'],
['ADMIN ONLY VIDEO WORKSPACE','ADMIN ONLY VIDEO WORKSPACE'],
['ستۆدیۆی تایبەتی ڤیدیۆی ئەدمین','Private Admin Video Studio'],
['وێنەی کارەکتەر یان دیمەن باربکە بۆ پاراستنی شێوە و ناسنامەی وێنەکە.','Upload a character or scene image to help preserve its appearance and identity.'],
['پشکنینی دەستگەیشتن...','Checking access...'],
['پشکنینی هەژمار...','Checking account...'],
['تکایە سەرەتا بچۆ ژوورەوە.','Please sign in first.'],
['دەستگەیشتن ڕەت کرایەوە.','Access denied.'],
['ئەم هەژمارە دەسەڵاتی ئەدمینی نییە.','This account is not an administrator.'],
['تکایە چیرۆک و کردار بنووسە.','Please enter a story and action.'],
['هەژمارکردنی نرخ','Calculate price'],
['داواکاریی نرخ سەرکەوتوو نەبوو.','Price quote request failed.'],
['هەڵەیەک ڕوویدا؛ دووبارە هەوڵ بدەرەوە.','Something went wrong. Please try again.'],
['نرخ دیاری نەکراوە','Price unavailable'],
['تەنها هەڵسەنگاندن','Estimate only'],
['ئەم خەرجییە قبوڵ دەکەیت؟ تەنها کاتێک دەست پێ دەکات کە هەموو سنوور و نرخەکان پشتڕاست کرابنەوە.','Do you approve this cost? It will start only after all limits and prices are verified.'],
['داواکاری تۆمارکرا:','Request submitted:'],
['ئەم داواکارییە تەنها لە ڕێگەی ئەدمینەوە بەڕێوە دەچێت.','This request is managed by the admin only.'],
['دەستگەیشتنی ئەدمین پشتڕاست کراوەتەوە؛ پڕۆسێسەر ئامادەیە. هێشتا دروستکردنی پارەدار بە پشکنینی خەرجی دەبەسترێتەوە.','Admin access confirmed; the processor is ready. Paid generation remains gated by cost verification.'],
['دەستگەیشتنی ئەدمین پشتڕاست کراوەتەوە؛ پڕۆسێسەر پەیوەستە بەڵام دروستکردنی پارەدار هێشتا داخراوە.','Admin access confirmed; the processor is reachable, but paid generation remains disabled.'],
['دەستگەیشتنی ئەدمین پشتڕاست کراوەتەوە؛ پشکنینی پڕۆسێسەر ئێستا بەردەست نییە.','Admin access confirmed; processor check is currently unavailable.'],
['تەنها PNG یان JPEG قبوڵ دەکرێت.','Only PNG or JPEG files are accepted.'],
['قەبارەی وێنە نابێت لە 4MB زیاتر بێت.','Image size must not exceed 4 MB.'],
['خوێندنەوەی وێنەکە سەرکەوتوو نەبوو.','Could not read the image.'],
['هەڵە: تەنها PNG/JPEG تا 4MB.','Error: PNG/JPEG only, up to 4 MB.'],
['وێنەکە ئامادەیە؛ لە هەژمارکردنی نرخدا بەکاردێت.','Image is ready; it will be included in the price quote.'],
['چاوەڕێ بکە...','Please wait...'],
['تکایە چیرۆک و کردار بنووسە.','Please enter a story and action.'],
['نرخ دیاری نەکراوە','Price unavailable'],
['دەستپێکردنی ڤیدیۆ','Start video'],
['ئەم خەرجییە قبوڵ دەکەیت؟ تەنها کاتێک دەست پێ دەکات کە هەموو سنوور و نرخەکان پشتڕاست کرابنەوە.','Do you approve this cost? It will start only after all limits and prices are verified.']
];
const languageOriginals=new WeakMap();
function translateStudio(english){
 document.documentElement.lang=english?'en':'ckb';document.documentElement.dir=english?'ltr':'rtl';
 const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(walk.nextNode()){
  const n=walk.currentNode,current=n.nodeValue;
  let state=languageOriginals.get(n);
  if(!state){state={original:current,last:current};languageOriginals.set(n,state);}
  else if(current!==state.last){state.original=current;}
  const original=state.original.trim();if(!original)continue;
  const pair=languagePairs.find(p=>p[0]===original||p[1]===original);
  const next=pair?state.original.replace(original,pair[english?1:0]):state.original;
  if(next!==current)n.nodeValue=next;state.last=next;
 }
 for(const el of document.querySelectorAll('[placeholder],[title],[aria-label]')){
  for(const attr of ['placeholder','title','aria-label']){
   const value=el.getAttribute(attr);if(!value)continue;
   const pair=languagePairs.find(p=>p[0]===value||p[1]===value);
   if(pair)el.setAttribute(attr,pair[english?1:0]);
  }
 }
 const b=$('siteLanguageToggle');if(b)b.textContent=english?'🌐 کوردی':'🌐 English';
 localStorage.setItem('kurdai_site_language',english?'en':'ckb');
}
$('siteLanguageToggle')?.addEventListener('click',()=>translateStudio(document.documentElement.lang!=='en'));
translateStudio(localStorage.getItem('kurdai_site_language')==='en');
new MutationObserver(()=>translateStudio(document.documentElement.lang==='en')).observe(document.body,{childList:true,subtree:true,characterData:true});
