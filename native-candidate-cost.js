// Candidate quotes are deliberately non-payable until their actual routes are qualified.
import {prunaOutputCost,PRUNA_PRICE_REVIEWED} from './pruna-pricing.js';
export const NATIVE_CANDIDATE_MODELS=Object.freeze(['pixverse-v6','kling-3.0-standard','p-video','p-video-2','p-video-2-pro-reference']);
export function validateNativeCandidate(body,{internalPrompt=false}={}) {
 if(!NATIVE_CANDIDATE_MODELS.includes(body?.model))throw new Error('Unknown candidate model.');
 if(body.mode && body.mode!=='new' && !(body.model==='p-video-2'&&body.mode==='extension') && !(body.model==='p-video-2-pro-reference'&&['cost','speed'].includes(body.mode)))throw new Error('Candidate video extension is not integrated.');
 if(body.mode==='extension'&&!/^[a-f0-9-]{36}$/.test(body.sourceJobId||''))throw new Error('Choose a completed source video.');
 const referenceModel=body.model==='p-video-2-pro-reference';
 if(referenceModel ? (body.image!==undefined && body.image!==null) : ((body.image && !['p-video','p-video-2'].includes(body.model)) || body.referenceImages?.length))throw new Error('Use the dedicated reference-image field for this model.');
 if(!Array.isArray(body.referenceImages || []))throw new Error('Invalid references.');
 if(referenceModel && (body.referenceImages.length<1 || body.referenceImages.length>9))throw new Error('Choose 1–9 PNG/JPEG reference images.');
 if(!referenceModel && body.referenceImages?.length)throw new Error('Candidate image references are not integrated yet.');
 const resolutions=referenceModel?['480p','768p','1080p','2k','4k']:['720p',...(body.model==='p-video-2'?['704p']:[])];
 if(!resolutions.includes(body.resolution)||!['16:9','9:16'].includes(body.aspectRatio))throw new Error('Choose a supported resolution and 16:9 or 9:16.');
 if(referenceModel && body.mode && !['new','cost','speed'].includes(body.mode))throw new Error('Choose Cost or Speed mode.');
 const maxSeconds=referenceModel?15:body.model.startsWith('p-video')?70:15;
 const minSeconds=referenceModel?5:3;
 if(!Number.isInteger(body.duration)||body.duration<minSeconds||body.duration>maxSeconds)throw new Error(`Choose ${minSeconds}–${maxSeconds} seconds.`);
 if(!['sorani','badini'].includes(body.language))throw new Error('Choose Sorani or Badini separately.');
 let image=null,referenceImages=[];
 if(referenceModel){
  for(const item of body.referenceImages){
   if(typeof item!=='string'||item.length>28000000||!/^data:image\\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(item))throw new Error('Use PNG/JPEG reference images up to 20 MiB each.');
   const bytes=atob(item.split(',')[1]);if(bytes.length>20*1024*1024||!(item.startsWith('data:image/png;')?bytes.startsWith('\\x89PNG\\r\\n\\x1a\\n'):bytes.startsWith('\\xff\\xd8\\xff')))throw new Error('Image content does not match type or exceeds 20 MiB.');
   referenceImages.push(item);
  }
 }
 if(['p-video','p-video-2'].includes(body.model)&&body.image){
  if(typeof body.image!=='string'||body.image.length>5600000||!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(body.image))throw new Error('Use an uploaded PNG/JPEG up to 4 MiB.');
  const bytes=atob(body.image.split(',')[1]);if(bytes.length>4194304||!(body.image.startsWith('data:image/png;')?bytes.startsWith('\x89PNG\r\n\x1a\n'):bytes.startsWith('\xff\xd8\xff')))throw new Error('Image content does not match type.');
  image=body.image;
 }
 const prompt=String(body.prompt||'').trim(),dialogueText=String(body.dialogueText||'').trim(),identity=String(body.identity||'').trim();
 if(!prompt)throw new Error('Enter the complete video prompt.');
 if(body.model.startsWith('p-video') && dialogueText.split(/\s+/u).length>Math.floor(body.duration*2.5))throw new Error('دیالۆگەکە بۆ ئەم ماوەیە درێژە؛ دەقەکە کورت بکەرەوە یان ماوەکە زیاد بکە.');
 const maxBytes=body.model.startsWith('p-video')?(internalPrompt?11000:10000):1000;
 if(new TextEncoder().encode(prompt+dialogueText+identity).length>maxBytes)throw new Error(`Shorten the scene, identities and dialogue to ${maxBytes} UTF-8 bytes.`);
 return {model:body.model,mode:body.mode||'new',...(body.mode==='extension'?{sourceJobId:body.sourceJobId}:{}),...(image?{image}:{}),...(referenceModel?{referenceImages}:{}),prompt,dialogueText,identity,language:body.language,duration:body.duration,resolution:body.resolution,aspectRatio:body.aspectRatio};
}
export function quoteNativeCandidate(input, costs={}) {
 if(input.model==='p-video-2-pro-reference')return quotePrunaReference(input,costs);\n if(input.model==='p-video'||input.model==='p-video-2')return quotePruna(input,costs);
 // Published fal route rates; these are not final account invoices or EUR quotes.
 const kling=input.model==='kling-3.0-standard',pruna=input.model==='p-video-2';
 return {model:input.model,outputSeconds:input.duration,segments:1,segmentSeconds:input.duration,
  reviewed:'2026-10-20',nativeAudio:true,audio:true,
  audioQuote:{native:true,language:input.language},
  apiUSD:null,apiEUR:null,totalEUR:null,mediaEUR:null,fxEUR:null,vatEUR:null,retailMarkupEUR:0,
  ownerReview:pruna?{source:'VdoBloom web app',reviewed:'2026-10-20',soraniAccepted:true,apiVerified:false,apiTransportVerified:true,apiSpeechVerified:false,badiniVerified:false,observedMedia:{width:1280,height:704,duration:4.041667,audioPresent:true}}:null,
  providerReference:{provider:pruna?'Pruna':'fal',resolution:'720p',audio:true,
   outputUSD:Number((input.duration*(pruna?0.015:kling?0.126:0.06)).toFixed(6)),invoiceVerified:false,appliesToPreparedAdapter:true,...(pruna?{draft:true,billedBy:'returned whole seconds'}:{})},
  canStart:false,blockedReasons:[
   ...(pruna?['سۆرانی لە VdoBloom وەک زمانێکی پشتیوانیکراو نیشان دراوە؛ لە نموونەی پێشوو تڕاکی دەنگ هەبوو، بەڵام تاقیکردنەوەی دەنگی API و گوێگرتن لە کوالێتی سۆرانی هێشتا پشتڕاست نەکراونەتەوە. قەبارەی نموونەکە 1280×704 بوو، نەک 1280×720.']:[]),
   ...(pruna?[]:['چالاککردنی API و تاقیکردنەوەی ڤیدیۆی ڕاستەقینە هێشتا ماون؛ هیچ پارەیەک وەرناگیرێت.']),
   'نرخی کۆتایی، باج و خەرجییە زیادەکان پشتڕاست نەکراونەتەوە.',
   ...(kling?['ڕێگای Kling لە fal بۆ پاراستنی دیالۆگی کوردی هێشتا پەسەند نەکراوە.']:[]),
   ...(input.language==='badini'?['کوالێتی بادینی پێویستی بە گوێگرتن لە تاقیکردنەوەی جیاواز هەیە.']:[])
  ]};
}

