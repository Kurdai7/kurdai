// Preparation only. No bank calls, payment creation or credit writes are enabled.
// Keep this boundary closed until the bank approves the merchant integration.
export function fibCapabilities() {
  return {provider:'fib',currency:'IQD',enabled:false,stage:'preparation',
    checkoutImplemented:false,fulfillmentImplemented:false,
    blockers:['merchant_approval','bank_credentials','approved_iqd_catalogue','sandbox_end_to_end_verification'],
    creditsGranted:false};
}

export function handleFib(request) {
  const url=new URL(request.url);
  const headers={'Cache-Control':'no-store'};
  if(url.pathname==='/api/fib/capabilities' && request.method==='GET')
    return Response.json(fibCapabilities(),{headers});
  // A callback's id/status is not payment evidence. Never acknowledge fulfillment
  // or touch the shared credit ledger from an unverified bank callback.
  return Response.json({error:'FIB payments are not available yet. No payment or credits were created.'},
    {status:503,headers});
}


// FastPay personal wallets are not merchant gateway credentials. Keep this
// provider closed until FastPay onboards KurdAI as a merchant and supplies
// official server credentials, validation API and IPN configuration.
export function fastPayCapabilities(env = {}) {
  const merchantReady = env.FASTPAY_MERCHANT_APPROVED === 'true' &&
    !!env.FASTPAY_STORE_ID && !!env.FASTPAY_STORE_PASSWORD &&
    !!env.FASTPAY_IPN_SECRET;
  return {
    provider: 'fastpay',
    currency: 'IQD',
    enabled: false,
    stage: merchantReady ? 'credentials_configured_pending_sandbox_test' : 'merchant_onboarding_required',
    checkoutImplemented: false,
    fulfillmentImplemented: false,
    personalWalletIsMerchantGateway: false,
    creditsGranted: false,
    blockers: merchantReady
      ? ['server_side_payment_validation', 'ipn_signature_verification', 'sandbox_end_to_end_verification']
      : ['fastpay_merchant_onboarding', 'merchant_credentials', 'payment_validation_api', 'ipn_configuration']
  };
}

export function handleFastPay(request, env = {}) {
  const url = new URL(request.url);
  const headers = { 'Cache-Control': 'no-store' };
  if (url.pathname === '/api/fastpay/capabilities' && request.method === 'GET') {
    return Response.json(fastPayCapabilities(env), { headers });
  }
  // Never accept a client redirect, screenshot, transaction ID or unsigned
  // callback as evidence of payment. No credit ledger writes in this stage.
  return Response.json({
    error: 'FastPay checkout is not enabled. Merchant onboarding and verified payment callbacks are required.',
    provider: 'fastpay',
    creditsGranted: false
  }, { status: 503, headers });
}
