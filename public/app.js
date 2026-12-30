const $ = id => document.getElementById(id);
const tokenKey = 'kurdai_session_token';
const requestKey = 'kurdai_pending_request';
let selectedStyle = '3D Animation';
let jobs = [];
let currentJob = null;
let outputURL = null;
let firstFrame = null;
let busy = false;
let epoch = 0;
let previewURLs = [];
let generationAllowed=false;
let adminAllowed=false;
const token = () => localStorage.getItem(tokenKey);
const ku = (sorani, english) => document.documentElement.lang === 'en' ? english : sorani;
function updateDialogueSupport() {
  const language = $('language').value;
  $('dialogueSupport').textContent = language === 'none' ? ku('بێ دیالۆگ داوا دەکرێت؛ TTS ـی جیاواز بەکار نایەت.', 'No dialogue is requested; no separate TTS is used.') :
    ku(`${language === 'badini' ? 'بادینی' : 'سۆرانی'} بە جیاوازی داوا دەکرێت؛ دەنگ و شێوەزار هێشتا بە ڤیدیۆی واقعی تاقی نەکراونەتەوە. دەنگ لە نرخی Veo دایە؛ TTS ـی جیاواز چالاک نییە.`,
      `${language === 'badini' ? 'Badini' : 'Sorani'} is requested separately. Actual speech and dialect accuracy are unverified. Native audio is included in Veo pricing; separate TTS is disabled.`);
}
$('language').addEventListener('change', updateDialogueSupport);
$('recommendSorani').addEventListener('click', () => {
  if (busy) return;
  if ($('longPanel').hidden) {
    $('dialectRecommendation').textContent=ku('بۆ Omni پێویستە ئەکاونتەکەت دەستگەیشتنی دروستکردنی ڤیدیۆی هەبێت. هیچ داواکارییەک نەنێردراوە.', 'Omni requires an account with video generation access. No request was sent.');
    return;
  }
  if ($('longMode').value==='extension') {
    $('dialectRecommendation').textContent=ku('لە Extension زمان و مۆدێلی ڤیدیۆی پێشوو دەپارێزرێن؛ بۆ سۆرانی ڤیدیۆی نوێ هەڵبژێرە.', 'Extension preserves the source dialect and model. Choose New Video for a new Sorani video.');
    return;
  }
  $('longModel').value='gemini-omni-1.2-flash';
  $('longModel').dispatchEvent(new Event('change'));
  $('longLanguage').value='sorani';$('longLanguage').dispatchEvent(new Event('input'));
  $('dialectRecommendation').textContent=ku('Omni بۆ سۆرانی هەڵبژێردرا. هیچ داواکارییەکی دروستکردن نەنێردراوە.', 'Omni selected for Sorani. No generation request was sent.');
  $('longModel').focus();
});
$('recommendBadini').addEventListener('click', () => {
  if (busy) return;
  if ($('videoMode').value==='extend' || $('referenceImages').files.length) {
    $('dialectRecommendation').textContent=ku('Veo Lite پشتگیری Reference Images یان Extension ناکات. وێنەکانت پارێزراون؛ ڤیدیۆی نوێ یان وێنەی سەرەتا هەڵبژێرە.', 'Veo Lite does not support reference images or extension. Your files are preserved; choose a new video or a first-frame image.');
    return;
  }
  $('model').value='veo-3.1-lite-generate-preview';$('language').value='badini';
  $('model').dispatchEvent(new Event('change'));$('language').dispatchEvent(new Event('input'));
  $('dialectRecommendation').textContent=ku('Veo 3.1 Lite بۆ بادینی هەڵبژێردرا. پشتگیری API هێشتا تاقی نەکراوەتەوە؛ هیچ داواکارییەک نەنێردراوە.', 'Veo 3.1 Lite selected for Badini. API speech remains unverified; no request was sent.');
  $('model').focus();
});

