import {test} from 'node:test';
import assert from 'node:assert/strict';
import {longInput,quoteLong,handleLong} from '../long-video.js';
import {nativeCandidateRequest} from '../processor/native-candidates.js';
const base={prompt:'An animated father waves.',dialogueText:'سڵاو، بەخێربێن.',duration:5,aspectRatio:'16:9',resolution:'720p',language:'sorani'};
test('candidate quotes never become payable even with all legacy spending flags enabled',()=>{
 for(const model of ['pixverse-v6','kling-3.0-standard'])for(const language of ['sorani','badini']){
  const i=longInput({...base,model,language});const q=quoteLong(i,{enabled:true,omniEnabled:true,omniConfigured:true,mediaEUR:0,fxPercent:0,vatPercent:0});
  assert.equal(q.canStart,false);assert.equal(q.totalEUR,null);assert.equal(q.apiUSD,null);
  assert.equal(q.audioQuote.language,language);assert.ok(nativeCandidateRequest(i).body.prompt.includes(base.dialogueText));
  assert.equal(q.providerReference.appliesToPreparedAdapter,true);assert.equal(q.providerReference.provider,'fal');
  assert.equal(q.providerReference.outputUSD,model==='kling-3.0-standard'?0.63:0.3);
 }
 assert.throws(()=>longInput({...base,model:'pixverse-v6',duration:70}),/3–15/);
 assert.throws(()=>longInput({...base,model:'pixverse-v6',image:'https://example.com/image'}),/dedicated reference-image field/);
});
test('owner Worker quote fallback exposes a blocked candidate without provider traffic',async()=>{
 const req=new Request('https://kurdai.net/api/long/quote',{method:'POST',body:JSON.stringify({...base,model:'pixverse-v6'})});
 const response=await handleLong(req,{VIDEO_TEST_EMAIL:'owner@example.com'},{id:'owner',email:'owner@example.com',verified:true});
 assert.equal(response.status,200);const q=await response.json();assert.equal(q.model,'pixverse-v6');assert.equal(q.canStart,false);assert.equal(q.totalEUR,null);
});
test('P-Video 2 keeps both dialects and published Draft pricing without authorizing billing',async()=>{
 for(const language of ['sorani','badini']){
  const i=longInput({...base,model:'p-video-2',language,duration:20});
  const q=quoteLong(i,{enabled:true,omniEnabled:true,omniConfigured:true});
  assert.equal(q.canStart,false);assert.equal(q.totalEUR,null);assert.equal(q.apiUSD,.315);
  assert.equal(q.providerReference.outputUSD,.3);assert.equal(q.providerReference.draft,true);
  assert.equal(q.providerReference.provider,'Pruna');assert.equal(q.ownerReview.apiVerified,true);assert.equal(q.ownerReview.apiTransportVerified,true);assert.equal(q.ownerReview.apiSpeechVerified,false);
  assert.equal(q.audioQuote.language,language);assert.equal(i.dialogueText,base.dialogueText);
 }
 assert.equal(longInput({...base,model:'p-video-2',duration:70}).duration,70);assert.throws(()=>longInput({...base,model:'p-video-2',duration:71}),/3–70/);
 const req=new Request('https://kurdai.net/api/long/quote',{method:'POST',body:JSON.stringify({...base,model:'p-video-2'})});
 const res=await handleLong(req,{VIDEO_TEST_EMAIL:'owner@example.com'},{id:'owner',email:'owner@example.com',verified:true});
 assert.equal(res.status,200);const q=await res.json();assert.equal(q.canStart,false);assert.equal(q.providerReference.outputUSD,.075);
});

test('Pruna retail quote requires reviewed flags, native resolution and explicit cost components',()=>{
 const i=longInput({...base,model:'p-video-2',resolution:'720p'});
 assert.throws(()=>longInput({...base,model:'p-video-2',resolution:'704p'}),/supported resolution/);
 const costs={durableStorage:true,prunaEnabled:true,prunaConfigured:true,prunaBillingVerified:true,usdPerEUR:1,mediaEUR:.01,fxPercent:2,vatPercent:25};
 const q=quoteLong(i,costs);assert.equal(q.canStart,true);assert.equal(q.provider,'pruna');assert.equal(q.draft,true);assert.equal(q.apiUSD,.09);assert.equal(q.estimateSeconds,6);assert.equal(q.totalEUR,.1273);
 for(const patch of [{durableStorage:false},{prunaEnabled:false},{prunaConfigured:false},{prunaBillingVerified:false},{usdPerEUR:''},{mediaEUR:''},{vatPercent:101}])assert.equal(quoteLong(i,{...costs,...patch}).canStart,false);
 assert.equal(quoteLong({...i,language:'badini'},costs).canStart,true);assert.match(quoteLong({...i,language:'badini'},costs).limitations.join(' '),/بادینی/);assert.equal(quoteLong({...i,resolution:'704p'},costs).canStart,false);
});