function quotePruna(input,costs) {
 const model=input.model,videoDraft=model==='p-video';
 const rate=videoDraft ? 0.005 : 0.015;
 const segments=Math.ceil(input.duration/20),estimateSeconds=input.duration+segments;
 const nativeResolution=videoDraft?'720p':'704p',width=1280,height=videoDraft?720:704;
 const reviewed=videoDraft?'2026-12-01':PRUNA_PRICE_REVIEWED;
 const priceSource=videoDraft?'https://docs.api.pruna.ai/guides/models/p-video':'https://docs.api.pruna.ai/guides/models/p-video-2';
 const result={model,provider:'pruna',draft:true,outputSeconds:input.duration,segments,segmentSeconds:Math.min(20,input.duration),reviewed,nativeAudio:true,audio:true,audioQuote:{native:true,language:input.language},retailMarkupEUR:0,apiUSD:null,apiEUR:null,mediaEUR:null,fxEUR:null,vatEUR:null,totalEUR:null,canStart:false,
  ownerReview:{soraniAccepted:!videoDraft,apiVerified:!videoDraft,apiTransportVerified:!videoDraft,apiSpeechVerified:false,badiniVerified:false,...(!videoDraft?{observedMedia:{width:1280,height:704,duration:4.041667,audioPresent:true}}:{})},
  providerReference:{provider:'Pruna',resolution:nativeResolution,outputUSD:Number((input.duration*rate).toFixed(6)),audio:true,draft:true,invoiceVerified:false,appliesToPreparedAdapter:true,billedBy:'returned whole seconds'},
  segmentDurations:Array.from({length:segments},(_,i)=>Math.min(20,input.duration-i*20)),nativeResolution,resolutionLabel:`${width}×${height} (native)`,estimateSeconds,blockedReasons:[]};
 result.apiUSD=prunaOutputCost(estimateSeconds,model);
 result.providerReference.outputUSD=prunaOutputCost(input.duration,model);
 result.providerReference.priceSource=priceSource;
 result.providerReference.priceReviewed=reviewed;
 const missing=[];
 if(costs.prunaEnabled!==true||costs.prunaConfigured!==true)missing.push('پەیوەندی Pruna بۆ داواکارییەکان چالاک نەکراوە.');
 if(videoDraft&&costs.prunaVideoDraftVerified!==true)missing.push('P-Video Draft هێشتا بەبێ خەرجی لە ڕووی API و دەرچوونەوە پشتڕاست نەکراوەتەوە؛ چالاککردنی پارەدار داخراوە.');
 if(costs.durableStorage!==true)missing.push('پاشەکەوتکردنی پارێزراوی داواکاری و ڤیدیۆ هێشتا پشتڕاست نەکراوەتەوە.');
 if(costs.prunaBillingVerified!==true)missing.push('نرخی فرۆشتن و کرێدیت هێشتا چالاک نەکراون.');
 if(input.resolution!==nativeResolution)missing.push(`Pruna ${model} لەم ڕێگەیەدا ${nativeResolution} دروست دەکات؛ ${nativeResolution} هەڵبژێرە.`);
 const valid=k=>['string','number'].includes(typeof costs[k])&&String(costs[k]).trim()!==''&&Number.isFinite(Number(costs[k]))&&Number(costs[k])>=0;
 const known=['mediaEUR','fxPercent','vatPercent','usdPerEUR'].every(valid)&&Number(costs.usdPerEUR)>0&&Number(costs.fxPercent)<=100&&Number(costs.vatPercent)<=100;
 if(!known){
  missing.push('خەرجی، گۆڕینی دراو و باج دیاری نەکراون.');
  const apiReserveEUR=result.apiUSD;
  result.planningEstimate={basis:'unverified-planning-reserve',currency:'EUR',
   assumptions:{usdPerEUR:1,fxReservePercent:5,taxReservePercent:30,mediaReserveEUR:0.01},
   totalEUR:Math.ceil((apiReserveEUR*1.05+0.01)*1.30*100)/100,
   invoiceVerified:false,payable:false};
 }
 if(known){
  const apiUSD=prunaOutputCost(estimateSeconds,model),apiEUR=apiUSD/Number(costs.usdPerEUR),mediaEUR=Number(costs.mediaEUR),fxEUR=apiEUR*Number(costs.fxPercent)/100,vatEUR=(apiEUR+mediaEUR+fxEUR)*Number(costs.vatPercent)/100;
  Object.assign(result,{apiUSD,apiEUR,mediaEUR,fxEUR,vatEUR,totalEUR:Math.ceil((apiEUR+mediaEUR+fxEUR+vatEUR)*10000)/10000});
 }
 result.blockedReasons=missing;result.canStart=known&&missing.length===0;
 result.limitations=[...(videoDraft?['کوالێتی دەنگ و دروستی شێوەزاری سۆرانی/بادینی بۆ ئەم مۆدێلە هێشتا بە تاقیکردنەوە پشتڕاست نەکراوەتەوە.']:[]),...(input.language==='badini'?['کوالێتی بادینی هێشتا پەسەند نەکراوە؛ ئەنجامەکە پێویستی بە گوێگرتن هەیە.']:[]),'نرخەکە هەڵسەنگاندنە؛ یەک چرکە بۆ خەرجی ڕاوێژکراوی ماوە زیاد کراوە.',`${nativeResolution}ی ڕاستەقینە؛ گەورەکردنەوە نییە.`];
 return result;
}

