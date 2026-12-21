/* =====================================================================
   Virtual AI Teacher & Mock Interviewer: frontend logic (Vanilla JS)
   ===================================================================== */

/* ===================== CONFIG: EDIT THESE TWO VALUES ===================== */
const CONFIG = {
  // 1) OAuth 2.0 Client ID from Google Cloud Console (APIs & Services -> Credentials / Google Auth Platform -> Clients).
  GOOGLE_CLIENT_ID: '329587248816-7cn960tle6q14061k6osu1ddv4mf9sn0.apps.googleusercontent.com',

  // 2) Your backend URL. Local dev uses localhost:3000 automatically; replace the Render URL after deploying.
  API_BASE_URL: ['localhost', '127.0.0.1'].includes(location.hostname)
    ? 'http://localhost:3000'
    : 'https://vitual-interview-api.onrender.com',
};
/* ======================================================================== */

const SILENCE_MS = 2200;              // pause length that ends a spoken answer
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SPEECH_LANG = 'en-US';

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

const $ = (id) => document.getElementById(id);

const state = {
  token: null,
  user: null,
  resumeText: '',
  resumeName: '',
  targetRole: '',
  history: [],            // [{ role: 'user' | 'assistant', content }]
  active: false,
  busy: false,
  speaking: false,
  micOn: true,
  camOn: true,
  stream: null,
  audioCtx: null,
  analyser: null,
  rafId: null,
  timerId: null,
  startedAt: 0,
  teacherState: 'idle',
  speechToken: null,
  pendingRetry: null,
  questionCount: 0,
};

/* ============================== UI helpers ============================== */
function showScreen(name) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
  $('topbar').hidden = name === 'login';
}

let toastTimer;
function toast(msg, ms = 4500) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}

const STATUS_TEXT = {
  idle: 'Ready',
  listening: 'Watching & listening…',
  thinking: 'Thinking…',
  speaking: 'Speaking…',
  muted: 'Mic muted. Type your answer below',
  waiting: 'Type your answer below',
};
function setTeacherState(s) {
  state.teacherState = s;
  $('teacher-panel').dataset.state = s;
  $('teacher-status').textContent = STATUS_TEXT[s] || '';
}

function addMsg(role, text, action) {
  const el = document.createElement('div');
  el.className = `msg msg-${role}`;
  const who = document.createElement('div');
  who.className = 'who';
  who.textContent = role === 'teacher' ? 'Aria' : role === 'you' ? state.user?.given_name || 'You' : 'Note';
  const body = document.createElement('div');
  body.className = 'body';
  body.textContent = text;
  el.append(who, body);
  if (action) {
    const b = document.createElement('button');
    b.className = 'btn-link';
    b.textContent = action.label;
    b.onclick = () => { b.remove(); action.fn(); };
    el.append(b);
  }
  const box = $('transcript');
  box.append(el);
  box.scrollTop = box.scrollHeight;
}

function showCaption(text) { $('live-caption').textContent = text; }

/* ============================ Google sign-in ============================ */
function decodeJwt(token) {
  const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const json = decodeURIComponent(
    atob(b64).split('').map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
  );
  return JSON.parse(json);
}