test('long Sorani dialogue cannot be squeezed into a short Pruna clip',()=>{
 assert.throws(()=>longInput({...base,model:'p-video-2',duration:4,dialogueText:'سڵاو هاوڕێیان چۆنن هیوادارم هەمووتان باش و تەندروست بن ئەمڕۆ ڕۆژێکی جوانە'}),/دیالۆگەکە/);
 assert.equal(longInput({...base,model:'p-video-2',duration:4,dialogueText:'سڵاو، بەخێربێن بۆ کورد ئەی.'}).duration,4);
});

test('Pruna USD estimates remain visible without inventing missing EUR costs or allowing generation',()=>{
 for(const duration of [3,4,5,20,21,40,60,70]){
  const input=longInput({...base,model:'p-video-2',resolution:'720p',duration});
  const q=quoteLong(input,{});
  assert.equal(q.apiUSD,Number(((duration+Math.ceil(duration/20))*.015).toFixed(6)));
  assert.equal(q.apiEUR,null);assert.equal(q.totalEUR,null);assert.equal(q.canStart,false);
 }
});

test('planning reserves never become payable costs even with generation flags enabled',()=>{
 for(const [duration,expected] of [[5,.14],[10,.24],[60,1.31]]){
  const input=longInput({...base,model:'p-video-2',resolution:'720p',duration});
  const flags={prunaEnabled:true,prunaConfigured:true,prunaBillingVerified:true,durableStorage:true};
  const q=quoteLong(input,flags);
  assert.equal(q.planningEstimate.totalEUR,expected);
  assert.equal(q.planningEstimate.invoiceVerified,false);
  assert.equal(q.planningEstimate.payable,false);
  assert.equal(q.totalEUR,null);assert.equal(q.canStart,false);
  const verified=quoteLong(input,{...flags,usdPerEUR:1.1,mediaEUR:.01,fxPercent:2,vatPercent:0});
  assert.equal(verified.planningEstimate,undefined);
  assert.equal(verified.canStart,true);
 }
});

test('P-Video 2 accepts a validated PNG/JPEG reference image without enabling paid generation',()=>{
 const png=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0x00]);
 const jpeg=Buffer.from([0xff,0xd8,0xff,0x00]);
 for(const [mime,bytes] of [['image/png',png],['image/jpeg',jpeg]]){
  const image=`data:${mime};base64,${bytes.toString('base64')}`;
  const input=longInput({...base,model:'p-video-2',resolution:'720p',image});
  assert.equal(input.image,image);
  const quote=quoteLong(input,{});
  assert.equal(quote.canStart,false);
  assert.equal(quote.totalEUR,null);
 }
 assert.throws(()=>longInput({...base,model:'p-video-2',resolution:'720p',image:'data:image/png;base64,ZmFrZQ=='}),/content does not match type/);
 assert.throws(()=>longInput({...base,model:'p-video-2',resolution:'720p',image:'data:image/gif;base64,R0lGODlh'}),/PNG\/JPEG/);
});


test('P-Video Draft is the lower-cost 720p Pruna option and stays blocked until explicitly verified',()=>{
 const input=longInput({...base,model:'p-video',resolution:'720p',duration:70});
 const quote=quoteLong(input,{});
 assert.equal(quote.model,'p-video');assert.equal(quote.apiUSD,.37);
 assert.equal(quote.providerReference.outputUSD,.35);
 assert.equal(quote.providerReference.draft,true);
 assert.equal(quote.nativeResolution,'720p');
 assert.equal(quote.canStart,false);
 assert.match(quote.blockedReasons.join(' '),/P-Video Draft/);
 const costs={prunaEnabled:true,prunaConfigured:true,prunaBillingVerified:true,prunaVideoDraftVerified:true,durableStorage:true,usdPerEUR:1.1,mediaEUR:.01,fxPercent:2,vatPercent:0};
 const verified=quoteLong(input,costs);
 assert.equal(verified.canStart,true);assert.equal(verified.apiUSD,.37);
 assert.equal(verified.providerReference.outputUSD,.35);
 assert.throws(()=>longInput({...base,model:'p-video',duration:71}),/3–70/);
});
