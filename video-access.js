// Public access requires the separately enabled purchased-credit path.
export function paidVideoPublicAccess(env) {
 return env.PUBLIC_VIDEO_ENABLED==='true' && env.PUBLIC_RELEASE_VERIFIED==='true' &&
  env.VIDEO_PURCHASED_CREDITS_ENABLED==='true' && env.STRIPE_MODE==='live';
}
// Prefer the dedicated admin secret. For deployments created before the
// dedicated setting existed, retain the previous server-side owner setting
// as a fallback until VIDEO_ADMIN_EMAIL is configured.
export function isVideoAdmin(env,user) {
 const email=env.VIDEO_ADMIN_EMAIL || env.VIDEO_TEST_EMAIL;
 return !!user?.verified && typeof email==='string' && !!email.trim() &&
  typeof user.email==='string' && user.email.trim().toLowerCase()===email.trim().toLowerCase();
}
export function canUseVideoWorkflow(env,user) {
 if(!user?.verified)return false;
 // The legacy test email may use the customer workflow; admin fallback above
 // applies only when no dedicated VIDEO_ADMIN_EMAIL is configured.
 const testOwner=typeof env.VIDEO_TEST_EMAIL==='string' && !!env.VIDEO_TEST_EMAIL.trim() &&
  typeof user.email==='string' && user.email.trim().toLowerCase()===env.VIDEO_TEST_EMAIL.trim().toLowerCase();
 return isVideoAdmin(env,user)||testOwner||paidVideoPublicAccess(env);
}
