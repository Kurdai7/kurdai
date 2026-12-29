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
test('only the primary admin email is recognized; recovery email is not an admin',()=>{
 const env={VIDEO_ADMIN_EMAIL:'kingstyle.parturikampaamo@gmail.com',VIDEO_TEST_EMAIL:'ahmad.shahooy@gmail.com'};
 assert.equal(isVideoAdmin(env,{verified:true,email:' KINGSTYLE.PARTURIKAMPAAMO@gmail.com '}),true);
 assert.equal(isVideoAdmin(env,{verified:true,email:'ahmad.shahooy@gmail.com'}),false);
 assert.equal(isVideoAdmin(env,{verified:true,email:'other@example.com'}),false);
 assert.equal(isVideoAdmin(env,{verified:false,email:'kingstyle.parturikampaamo@gmail.com'}),false);
});
test('single admin email and legacy owner fallback remain compatible',()=>{
 const env={VIDEO_ADMIN_EMAIL:'admin@example.com',VIDEO_TEST_EMAIL:'owner@example.com'};
 assert.equal(isVideoAdmin(env,{verified:true,email:' ADMIN@example.com '}),true);
 assert.equal(isVideoAdmin(env,{verified:true,email:'owner@example.com'}),false);
 assert.equal(canUseVideoWorkflow(env,{verified:true,email:'owner@example.com'}),true);
 assert.equal(isVideoAdmin({VIDEO_TEST_EMAIL:'owner@example.com'},{verified:true,email:'owner@example.com'}),true);
 assert.equal(isVideoAdmin(env,{verified:false,email:'admin@example.com'}),false);
});
