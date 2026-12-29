import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPrunaNativeClient,prunaNativeRequest} from '../processor/pruna-native.js';
const input={model:'p-video-2',language:'sorani',duration:5,resolution:'720p',aspectRatio:'16:9',prompt:'A cartoon father waves.',dialogueText:'سڵاو',identity:'Kurdish clothes'};
test('Pruna requests native audio and preserves separate dialect dialogue without audio input',()=>{
 for(const language of ['sorani','badini']){
  const b=prunaNativeRequest({...input,language}).input;
  assert.equal(b.save_audio,true);assert.equal(b.draft,true);assert.equal(b.resolution,'720p');assert.equal(b.disable_safety_filter,false);
  assert.equal(b.audio,undefined);assert.ok(b.prompt.includes(input.dialogueText));assert.match(b.prompt,language==='sorani'?/Sorani Kurdish/:/Badini Kurdish/);
 }
 assert.throws(()=>prunaNativeRequest({...input,mode:'extension'}),/completed source/);assert.throws(()=>prunaNativeRequest({...input,duration:70}),/20 seconds/);
});
test('Pruna persists task identity, polls and downloads without sending keys to sibling output hosts',async t=>{
 const root=await mkdtemp(join(tmpdir(),'pruna-transport-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const calls=[];const client=createPrunaNativeClient({apiKey:'private',enabled:true},async(url,o)=>{
  calls.push({url,o});
  if(o.method==='POST')return Response.json({id:'task-1'});
  if(url.includes('/status/'))return Response.json({status:'succeeded',generation_url:'https://media.pruna.ai/test.mp4'});
  return new Response('video');
 });
 const task=await client.submit(input),result=await client.poll(task);await client.download(result.url,join(root,'video.mp4'));
 assert.equal(await readFile(join(root,'video.mp4'),'utf8'),'video');assert.equal(calls.filter(c=>c.o.method==='POST').length,1);
 assert.equal(calls[0].o.headers.apikey,'private');assert.equal(calls[0].o.headers.Model,'p-video-2');assert.equal(calls[2].o.headers.apikey,undefined);
 const count=calls.length;await assert.rejects(client.download('https://attacker.example/x',join(root,'bad')),/Untrusted/);assert.equal(calls.length,count);
 await assert.rejects(client.poll({...task,id:'../other'}),/Invalid saved/);
});
test('Pruna disabled requests, uncertain requests and rejected authentication never retry',async()=>{
 let calls=0;
 await assert.rejects(createPrunaNativeClient({apiKey:'private'},async()=>{calls++;}).submit(input),/disabled/);assert.equal(calls,0);
 const client=createPrunaNativeClient({enabled:true,apiKey:'private'},async()=>{calls++;throw new Error('private');});
 await assert.rejects(client.submit(input),e=>/uncertain/.test(e.message)&&!e.message.includes('private'));assert.equal(calls,1);
 const rejected=createPrunaNativeClient({enabled:true,apiKey:'private'},async()=>{calls++;return new Response('private',{status:401});});
 await assert.rejects(rejected.submit(input),/HTTP 401/);assert.equal(calls,2);
});

test('Pruna initial frame upload precedes one paid generation and validates file destinations',async()=>{
 const seen=[];const png='data:image/png;base64,iVBORw0KGgo=';
 const client=createPrunaNativeClient({enabled:true,apiKey:'private'},async(url,options)=>{seen.push({url,options});if(url.endsWith('/files'))return Response.json({urls:{get:'https://api.pruna.ai/v1/files/frame1'}});return Response.json({id:'task-with-image'});});
 await client.submit({...input,image:png});assert.equal(seen.length,2);assert.ok(seen[0].options.body instanceof FormData);const body=JSON.parse(seen[1].options.body);assert.equal(body.input.image,'https://api.pruna.ai/v1/files/frame1');assert.equal(body.input.save_audio,true);
 const bad=createPrunaNativeClient({enabled:true,apiKey:'private'},async()=>Response.json({urls:{get:'https://attacker.example/file'}}));await assert.rejects(bad.submit({...input,image:png}),/Untrusted/);
});


