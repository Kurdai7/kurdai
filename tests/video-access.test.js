import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canUseVideoWorkflow,isVideoAdmin} from '../video-access.js';
const live={PUBLIC_VIDEO_ENABLED:'true',PUBLIC_RELEASE_VERIFIED:'true',VIDEO_PURCHASED_CREDITS_ENABLED:'true',STRIPE_MODE:'live'};
test('public workflow requires verified users and all live credit gates; owner access is preserved',()=>{
 assert.equal(canUseVideoWorkflow(live,{verified:true,email:'user@example.com'}),true);
 for(const patch of [{PUBLIC_VIDEO_ENABLED:'false'},{PUBLIC_RELEASE_VERIFIED:'false'},{VIDEO_PURCHASED_CREDITS_ENABLED:'false'},{STRIPE_MODE:'test'}])assert.equal(canUseVideoWorkflow({...live,...patch},{verified:true,email:'user@example.com'}),false);
 assert.equal(canUseVideoWorkflow(live,{verified:false}),false);assert.equal(canUseVideoWorkflow(live,null),false);
 assert.equal(canUseVideoWorkflow({VIDEO_TEST_EMAIL:'owner@example.com'},{verified:true,email:' Owner@example.com '}),true);
});
test('multiple configured admin emails are recognized and require verified accounts',()=>{
 const env={VIDEO_ADMIN_EMAILS:'kingstyle.parturikampaamo@gmail.com, ahmad.shahooy@gmail.com',VIDEO_TEST_EMAIL:'legacy@example.com'};
 assert.equal(isVideoAdmin(env,{verified:true,email:' KINGSTYLE.PARTURIKAMPAAMO@gmail.com '}),true);
 assert.equal(isVideoAdmin(env,{verified:true,email:'ahmad.shahooy@gmail.com'}),true);
 assert.equal(isVideoAdmin(env,{verified:true,email:'other@example.com'}),false);
 assert.equal(isVideoAdmin(env,{verified:false,email:'ahmad.shahooy@gmail.com'}),false);
 assert.equal(isVideoAdmin({VIDEO_ADMIN_EMAILS:'one@example.com,two@example.com'},{verified:true,email:'two@example.com'}),true);
});
test('single admin email and legacy owner fallback remain compatible',()=>{
 const env={VIDEO_ADMIN_EMAIL:'admin@example.com',VIDEO_TEST_EMAIL:'owner@example.com'};
 assert.equal(isVideoAdmin(env,{verified:true,email:' ADMIN@example.com '}),true);
 assert.equal(isVideoAdmin(env,{verified:true,email:'owner@example.com'}),false);
 assert.equal(canUseVideoWorkflow(env,{verified:true,email:'owner@example.com'}),true);
 assert.equal(isVideoAdmin({VIDEO_TEST_EMAIL:'owner@example.com'},{verified:true,email:'owner@example.com'}),true);
 assert.equal(isVideoAdmin(env,{verified:false,email:'admin@example.com'}),false);
});
