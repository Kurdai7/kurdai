// Runway Dev Kling 4.5 transport. Kept fail-closed until billing, account,
// durable reservations, and an owner-approved test budget are configured.
const API = 'https://api.dev.runwayml.com/v1';
const VERSION = '2024-11-06';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function runwayKlingRequest(input) {
  if (input?.model !== 'kling-4.5-runway') throw new Error('Unknown Runway model.');
  if (input.mode && input.mode !== 'new') throw new Error('Runway extension is not integrated.');
  if (input.image || input.referenceImages?.length) throw new Error('Runway image references are not integrated.');
  if (!Number.isInteger(input.duration) || input.duration < 4 || input.duration > 45)
    throw new Error('Choose 4–45 whole seconds.');
  if (!['1080p'].includes(input.resolution)) throw new Error('Kling 4.5 direct output requires 1080p.');
  if (!['16:9','9:16'].includes(input.aspectRatio)) throw new Error('Choose 16:9 or 9:16.');
  if (!['sorani','badini'].includes(input.language)) throw new Error('Choose Sorani or Badini.');
  const scene = String(input.prompt || '').trim();
  const dialogue = String(input.dialogueText || '').trim();
  if (!scene || !dialogue) throw new Error('A scene and exact spoken dialogue are required.');
  const dialect = input.language === 'sorani'
    ? 'Speak only Sorani Kurdish (Central Kurdish, ckb). Read the supplied dialogue exactly.'
    : 'Speak only Badini Kurdish (Behdini). Read the supplied dialogue exactly.';
  const prompt = [
    'Create one uninterrupted continuous animated shot as a single video, not a montage.',
    'One camera take from beginning to end. No cuts, transitions, shot changes, scene changes, time jumps, black frames, resets, repeated actions, split screens, or title cards.',
    'Clearly stylized high-quality 3D cartoon animation; no live-action people.',
    'Maintain consistent character identity, face, clothing, proportions, lighting, location, and camera movement throughout.',
    scene,
    String(input.identity || '').trim(),
    dialect,
    'Speak this dialogue verbatim, without translation, paraphrase, additions, or other speech:',
    dialogue,
    'Native synchronized audio. No subtitles or background music.'
  ].filter(Boolean).join('\n');
  if (prompt.length > 22000) throw new Error('Prompt exceeds the Kling 4.5 non-English character limit.');
  return {
    model: 'kling_4_5',
    promptText: prompt,
    ratio: input.aspectRatio === '16:9' ? '1920:1080' : '1080:1920',
    duration: input.duration
  };
}

export function parseRunwayTask(data) {
  if (!data || !UUID.test(data.id || '')) throw new Error('Invalid Runway task ID.');
  if (['PENDING','THROTTLED','RUNNING'].includes(data.status))
    return { id: data.id, status: data.status };
  if (data.status === 'FAILED' || data.status === 'CANCELED')
    throw new Error('Runway generation failed or was canceled; no automatic retry.');
  if (data.status !== 'SUCCEEDED') throw new Error('Unknown Runway task state; inspect before retrying.');
  if (!Array.isArray(data.output) || data.output.length !== 1)
    throw new Error('Expected exactly one Runway video output.');
  let url;
  try { url = new URL(data.output[0]); } catch { throw new Error('Invalid Runway output URL.'); }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash ||
      !(host.endsWith('.cloudfront.net') || host.endsWith('.runwayml.com')))
    throw new Error('Untrusted Runway output host.');
  return { id: data.id, status: 'completed', url: url.href, speechVerified: false,
    providerCredits: Number.isFinite(data?.estimatedCost?.credits) ? data.estimatedCost.credits : null };
}

export function createRunwayKlingClient(config = {}, fetcher = fetch) {
  async function call(path, options = {}) {
    if (!config.apiKey?.trim()) throw new Error('Runway API key is not configured.');
    let response;
    try {
      response = await fetcher(`${API}${path}`, {
        ...options, redirect: 'error', signal: AbortSignal.timeout(60000),
        headers: { Authorization: `Bearer ${config.apiKey.trim()}`,
          'X-Runway-Version': VERSION, 'Content-Type': 'application/json' }
      });
    } catch { throw new Error('Runway request uncertain; no automatic retry.'); }
    if (!response.ok) { await response.body?.cancel(); throw new Error(`Runway HTTP ${response.status}; inspect task before retrying.`); }
    return response.json();
  }
  return {
    async submit(input) {
      if (config.enabled !== true) throw new Error('Runway generation is disabled; no paid request sent.');
      const body = runwayKlingRequest(input);
      const result = await call('/text_to_video', { method: 'POST', body: JSON.stringify(body) });
      if (!UUID.test(result?.id || '')) throw new Error('Missing Runway task ID; do not resubmit.');
      return { model: input.model, id: result.id };
    },
    async poll(task) {
      if (task?.model !== 'kling-4.5-runway' || !UUID.test(task.id || ''))
        throw new Error('Invalid saved Runway task.');
      const result = await call(`/tasks/${encodeURIComponent(task.id)}`);
      return parseRunwayTask(result);
    }
  };
}
