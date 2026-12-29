(() => {
const KEY='kurdai_site_language';
const pairs=[
['چاتی KurdAI','KurdAI Chat'],['چات','Chat'],['دروستکەری وێنەی KurdAI','KurdAI Image Generator'],
['بە دەق و خەیاڵی خۆت وێنە دروست بکە؛ کارتۆن، سێ‌بەعدی، وێنەگرتن و شێوازی سینەمایی.','Create images from your text and imagination: cartoon, 3D, photography, cinematic, and more.'],
['وێنەی دروستکراوی KurdAI','KurdAI generated image'],['وەسفی وێنەکەت بنووسە','Describe your image'],
['وێنەکانی ڕەفەرەنس','Reference images'],['زمانی وەڵام','Response language'],['زمانی خۆکار','Auto-detect'],
['بۆ سۆرانی','To Sorani'],['بۆ بادینی','To Badini'],['بۆ ئینگلیزی','To English'],
['چاتی نوێ','New chat'],['چاتەکانت','Your chats'],['مێژووی چات','Chat history'],
['نامەیەک بۆ KurdAI بنووسە...','Write a message to KurdAI...'],['دەقەکەت بنووسە بۆ وەرگێڕان...','Enter text to translate...'],
['تکایە وەسفی وێنەکە بنووسە.','Please describe the image.'],['وێنەکە دروست دەکرێت...','Generating image...'],
['وێنەکە دروست کرا. وێنەی بەخۆڕایی ماوە:','Image created. Free images remaining:'],
['بۆ وەرگرتنی دوو وێنەی بەخۆڕایی، تکایە بچۆ ژوورەوە.','Sign in to receive 2 free images.'],
['دروستکردنی وێنە هێشتا لەلایەن بەڕێوەبەرەوە چالاک نەکراوە؛ هیچ خەرجییەک ناکرێت.','Image generation has not been enabled by the administrator. No charge will be made.'],
['گەڕانەوە بۆ KurdAI','Back to KurdAI'],
['چات','Chat'],['چاتی نوێ','New chat'],['چاتەکانت','Your chats'],['مێژووی چات','Chat history'],['گەڕانەوە بۆ ستۆدیۆ','Back to studio'],['چاتی KurdAI · بەخۆڕایی','KurdAI Chat · Free'],['چۆن یارمەتیت بدەم؟','How can I help?'],['پرسیار بکە، بیرۆکەکانت پەرە پێ بدە، یان دەق وەرگێڕە.','Ask a question, develop your ideas, or translate text.'],['سڵاو، خۆت بناسێنە','Introduce yourself'],['وەرگێڕانی دەق','Translate text'],['پلانی ڕۆژانە','Daily plan'],['زمانی وەڵام','Response language'],['زمانی خۆکار','Auto-detect'],['سۆرانی','Sorani'],['بادینی','Badini'],['جۆری چات','Chat mode'],['وەرگێڕان','Translation'],['بۆ سۆرانی','To Sorani'],['بۆ بادینی','To Badini'],['بۆ ئینگلیزی','To English'],['بۆ فینلەندی','To Finnish'],['بۆ تورکی','To Turkish'],['بۆ ئەڵمانی','To German'],['بۆ ڕووسی','To Russian'],['بۆ فارسی','To Persian'],['بۆ عەرەبی','To Arabic'],['نامەیەک بۆ KurdAI بنووسە...','Write a message to KurdAI...'],['دەقەکەت بنووسە بۆ وەرگێڕان...','Enter text to translate...'],['ناردن','Send'],['داخستن','Close'],['کۆپی','Copy'],['KurdAI وەڵام ئامادە دەکات...','KurdAI is preparing a response...'],['چات و وەرگێڕان بەخۆڕاییە.','Chat and translation are free.'],['KurdAI دەتوانێت هەڵە بکات؛ زانیاریی گرنگ پشتڕاست بکەرەوە.','KurdAI can make mistakes. Verify important information.'],['چات بەردەست نییە','Chat is unavailable'],['دروستکەری وێنەی KurdAI','KurdAI Image Generator'],['بە دەق و خەیاڵی خۆت وێنە دروست بکە؛ کارتۆن، 3D، فوتۆگرافی، سینەماتیکی و هەر شێوازێکی دیکە.','Create images from your text and imagination: cartoon, 3D, photography, cinematic, and more.'],['گەڕانەوە بۆ KurdAI','Back to KurdAI'],['پشکنینی هەژمار...','Checking account...'],['وەسفی وێنەکە بنووسە','Describe your image'],['بۆ نموونە: شارێکی کوردی لەسەر چیایەک، بە شێوازی 3D سینەماتیکی...','For example: a Kurdish city on a mountain in cinematic 3D style...'],['دەتوانیت بە کوردی، ئینگلیزی یان هەر زمانێک وەسفی وێنەکەت بنووسیت. جۆری وێنەکە سنووردار نییە.','Describe your image in Kurdish, English, or any language. There are no style restrictions.'],['دروستکردنی وێنە','Generate image'],['وێنەکەت لێرە پیشان دەدرێت','Your image will appear here'],['داگرتنی وێنە','Download image'],['پاککردنەوە','Clear'],['تکایە بچۆ ژوورەوە و ئیمەیڵەکەت پشتڕاست بکەرەوە.','Please sign in and verify your email.'],
['پشکنینی دەستگەیشتن...','Checking access...'],
['دەستگەیشتن ڕەت کرایەوە.','Access denied.'],
['داخستن','Close'],
['کۆپی','Copy'],
['ئەم هەژمارە دەسەڵاتی ئەدمینی نییە.','This account is not an administrator.'],
['پشکنینی دەستگەیشتنی ئەدمین...','Checking administrator access...'],
['دەستگەیشتنی ئەدمین پشتڕاست کرایەوە.','Administrator access confirmed.'],
['وێنەکە دروست کرا.','Image created.'],
['وێنەکە بارنەکرا.','The image could not be uploaded.'],
['تکایە وەسفی وێنەکە بنووسە.','Please describe the image.'],
['پشکنینی هەژمار سەرکەوتوو نەبوو.','Account check failed.'],
['دوو وێنەی بەخۆڕایی بەکارهاتوون.','Both free images have been used.'],
['وێنەکە لێرە پیشان دەدرێت','Your image will appear here'],
['پەیوەندی بە سێرڤەرەوە سەرکەوتوو نەبوو.','Could not connect to the server.'],
['تکایە دووبارە هەوڵ بدەرەوە.','Please try again.'],
['چات بەردەست نییە','Chat is unavailable'],
['داواکاری سەرکەوتوو نەبوو.','The request failed.'],
['داواکارییەکە سەرکەوتوو نەبوو.','The request failed.'],
['بەردەوامبوون','Continue'],
['پڕۆژە تازەکان','Recent projects'],
['هێشتا هیچ داواکارییەک نییە.','There are no requests yet.'],
['هیچ وێنەیەک هەڵنەبژێردراوە.','No image selected.'],
['وێنەکە پاککرایەوە.','Image cleared.'],['تکایە وەسفی وێنەکە بنووسە.','Please describe the image.'],['وێنەکە دروست دەکرێت...','Generating image...'],['وێنەکە دروست کرا. وێنەی بەخۆڕایی ماوە:','Image created. Free images remaining:'],['بۆ وەرگرتنی ٢ وێنەی بەخۆڕایی، تکایە لە سەرەتا بچۆ ژوورەوە.','Sign in to receive 2 free images.'],['Image Generator هێشتا لەلایەن بەڕێوەبەرەوە چالاک نەکراوە. هیچ خەرجییەک ناکرێت.','Image generation has not been enabled by the administrator. No charge will be made.'],['٢ وێنەی بەخۆڕایی هەیە بۆ هەر ٥ کاتژمێر. ماوە:','2 free images every 5 hours. Remaining:'],['وێنەی بەخۆڕایی ماوە:','Free images remaining:'],['دوو وێنەی بەخۆڕایی بەکارهاتوون. کاتی نوێبوونەوە:','Both free images have been used. Resets at:'],['کرێدیتی وێنە هێشتا چالاک نییە.','Image credits are not enabled yet.'],
['داواکاری سەرکەوتوو نەبوو.','The request failed.'],
['داواکارییەکە سەرکەوتوو نەبوو.','The request failed.'],
['وێنەکە بارنەکرا.','The image could not be uploaded.'],
['پەیوەندی سەرکەوتوو نەبوو.','The request failed.'],
['چات بەردەست نییە','Chat is unavailable'],
['KurdAI وەڵام ئامادە دەکات...','KurdAI is preparing a response...'],
['چات و وەرگێڕان بەخۆڕاییە.','Chat and translation are free.'],
['داگرتنی وێنە','Download image'],
['تکایە بچۆ ژوورەوە و ئیمەیڵەکەت پشتڕاست بکەرەوە.','Please sign in and verify your email.'],
['بۆ وەرگرتنی ٢ وێنەی بەخۆڕایی، تکایە لە سەرەتا بچۆ ژوورەوە.','Sign in first to receive 2 free images.']];
const en=new Map(pairs),ku=new Map(pairs.map(([a,b])=>[b,a])), originals=new WeakMap(), attributeOriginals=new WeakMap();
function convert(node,isEn){
 if(node.nodeType===Node.TEXT_NODE){
  const current=node.nodeValue;let state=originals.get(node);
  if(!state){state={original:current,last:current};originals.set(node,state);}
  else if(current!==state.last)state.original=current;
  const base=state.original,t=base.trim();
  if(t){const v=(isEn?en:ku).get(t);const next=v?base.replace(t,v):base;if(next!==current)node.nodeValue=next;state.last=next;}
 }else if(node.nodeType===Node.ELEMENT_NODE){
  let attrs=attributeOriginals.get(node);if(!attrs){attrs=new Map();attributeOriginals.set(node,attrs);}
  for(const a of ['placeholder','title','aria-label','alt']){
   const current=node.getAttribute(a);if(current==null)continue;
   let state=attrs.get(a);if(!state){state={original:current,last:current};attrs.set(a,state);}else if(current!==state.last)state.original=current;
   const base=state.original,m=isEn?en:ku,v=m.get(base)||(isEn?ku:en).get(base),next=v||base;
   if(next!==current)node.setAttribute(a,next);state.last=next;
  }
  for(const child of node.childNodes)convert(child,isEn);
 }
}
function apply(isEn,save=true){document.documentElement.lang=isEn?'en':'ckb';document.documentElement.dir=isEn?'ltr':'rtl';convert(document.body,isEn);const b=document.getElementById('siteLanguageToggle');if(b)b.textContent=isEn?'🌐 کوردی':'🌐 English';if(save)localStorage.setItem(KEY,isEn?'en':'ckb')}
document.addEventListener('click',e=>{if(e.target.closest('#siteLanguageToggle'))apply(document.documentElement.lang!=='en')});
new MutationObserver(rs=>{const english=document.documentElement.lang==='en';for(const r of rs){if(r.type==='characterData')convert(r.target,english);else if(r.type==='attributes')convert(r.target,english);else for(const n of r.addedNodes)convert(n,english)}}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label','alt']});
const saved=localStorage.getItem(KEY);apply(saved==='en',false);if(saved!=='en'&&saved!=='ckb')localStorage.setItem(KEY,'ckb');
})();