test('P-Video Draft uses the official p-video model header and native audio settings',async()=>{
 const draft={...input,model:'p-video',resolution:'720p',duration:20};
 const body=prunaNativeRequest(draft).input;
 assert.equal(body.resolution,'720p');assert.equal(body.draft,true);assert.equal(body.save_audio,true);
 let submitted;
 const client=createPrunaNativeClient({apiKey:'private',enabled:true},async(url,options)=>{
  submitted={url,options};return Response.json({id:'draft-task'});
 });
 const task=await client.submit(draft);
 assert.equal(task.model,'p-video');assert.equal(submitted.options.headers.Model,'p-video');
});

test('Pruna Reference accepts one to nine valid images, and rejects invalid count, duration and MIME',async()=>{
 const {validateNativeCandidate,quoteNativeCandidate}=await import('../native-candidate-cost.js');
 const png='data:image/png;base64,iVBORw0KGgo=';
 const base={model:'p-video-2-pro-reference',language:'sorani',duration:5,resolution:'480p',aspectRatio:'16:9',prompt:'A Kurdish animated father waves.',dialogueText:'سڵاو',identity:'Traditional Kurdish clothing',referenceImages:[png]};
 assert.equal(validateNativeCandidate(base).referenceImages.length,1);
 assert.equal(validateNativeCandidate({...base,referenceImages:Array(9).fill(png)}).referenceImages.length,9);
 assert.throws(()=>validateNativeCandidate({...base,referenceImages:Array(10).fill(png)}),/1–9/);
 assert.throws(()=>validateNativeCandidate({...base,duration:4}),/5–15/);
 assert.throws(()=>validateNativeCandidate({...base,duration:16}),/5–15/);
 assert.throws(()=>validateNativeCandidate({...base,referenceImages:['data:image/gif;base64,R0lGODlh']}),/PNG\/JPEG/);
 const quote=quoteNativeCandidate(validateNativeCandidate({...base,referenceImages:Array(9).fill(png)}),{});
 assert.equal(quote.referenceImageCount,9);assert.equal(quote.apiUSD,.12);assert.equal(quote.canStart,false);
 const verified=quoteNativeCandidate(validateNativeCandidate({...base,referenceImages:Array(9).fill(png)}),{
  prunaEnabled:true,prunaConfigured:true,prunaReferenceVerified:true,prunaBillingVerified:true,
  durableStorage:true,usdPerEUR:1,mediaEUR:.01,fxPercent:2,vatPercent:0
 });
 assert.equal(verified.canStart,true);assert.equal(verified.apiUSD,.12);assert.equal(verified.referenceImageUSD,.045);
});
test('Pruna Reference uploads each image and submits a URI array before exactly one generation call',async()=>{
 const {createPrunaNativeClient}=await import('../processor/pruna-native.js');
 const png='data:image/png;base64,iVBORw0KGgo=';
 const input={model:'p-video-2-pro-reference',language:'sorani',duration:5,resolution:'480p',aspectRatio:'16:9',prompt:'A Kurdish animated father waves.',dialogueText:'سڵاو',identity:'Traditional Kurdish clothing',referenceImages:Array(9).fill(png),mode:'cost'};
 const seen=[];
 const client=createPrunaNativeClient({apiKey:'private',enabled:true},async(url,options)=>{
  seen.push({url,options});
  if(url.endsWith('/files'))return Response.json({urls:{get:'https://api.pruna.ai/v1/files/file'+seen.length}});
  return Response.json({id:'reference-task'});
 });
 const task=await client.submit(input);
 assert.equal(task.id,'reference-task');
 assert.equal(seen.filter(x=>x.url.endsWith('/files')).length,9);
 assert.equal(seen.filter(x=>x.url.endsWith('/predictions')).length,1);
 const request=JSON.parse(seen.at(-1).options.body);
 assert.equal(request.input.image.length,9);assert.equal(request.input.resolution,'480p');assert.equal(request.input.mode,'cost');
 assert.deepEqual(Object.keys(request.input).sort(),['aspect_ratio','duration','image','mode','prompt','resolution'].sort());
 assert.equal(request.input.fps,undefined);assert.equal(request.input.save_audio,undefined);assert.equal(request.input.prompt_upsampling,undefined);
 const speed=prunaNativeRequest({...input,mode:'speed'}).input;
 assert.equal(speed.mode,'speed');assert.deepEqual(Object.keys(speed).sort(),Object.keys(request.input).sort());
});