const errors = new Map([
  ['Too many attempts. Try again later.', 'هەوڵدانەوەکان زۆرن؛ دوای ١٥ خولەک دووبارە هەوڵ بدەرەوە.'],
  ['Email or password is incorrect.', 'ئیمەیڵ یان وشەی نهێنی هەڵەیە.'],
  ['Verify your email before logging in.', 'پێش چوونەژوورەوە ئیمەیڵەکەت پشتڕاست بکەرەوە.'],
  ['Registration is not available yet. Email verification is not configured.', 'تۆمارکردن هێشتا بەردەست نییە؛ خزمەتگوزاری پشتڕاستکردنەوەی ئیمەیڵ ڕێکنەخراوە.'],
  ['Veo Lite supports text and first-frame images, but not reference images or native extension.', 'Veo Lite تەنها دەق و وێنەی سەرەتا وەردەگرێت؛ بۆ Reference Images یان Extension مۆدێلی Fast یان Standard هەڵبژێرە.'],
  ['A current matching API cost quote and explicit approval are required. No paid request was sent.', 'نرخنامەی نوێ و ڕەزامەندی بۆ هەمان داواکاری پێویستە؛ هیچ داواکارییەکی پارەدار نەنێردراوە.'],
  ['Please log in.', 'تکایە سەرەتا بچۆ ژوورەوە.'],
  ['Verify your email first.', 'سەرەتا ئیمەیڵەکەت پشتڕاست بکەرەوە.'],
  ['Video generation is not configured or enabled.', 'بەشی ڤیدیۆ هێشتا لەلایەن بەڕێوەبەرەوە چالاک نەکراوە.'],
  ['Generation is currently available only to the configured test account.', 'ئێستا دروستکردنی ڤیدیۆ تەنها بۆ ئەکاونتی تاقیکردنەوەی ڕێکخراوە.'],
  ['Google quota or billing limit reached. Check the Google project quota and billing.', 'سنووری بەکارهێنان یان پارەدانی Google گەیشتووەتە کۆتایی؛ پڕۆژەی Google پێویستی بە پشکنین هەیە.'],
  ['Google API access was denied. Check the configured project access and billing.', 'Google ڕێگەی نەدا؛ دەستگەیشتن و پارەدانی پڕۆژەکە پێویستی بە پشکنین هەیە.'],
  ['Google safety or audio processing blocked this video. Review the prompt.', 'Google دروستکردنی ڤیدیۆکەی ڕاگرتووە؛ ناوەڕۆک یان دەنگی پرۆمپتەکە بپشکنە.']
]);
const readable = message => document.documentElement.lang === 'en' ? message : errors.get(message) || message;
function message(id, text, error = false) {
  const node = $(id); node.textContent = readable(text); node.classList.add('show');
  node.style.background = error ? '#fff0ef' : '#edf7ef'; node.style.color = error ? '#842b22' : '#20583a';
}
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token()) headers.Authorization = `Bearer ${token()}`;
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok && response.status === 403 && !data.error) data.error = ku('دەستگەیشتن بە وێبسایت ڕەت کرایەوە (403)؛ ئەمە وەڵامی Google بۆ دروستکردنی ڤیدیۆ نییە.', 'Website access was denied (403); this is not a Google video-generation response.');
  const accountErrors = {
    ACCOUNT_ALREADY_EXISTS: ku('بەم ئیمەیڵە ئەکاونت هەیە؛ «چوونەژوورەوە» هەڵبژێرە.', 'An account already exists for this email. Sign in instead.'),
    REGISTRATION_EMAIL_FAILED: ku('ئیمەیڵی پشتڕاستکردنەوە نەنێردرا. پێویستە بەڕێوەبەری ماڵپەڕ پەیوەندی ئیمەیڵ چاک بکات.', 'Verification email could not be sent. The site operator must fix email delivery.'),
    REGISTRATION_DATABASE_FAILED: ku('پاشەکەوتکردنی ئەکاونت سەرکەوتوو نەبوو. پێویستە بەڕێوەبەری ماڵپەڕ داتابەیس چاک بکات.', 'Account storage is unavailable. The site operator must fix the database.')
  };
  if (!response.ok) throw Object.assign(new Error(accountErrors[data.code] || data.error || ku('پەیوەندی سەرکەوتوو نەبوو.', 'Request failed.')), { status: response.status, jobId: data.jobId });
  return data;
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function clearOutput() {
  $('resultVideo').pause(); $('resultVideo').removeAttribute('src'); $('resultVideo').load();
  if (outputURL) URL.revokeObjectURL(outputURL);
  outputURL = null; currentJob = null;
  for (const id of ['resultVideo', 'downloadVideo', 'extendResult']) $(id).hidden = true;
  document.querySelector('.preview-screen').hidden = false;
}
function setBusy(value) { busy = value; $('generate').disabled = value || !generationAllowed || $('model').value==='p-video-2'; $('nativeQuote').disabled = value || !generationAllowed || $('model').value==='p-video-2'; }
function stateLabel(job) {
  return ({ ready: ku('ئامادەیە', 'Ready'), running: ku('دروست دەکرێت', 'Generating'),
    submitting: ku('دەنیردرێت', 'Submitting'), failed: ku('سەرکەوتوو نەبوو', 'Failed'),
    uncertain: ku('پێویستی بە پشکنینە', 'Needs review') })[job.status] || job.status;
}
async function refreshJobs() {
  if (!token()) return;
  const expected = token();
  const data = await api('/api/video-jobs');
  if (token() !== expected) return;
  jobs = data.jobs;
  const selectedSource = $('sourceJob').value;
  const selectedHistory = $('jobHistory').value;
  $('sourceJob').replaceChildren(new Option(ku('ڤیدیۆیەکی ئامادە هەڵبژێرە', 'Choose a ready video'), ''));
  $('jobHistory').replaceChildren(new Option(ku('داواکارییەک هەڵبژێرە', 'Choose a video request'), ''));
  for (const job of jobs) {
    const label = `${new Date(job.createdAt).toLocaleString()} · ${job.duration}s · ${job.aspectRatio} · ${stateLabel(job)}`;
    $('jobHistory').add(new Option(label, job.id));
    if (job.canExtend) $('sourceJob').add(new Option(label, job.id));
  }
  $('sourceJob').value = selectedSource; $('jobHistory').value = selectedHistory;
  const active = jobs.find(job => ['running', 'submitting', 'uncertain'].includes(job.status));
  $('resumeJob').hidden = !active;
  $('resumeJob').dataset.job = active?.id || '';
  $('generate').disabled = busy || !!active || !generationAllowed || $('model').value==='p-video-2';
  updateControls();
}
async function refreshAccount() {
  document.dispatchEvent(new Event('kurdai-account-change'));
  generationAllowed=false;adminAllowed=false;setBusy(busy);$('longPanel').hidden=true;if($('adminNav'))$('adminNav').hidden=true;
  
  $('logoutBtn').hidden = !token();
  if (!token()) { if($('adminNav'))$('adminNav').hidden=true; $('creditStatus').textContent = ku('تکایە بچۆ ژوورەوە.', 'Please log in.'); return; }
  const expected = token();
  try {
    const data = await api('/api/me');
    if (token() !== expected) return;
    $('creditStatus').textContent = ku(`ئەکاونت: ${data.email} · کرێدیتی ئەمڕۆ: ${data.dailyCredits} (بۆ پارەدانی Google نییە)`, `Account: ${data.email} · Daily credits: ${data.dailyCredits} (not Google billing)`);
    const capability = await api('/api/video-capabilities');
    if (token() !== expected) return;
    generationAllowed=capability.configured===true && capability.accountAllowed===true && capability.accountVerified!==false;
    adminAllowed=capability.isAdmin===true;
    if($('adminNav'))$('adminNav').hidden=!adminAllowed;
    // Keep the long-video studio and its safe technical checks visible to admins after account capabilities load.
    $('longPanel').hidden=!adminAllowed;
    setBusy(busy);
    if (!capability.configured && !capability.longWorkflowAllowed) message('toast', ku('بەشی ڤیدیۆ هێشتا ڕێکنەخراوە. هیچ داواکارییەکی بە پارە نەنێردراوە.', 'Video generation is not configured. No paid request was sent.') + (capability.missingConfiguration?.length ? ` (${capability.missingConfiguration.join(', ')})` : ''), true);
    else if (!capability.accountVerified && capability.accountVerified !== undefined) message('toast', 'Verify your email first.', true);
    else if (!capability.accountAllowed && !capability.longWorkflowAllowed) message('toast', 'Generation is currently available only to the configured test account.', true);
    await refreshJobs();
  } catch (error) {
    generationAllowed=false;adminAllowed=false;setBusy(busy);$('longPanel').hidden=true;if($('adminNav'))$('adminNav').hidden=true;
    
    if(error.status===401){localStorage.removeItem(tokenKey);$('logoutBtn').hidden=true;}
    message('accountMessage', error.message, true);
  }
}
for (const action of ['register', 'login']) {
  $(`${action}Btn`).addEventListener('click', async () => {
    const email = $('accountEmail').value.trim(); const password = $('accountPassword').value;
    if (!$('accountEmail').checkValidity() || !email || password.length < (action === 'register' ? 12 : 1))
      return message('accountMessage', ku('ئیمەیڵێکی دروست و وشەی نهێنی بنووسە؛ بۆ ئەکاونتی نوێ لانیکەم ١٢ پیت.', 'Enter a valid email and password; new passwords need at least 12 characters.'), true);
    const button = $(`${action}Btn`); button.disabled = true;
    try {
      const data = await api(`/api/${action}`, { method: 'POST', body: JSON.stringify({ email, password }) });
      if (action === 'login') { epoch++; clearOutput(); localStorage.setItem(tokenKey, data.token); $('accountPassword').value = ''; await refreshAccount(); }
      message('accountMessage', action === 'login' ? ku('بە سەرکەوتوویی چوویتە ژوورەوە.', 'You are logged in.') : ku('ئیمەیڵەکەت بپشکنە بۆ پشتڕاستکردنەوە.', 'Check your email to verify your account.'));
    } catch (error) { message('accountMessage', error.message, true); }
    finally { button.disabled = false; }
  });
}
$('logoutBtn').addEventListener('click', async () => {
  const previousToken = token();
  epoch++; localStorage.removeItem(tokenKey); localStorage.removeItem(requestKey); jobs = []; setBusy(false); clearOutput();
  $('sourceJob').replaceChildren(new Option('—', '')); $('jobHistory').replaceChildren(new Option('—', '')); $('resumeJob').hidden = true;
  await refreshAccount();
  if (previousToken) fetch('/api/logout', { method: 'POST', headers: { Authorization: `Bearer ${previousToken}` } }).catch(() => {});
});