const BUTTON_OPTS = { theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', width: 300 };

function initGoogle(attempt = 0) {
  if (!window.google?.accounts?.id) {
    if (attempt > 50) {
      $('login-error').textContent = 'Could not load Google Sign-In. Check your connection or ad blocker and reload.';
      $('login-error').hidden = false;
      return;
    }
    return setTimeout(() => initGoogle(attempt + 1), 200);
  }
  if (CONFIG.GOOGLE_CLIENT_ID.startsWith('YOUR_')) {
    $('login-error').textContent = 'Setup needed: put your GOOGLE_CLIENT_ID at the top of app.js.';
    $('login-error').hidden = false;
  }
  google.accounts.id.initialize({
    client_id: CONFIG.GOOGLE_CLIENT_ID,
    callback: onGoogleCredential,
    ux_mode: 'popup',
    auto_select: false,
    cancel_on_tap_outside: true,
  });
  google.accounts.id.renderButton($('google-btn'), BUTTON_OPTS);
}

function onGoogleCredential(resp) {
  if (!resp?.credential) return toast('Google sign-in did not complete. Please try again.');
  const payload = decodeJwt(resp.credential);

  // Re-authentication during an interview: keep everything and retry the pending request.
  if (state.user && payload.sub === state.user.sub && state.pendingRetry) {
    state.token = resp.credential;
    sessionStorage.setItem('vat_token', resp.credential);
    $('reauth-modal').hidden = true;
    const retry = state.pendingRetry;
    state.pendingRetry = null;
    retry();
    return;
  }
  signIn(resp.credential);
}

function signIn(token) {
  const p = decodeJwt(token);
  state.token = token;
  state.user = { sub: p.sub, name: p.name, given_name: p.given_name || (p.name || '').split(' ')[0], email: p.email, picture: p.picture };
  sessionStorage.setItem('vat_token', token);
  $('user-name').textContent = state.user.name || state.user.email;
  $('dash-name').textContent = state.user.given_name || 'there';
  $('user-tag').textContent = state.user.given_name || 'You';
  if (state.user.picture) $('user-avatar').src = state.user.picture;
  $('user-avatar').hidden = !state.user.picture;
  showScreen('dashboard');
}

function restoreSession() {
  const token = sessionStorage.getItem('vat_token');
  if (!token) return;
  try {
    if (decodeJwt(token).exp * 1000 > Date.now() + 60_000) signIn(token);
    else sessionStorage.removeItem('vat_token');
  } catch { sessionStorage.removeItem('vat_token'); }
  const saved = sessionStorage.getItem('vat_resume');
  if (saved && state.token) {
    try {
      const { name, text } = JSON.parse(saved);
      setResume(name, text);
    } catch { /* ignore */ }
  }
}

function signOut() {
  if (state.active) { state.active = false; stopListening(); stopSpeaking(); cleanupMedia(); stopTimer(); }
  state.token = null;
  state.user = null;
  state.pendingRetry = null;
  sessionStorage.removeItem('vat_token');
  sessionStorage.removeItem('vat_resume');
  window.google?.accounts?.id?.disableAutoSelect();
  $('reauth-modal').hidden = true;
  $('feedback-modal').hidden = true;
  resetResume();
  showScreen('login');
}

function requestReauth(retry) {
  state.pendingRetry = retry;
  $('reauth-modal').hidden = false;
  window.google?.accounts?.id?.renderButton($('reauth-btn'), BUTTON_OPTS);
}

/* ================================ API ================================= */
async function apiPost(path, body) {
  let res;
  try {
    res = await fetch(`${CONFIG.API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. If it is on Render\'s free plan it may be waking up: wait 30–60 seconds and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    const err = new Error(data.error || 'Session expired.');
    err.code = 'AUTH';
    throw err;
  }
  if (!res.ok) throw new Error(data.error || `Server error (${res.status}).`);
  return data;
}

/* =========================== Resume parsing =========================== */
function readFile(file, as) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read the file.'));
    as === 'text' ? r.readAsText(file) : r.readAsArrayBuffer(file);
  });
}

async function extractPdf(buffer) {
  if (!window.pdfjsLib) throw new Error('PDF reader failed to load. Check your connection and reload.');
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  let out = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    out += content.items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join('') + '\n\n';
  }
  return out;
}

async function extractDocx(buffer) {
  if (!window.mammoth) throw new Error('DOCX reader failed to load. Check your connection and reload.');
  const { value } = await mammoth.extractRawText({ arrayBuffer: buffer });
  return value;
}

function setResumeStatus(kind, name, meta) {
  $('resume-status').hidden = false;
  const badge = $('rs-badge');
  badge.className = 'rs-badge ' + (kind === 'ready' ? 'ok' : kind === 'error' ? 'err' : 'busy');
  badge.textContent = kind === 'ready' ? '✓' : kind === 'error' ? '!' : '';
  $('rs-name').textContent = name;
  $('rs-meta').textContent = meta;
}

function setResume(name, text) {
  state.resumeText = text;
  state.resumeName = name;
  const words = text.split(/\s+/).filter(Boolean).length;
  setResumeStatus('ready', name, `${words.toLocaleString()} words extracted. Ready to start.`);
  $('rs-preview').textContent = text.slice(0, 4000) + (text.length > 4000 ? '\n…' : '');
  $('rs-preview-wrap').hidden = false;
  $('start-btn').disabled = false;
}

function resetResume() {
  state.resumeText = '';
  state.resumeName = '';
  $('resume-status').hidden = true;
  $('rs-preview-wrap').hidden = true;
  $('start-btn').disabled = true;
  $('resume-input').value = '';
}

async function handleFile(file) {
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['pdf', 'docx', 'txt'].includes(ext)) return toast('Please upload a PDF, DOCX or TXT file.');
  if (file.size > MAX_FILE_BYTES) return toast('That file is over 5 MB. Please upload a smaller resume.');

  $('start-btn').disabled = true;
  $('rs-preview-wrap').hidden = true;
  setResumeStatus('busy', file.name, 'Reading your resume…');
  try {
    let text;
    if (ext === 'txt') text = await readFile(file, 'text');
    else if (ext === 'pdf') text = await extractPdf(await readFile(file, 'buffer'));
    else text = await extractDocx(await readFile(file, 'buffer'));

    text = text.replace(/\u0000/g, '').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length < 50) {
      throw new Error('Very little text was found. If this is a scanned/image PDF, upload a DOCX or TXT version instead.');
    }
    setResume(file.name, text);
    try { sessionStorage.setItem('vat_resume', JSON.stringify({ name: file.name, text })); } catch { /* storage full: ignore */ }
  } catch (err) {
    state.resumeText = '';
    setResumeStatus('error', file.name, err.message || 'Could not read this file.');
  }
}

/* ========================= Speech synthesis (TTS) ========================= */
let voices = [];
function loadVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
if (window.speechSynthesis) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}
function pickVoice() {
  const preferred = ['Microsoft Aria Online', 'Microsoft Jenny Online', 'Google UK English Female', 'Google US English', 'Samantha', 'Karen', 'Moira'];
  for (const name of preferred) {
    const v = voices.find((x) => x.name.startsWith(name));
    if (v) return v;
  }
  return voices.find((v) => v.lang?.startsWith('en')) || null;
}

function speak(text) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) return resolve();
    speechSynthesis.cancel();
    // Chrome cuts off long utterances, so speak sentence by sentence.
    const chunks = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || [text];
    const token = Symbol('speech');
    state.speechToken = token;
    state.speaking = true;
    setTeacherState('speaking');
    let i = 0;
    const finish = () => {
      if (state.speechToken === token) state.speechToken = null;
      state.speaking = false;
      resolve();
    };
    const next = () => {
      if (state.speechToken !== token || !state.active || i >= chunks.length) return finish();
      const u = new SpeechSynthesisUtterance(chunks[i++].trim());
      const v = pickVoice();
      if (v) u.voice = v;
      u.lang = v?.lang || SPEECH_LANG;
      u.rate = 1;
      u.pitch = 1.05;
      u.onend = next;
      u.onerror = next;
      speechSynthesis.speak(u);
    };
    next();
  });
}

function stopSpeaking() {
  state.speechToken = null;
  state.speaking = false;
  window.speechSynthesis?.cancel();
}

/* ======================= Speech recognition (STT) ======================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
let wantListen = false;
let voiceBlocked = false;
let finalText = '';
let heardText = '';
let silenceTimer = null;

function setupRecognition() {
  if (!SR) return;
  rec = new SR();
  rec.lang = SPEECH_LANG;
  rec.continuous = true;
  rec.interimResults = true;

  rec.onresult = (e) => {
    if (!wantListen) return;
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript + ' ';
      else interim += r[0].transcript;
    }
    heardText = (finalText + interim).trim();
    showCaption(heardText);
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(submitSpeech, SILENCE_MS);
  };

  rec.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      voiceBlocked = true;
      wantListen = false;
      addMsg('system', 'Voice input is blocked in this browser. Allow microphone access, or type your answers below.');
      setTeacherState('waiting');
    }
    // 'no-speech', 'aborted' and 'network' are handled by the auto-restart in onend.
  };

  rec.onend = () => {
    if (wantListen && !voiceBlocked) {
      try { rec.start(); } catch { /* already running */ }
    }
  };
}

function startListening() {
  if (!rec || voiceBlocked || !state.micOn || !state.active || state.busy || state.speaking) return;
  finalText = '';
  heardText = '';
  wantListen = true;
  try { rec.start(); } catch { /* already running */ }
  setTeacherState('listening');
}

function stopListening() {
  wantListen = false;
  clearTimeout(silenceTimer);
  try { rec?.abort(); } catch { /* ignore */ }
  showCaption('');
}

function submitSpeech() {
  const text = heardText.trim();
  if (!text || state.busy || !state.active) return;
  finalText = '';
  heardText = '';
  askAI(text);
}

function afterTeacherTurn() {
  if (!state.active || state.busy || state.speaking) return;
  if (state.micOn && rec && !voiceBlocked) startListening();
  else setTeacherState(state.micOn ? 'waiting' : 'muted');
}

/* ========================== Interview flow ========================== */
async function askAI(userText, { echo = true } = {}) {
  if (state.busy || !state.active) return;
  state.busy = true;
  stopListening();
  if (userText) {
    state.history.push({ role: 'user', content: userText });
    if (echo) addMsg('you', userText);
    $('teacher-caption').textContent = '';
  }
  setTeacherState('thinking');

  let reply;
  try {
    ({ reply } = await apiPost('/api/interview', {
      resume: state.resumeText,
      targetRole: state.targetRole,
      history: state.history,
      mode: 'chat',
    }));
  } catch (err) {
    if (userText) state.history.pop(); // keep history clean so a retry doesn't duplicate the answer
    state.busy = false;
    if (!state.active) return;
    if (err.code === 'AUTH') {
      setTeacherState('idle');
      requestReauth(() => askAI(userText, { echo: false }));
      return;
    }
    addMsg('system', err.message, { label: 'Retry', fn: () => askAI(userText, { echo: false }) });
    afterTeacherTurn();
    return;
  }

  state.busy = false;
  if (!state.active) return;
  state.history.push({ role: 'assistant', content: reply });
  addMsg('teacher', reply);
  state.questionCount += 1;
  $('q-count').textContent = state.questionCount;
  $('teacher-caption').textContent = reply;
  await speak(reply);
  afterTeacherTurn();
}

async function startInterview() {
  if (!state.resumeText) return toast('Upload your resume first.');
  // Unlock speech synthesis on iOS/Safari while we still have the click gesture.
  if (window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance(''));

  state.targetRole = $('role-input').value.trim();
  state.history = [];
  state.active = true;
  state.busy = false;
  state.micOn = true;
  state.camOn = true;
  voiceBlocked = false;
  $('transcript').innerHTML = '';
  $('cam-off').hidden = true;
  state.questionCount = 0;
  $('q-count').textContent = '0';
  $('teacher-caption').textContent = '';
  $('room-role').textContent = state.targetRole || 'General interview';
  updateControls();
  showScreen('room');
  setTeacherState('idle');
  $('teacher-status').textContent = 'Turning on your camera…';

  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    $('user-video').srcObject = state.stream;
    setupMeter(state.stream);
  } catch (err) {
    $('cam-off').hidden = false;
    $('cam-off-text').textContent = 'Camera unavailable';
    addMsg('system', `Camera/microphone unavailable (${err.name || 'error'}). You can still continue by typing your answers.`);
  }

  if (!SR) addMsg('system', 'Voice answers need Chrome or Edge. In this browser, type your answers in the box below; Aria will still speak.');
  if (!rec) setupRecognition();

  startAnimation();
  startTimer();
  askAI(null);
}

async function endInterview() {
  if (!state.active) return;
  state.active = false;
  state.busy = false;
  stopListening();
  stopSpeaking();
  cleanupMedia();
  stopTimer();
  setTeacherState('idle');

  $('feedback-modal').hidden = false;
  const box = $('feedback-text');
  if (!state.history.some((m) => m.role === 'user')) {
    box.classList.remove('loading');
    box.textContent = 'You ended the interview before answering any questions. Start again whenever you\'re ready.';
    return;
  }
  fetchFeedback();
}

async function fetchFeedback() {
  const box = $('feedback-text');
  box.textContent = '';
  box.classList.add('loading');
  try {
    const { reply } = await apiPost('/api/interview', {
      resume: state.resumeText,
      targetRole: state.targetRole,
      history: state.history,
      mode: 'feedback',
    });
    box.classList.remove('loading');
    box.textContent = reply;
  } catch (err) {
    box.classList.remove('loading');
    if (err.code === 'AUTH') {
      box.textContent = 'Sign in again to see your feedback.';
      requestReauth(fetchFeedback);
      return;
    }
    box.textContent = `Could not generate feedback: ${err.message}`;
  }
}

function downloadTranscript() {
  const name = state.user?.given_name || 'You';
  const lines = state.history.map((m) => `${m.role === 'assistant' ? 'Aria' : name}: ${m.content}`);
  const feedback = $('feedback-text').textContent;
  const text = `Mock interview transcript\nDate: ${new Date().toLocaleString()}\nRole: ${state.targetRole || 'not specified'}\n\n${lines.join('\n\n')}\n\n--- Feedback ---\n${feedback}\n`;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'mock-interview-transcript.txt' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ======================== Media, meter & controls ======================== */
function setupMeter(stream) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    state.audioCtx = new Ctx();
    const src = state.audioCtx.createMediaStreamSource(stream);
    state.analyser = state.audioCtx.createAnalyser();
    state.analyser.fftSize = 64;
    src.connect(state.analyser);
  } catch { state.analyser = null; }
}

function startAnimation() {
  const bars = [...document.querySelectorAll('#wave span')];
  const data = new Uint8Array(32);
  const loop = (t) => {
    if (!state.active) return;
    if (state.analyser) state.analyser.getByteFrequencyData(data);
    bars.forEach((bar, i) => {
      let h = 6;
      if (state.teacherState === 'listening' && state.micOn && state.analyser) {
        h = 6 + (data[i + 1] / 255) * 50;
      } else if (state.teacherState === 'listening') {
        h = 8 + Math.abs(Math.sin(t / 400 + i * 0.5)) * 10;
      } else if (state.teacherState === 'speaking') {
        h = 10 + Math.abs(Math.sin(t / 130 + i * 0.75)) * 36;
      } else if (state.teacherState === 'thinking') {
        h = 6 + Math.abs(Math.sin(t / 300 + i * 0.4)) * 8;
      }
      bar.style.height = `${h}px`;
    });
    state.rafId = requestAnimationFrame(loop);
  };
  cancelAnimationFrame(state.rafId);
  state.rafId = requestAnimationFrame(loop);
}

function cleanupMedia() {
  state.stream?.getTracks().forEach((t) => t.stop());
  state.stream = null;
  $('user-video').srcObject = null;
  try { state.audioCtx?.close(); } catch { /* ignore */ }
  state.audioCtx = null;
  state.analyser = null;
  cancelAnimationFrame(state.rafId);
}

function updateControls() {
  const mic = $('mic-btn');
  mic.classList.toggle('off', !state.micOn);
  mic.querySelector('span').textContent = state.micOn ? 'Mute' : 'Unmute';
  const cam = $('cam-btn');
  cam.classList.toggle('off', !state.camOn);
  cam.querySelector('span').textContent = state.camOn ? 'Camera off' : 'Camera on';
}

function toggleMic() {
  state.micOn = !state.micOn;
  state.stream?.getAudioTracks().forEach((t) => (t.enabled = state.micOn));
  updateControls();
  if (!state.micOn) {
    stopListening();
    if (!state.busy && !state.speaking) setTeacherState('muted');
  } else {
    afterTeacherTurn();
  }
}

function toggleCam() {
  const tracks = state.stream?.getVideoTracks() || [];
  if (!tracks.length) return toast('No camera is available.');
  state.camOn = !state.camOn;
  tracks.forEach((t) => (t.enabled = state.camOn));
  $('cam-off-text').textContent = 'Camera off';
  $('cam-off').hidden = state.camOn;
  updateControls();
}

function startTimer() {
  state.startedAt = Date.now();
  $('timer').textContent = '00:00';
  clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    const s = Math.floor((Date.now() - state.startedAt) / 1000);
    $('timer').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }, 1000);
}
function stopTimer() { clearInterval(state.timerId); }

/* ============================== Wiring ============================== */
function wire() {
  $('signout-btn').onclick = signOut;
  $('reauth-cancel').onclick = signOut;

  const input = $('resume-input');
  input.onchange = () => handleFile(input.files[0]);
  const dz = $('dropzone');
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));

  $('start-btn').onclick = startInterview;
  $('mic-btn').onclick = toggleMic;
  $('cam-btn').onclick = toggleCam;
  $('end-btn').onclick = endInterview;

  $('chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('chat-input').value.trim();
    if (!v || !state.active) return;
    if (state.busy) return toast('Aria is thinking. One moment…', 2000);
    $('chat-input').value = '';
    stopSpeaking();
    stopListening();
    askAI(v);
  });

  $('back-btn').onclick = () => { $('feedback-modal').hidden = true; showScreen('dashboard'); };
  $('download-btn').onclick = downloadTranscript;

  window.addEventListener('beforeunload', () => { stopSpeaking(); cleanupMedia(); });
}

wire();
restoreSession();
initGoogle();
