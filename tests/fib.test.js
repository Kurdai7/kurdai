import test from 'node:test';
import assert from 'node:assert/strict';
import {handleFib} from '../fib.js';

test('FIB remains unavailable even when deployment flags or callback claims say paid',async()=>{
 const cap=await handleFib(new Request('https://kurdai.net/api/fib/capabilities')).json();
 assert.equal(cap.enabled,false);
 assert.equal(cap.currency,'IQD');
 for(const path of ['checkout','callback']) {
  const response=handleFib(new Request('https://kurdai.net/api/fib/'+path,{method:'POST',
   body:JSON.stringify({id:'forged',status:'PAID',credits:1000000})}),
   {FIB_ENABLED:'true',DB:{prepare(){throw Error('Must not access credits');}}});
  assert.equal(response.status,503);
  assert.equal(response.headers.get('cache-control'),'no-store');
 }
});

import {fastPayCapabilities, handleFastPay} from '../fib.js';

test('FastPay stays disabled until official merchant integration is verified',()=>{
 const pending=fastPayCapabilities({});
 assert.equal(pending.provider,'fastpay');
 assert.equal(pending.currency,'IQD');
 assert.equal(pending.enabled,false);
 assert.equal(pending.creditsGranted,false);
 assert.equal(pending.personalWalletIsMerchantGateway,false);
 assert.ok(pending.blockers.includes('fastpay_merchant_onboarding'));
 const configured=fastPayCapabilities({
  FASTPAY_MERCHANT_APPROVED:'true',
  FASTPAY_STORE_ID:'test-store',
  FASTPAY_STORE_PASSWORD:'test-password',
  FASTPAY_IPN_SECRET:'test-secret'
 });
 assert.equal(configured.enabled,false);
 assert.equal(configured.creditsGranted,false);
 assert.equal(configured.stage,'credentials_configured_pending_sandbox_test');
 assert.ok(configured.blockers.includes('server_side_payment_validation'));
});

test('FastPay capabilities are no-store and every payment attempt fails closed',async()=>{
 const capabilities=handleFastPay(new Request('https://kurdai.net/api/fastpay/capabilities'));
 assert.equal(capabilities.status,200);
 assert.equal(capabilities.headers.get('cache-control'),'no-store');
 const body=await capabilities.json();
 assert.equal(body.enabled,false);
 assert.equal(body.creditsGranted,false);
 for(const path of ['checkout','callback','webhook']) {
  const response=handleFastPay(new Request('https://kurdai.net/api/fastpay/'+path,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({status:'PAID',transactionId:'forged',credits:1000000})
  }),{
   FASTPAY_MERCHANT_APPROVED:'true',
   FASTPAY_STORE_ID:'test-store',
   FASTPAY_STORE_PASSWORD:'test-password',
   FASTPAY_IPN_SECRET:'test-secret',
   DB:{prepare(){throw Error('Must not access credit ledger');}}
  });
  assert.equal(response.status,503);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const result=await response.json();
  assert.equal(result.creditsGranted,false);
 }
});
