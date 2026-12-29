// Public access requires the separately enabled purchased-credit path.
export function paidVideoPublicAccess(env) {
 return env.PUBLIC_VIDEO_ENABLED==='true' && env.PUBLIC_RELEASE_VERIFIED==='true' &&
  env.VIDEO_PURCHASED_CREDITS_ENABLED==='true' && env.STRIPE_MODE==='live';
}
// VIDEO_ADMIN_EMAILS accepts a comma-separated owner allowlist. Keep the
// single-email setting and legacy test-owner fallback for existing deployments.
export function isVideoAdmin(env,user) {
 const configured=typeof env.VIDEO_ADMIN_EMAILS==='string' ? env.VIDEO_ADMIN_EMAILS :
  (env.VIDEO_ADMIN_EMAIL || env.VIDEO_TEST_EMAIL || '');
 const owners=configured.split(',').map(value=>value.trim().toLowerCase()).filter(Boolean);
 return !!user?.verified && typeof user.email==='string' &&
  owners.includes(user.email.trim().toLowerCase());
}
export function canUseVideoWorkflow(env,user) {
 if(!user?.verified)return false;
 const testOwner=typeof env.VIDEO_TEST_EMAIL==='string' && !!env.VIDEO_TEST_EMAIL.trim() &&
  typeof user.email==='string' && user.email.trim().toLowerCase()===env.VIDEO_TEST_EMAIL.trim().toLowerCase();
 return isVideoAdmin(env,user)||testOwner||paidVideoPublicAccess(env);
}