document.querySelectorAll('[data-style]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-style]').forEach(item => item.classList.toggle('active', item === button));
  selectedStyle = button.dataset.style;
}));
function updateModelAvailability() {
  const model = $('model').value;
  const names = {
    'veo-3.1-fast-generate-preview': ku('Veo 3.1 Fast هەڵبژێردرا. دەنگی ناوخۆیی لەگەڵ ڤیدیۆ دروست دەکرێت؛ دروستیی شێوەزاری سۆرانی هێشتا گەرەنتی نەکراوە.', 'Veo 3.1 Fast selected. Native audio is generated with the video; Sorani dialect accuracy is not guaranteed.'),
    'veo-3.1-generate-preview': ku('Veo 3.1 هەڵبژێردرا. دەنگی ناوخۆیی لەگەڵ ڤیدیۆ دروست دەکرێت؛ دروستیی شێوەزاری سۆرانی هێشتا گەرەنتی نەکراوە.', 'Veo 3.1 selected. Native audio is generated with the video; Sorani dialect accuracy is not guaranteed.'),
    'veo-3.1-lite-generate-preview': ku('Veo 3.1 Lite هەڵبژێردرا. نرخەکە کەمترە، بەڵام Reference Images و Extension پشتگیری ناکات؛ سۆرانی گەرەنتی نەکراوە.', 'Veo 3.1 Lite selected. It costs less but does not support reference images or extension; Sorani is not guaranteed.')
  };
  $('modelAvailability').textContent = names[model] || ku('ئەم مۆدێلە لەم وەشانەدا پەیوەست نییە.', 'This model is not connected in this release.');
}
$('model').addEventListener('change', updateModelAvailability);
updateModelAvailability();
function updateControls() {
  if ($('model').value==='p-video-2') {
    $('longPanel').hidden=true;
    if ($('longModel').value!=='p-video-2') { $('longModel').value='p-video-2'; $('longModel').dispatchEvent(new Event('change')); }
    $('generate').disabled=true; $('nativeQuote').disabled=true;
    $('dialogueSupport').textContent=ku('Pruna هەڵبژێردرا. ماوە، دیالۆگ و نرخ لە بەشی «دروستکردنی ڤیدیۆ بە دەنگ» لە خوارەوە ڕێکبخە. دروستکردن پێویستی بە چالاکبوونی ئەکاونت و ڕێکخستنی نرخ هەیە.', 'Pruna selected. Set duration, dialogue and quote in the native video section below. Generation requires account access and configured pricing.');
    return;
  }
  setBusy(busy);
  const mode = $('videoMode').value;
  $('sourceFields').hidden = mode !== 'extend'; $('frameFields').hidden = mode !== 'frame'; $('referenceFields').hidden = mode !== 'new';
  const parent = jobs.find(job => job.id === $('sourceJob').value);
  const extension = mode === 'extend';
  if (extension) {
    $('resolution').value = '720p';
    if (parent) { $('aspectRatio').value = parent.aspectRatio; $('model').value = parent.model;
      if (['sorani', 'badini', 'none'].includes(parent.language)) $('language').value = parent.language;
    }
  }
  const eight = extension || $('resolution').value === '1080p' || (mode === 'new' && $('referenceImages').files.length > 0);
  if (eight) $('duration').value = '8';
  $('duration').disabled = eight;
  $('resolution').disabled = extension; $('aspectRatio').disabled = extension; $('model').disabled = extension;
  $('language').disabled = extension && !!parent && ['sorani', 'badini', 'none'].includes(parent.language);
  updateDialogueSupport();
  $('previewDuration').textContent = extension && parent ? `${parent.duration} → ${parent.duration + 7}s` : `${$('duration').value}s`;
}
for (const id of ['videoMode', 'resolution', 'duration', 'sourceJob', 'aspectRatio', 'model']) $(id).addEventListener('change', updateControls);
async function imageData(file) {
  if (!file || !['image/png', 'image/jpeg'].includes(file.type) || file.size > 4 * 1024 * 1024)
    throw new Error(ku('PNG یان JPEG هەڵبژێرە؛ تا ٤ MiB بۆ هەر وێنەیەک.', 'Use PNG or JPEG images, up to 4 MiB each.'));
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = () => reject(new Error('Image read failed.')); reader.readAsDataURL(file);
  });
  return { mimeType: file.type, data };
}
function previews(files) {
  previewURLs.forEach(url => URL.revokeObjectURL(url)); previewURLs = []; $('imagePreviews').replaceChildren();
  for (const file of files) {
    const image = document.createElement('img'); image.alt = file.name || ku('دوا فڕەیم', 'Final frame');
    image.src = URL.createObjectURL(file); previewURLs.push(image.src); $('imagePreviews').append(image);
  }
}
$('referenceImages').addEventListener('change', () => {
  const files = [...$('referenceImages').files];
  if (files.length > 3 || files.some(file => file.size > 4 * 1024 * 1024 || !['image/png', 'image/jpeg'].includes(file.type))) {
    $('referenceImages').value = ''; previews([]); message('toast', ku('تا ٣ وێنەی PNG/JPEG هەڵبژێرە؛ هەریەک تا ٤ MiB.', 'Choose up to three PNG/JPEG images, 4 MiB each.'), true);
  } else previews(files);
  updateControls();
});
$('previousFrame').addEventListener('change', async () => {
  firstFrame = null;
  if (!$('previousFrame').files[0]) return;
  try { firstFrame = await imageData($('previousFrame').files[0]); previews([$ ('previousFrame').files[0]]); }
  catch (error) { $('previousFrame').value = ''; message('toast', error.message, true); }
});
$('captureFrame').addEventListener('click', async () => {
  const video = $('resultVideo');
  if (!outputURL || !Number.isFinite(video.duration)) return message('toast', ku('سەرەتا ڤیدیۆیەکی ئامادە پیشان بدە.', 'Load a completed video first.'), true);
  const button = $('captureFrame'); button.disabled = true;
  try {
    video.pause(); const target = Math.max(0, video.duration - 1 / 24);
    if (Math.abs(video.currentTime - target) > .001) await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { cleanup(); reject(new Error('Could not seek the final frame.')); }, 10000);
      const done = () => { cleanup(); resolve(); };
      const cleanup = () => { clearTimeout(timer); video.removeEventListener('seeked', done); };
      video.addEventListener('seeked', done); video.currentTime = target;
    });
    const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .95));
    firstFrame = await imageData(new File([blob], 'final-frame.jpg', { type: 'image/jpeg' }));
    $('previousFrame').value = ''; previews([blob]);
    message('toast', ku('دوا فڕەیم ئامادەیە بۆ دەستپێکردنی کلیپی نوێ.', 'The final frame is ready for a new clip.'));
  } catch (error) { message('toast', error.message, true); }
  finally { button.disabled = false; }
});
async function showOutput(job, expectedEpoch) {
  const response = await fetch(job.videoUrl, { headers: { Authorization: `Bearer ${token()}` } });
  if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'Video download failed.'); }
  const blob = await response.blob();
  if (epoch !== expectedEpoch) return;
  clearOutput(); outputURL = URL.createObjectURL(blob); currentJob = job;
  $('resultVideo').src = outputURL; $('resultVideo').hidden = false;
  $('downloadVideo').href = outputURL; $('downloadVideo').hidden = false; $('extendResult').hidden = !job.canExtend;
  document.querySelector('.preview-screen').hidden = true;
  $('previewStatus').textContent = ku('ڤیدیۆکە ئامادەیە', 'Video ready'); $('previewDuration').textContent = `${job.duration}s · ${job.aspectRatio} · ${job.resolution}`;
  message('toast', ku('ڤیدیۆکە ئامادەیە. دایبگرە و دەنگ و دیالۆگەکەی بپشکنە.', 'Your video is ready. Download it and review the audio and dialogue.'));
}
async function trackJob(jobId) {
  const expectedEpoch = ++epoch; const expectedToken = token();
  setBusy(true); $('resumeJob').hidden = false; $('resumeJob').dataset.job = jobId;
  try {
    for (let attempt = 0; attempt < 60; attempt++) {
      if (epoch !== expectedEpoch || token() !== expectedToken) return;
      const job = await api(`/api/video-status?job=${encodeURIComponent(jobId)}`);
      if (epoch !== expectedEpoch || token() !== expectedToken) return;
      $('previewStatus').textContent = stateLabel(job);
      if (job.ready) { await showOutput(job, expectedEpoch); localStorage.removeItem(requestKey); await refreshJobs(); return; }
      if (job.status === 'uncertain') throw new Error(ku('ئەنجامی داواکارییەکە نادیارە. بۆ ڕێگریکردن لە خەرجی دووبارە، پێویستە تۆماری Google بپشکنرێت.', 'The request outcome is uncertain. Check Google generation logs before sending another paid request.'));
      if (job.status === 'failed') { localStorage.removeItem(requestKey); throw new Error(job.error || 'Video generation failed.'); }
      message('toast', ku('ڤیدیۆکە دروست دەکرێت؛ دووبارە داواکاری مەبنێرە.', 'Your video is generating. Do not send another paid request.'));
      await delay(10000);
    }
    message('toast', ku('دروستکردن هێشتا تەواو نەبووە. بە دوگمەی پشکنینی داواکاریی پێشوو بەردەوام بە.', 'Generation is taking longer. Resume checking the existing request.'));
  } catch (error) { if (epoch === expectedEpoch) message('toast', error.message, true); }
  finally { if (epoch === expectedEpoch) { setBusy(false); await refreshJobs().catch(() => {}); } }
}
async function prepareNative(quoteOnly = false) {
  if ($('model').value==='p-video-2') return;
  if (busy) return;
  if (!token()) return message('toast', 'Please log in.', true);
  const prompt = $('prompt').value.trim();
  if (!prompt || prompt.length > 4000) return message('toast', ku('پرۆمپتێکی ١ تا ٤٠٠٠ پیتی بنووسە.', 'Write a prompt of 1–4000 characters.'), true);
  setBusy(true);
  const expectedEpoch = epoch;
  try {
    const mode = $('videoMode').value;
    const references = mode === 'new' ? await Promise.all([...$('referenceImages').files].map(imageData)) : [];
    if (mode === 'frame' && !firstFrame) throw new Error(ku('وێنەی دوا فڕەیم هەڵبژێرە یان لە ڤیدیۆکە وەریبگرە.', 'Choose or capture the previous final frame.'));
    if (mode === 'extend' && !$('sourceJob').value) throw new Error(ku('ڤیدیۆیەکی ئامادە بۆ Extension هەڵبژێرە.', 'Choose a ready video to extend.'));
    if (epoch !== expectedEpoch) return;
    let pending = JSON.parse(localStorage.getItem(requestKey) || 'null');
    if (pending?.token !== token()) pending = null;
    const requestId = pending?.id || crypto.randomUUID();
    const payload = { requestId, prompt, mode,
      model: $('model').value, duration: Number($('duration').value), resolution: $('resolution').value,
      aspectRatio: $('aspectRatio').value, language: $('language').value, style: selectedStyle,
      referenceImages: references, ...(mode === 'frame' ? { firstFrame } : {}),
      ...(mode === 'extend' ? { parentJobId: $('sourceJob').value } : {}) };
    const quote = await api('/api/video-quote', { method: 'POST', body: JSON.stringify(payload) });
    if (epoch !== expectedEpoch) return;
    if (quote.status) { if (!quoteOnly) await trackJob(quote.id); return; }
    const costText = ku(
      `خەرجی API بۆ Admin: نزیکەی €${quote.apiEUR.toFixed(4)} ($${quote.apiUSD.toFixed(4)}). دەنگ لە نرخەکەدایە؛ قازانجی فرۆشتن زیاد نەکراوە. باج، کرێی گۆڕینی دراو و سێرڤەر لەم ژمارەیەدا نین. نرخەکە خەمڵاندنە، نەک پسوولەی کۆتایی.`,
      `Admin API estimate: €${quote.apiEUR.toFixed(4)} ($${quote.apiUSD.toFixed(4)}). Includes native audio, no retail markup. Excludes tax, bank FX spread and hosting. This is an estimate, not the final invoice.`)
      + (mode === 'extend' ? ku(' بۆ Extension بودجە بە پارێزەوە بۆ هەموو ماوەی دەرئەنجامەکە حساب کراوە؛ بنەمای پارەدانی زیادکردن پشتڕاست نەکراوەتەوە.', ' Extension uses a conservative full-output budget; incremental extension billing is unverified.') : '');
    message('nativeCost', costText, !quote.canStart);
    if (!quote.canStart) throw new Error(ku('نرخنامەکە پێویستی بە نوێکردنەوە هەیە؛ هیچ داواکارییەکی پارەدار نەنێردرا.', 'Price review expired. No paid request was sent.'));
    if (quoteOnly) return;
    if (!confirm(costText + ku('\nئەم خەرجییە قبوڵ دەکەیت و داواکارییەکە دەنێریت؟', '\nApprove this API cost and submit this request?'))) return;
    if (epoch !== expectedEpoch) return;
    localStorage.setItem(requestKey, JSON.stringify({ id: requestId, token: token() }));
    const result = await api('/api/generate', { method: 'POST', body: JSON.stringify({ ...payload,
      quoteId: quote.id, approved: true, approvedAPIEUR: quote.apiEUR }) });
    if (epoch !== expectedEpoch) return;
    await trackJob(result.id);
  } catch (error) {
    if (epoch !== expectedEpoch) return;
    if (error.status && error.status < 500) localStorage.removeItem(requestKey);
    if (error.jobId) { $('resumeJob').dataset.job = error.jobId; $('resumeJob').hidden = false; }
    message('toast', error.message, true);
  } finally { setBusy(false); await refreshJobs().catch(() => {}); }
}
$('generate').addEventListener('click', () => prepareNative(false));
$('nativeQuote').addEventListener('click', () => prepareNative(true));
$('resumeJob').addEventListener('click', () => { if (!busy && $('resumeJob').dataset.job) trackJob($('resumeJob').dataset.job); });
$('loadJob').addEventListener('click', () => { if (!busy && $('jobHistory').value) trackJob($('jobHistory').value); });
$('extendResult').addEventListener('click', () => {
  if (!currentJob?.canExtend) return;
  $('videoMode').value = 'extend'; $('sourceJob').value = currentJob.id; updateControls(); $('prompt').focus();
});
// Translate text nodes rather than replacing h1/button markup or restoring stale account states.
const translations = new Map([
  ["چیرۆکەکەت بنووسە، شێوەزاری کوردی هەڵبژێرە و ئامادەبە بۆ دروستکردنی ڤیدیۆی AI.", "Write your story, choose a Kurdish dialect and prepare your AI video."],
  ["هەژمار دروست بکە یان بچۆ ژوورەوە بۆ بینینی کرێدیتەکانت.", "Create an account or log in to view your credits."],
  ["وردەکارییەکان دیاری بکە بۆ ئامادەکردنی ڤیدیۆکەت.", "Set up the details for your video."],
  ["شوێنی پیشاندانی ڤیدیۆی دروستکراو.", "Your generated video appears here."],
  ["چیرۆکە کوردییەکان بە شێوەیەکی نوێ", "A new way to tell Kurdish stories"],
  ["سۆرانی و بادینی", "Sorani and Badini"],
  ["بە ناسنامەی کوردی", "Kurdish identity"],
  ["لۆگۆی KurdAI بە ئاڵای کوردستان و دیزاینێکی مۆدێرن.", "KurdAI brings Kurdish identity to a modern creative studio."],
  ["پیشاندانی خەرجی API — بێ پارە", "View API cost — free"],
  ["پیشاندانی خەرجی — بێ پارە", "View cost — free"],
  ["پشکنینی پێشکەوتن", "Check progress"],
  ["کوردی سۆرانی (Sorani Kurdish)", "Sorani Kurdish"],
  ["کوردی بادینی (Badini Kurdish)", "Badini Kurdish"],
  ["کوالێتی ڤیدیۆی درێژ", "Video resolution"],
  ["زمانی دیالۆگی ڤیدیۆی درێژ", "Dialogue language"],
  ["دیالۆگی ڕاستەقینە بە زمانی هەڵبژێردراو", "Dialogue in your selected language"],
  ["قبوڵکردنی خەرجی و دروستکردنی ڤیدیۆی درێژ", "Approve cost and generate video"],

  ["ستۆدیۆ", "Studio"], ["پێشبینین", "Preview"], ["ئەکاونت", "Account"], ["٣. کارەکتەر و دیالۆگ", "3. Character and dialogue"],
  ["دروستکردنی ڤیدیۆ بە دەنگ", "Create video with audio"], ["وەسفی دیمەنی ڤیدیۆ", "Describe your scene"], ["ناسنامەی جێگیری کارەکتەرەکان", "Character identity"],
  ['داهێنان بە زمانی کوردی', 'Innovation in Kurdish'], ['هەنگاوێکی نوێ بۆ داهێنانی کوردی', 'A new era of Kurdish creativity'],
  ['بیرۆکەکەت بکە بە ', 'Turn your idea into '], ['ڤیدیۆ', 'video'], ['ئەکاونتی KurdAI', 'KurdAI Account'],
  ['ئیمەیڵ', 'Email'], ['وشەی نهێنی', 'Password'], ['دروستکردنی ئەکاونت', 'Create account'], ['چوونەژوورەوە', 'Log in'], ['دەرچوون', 'Log out'],
  ['ڤیدیۆی نوێ دروست بکە', 'Create a video'], ['چیرۆک یان بیرۆکەی ڤیدیۆ', 'Video story or prompt'], ['شێوەزاری کوردی', 'Dialogue language'],
  ['کوردی سۆرانی', 'Sorani Kurdish'], ['کوردی بادینی', 'Badini Kurdish'], ['بەبێ دیالۆگ', 'No dialogue'], ['ماوەی ڤیدیۆ', 'Video duration'],
  ['قەبارەی ڤیدیۆ', 'Aspect ratio'], ['کوالێتی', 'Resolution'], ['مۆدێلی ڤیدیۆ', 'Video model'], ['جۆری دروستکردن', 'Generation mode'],
  ['١. بیرۆکە و دەنگ', '1. Idea and dialogue'], ['٢. ڕێکخستنی ڤیدیۆ', '2. Video settings'], ['٣. شێوەی ڤیدیۆ', '3. Video style'], ['جۆری ڤیدیۆ', 'Video style'], ['پێشبینینی ڤیدیۆ', 'Video preview'], ['سینەمایی', 'Cinematic'], ['کارتۆن', 'Cartoon'], ['ڕاستەقینە', 'Realistic'],
  ['٣D ئەنیمەیشن', '3D Animation'], ['🎬 دروستکردنی ڤیدیۆ', '🎬 Generate video'], ['داگرتنی ڤیدیۆ', 'Download video'],
  ['بەردەوامکردنی ئەم ڤیدیۆیە', 'Extend this video'], ['داواکارییەکانی پێشوو', 'Previous requests'], ['پیشاندان / پشکنین', 'Load / check status'],
  ['بەردەوامبوون لە پشکنینی داواکاریی پێشوو', 'Resume previous request'], ['ڤیدیۆی نوێ / Reference Images', 'New video / Reference Images'],
  ['Video Extension — زیادکردنی ٧ چرکە', 'Video Extension — add 7 seconds'], ['Image to Video / وێنە یان دوا فڕەیم', 'New clip from final frame'],
  ['وێنەی سەرەتا یان دوا فڕەیم (PNG / JPEG)', 'Previous final frame (PNG / JPEG)'], ['وەرگرتنی دوا فڕەیمی ڤیدیۆی پیشاندراو', 'Capture final frame from loaded video'],
  ['وێنەکانی کارەکتەر و جل‌وبەرگ (تا ٣ وێنە)', 'Character and clothing references (up to 3 images)'], ['ڤیدیۆی پێشووی ئەم ئەکاونتە', 'Previous video from this account'],
  ['٤ چرکە', '4 seconds'], ['٦ چرکە', '6 seconds'], ['٨ چرکە', '8 seconds'], ['16:9 — ئاسۆیی', '16:9 — landscape'], ['9:16 — ستوونی / Reels', '9:16 — portrait / Reels'],
  ['720p — گونجاو بۆ Extension', '720p — supports extension'], ['1080p — ٨ چرکە', '1080p — 8 seconds'],
  ['KurdAI Public Beta', 'KurdAI Public Beta'],
  ['بەخێربێیت بۆ وەشانی گشتیی تاقیکردنەوەی KurdAI؛ هەژمار دروست بکە و ستۆدیۆ و ڕێکخستنەکانی ببینە.', 'Welcome to the KurdAI public beta. Create an account to explore the studio and settings.'],
  ['وەشانی Public Beta کراوەیە. هەژمار، چات و دروستکردنی وێنە بەردەستن؛ بەشی ڤیدیۆ لەم وەشانەدا بۆ گشتی ناچالاکە. هیچ پارەیەک بۆ دروستکردنی ڤیدیۆ وەرناگیرێت.', 'The Public Beta is open. Accounts, chat and image creation are available; video is disabled for the public in this release. No video-generation charges will be made.'],
  ['داهێنان بە زمانی کوردی', 'Create in Kurdish'],
  ['بیرۆکەکەت بکە بە ', 'Turn your idea into '],
  ['بیرۆکە و دەنگ', 'Idea and dialogue'],
  ['ڕێکخستنی ڤیدیۆ', 'Video settings'],
  ['کارەکتەر و دیالۆگ', 'Characters and dialogue'],
  ['ڕێنمایی زمان و مۆدێل', 'Language and model guidance'],
  ['وێنە و ڤیدیۆی ڕەفەرەنس', 'Reference images and video'],
  ['ڤیدیۆ و داواکارییەکانی پێشوو', 'Previous videos and requests'],
  ['کرییدیتی کڕدراو', 'Purchased credits'],
  ['کرییدیت و پاکێجەکان', 'Credits and packages'],
  ['هەژمار دروست بکە یان بچۆ ژوورەوە بۆ بینینی کرێدیتەکانت.', 'Create an account or log in to view your credits.'],
  ['هەژمار و ستۆدیۆ بەردەستن', 'Accounts and studio are available'],
  ['دروستکردنی ڤیدیۆی AI هێشتا چالاک نییە', 'AI video generation is not enabled yet'],
  ['هیچ پارەیەک بۆ دروستکردنی ڤیدیۆ وەرناگیرێت.', 'No charges are made for video generation.'],
  ['سۆرانی و بادینی', 'Sorani and Badini'],
  ['داواکردنی دیالۆگی کوردی لەگەڵ ڤیدیۆ. کوالێتی دەنگ و زمان پێویستی بە پشکنین هەیە.', 'Kurdish dialogue can be requested for videos. Speech and dialect quality still need verification.'],
  ['Extension — لە تاقیکردنەوەدایە', 'Extension — experimental'],
  ['بەردەوامکردنی ڤیدیۆ هێشتا بە API ـی ڕاستەقینە پشتڕاست نەکراوەتەوە و بۆ خەڵک چالاک نییە.', 'Video extension has not yet been verified with the live API and is not enabled for public use.'],
  ["YOUR WORKSPACE", "شوێنی کارەکەت"],
  ["KurdAI Public Beta", "وەشانی تاقیکردنەوەی گشتیی KurdAI"],
  ["Change website language", "گۆڕینی زمانی ماڵپەڕ"],
  ["KU / EN", "کوردی / ئینگلیزی"],
  ["Free AI chat", "چاتی بەخۆڕایی"],
  ["Create in Kurdish", "داهێنان بە کوردی"],
  ["خزمەتگوزاریی کوردی", "Kurdish services"],
  ["تکایە بچۆ ژوورەوە.", "Please sign in."],
  ["ماڵەوە", "Home"],
  ["ستۆدیۆ", "Studio"],
  ["وێنە دروستکردن", "Create image"],
  ["پڕۆژەکانم", "My projects"],
  ["پەسەندکراوەکان", "Favorites"],
  ["بەکارهێنان / کرێدیت", "Usage / Credits"],
  ["ڕێکخستنەکان", "Settings"],
  ["یارمەتی", "Help"],
  ["دەرچوون", "Log out"],
  ["وێنەکانی ڕەفەرەنس (تا ٣ وێنە)", "Reference images (up to 3 images)"],
  ["PNG یان JPEG، هەر وێنەیەک تا ٤ MiB. وێنەکان یارمەتی پاراستنی ناسنامە دەدەن؛ یەکسانیی تەواو مسۆگەر نییە.", "PNG or JPEG, up to 4 MiB each. Images help preserve identity; exact consistency is not guaranteed."],
  ["١٠ چرکە", "10 seconds"],
  ["١٥ چرکە", "15 seconds"],
  ["٢٠ چرکە", "20 seconds"],
  ["٢٥ چرکە", "25 seconds"],
  ["٣٠ چرکە", "30 seconds"],
  ["٤٠ چرکە", "40 seconds"],
  ["٥٠ چرکە", "50 seconds"],
  ["٦٠ چرکە", "60 seconds"],
  ["٧٠ چرکە", "70 seconds"],
  ["سۆرانی بە جیاوازی داوا دەکرێت؛ کوالێتیی دەنگ و شێوەزار هێشتا تاقی نەکراوەتەوە.", "Sorani can be requested separately; speech and dialect quality have not yet been verified."],
  ["دەنگ و ڤیدیۆی کوردی", "Kurdish audio and video"],
  ["هەرزانتر، بێ Reference/Extension", "Lower cost; no reference images or extension"],
  ["ڤیدیۆ — لە تاقیکردنەوەدایە", "Video — experimental"],
  ["داگرتنی ڤیدیۆی درێژ", "Download long video"],
  ["ئامادەی کار", "Ready"],
  ["پشکنینی دۆخی پارەدان", "Check payment status"],
  ["نوێکردنەوەی لیستی ڤیدیۆکان — بێ پارە", "Refresh video list — free"],
  ["ماوەی هەڵبژێردراو بۆ بەشی نوێیە؛ دەرئەنجام تەنها بەردەوامکردنەکەیە.", "The selected duration applies to the new segment only; the result is the continuation."],
  ["هەموو دیالۆگ و زمانی قسەکردن لە ناو پرۆمپتەکەدا بنووسە.", "Include all dialogue and spoken-language instructions in your prompt."],
  ["تاقیکردنەوەی MP4 ـی ٧٠ چرکە — بێ API، ڤیدیۆی AI نییە", "Test a 70-second MP4 — no API; not AI video"],
  ["نرخی Admin = خەرجیی API و خەرجیی ڕاستەقینەی پرۆسێسکردن. قازانجی فرۆشتن زیاد ناکرێت.", "Admin price equals API and actual processing costs. No sales margin is added."],
  ["داهێنان و داهێنانی کوردی", "Kurdish creativity and innovation"],
  ["هەژمار دروست بکە یان بچۆ ژوورەوە بۆ بەکارهێنانی خزمەتگوزارییەکان.", "Create an account or sign in to use the services."],
  ["پڕۆژە تازەکان", "Recent projects"],
  ["بینینی داواکارییەکان ←", "View requests ←"],
  ["هێشتا هیچ پڕۆژەیەکی ڤیدیۆیی لەم بەشەدا نییە. کاتێک پڕۆژەی ڕاستەقینە دروست بکرێت، وێنە و زانیارییەکانی لێرە پیشان دەدرێن.", "There are no video projects here yet. Completed projects will appear here."],
  ["پارەدان بە ئەپی First Iraqi Bank (FIB) بە دیناری عێراقی. دوگمەکە تا وەرگرتنی ڕێگەپێدان و کلیلی فەرمی API ناچالاکە؛ هیچ پارەیەک وەرناگیرێت.", "Pay with First Iraqi Bank (FIB) in Iraqi dinars. Payments remain disabled until official API approval and credentials are available; no payment will be taken."],
  ["کرییدیتی کڕدراو · Stripe (EUR)", "Purchased credits · Stripe (EUR)"],
  ["پارەدان و کڕینی کرێدیت لە وەشانی ئێستادا ناچالاکە. هیچ پارەیەک وەرناگیرێت.", "Payments and credit purchases are disabled in this release. No payment will be taken."],
  ["وێنەی ڕەفەرەنس", "Reference images"],
  ["وێنە زیاد بکە", "Add images"],
  ["هێشتا هیچ وێنەیەک هەڵنەبژێردراوە", "No images selected yet"],
  ["هێشتا هیچ داواکاری نییە", "No requests yet"],
  ["هێشتا هیچ پڕۆژەیەکی ڤیدیۆیی نییە", "No video projects yet"],
  ["ئامادەی کار", "Ready"],
  ["KurdAI © 2026 · Public Beta", "KurdAI © 2026 · Public Beta"],
  ["دروستکردنی وێنە", "Image generation"],
  ["دروستکردنی چات", "Start chat"],
  ["ستۆدیۆی داهێنان", "Creative studio"],
  ["بەخێربێیت بۆ KurdAI", "Welcome to KurdAI"],
  ['💬 چاتی بەخۆڕایی', '💬 Free AI chat'],
  ['ڕێنمایی زمان و مۆدێل', 'Language and model guidance'],
  ['پێشنیار بەپێی ئەزموونی خاوەن پڕۆژە؛ دەنگی هەردوو مۆدێل لە API ـی KurdAI هێشتا پشتڕاست نەکراوەتەوە. هەڵبژاردن هیچ ڤیدیۆیەک دروست ناکات.', 'Recommendations are based on project testing. Neither model’s speech output has been verified through the KurdAI API. Selecting a model does not generate a video.'],
  ['Veo: داواکردنی سۆرانی؛ کوالێتیی دەنگ و شێوەزار هێشتا تاقی نەکراوەتەوە. دەنگ لە نرخی Veo دایە؛ TTS ـی جیاواز چالاک نییە.', 'Veo: Sorani can be requested, but speech and dialect quality have not been verified. Native audio is included in Veo pricing; separate TTS is disabled.'],
  ['Extension تەنها بۆ ڤیدیۆی Veo بە 720p ـە کە لەم ئەکاونتە دروست کراوە و لە ٤٨ کاتژمێری ڕابردوودا هێشتا بەردەستە.', 'Extension is only available for 720p Veo videos created in this account and still available within the last 48 hours.'],
  ['دروستکردنی ڤیدیۆ خەرجی Google API هەیە. کرێدیتی ڕۆژانەی پیشاندراو لێرە پارەی Google نادات. ئێستا دروستکردن بۆ ئەکاونتی تاقیکردنەوەی ڕێکخراوە.', 'Video generation uses Google API billing. Daily credits shown here do not pay Google. Generation is currently restricted to the configured test account.'],
  ['کلیپی نوێ: ٤، ٦ یان ٨ چرکە؛ وێنەی ڕەفەرەنس و 1080p پێویستیان بە ٨ چرکە هەیە. Extension هەر جار ٧ چرکە زیاد دەکات. دیالۆگی سۆرانی داوا دەکرێت، بەڵام Google کوالێتییەکەی مسۆگەر ناکات.', 'New clips: 4, 6 or 8 seconds. Reference images and 1080p require 8 seconds. Extension adds 7 seconds each time. Sorani dialogue can be requested, but Google does not guarantee its quality.'],
  ['پرۆمپتی سەرەوە بەکاردێت. Omni دیمەنەکان بە ناسنامەی ڤیدیۆی پێشوو بەردەوام دەکات و دەبنە یەک MP4 بە دەنگەوە. کوالێتی شێوەزار و جێگیری ڕوخسار و دەنگ هێشتا بە API تاقی نەکراونەتەوە.', 'Uses the prompt above. Omni continues scenes using the previous video identity and combines them into one MP4 with audio. Dialect quality and face/voice consistency have not yet been verified through the API.'],
  ['👑 ئەدمین','👑 Admin'],['ماڵەوە','Home'],['وێنە دروستکردن','Create image'],['پڕۆژەکانم','My projects'],['پەسەندکراوەکان','Favorites'],['بەکارهێنان / کرێدیت','Usage / Credits'],['ڕێکخستنەکان','Settings'],['یارمەتی','Help'],
  ['ستۆدیۆی ڤیدیۆ','Video Studio'],['وەشانی Public Beta کراوەیە. هەژمار و ستۆدیۆ بەردەستن؛ بەڵام دروستکردنی ڤیدیۆی AI لەم وەشانەدا ناچالاکە. هیچ پارەیەک بۆ ڤیدیۆ وەرناگیرێت.','The Public Beta is open. Accounts and the studio are available, but AI video generation is disabled in this release. No video-generation charges will be made.'],
  ['کرێدیت: پێویستە بچیتە ژوورەوە. پشتڕاستکردنەوەی ئیمەیڵ پێویستە.','Credits: Please log in. Email verification is required.'],
  ['وردەکارییەکان دیاری بکە بۆ ئامادەکردنی ڤیدیۆکەت.','Set up the details for your video.'],['چیرۆک یان بیرۆکەی ڤیدیۆ','Video story or prompt'],
  ['١. بیرۆکە و دەنگ','1. Idea and dialogue'],['٢. ڕێکخستنی ڤیدیۆ','2. Video settings'],['ڕێنمایی زمان و مۆدێل','Language and model guidance'],
  ['Veo: داواکردنی سۆرانی؛ کوالێتیی دەنگ و شێوەزار هێشتا تاقی نەکراوەتەوە. دەنگ لە نرخی Veo دایە؛ TTS ـی جیاواز چالاک نییە.','Veo: Sorani can be requested, but speech and dialect quality have not been verified. Native audio is included in Veo pricing; separate TTS is disabled.'],
  ['سۆرانی → Omni 1.2 Flash','Sorani → Omni 1.2 Flash'],['بادینی → Veo 3.1 Lite','Badini → Veo 3.1 Lite'],
  ['پێشنیار بەپێی ئەزموونی خاوەن پڕۆژە؛ دەنگی هەردوو مۆدێل لە API ـی KurdAI هێشتا پشتڕاست نەکراوەتەوە. هەڵبژاردن هیچ ڤیدیۆیەک دروست ناکات.','Recommendations are based on project testing; neither model’s speech output is verified through the KurdAI API. Selecting a model does not generate a video.'],
  ['وێنە و ڤیدیۆی ڕەفەرەنس','Reference images and video'],['ڤیدیۆیەکی ئامادە هەڵبژێرە','Choose a ready video'],
  ['وەرگرتنی دوا فڕەیمی ڤیدیۆی پیشاندراو','Capture final frame from the displayed video'],['ئەمە کلیپێکی نوێ لەو وێنەیەوە دەست پێ دەکات؛ بە خۆکار لەگەڵ ڤیدیۆی پێشوو یەک ناخات.','This starts a new clip from that image; it does not automatically join the previous video.'],
  ['وێنەکانی کارەکتەر و جل‌وبەرگ (تا ٣ وێنە)','Character and clothing references (up to 3 images)'],
  ['PNG یان JPEG، هەر وێنەیەک تا ٤ MiB. وێنەکان یارمەتی پاراستنی ناسنامە دەدەن؛ یەکسانیی تەواو مسۆگەر نییە.','PNG or JPEG, up to 4 MiB each. Images help preserve identity; exact consistency is not guaranteed.'],
  ['شێوەی ڤیدیۆ — 3D، سینەمایی، کارتۆن، ڕاستەقینە','Video style — 3D, cinematic, cartoon, realistic'],['٣. شێوەی ڤیدیۆ','3. Video style'],['جۆری ڤیدیۆ','Video style'],
  ['دروستکردنی ڤیدیۆ خەرجی Google API هەیە. کرێدیتی ڕۆژانەی پیشاندراو لێرە پارەی Google نادات. ئێستا دروستکردن بۆ ئەکاونتی تاقیکردنەوەی ڕێکخراوە.','Video generation uses Google API billing. Daily credits shown here do not pay Google. Generation is currently restricted to the configured test account.'],
  ['بەردەوامبوون لە پشکنینی داواکاریی پێشوو','Resume checking previous request'],['ماوەی کلیپی نوێ: ٤، ٨، ١٠، ١٥، ٢٠، ٢٥، ٣٠، ٤٠، ٥٠، ٦٠ یان ٧٠ چرکە؛ بەردەستبوونی هەموو ماوەکان بە مۆدێل و جۆری داواکاری دەگۆڕێت. Extension هەر جار ٧ چرکە زیاد دەکات. دیالۆگی سۆرانی داوا دەکرێت، بەڵام کوالێتیی دەنگ مسۆگەر ناکرێت.','New clip duration: 4, 8, 10, 15, 20, 25, 30, 40, 50, 60 or 70 seconds; availability depends on model and request type. Extension adds 7 seconds each time. Sorani dialogue can be requested, but speech quality is not guaranteed.'],
  ['شوێنی پیشاندانی ڤیدیۆی دروستکراو.','Your generated video appears here.'],['ڤیدیۆکە لە ماوەی ٤٨ کاتژمێردا دابگرە. دەنگ و بەردەوامیی کارەکتەرەکان پێش بڵاوکردنەوە بپشکنە.','Download the video within 48 hours. Check the audio and character continuity before publishing.'],
  ['ڤیدیۆ و داواکارییەکانی پێشوو','Previous videos and requests'],['هێشتا داواکاری نییە','No requests yet'],['ڤیدیۆی AI هێشتا پشتڕاست نەکراوەتەوە','AI video has not yet been verified'],
  ['دروستکردنی ڤیدیۆ بە دەنگ','Create video with audio'],['شوێنی پێشبینینی ڤیدیۆ','Video preview area'],['پرۆمپت بنووسە، وێنەی ڕەفەرەنس زیاد بکە و مۆدێلەکەت هەڵبژێرە','Write a prompt, add reference images and choose a model'],['پێشبینین دوای دروستکردنی ڤیدیۆ لێرە دەردەکەوێت','The preview will appear here after video generation'],['ئامادەی کار','Ready'],
  ['وێنەی کارەکتەر، ڕوخسار، جل‌وبەرگ یان دیمەنی سەرەتا زیاد بکە.','Add character, face, clothing or opening-scene reference images.'],['وێنە زیاد بکە','Add images'],['هێشتا هیچ وێنەیەک هەڵنەبژێردراوە','No images selected yet'],
  ['٣. کارەکتەر و دیالۆگ','3. Characters and dialogue'],['زمانی دیالۆگی ڤیدیۆی درێژ','Long-video dialogue language'],['کوردی بادینی — هێشتا تاقی نەکراوەتەوە','Badini Kurdish — not yet tested'],['بێ دیالۆگ','No dialogue'],['دیالۆگی ڕاستەقینە بە زمانی هەڵبژێردراو','Actual dialogue in the selected language'],
  ['پشکنینی تەکنیکی','Technical checks'],['پشکنینی سێرڤەری ڤیدیۆی درێژ — بێ پارە','Check long-video server — free'],['پیشاندانی خەرجی — بێ پارە','Show cost — free'],['پشکنینی پێشکەوتن','Check progress'],['پڕۆژە تازەکان','Recent projects'],['بینینی داواکارییەکان ←','View requests ←'],
  ['هەژمار دروست بکە یان بچۆ ژوورەوە بۆ بینینی کرێدیتەکانت.','Create an account or log in to view your credits.'],
  ['بۆ نموونە: خێزانێکی کورد لە گوندێکی جواندا دەژی و ڕووداوێکی سەرنجڕاکێش ڕوودەدات...','For example: A Kurdish family lives in a beautiful village and an interesting event takes place...'],
  ['لانیکەم ١٢ پیت','At least 12 characters'],['داواکارییەک هەڵبژێرە','Choose a request'],['پێویستە بچیتە ژوورەوە. پشتڕاستکردنەوەی ئیمەیڵ پێویستە.','Please log in. Email verification is required.'],
  ['ستۆدیۆی ئەدمین','Admin studio'],['ڕێکخستنەکان','Settings'],['یارمەتی','Help'],
  ['بەردەوامکردنی ڤیدیۆ هێشتا بە API ـی ڕاستەقینە پشتڕاست نەکراوەتەوە و بۆ خەڵک چالاک نییە.', 'Video extension has not yet been verified with the live API and is not enabled for public use.'],
  ['داهێنان و داهێنانی کوردی', 'Kurdish creativity and innovation'],
  ['بەخێربێیت بۆ KurdAI؛ هەژمار دروست بکە و چات و خزمەتگوزارییە بەردەستەکانی بەکاربهێنە.', 'Welcome to KurdAI. Create an account to use chat and the available creative tools.'],
  ['دەستپێکردنی چات', 'Start chatting'],
  ['وێنە دروستکردن', 'Create images'],
  ['ڤیدیۆ — لە تاقیکردنەوەدایە', 'Video — experimental'],
  ['پڕۆژەکانم', 'My projects'],
  ['پەسەندکراوەکان', 'Favorites'],
  ['بەکارهێنان / کرێدیت', 'Usage / Credits'],
  ['دەرچوون', 'Log out'],
  ['هەنگاوەکان', 'Steps'],
  ['پرۆمپت', 'Prompt'],
  ['وێنەی ڕەفەرەنس', 'Reference images'],
  ['ڕێکخستن', 'Settings'],
  ['پێشبینین', 'Preview'],
  ['پرۆمپتی ئامادە', 'Prompt templates'],
  ['وێنەی نوێ دروست بکە', 'Create a new image'],
  ['هەژمار دروست بکە', 'Create account'],
  ['چوونەژوورەوە', 'Sign in'],
  ['ئیمەیڵەکەت بنووسە', 'Enter your email'],
  ['وشەی نهێنیت بنووسە', 'Enter your password'],
  ['هەژمار', 'Account'],
  ['ئەکاونتی KurdAI', 'KurdAI Account'],
  ['داهێنان بە زمانی کوردی', 'Create in Kurdish'],
  ['دروستکردنی وێنە', 'Image generation'],
  ['چات و خزمەتگوزارییەکانی KurdAI', 'KurdAI chat and creative tools'],
  ['ماڵەوە', 'Home'],
  ['یارمەتی', 'Help'],
  ['ستۆدیۆی ڤیدیۆ', 'Video studio'],
  ['داهێنانی کوردی', 'Kurdish creativity'],
  ['کوردی', 'Kurdish'],
  ['تکایە دووبارە هەوڵ بدەرەوە.','Please try again.'],
  ['داواکاری سەرکەوتوو نەبوو.','The request failed.'],
  ['داواکارییەکە سەرکەوتوو نەبوو.','The request failed.'],
  ['پشکنینی هەژمار...','Checking account...'],
  ['پشکنینی دەستگەیشتن...','Checking access...'],
  ['دەستگەیشتن ڕەت کرایەوە.','Access denied.'],
  ['هەژمارەکەت بە سەرکەوتوویی دروست کرا.','Your account was created successfully.'],
  ['ئیمەیڵ یان وشەی نهێنی هەڵەیە.','Email or password is incorrect.'],
  ['ئیمەیڵەکەت پشتڕاست بکەرەوە.','Please verify your email.'],
  ['چوونەژوورەوە سەرکەوتوو نەبوو.','Sign-in failed.'],
  ['دروستکردنی وێنە سەرکەوتوو نەبوو.','Image generation failed.'],
  ['هیچ کرێدیتێکت نییە.','You have no credits.'],
  ['داواکارییەکەت نێردرا.','Your request has been submitted.'],
  ['داواکارییەکە هەڵوەشێندرایەوە.','The request was cancelled.'],
  ['هەڵەیەکی نەزانراو ڕوویدا.','An unknown error occurred.'],
  ['پشکنینی دۆخ سەرکەوتوو نەبوو.','Status check failed.'],
  ['هیچ ڤیدیۆیەک بەردەست نییە.','No video is available.'],
  ['تکایە چاوەڕێ بکە...','Please wait...'],
  ['داگرتن','Download'],
  ['پاککردنەوە','Clear'],
  ['گەڕانەوە','Back'],
  ['پاشەکەوتکردن','Save'],
  ['هەڵوەشاندنەوە','Cancel'],
  ['ناردن','Send'],
  ['نوێکردنەوە','Refresh'],
  ['ئامادەی کار','Ready'],
  ['سەرکەوتوو','Successful'],
  ['سەرنەکەوتوو','Failed'],
  ["داهێنان بە زمانی ", "Create in "],
  ["کوردی", "Kurdish"],
  ["بەخێربێیت بۆ KurdAI؛ هەژمار دروست بکە و چات و خزمەتگوزارییە بەردەستەکانی بەکاربهێنە.", "Welcome to KurdAI. Create an account to use chat and the available services."],
  ["💬 چاتی بەخۆڕایی", "💬 Free chat"],
  ["🎨 دروستکردنی وێنە", "🎨 Create images"],
  ["پرسیار بکە، گفتوگۆ بکە و دەقەکانت وەربگێڕە بە چەندین زمان.", "Ask questions, chat, and translate text into multiple languages."],
  ["بە دەق و خەیاڵی خۆت وێنە دروست بکە. پێویستە هەژماری پشتڕاستکراوت هەبێت.", "Create images from your text and imagination. A verified account is required."],
  ["پەسەندکراوەکان", "Favorites"],
  ["بەکارهێنان / کرێدیت", "Usage / Credits"],
  ["درووستکردنی وێنە", "Create images"],
  ["وێنە دروستکردن", "Create images"],
  ["پارەدان بە FastPay · IQD", "FastPay payments · IQD"],
  ["پارەی کرێدیتەکان بۆ FastPay وەرگیراوە لە پلانی KurdAI. بۆ پارەدانی ئۆتۆماتیکی و گەڕاندنەوەی پارە بۆ والێتی تۆ، FastPay دەبێت KurdAI وەک فرۆشیاری تۆمارکراو پەسەند بکات و کلیلی فەرمیی پارەدان بدات. والێتی کەسی بە تەنها کلیلی Merchant API نییە.", "FastPay credit payments are part of the KurdAI plan. For automatic payments and wallet refunds, FastPay must approve KurdAI as a registered merchant and issue official payment credentials. A personal wallet alone is not a Merchant API credential."],
  ["FastPay · IQD — بە زوویی", "FastPay · IQD — Coming soon"],
  ["چاوەڕێی پەسەندکردنی FastPay بۆ Merchant API، پشتڕاستکردنەوەی پارەدان و IPN. هیچ پارەیەک وەرناگیرێت و هیچ کرێدیتێک زیاد ناکرێت.", "Awaiting FastPay Merchant API approval, payment verification, and IPN. No payment will be taken and no credits will be added."],
  ["پارەدان بە ئەپی First Iraqi Bank (FIB) بە دیناری عێراقی. دوگمەکە تا وەرگرتنی ڕێگەپێدان و کلیلی فەرمی API ناچالاکە؛ هیچ پارەیەک وەرناگیرێت.", "Pay with First Iraqi Bank (FIB) in Iraqi dinars. This button remains disabled until official API approval and credentials are available. No payment will be taken."],
  ["چاوەڕێی پەسەندکردنی FIB و تاقیکردنەوەی Sandbox", "Awaiting FIB approval and sandbox testing"],
  ["پارەدان و کڕینی کرێدیت لە وەشانی ئێستادا ناچالاکە. هیچ پارەیەک وەرناگیرێت.", "Payments and credit purchases are disabled in this release. No payment will be taken."],
  ["پشکنینی دۆخی پارەدان", "Check payment status"],
  ["کرییدیتی کڕدراو · Stripe (EUR)", "Purchased credits · Stripe (EUR)"],
  ["وەشانی Public Beta کراوەیە. هەژمار، چات و دروستکردنی وێنە بەردەستن؛ بەشی ڤیدیۆ لەم وەشانەدا بۆ گشتی ناچالاکە. هیچ پارەیەک بۆ دروستکردنی ڤیدیۆ وەرناگیرێت.", "The Public Beta is open. Accounts, chat, and image creation are available. Video is disabled for public users in this release. No video-generation charges will be made."],
  ["بەخێربێیت بۆ KurdAI؛ هەژمار دروست بکە و چات و خزمەتگوزارییە بەردەستەکانی بەکاربهێنە.", "Welcome to KurdAI. Create an account to use chat and the available services."],
  ["خزمەتگوزاریی کوردی", "Kurdish services"],
  ["Kurdistan", "Kurdistan"],
]);
const originalText = new WeakMap();
const originalAttributes = new WeakMap();
function translateNode(node, english) {
  if (node.nodeType === Node.TEXT_NODE) {
    const current=node.nodeValue;
    let state=originalText.get(node);
    if(!state){state={original:current,last:current};originalText.set(node,state);}
    else if(current!==state.last)state.original=current;
    const original=state.original,key=original.trim();
    if(!key)return;
    const translated=english?translations.get(key):[...translations.entries()].find(([,value])=>value===key)?.[0];
    const next=translated?original.replace(key,translated):original;
    if(next!==current)node.nodeValue=next;
    state.last=next;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  for (const name of ['placeholder','title','aria-label','alt']) {
    const value=node.getAttribute(name);
    if(value==null)continue;
    let saved=originalAttributes.get(node);
    if(!saved){saved=new Map();originalAttributes.set(node,saved);}
    let state=saved.get(name);
    if(!state){state={original:value,last:value};saved.set(name,state);}
    else if(value!==state.last)state.original=value;
    const original=state.original;
    const translated=english?translations.get(original):[...translations.entries()].find(([,v])=>v===original)?.[0];
    const next=translated||original;
    if(next!==value)node.setAttribute(name,next);
    state.last=next;
  }
  for(const child of node.childNodes)translateNode(child,english);
}
function applyWebsiteLanguage(english, save = true) {
  document.documentElement.lang = english ? 'en' : 'ckb';
  document.documentElement.dir = english ? 'ltr' : 'rtl';
  translateNode(document.body, english);
  $('languageToggle').textContent = english ? '🌐 کوردی' : '🌐 English';
  const label = $('languageLabel'); if (label) label.textContent = english ? 'EN / KU' : 'KU / EN';
  if (save) localStorage.setItem('kurdai_site_language', english ? 'en' : 'ckb');
}
$('languageToggle').addEventListener('click', () => applyWebsiteLanguage(document.documentElement.lang !== 'en'));
const savedLanguage = localStorage.getItem('kurdai_site_language');
applyWebsiteLanguage(savedLanguage === 'en', false);
new MutationObserver(records => {
  const english = document.documentElement.lang === 'en';
  for (const record of records) {
    if(record.type==='characterData') translateNode(record.target,english);
    else if(record.type==='attributes') translateNode(record.target,english);
    else for (const node of record.addedNodes) translateNode(node,english);
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder','title','aria-label','alt'] });
updateControls(); updateDialogueSupport(); refreshAccount();
api('/api/health').then(state=>{
  if(state.registrationConfigured===false) {
    $('registerBtn').disabled=true;
    message('accountMessage','Registration is not available yet. Email verification is not configured.',true);
  }
}).catch(()=>{});


const promptTemplates = {
  cinematic: "Create a cinematic 3D animated Kurdish scene.\nStory: [describe what happens].\nCharacters: [names, ages, face, hair and clothing].\nSetting: [place, time and weather].\nAction: [one clear action from beginning to end].\nCamera: smooth cinematic movement, medium shot then close-up.\nLighting: natural cinematic light, detailed environment.\nAudio: natural dialogue in the selected Kurdish dialect only. No extra languages, no subtitles unless requested.\nContinuity: keep every character's face, age, clothing and proportions identical throughout.",
  cartoon: "Create a high-quality stylized 3D cartoon animation in an authentic Kurdish setting. Do not use live-action or photorealistic humans.\nScene: [describe the scene].\nCharacters: expressive stylized Kurdish characters wearing authentic Kurdish clothing.\nAction: [describe one simple continuous action].\nCamera: smooth animated camera movement.\nLighting and color: warm cinematic lighting, rich colors, detailed 3D environment.\nAudio: dialogue in the selected Kurdish dialect only.\nKeep character design and clothing consistent in every frame.",
  character: "Use the supplied reference images as the exact visual identity guide. Preserve each person's face shape, eyes, hair, age, skin appearance, body proportions and clothing. Do not redesign, beautify, age or replace the characters.\nScene: [describe location and action].\nCharacter actions: [who does what].\nCamera: [shot type and movement].\nLighting: [lighting].\nAudio: [exact Kurdish dialogue and speaker, in the selected dialect].\nMaintain strict visual continuity from the first frame to the last frame."
};
for (const button of document.querySelectorAll('[data-prompt-template]')) {
  button.addEventListener('click', () => {
    if (busy) return;
    const template = promptTemplates[button.dataset.promptTemplate];
    if (!template) return;
    const prompt = $('prompt');
    prompt.value = template;
    prompt.dispatchEvent(new Event('input', { bubbles: true }));
    prompt.focus();
    prompt.setSelectionRange(prompt.value.length, prompt.value.length);
  });
}

for (const id of ['prompt','language','videoMode','resolution','duration','sourceJob','aspectRatio','model','referenceImages','previousFrame']) $(id).addEventListener('input', () => { $('nativeCost').textContent = ''; $('nativeCost').classList.remove('show'); });

