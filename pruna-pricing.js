// Official Draft rates: P-Video $0.005/s (reviewed 2026-12-01); P-Video 2 $0.015/s (reviewed 2026-10-21).
// Sources: https://docs.api.pruna.ai/guides/models/p-video and /guides/models/p-video-2. Provider invoices win.
export const PRUNA_DRAFT_USD_PER_SECOND=0.015;
export const PRUNA_VIDEO_DRAFT_USD_PER_SECOND=0.005;
export const PRUNA_PRICE_REVIEWED='2026-10-21';
export const PRUNA_VIDEO_PRICE_REVIEWED='2026-12-01';
export function prunaOutputCost(seconds,model='p-video-2') {
 if(!Number.isFinite(seconds)||seconds<=0)throw new Error('Invalid output duration.');
 const rate=model==='p-video'?PRUNA_VIDEO_DRAFT_USD_PER_SECOND:model==='p-video-2'?PRUNA_DRAFT_USD_PER_SECOND:null;
 if(rate===null)throw new Error('Unknown Pruna pricing model.');
 return Number((seconds*rate).toFixed(6));
}
export function recordPrunaUsage(job,taskId,seconds,model=job.input?.model||'p-video-2') {
 if(typeof taskId!=='string'||!taskId)throw new Error('Missing provider task.');
 const usage=job.providerUsage || (job.providerUsage={});
 const tasks=usage.prunaTasks || (usage.prunaTasks=[]);
 if(tasks.some(t=>t.taskId===taskId))return;
 tasks.push({taskId,measuredOutputSeconds:seconds,
  // The provider's whole-second rounding rule is not an invoice; retain both.
  conservativeBilledSeconds:Math.ceil(seconds),
  model,listPriceUSD:prunaOutputCost(Math.ceil(seconds),model),invoiceVerified:false});
 usage.prunaOutputUSD=Number(tasks.reduce((sum,t)=>sum+t.listPriceUSD,0).toFixed(6));
 usage.currency='USD';usage.priceReviewed=model==='p-video'?PRUNA_VIDEO_PRICE_REVIEWED:PRUNA_PRICE_REVIEWED;
 usage.basis='Measured media duration, rounded up at published model-specific Draft rate; invoice reconciliation pending.';
}