function quotePrunaReference(input,costs){
 const speed=input.mode==='speed',rate=input.resolution==='480p'?(speed?.02:.015):input.resolution==='768p'?(speed?.035:.025):null;
 const imageRate=speed?.01:.005,apiUSD=rate===null?null:Number((input.duration*rate+input.referenceImages.length*imageRate).toFixed(6));
 const valid=k=>['string','number'].includes(typeof costs[k])&&String(costs[k]).trim()!==''&&Number.isFinite(Number(costs[k]))&&Number(costs[k])>=0;
 const known=['mediaEUR','fxPercent','vatPercent','usdPerEUR'].every(valid)&&Number(costs.usdPerEUR)>0&&Number(costs.fxPercent)<=100&&Number(costs.vatPercent)<=100;
 const result={model:input.model,provider:'pruna',draft:true,outputSeconds:input.duration,segments:1,segmentSeconds:input.duration,
  referenceImageCount:input.referenceImages.length,referenceImageUSD:Number((input.referenceImages.length*imageRate).toFixed(6)),
  reviewed:'2026-12-24',nativeAudio:true,audio:true,audioQuote:{native:true,language:input.language},apiUSD,apiEUR:null,mediaEUR:null,fxEUR:null,vatEUR:null,totalEUR:null,retailMarkupEUR:0,canStart:false,
  providerReference:{provider:'Pruna',resolution:input.resolution,mode:speed?'speed':'cost',outputUSD:rate===null?null:Number((input.duration*rate).toFixed(6)),referenceImageUSD:Number((input.referenceImages.length*imageRate).toFixed(6)),referenceImageRateUSD:imageRate,invoiceVerified:false,priceSource:'https://docs.api.pruna.ai/guides/models/p-video-2-pro-reference'},
  blockedReasons:[],limitations:['ئەم مۆدێلە تەنها ٥–١٥ چرکەیە؛ بۆ ڤیدیۆی ٧٠ چرکە نییە.','دەنگی کوردی و یەکسانی کارەکتەر پێویستیان بە تاقیکردنەوەی ڕاستەقینە هەیە.','خەرجیی کۆتایی لە پسوڵەی پرۆڤایدەرەوە پشتڕاست دەکرێتەوە.']};
 const missing=[];
 if(costs.prunaEnabled!==true||costs.prunaConfigured!==true)missing.push('پەیوەندی Pruna چالاک نییە.');
 if(costs.prunaReferenceVerified!==true)missing.push('ڕێگای Reference API و دەرئەنجامی ڤیدیۆ هێشتا پشتڕاست نەکراوەتەوە.');
 if(costs.durableStorage!==true)missing.push('پاشەکەوتکردنی پارێزراو پشتڕاست نەکراوەتەوە.');
 if(costs.prunaBillingVerified!==true)missing.push('نرخی فرۆشتن و کرێدیت چالاک نەکراون.');
 if(!known)missing.push('گۆڕینی دراو، خەرجیی پرۆسێسکردن و باج دیاری نەکراون.');
 if(known){const apiEUR=apiUSD/Number(costs.usdPerEUR),mediaEUR=Number(costs.mediaEUR),fxEUR=apiEUR*Number(costs.fxPercent)/100,vatEUR=(apiEUR+mediaEUR+fxEUR)*Number(costs.vatPercent)/100;Object.assign(result,{apiEUR,mediaEUR,fxEUR,vatEUR,totalEUR:Math.ceil((apiEUR+mediaEUR+fxEUR+vatEUR)*10000)/10000});}
 result.blockedReasons=missing;result.canStart=missing.length===0;return result;
}
