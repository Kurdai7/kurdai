import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runwayKlingRequest,parseRunwayTask,createRunwayKlingClient} from '../processor/runway-kling.js';
const input={model:'kling-4.5-runway',mode:'new',prompt:'A Kurdish father walks through a snowy village.',dialogueText:'باوک: سڵاو مێریەم.',language:'sorani',duration:45,resolution:'1080p',aspectRatio:'16:9'};
const id='17f20503-6c24-4c16-946b-35dbbce2af2f';
test('Kling 4.5 sends one prompt and one duration in one request',()=>{
 const request=runwayKlingRequest(input);
 assert.equal(request.model,'kling_4_5');assert.equal(request.duration,45);assert.equal(request.ratio,'1920:1080');
 assert.match(request.promptText,/one uninterrupted continuous animated shot/i);
 assert.match(request.promptText,/Speak only Sorani Kurdish/);
 assert.ok(request.promptText.includes(input.dialogueText));
 assert.throws(()=>runwayKlingRequest({...input,duration:46}),/4–45/);
 assert.throws(()=>runwayKlingRequest({...input,duration:3}),/4–45/);
 assert.throws(()=>runwayKlingRequest({...input,image:'data:image/png;base64,abc'}),/references/);
});
test('Runway task parser accepts exactly one trusted MP4 output',()=>{
 assert.equal(parseRunwayTask({id,status:'RUNNING'}).status,'RUNNING');
 assert.equal(parseRunwayTask({id,status:'SUCCEEDED',output:['https://cdn.cloudfront.net/video.mp4']}).status,'completed');
 assert.throws(()=>parseRunwayTask({id,status:'SUCCEEDED',output:['https://cdn.cloudfront.net/a.mp4','https://cdn.cloudfront.net/b.mp4']}),/exactly one/);
 assert.throws(()=>parseRunwayTask({id,status:'SUCCEEDED',output:['https://evil.example/video.mp4']}),/Untrusted/);
});
test('disabled and invalid Runway submissions make no network calls',async()=>{
 let calls=0;const fetcher=async()=>{calls++;return new Response('{}');};
 await assert.rejects(createRunwayKlingClient({apiKey:'key_test'},fetcher).submit(input),/disabled/);
 await assert.rejects(createRunwayKlingClient({enabled:true,apiKey:'key_test'},fetcher).submit({...input,duration:70}),/4–45/);
 assert.equal(calls,0);
});
test('Runway transport submits once and polls the saved task without resubmission',async()=>{
 const calls=[];const fetcher=async(url,options)=>{calls.push({url,method:options.method||'GET'});
  return new Response(JSON.stringify(options.method==='POST'?{id}:{id,status:'SUCCEEDED',output:['https://cdn.cloudfront.net/video.mp4']}));
 };
 const client=createRunwayKlingClient({enabled:true,apiKey:'key_test'},fetcher);
 const task=await client.submit(input);const result=await client.poll(task);
 assert.equal(result.status,'completed');assert.equal(result.speechVerified,false);
 assert.equal(calls.filter(c=>c.method==='POST').length,1);assert.equal(calls.length,2);
});
