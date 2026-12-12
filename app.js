/* =====================================================================
   Living Care Case — remote user test (brief v4)
   RCA MA Service Design · Group 5 · with the AA
   ---------------------------------------------------------------------
   1) Paste your Google Form details into form-config.js (FORM_CONFIG).
   2) URL flags:  ?debug=1   ?reset=1
   ===================================================================== */

/* ---------- 1. STORY CONSTANTS ---------- */
const STORY = {
  date: 'Tue 8 Dec',
  factStrip: 'Tue 14:05 · Battery 40% · Call 14:30–15:30',
  reportClock: '14:05',
  choiceClock: '14:07',
  asapEta: '15:10',
  waitPre: '15 minutes later…',
  waitClock: '14:30',
  nextUpdate1: '14:30',
  moveClock: '15:00',
  moveMsg: 'There were urgent breakdowns nearby.',
  nextUpdate2: '15:15',
  shiftMinutes: 30,
  plantedLocation: 'Riverside Retail Park, Row A',
  minWaitSeconds: 5,
  minMovedSeconds: 5,
  scenarioStartSeconds: 10,
  interMs: 2000,
  tipMs: 4000,
};
const SLOTS = ['16:00–17:00', '17:00–18:00', '18:00–19:00'];
const MAX_TEXT = 300;
const MAX_URL = 6000;
const STORE_KEY = 'aa-living-care-test-v7';
const TIP = 'Tip: tap Scenario any time.';

/* ---------- LANGUAGE ---------- */
// Copy is written in English in this file; I18N (i18n.js) maps each English string to Korean / Chinese.
const LANGS = { en: 'English', ko: '한국어', zh: '中文' };
const HTML_LANG = { en: 'en-GB', ko: 'ko', zh: 'zh-Hans' };
function L(str, vars) {
  const lang = (typeof S !== 'undefined' && S && S.lang) || 'en';
  let out = (lang !== 'en' && I18N[lang] && I18N[lang][str]) || str;
  if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
  return out;
}
function applyLang() {
  document.documentElement.lang = HTML_LANG[S.lang] || 'en-GB';
  document.title = L('Living Care Case · User Test');
}
// Report texts are pre-filled in the participant's language.
function setReportTexts() {
  S.report.description = L('A warning light came on, then the engine cut out.');
  S.report.sum = {
    location: L(STORY.plantedLocation),
    situation: L('Safe · Waiting in the car park · Phone battery low'),
    car: 'White MG HS · AB12 CDE',
    problem: L('A warning light came on, then the engine cut out. It won\'t start now.'),
  };
}

/* ---------- 2. URL FLAGS ---------- */
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
// ?reset=1 wipes saved progress and starts again from the first slide.
if (params.get('reset') === '1') {
  try { localStorage.removeItem(STORE_KEY); } catch (e) {}
  params.delete('reset');
  const q = params.toString();
  history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
}

/* ---------- 3. STATE ---------- */
function randomId() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = new Uint32Array(4);
  crypto.getRandomValues(buf);
  return 'P-' + Array.from(buf, n => abc[n % abc.length]).join('');
}
function shuffle(a) {
  const buf = new Uint32Array(a.length); crypto.getRandomValues(buf);
  for (let i = a.length - 1; i > 0; i--) { const j = buf[i] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const REASONS = ['Urgent cases came in nearby', 'The patrol had a problem', 'My report was incomplete', 'I don\'t know'];
function detectDevice() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPod|Android.+Mobile|Mobile Safari|Windows Phone/i.test(ua)) return 'mobile';
  if (/iPad|Android/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua))) return 'tablet';
  return 'desktop';
}
const REPORT_STEPS = ['r1', 'r2', 'r4', 'r5', 'r6']; // r3 (safety question) was removed
function freshState() {
  return {
    v: 7,
    lang: null,
    pid: null,
    device: detectDevice(),
    screen: 'lang',
    dir: 1,
    consent: false,
    about: { drive: '', brokenDown: '', age: '' },
    report: {
      problem: '',
      description: 'A warning light came on, then the engine cut out.',
      firstName: 'Emma', lastName: 'Clarke', phone: '+44 7700 900123',
      more: '',
      sum: {
        location: STORY.plantedLocation,
        situation: 'Safe · Waiting in the car park · Phone battery low',
        car: 'White MG HS · AB12 CDE',
        problem: 'A warning light came on, then the engine cut out. It won\'t start now.',
      },
      editing: '',
    },
    timing: { enterAbs: null },
    h1: {
      startAbs: null, endAbs: null, total: null,
      steps: { r1: 0, r2: 0, r4: 0, r5: 0, r6: 0 },
      openedDuringReport: false, addedDuringReport: [],
      whileWaitingOpened: false, addedWhileWaiting: [], pending: [],
      effort: null, expectedEffect: '',
    },
    h2: { final: null, fixed: null, changeTaps: 0, locationTaps: 0, noticed: '' },
    scen: { opens: [] },
    h3: { slot: '', decideSecs: 0, confidence: null },
    h4: {
      wait: { do: '' },
      moved: { reason: '', do: '', acceptable: null },
    },
    reasonOrder: shuffle(REASONS.slice(0, 3)),
    wrap: { change: '' },
    seen: {},
  };
}
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && s.v === 7 ? s : null;
  } catch (e) { return null; }
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {} }
function clearSaved() { try { localStorage.removeItem(STORE_KEY); } catch (e) {} }
let S = load() || freshState();

function getPath(path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), S); }
function setPath(path, val) {
  const keys = path.split('.'); const last = keys.pop();
  const obj = keys.reduce((o, k) => o[k], S); obj[last] = val; save();
}
const nowAbs = () => performance.timeOrigin + performance.now();
const secs = ms => Math.round(ms / 100) / 10;

/* ---------- 4. FLOW ---------- */
const FLOW = [
  'lang',
  'o1', 'o2', 'o3', 'o4', 'o5',
  'about',
  'sA', 'sB', 'sC',
  'r1', 'r2', 'r4', 'r5', 'r6', 'q1',
  't2', 'q2',
  'i1', 'wait', 'q5a', 'i2', 'moved', 'q5b',
  'wrap', 'debrief',
];
const SIDE = ['add', 'done'];
function next() { const i = FLOW.indexOf(S.screen); go(FLOW[Math.min(i + 1, FLOW.length - 1)], 1); }
function prev() { const i = FLOW.indexOf(S.screen); if (i > 0) go(FLOW[i - 1], -1); }

// names used in the Scenario-open log (field 12)
const SCREEN_NAMES = { r1: 'step1', r2: 'step2', r4: 'step3', r5: 'step4', r6: 'summary', t2: 'time-choice', wait: 'waiting', add: 'add-details', moved: 'slot-moved' };

/* ---------- 5. SMALL HELPERS ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const root = document.getElementById('root');
const overlayRoot = document.getElementById('overlay-root');
let timers = [];
function later(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

const toastEl = document.getElementById('toast');
function toast(msg, ms = 2200, dismissible = false) {
  toastEl.innerHTML = `<span>${esc(msg)}</span>${dismissible ? `<button type="button" class="toast-x" data-act="toast-close" aria-label="${esc(L('Dismiss tip'))}">×</button>` : ''}`;
  toastEl.classList.add('show');
  toastEl.classList.toggle('dismissible', dismissible);
  clearTimeout(toast._t); toast._t = setTimeout(hideToast, ms);
}
function hideToast() { clearTimeout(toast._t); toastEl.classList.remove('show'); }

function shiftTime(hhmm, mins) {
  const [h, m] = hhmm.split(':').map(Number);
  const t = h * 60 + m + mins;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
// ASAP → "Around 15:10"; a later slot → that slot. Moved = +30 minutes.
function arrivalWindow(moved) {
  const add = moved ? STORY.shiftMinutes : 0;
  if (!S.h3.slot || S.h3.slot === 'ASAP') return L('Around {t}', { t: shiftTime(STORY.asapEta, add) });
  const [a, b] = S.h3.slot.split('–');
  return `${shiftTime(a, add)}–${shiftTime(b, add)}`;
}
function movedPhrase() {
  if (!S.h3.slot || S.h3.slot === 'ASAP') return L('around {t}', { t: shiftTime(STORY.asapEta, STORY.shiftMinutes) });
  return arrivalWindow(true);
}

/* ---------- 6. ICONS ---------- */
const I = {
  back: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M14 8H2.5M7 3 2 8l5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m6 3 5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 6 5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true"><rect x="1" y="1" width="20" height="20" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M11 6v10M6 11h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  camera: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h3l1.5-2h6l1.5 2h3A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12.5" r="3.5" stroke="currentColor" stroke-width="1.5"/></svg>',
  mic: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  wave: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4M7.5 7v10M11 4v16M14.5 8v8M18 6v12M21 10v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  video: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="6" width="13" height="12" rx="1.5" stroke="currentColor" stroke-width="1.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  share: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9" cy="8" r="3.5" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 19.5c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5M19 8v6M16 11h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  image: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14 4H4.5A1.5 1.5 0 0 0 3 5.5v13A1.5 1.5 0 0 0 4.5 20h13a1.5 1.5 0 0 0 1.5-1.5V10" stroke="currentColor" stroke-width="1.5"/><path d="m3.5 17 5-5 4 4 2.5-2.5 4 4" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M19 2.5v6M16 5.5h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  cup: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5h12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" stroke="currentColor" stroke-width="1.5"/><path d="M16 7h2.5a2 2 0 0 1 0 4H16M3 21h14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  pin: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="9.5" r="2.5" stroke="currentColor" stroke-width="1.6"/></svg>',
  van: '<svg width="30" height="24" viewBox="0 0 30 24" fill="none" aria-hidden="true"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3H18v14H2z" stroke="#FFD300" stroke-width="1.6" stroke-linejoin="round"/><path d="M18 8h5.5l4.5 5v4h-10z" stroke="#FFD300" stroke-width="1.6" stroke-linejoin="round"/><circle cx="7" cy="18.5" r="2.5" fill="#00081C" stroke="#FFD300" stroke-width="1.6"/><circle cx="22.5" cy="18.5" r="2.5" fill="#00081C" stroke="#FFD300" stroke-width="1.6"/><text x="4.2" y="12.6" fill="#FFD300" font-family="Figtree,Arial" font-weight="900" font-style="italic" font-size="7.5">AA</text></svg>',
  status: '<svg width="58" height="12" viewBox="0 0 58 12" fill="#111" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="4.5" y="6" width="3" height="6" rx="1"/><rect x="9" y="3.5" width="3" height="8.5" rx="1"/><rect x="13.5" y="1" width="3" height="11" rx="1"/><path d="M27 3.2a8.5 8.5 0 0 1 11 0l-1.3 1.4a6.6 6.6 0 0 0-8.4 0zM29.3 5.8a5 5 0 0 1 6.4 0l-1.3 1.4a3.1 3.1 0 0 0-3.8 0zM32.5 8.2l1.6 1.8-1.6 1.7-1.6-1.7z"/><rect x="42.5" y="1.5" width="13" height="9" rx="2.5" fill="none" stroke="#111" stroke-opacity=".45"/><rect x="44" y="3" width="5.5" height="6" rx="1.2"/><rect x="56.2" y="4.5" width="1.4" height="3" rx=".6" fill-opacity=".45"/></svg>',
  scenario: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2.5" y="1.5" width="11" height="13" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M5 5.5h6M5 8h6M5 10.5h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  arrow: '<svg class="arrow" width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 9h12M10 4l5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrowL: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M15 9H3M8 4 3 9l5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
/* simple line illustrations for the wrapper slides (no logos, no photos) */
const sv = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ILL = {
  hello: sv(56, 56, '<path d="M8 12a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H24l-10 9v-9a6 6 0 0 1-6-6z"/><path d="M19 19v8M19 23h8M27 19v8M35 19v1M35 24v3"/>'),
  phone: sv(56, 56, '<rect x="16" y="5" width="24" height="46" rx="5"/><path d="M24 10h8"/><path d="M22 22h12M22 28h12M22 34h7"/>'),
  clock: sv(56, 56, '<circle cx="28" cy="28" r="19"/><path d="M28 17v11l7 5"/>'),
  van: sv(64, 56, '<path d="M5 16a3 3 0 0 1 3-3h27v26H5z"/><path d="M35 22h11l9 10v7H35z"/><circle cx="15" cy="41" r="5"/><circle cx="46" cy="41" r="5"/>'),
  tap: sv(56, 56, '<rect x="7" y="7" width="30" height="22" rx="5" stroke-dasharray="4 4"/><path d="M30 25v-3a3 3 0 0 1 6 0v10l2-2a3 3 0 0 1 4.5 4l-6 8a8 8 0 0 1-6.5 3h-1a8 8 0 0 1-8-8v-6a3 3 0 0 1 6 0"/>'),
  person: sv(56, 56, '<circle cx="28" cy="20" r="9"/><path d="M11 49c2-9 9-14 17-14s15 5 17 14"/>'),
  carWarn: sv(80, 56, '<path d="M8 38v-8l7-12a5 5 0 0 1 4-2h28a5 5 0 0 1 4 2l9 12h4a4 4 0 0 1 4 4v4"/><path d="M8 38h60"/><circle cx="20" cy="40" r="6"/><circle cx="56" cy="40" r="6"/><path d="M66 4l9 15H57z"/><path d="M66 10v4M66 17v.5"/>'),
  safe: sv(56, 56, '<path d="M28 6 46 12v13c0 12-8 20-18 24C18 45 10 37 10 25V12z"/><path d="m20 27 6 6 11-12"/>'),
  battery: sv(56, 56, '<rect x="8" y="18" width="36" height="20" rx="4"/><path d="M48 24v8"/><path d="M13 23v10M18 23v10" stroke-width="3"/>'),
  call: sv(56, 56, '<rect x="6" y="14" width="30" height="26" rx="5"/><path d="m36 23 12-7v22l-12-7"/>'),
  globe: sv(56, 56, '<circle cx="28" cy="28" r="20"/><path d="M8 28h40M28 8c6 6 8 13 8 20s-2 14-8 20M28 8c-6 6-8 13-8 20s2 14 8 20"/>'),
  aaPhone: sv(56, 56, '<rect x="16" y="5" width="24" height="46" rx="5"/><path d="M24 10h8"/><path d="M22 41h12"/>') ,
};
const DETAIL_ITEMS = [
  { id: 'Photo', icon: I.camera, s: 'Warning lights, damage or leaks' },
  { id: 'Voice note', icon: I.mic, s: 'Tell us what happened in your words' },
  { id: 'Record a sound', icon: I.wave, s: 'Any unusual sounds from your vehicle' },
  { id: 'Video', icon: I.video, s: 'Show us what\'s happening' },
];
const WAIT_ITEMS = DETAIL_ITEMS.map(d => (d.id === 'Record a sound' ? { ...d, id: 'Record sound' } : d));

/* ---------- 7. SHARED UI PIECES ---------- */
const STAGES = ['intro', 'about', 'scenario', 'T1', 'T2', 'T3', 'wrap', 'debrief'];
function topline(stage) {
  const idx = STAGES.indexOf(stage);
  return `<div class="topline"><span>${L('RCA × AA · User test')}</span><span class="dots" aria-hidden="true">${STAGES.map((p, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</span></div>`;
}
function pills(key, options) {
  const cur = getPath(key);
  return `<div class="pills">${options.map(o => {
    const [val, label] = Array.isArray(o) ? o : [o, o];
    return `<button type="button" class="pill" data-act="pick" data-key="${key}" data-val="${esc(val)}" aria-pressed="${cur === val}">${esc(L(label))}</button>`;
  }).join('')}</div>`;
}
function rating(key, question, lo, hi) {
  const cur = getPath(key);
  lo = L(lo); hi = L(hi);
  return `<fieldset class="q"><legend>${esc(L(question))}</legend>
    <div class="rate-row" role="group">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="rate-btn" data-act="pick" data-key="${key}" data-val="${n}" data-num="1" aria-pressed="${cur === n}" aria-label="${n}${n === 1 ? ' – ' + lo : n === 5 ? ' – ' + hi : ''}">${n}</button>`).join('')}</div>
    <div class="rate-ends" aria-hidden="true"><span>1 · ${esc(lo)}</span><span>5 · ${esc(hi)}</span></div></fieldset>`;
}
function choiceQ(key, question, options) {
  const cur = getPath(key);
  return `<fieldset class="q"><legend>${esc(L(question))}</legend>
    <div class="rc-list" role="radiogroup">${options.map(o => {
      const [val, label] = Array.isArray(o) ? o : [o, o];
      return `<button type="button" class="rc" role="radio" data-act="pick" data-key="${key}" data-val="${esc(val)}" aria-checked="${cur === val}" aria-pressed="${cur === val}"><span class="dot" aria-hidden="true"></span><span>${esc(L(label))}</span></button>`;
    }).join('')}</div></fieldset>`;
}
function textQ(key, label, { optional = false, rows = 3, placeholder = '' } = {}) {
  const id = 'f-' + key.replace(/\./g, '-');
  const val = getPath(key) || '';
  return `<div class="q"><label class="q-label" for="${id}">${esc(L(label))}${optional ? `<span class="hint">${L('Optional')}</span>` : ''}</label>
    <textarea class="field" id="${id}" rows="${rows}" maxlength="${MAX_TEXT}" data-bind="${key}" placeholder="${esc(placeholder)}">${esc(val)}</textarea>
    <span class="counter" data-counter="${key}">${val.length}/${MAX_TEXT}</span></div>`;
}
function primary(label, act, { require = '', extra = '' } = {}) {
  return `<button type="button" class="btn btn-primary" data-act="${act}" ${require ? `data-require="${require}"` : ''} ${extra}>${L(label)} ${I.arrow}</button>`;
}

/* app chrome */
function appShell(body, { clock = STORY.reportClock, foot = '', back = false } = {}) {
  return `<div class="app" role="region" aria-label="AA app prototype">
    <div class="app-top"><div class="app-status"><span>${clock}</span>${I.status}</div><span class="aa-logo" aria-label="AA">AA</span></div>
    <div class="app-body" id="app-body">${back ? `<button type="button" class="back-link" data-act="app-back">${I.back} ${L('Back')}</button>` : ''}${body}</div>
    ${foot ? `<div class="app-foot">${foot}</div>` : ''}
  </div>`;
}
function taskStage(task, appHtml, dock = '') {
  return `<div class="stage">
    <div class="taskbar"><div class="task-name"><b>${L(task.kicker)}</b>${L(task.title)}</div>
      <button type="button" class="scn-btn" data-act="scenario" aria-label="${esc(L('Open the scenario'))}">${I.scenario} ${L('Scenario')}</button></div>
    <p class="factstrip">${esc(L(STORY.factStrip))}</p>
    <div class="phone">${appHtml}</div>
    ${dock}
  </div>`;
}
const TASK1 = { kicker: 'Part 1 of 3', title: 'Report a breakdown' };
const TASK2 = { kicker: 'Part 2 of 3', title: 'Choose a time for help' };
const TASK3 = { kicker: 'Part 3 of 3', title: 'Wait for the patrol' };

/* ---------- 8. WRAPPER SLIDES ---------- */
const SCREENS = {};

function slide({ stage, group, body, nextBtn, back = true }) {
  const [i, n] = group;
  return `<main class="page slide ${S.dir < 0 ? 'from-left' : 'from-right'}" data-swipe-area>
    ${topline(stage)}
    <div class="slide-body">${body}</div>
    <div class="spacer"></div>
    <div class="slide-dots" aria-label="Slide ${i} of ${n}">${Array.from({ length: n }, (_, k) => `<i class="${k + 1 === i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="nav-row">
      ${back ? `<button type="button" class="btn btn-ghost" data-act="back" data-swipe="back">${I.arrowL} ${L('Back')}</button>` : '<span></span>'}
      ${nextBtn || `<button type="button" class="btn btn-primary" data-act="next" data-swipe="next">${L('Next')} ${I.arrow}</button>`}
    </div>
  </main>`;
}
const tile = svg => `<div class="ill-tile">${svg}</div>`;

SCREENS.lang = () => `<main class="page lang-page">
  <div class="topline"><span>RCA × AA</span></div>
  <div class="ill-row">${tile(ILL.globe)}</div>
  <h1 class="h2">Choose your language</h1>
  <p class="lang-sub"><span lang="ko">언어를 선택하세요</span> · <span lang="zh-Hans">请选择语言</span></p>
  <div class="lang-list">${Object.entries(LANGS).map(([k, name]) => `<button type="button" class="lang-btn" data-act="set-lang" data-val="${k}" lang="${HTML_LANG[k]}" aria-pressed="${S.lang === k}">${name}${I.arrow}</button>`).join('')}</div>
</main>`;

SCREENS.o1 = () => slide({
  stage: 'intro', group: [1, 5],
  body: `<div class="ill-row">${tile(ILL.hello)}</div>
    <h1 class="h2">${L('Hello!')}</h1>
    <p class="slide-text">${L('We are service design students at the Royal College of Art. There are no right or wrong answers, and honest criticism is the most helpful thing you can give us.')}</p>
    <div class="panel consent"><p class="panel-label">${L('Consent')}</p>
      <p>${L('This is a student project at the Royal College of Art, working with the AA. We\'re testing an app prototype, not you. It takes about 12 minutes. We don\'t collect your name, email or contact details. Your anonymous answers may appear in our presentation. You can stop at any time by closing this page. Do you agree to take part?')}</p></div>`,
  nextBtn: S.consent
    ? `<button type="button" class="btn btn-primary" data-act="next" data-swipe="next">${L('Next')} ${I.arrow}</button>`
    : `<button type="button" class="btn btn-primary" data-act="agree">${L('I agree')} ${I.arrow}</button>`,
});

SCREENS.o2 = () => slide({
  stage: 'intro', group: [2, 5],
  body: `<h1 class="h2">${L('What is the AA?')}</h1>
    <p class="slide-text">${L('The AA is the UK\'s biggest roadside breakdown service. When a member\'s car breaks down, they report it by phone or app, wait, and a patrol comes to help.')}</p>
    <ol class="strip" aria-label="${esc(L('How it works'))}">
      <li>${tile(ILL.phone)}<span>${L('Report')}</span></li>
      <li class="arr" aria-hidden="true">${I.arrow}</li>
      <li>${tile(ILL.clock)}<span>${L('Wait')}</span></li>
      <li class="arr" aria-hidden="true">${I.arrow}</li>
      <li>${tile(ILL.van)}<span>${L('Patrol arrives')}</span></li>
    </ol>`,
});

SCREENS.o3 = () => slide({
  stage: 'intro', group: [3, 5],
  body: `<h1 class="h2">${L('What you will do')}</h1>
    <p class="slide-text">${L('You will use a prototype of an AA app in three short parts:')}</p>
    <ol class="parts"><li><span class="n">1</span>${L('report a breakdown')}</li><li><span class="n">2</span>${L('choose a time for help')}</li><li><span class="n">3</span>${L('wait for the patrol')}</li></ol>
    <p class="slide-text">${L('We will ask a few quick questions after each part.')}</p>
    <p class="slide-text">${L('Answer from how you would really feel. If you are not sure, tell us. That helps too.')}</p>`,
});

SCREENS.o4 = () => slide({
  stage: 'intro', group: [4, 5],
  body: `<div class="ill-row">${tile(ILL.tap)}</div>
    <h1 class="h2">${L('It is a prototype')}</h1>
    <p class="slide-text">${L('Some buttons will not work. Cameras and location are not used. If you tap something and nothing happens, that is expected.')}</p>`,
});

function emmaCard() {
  return `<div class="person-card">
    <div class="pc-head">${tile(ILL.person)}<div><p class="pc-name">Emma Clarke</p><p class="pc-sub">${L('That\'s you in this test')}</p></div></div>
    <dl class="pc-list">
      <div><dt>${L('Phone')}</dt><dd>+44 7700 900123</dd></div>
      <div><dt>${L('Car')}</dt><dd>White MG HS · AB12 CDE</dd></div>
    </dl></div>`;
}
SCREENS.o5 = () => slide({
  stage: 'intro', group: [5, 5],
  body: `<h1 class="h2">${L('You play Emma')}</h1>
    <p class="slide-text">${L('In this test you play <strong>Emma Clarke</strong>. Some details are filled in for you. Imagine yourself in her situation.')}</p>
    ${emmaCard()}`,
});

/* About you */
SCREENS.about = () => `<main class="page ${S.dir < 0 ? 'from-left' : 'from-right'}">
  ${topline('about')}
  <p class="eyebrow">${L('About you · 4 quick questions')}</p>
  <h1 class="h2">${L('A little <em>about you</em>')}</h1>
  <fieldset class="q"><legend>${L('How often do you drive?')}</legend>${pills('about.drive', ['Weekly', 'Monthly', 'Rarely', 'Never'])}</fieldset>
  <fieldset class="q"><legend>${L('Have you ever had a car breakdown, in any country?')}</legend>${pills('about.brokenDown', ['Yes', 'No'])}</fieldset>
  <fieldset class="q"><legend>${L('Your age range')}</legend>${pills('about.age', ['18–29', '30–39', '40–59', '60+'])}</fieldset>
  <div class="spacer"></div>
  <div class="nav-row">
    <button type="button" class="btn btn-ghost" data-act="back">${I.arrowL} ${L('Back')}</button>
    ${primary('Next', 'next', { require: 'about.drive,about.brokenDown,about.age' })}
  </div>
</main>`;

/* Scenario slides */
const SCN = {
  a: `It's Tuesday, <strong>14:05</strong>. You came to a retail park car park in town to go shopping, and you parked in Row B. When you come back to your car, a warning light comes on, then the engine cuts out. <strong>It won't start now.</strong>`,
  b: `You are <strong>safe</strong>: off the road, in a busy car park. It's cold and getting dark early. Your phone battery is <strong>40%</strong>. You have a <strong>client video call from 14:30 to 15:30</strong> that you can take from your phone, or move if you need to.`,
  c: `<strong>Use the AA app to get help.</strong> You can reopen this story at any time with the yellow <strong>Scenario</strong> button at the top right. Take a moment to read it.`,
};
SCREENS.sA = () => slide({
  stage: 'scenario', group: [1, 3],
  body: `<p class="eyebrow">${L('Your scenario')}</p><div class="ill-row">${tile(ILL.carWarn)}</div>
    <h1 class="h2">${L('What happened')}</h1><p class="slide-text big">${L(SCN.a)}</p>`,
});
SCREENS.sB = () => slide({
  stage: 'scenario', group: [2, 3],
  body: `<p class="eyebrow">${L('Your scenario')}</p><div class="ill-row">${tile(ILL.safe)}${tile(ILL.battery)}${tile(ILL.call)}</div>
    <h1 class="h2">${L('Your situation')}</h1><p class="slide-text big">${L(SCN.b)}</p>`,
});
SCREENS.sC = () => slide({
  stage: 'scenario', group: [3, 3],
  body: `<p class="eyebrow">${L('Your scenario')}</p><div class="ill-row">${tile(ILL.aaPhone)}</div>
    <h1 class="h2">${L('Your task')}</h1><p class="slide-text big">${L(SCN.c)}</p>`,
  nextBtn: `<button type="button" class="btn btn-primary gated" data-act="next" data-gate="${STORY.scenarioStartSeconds}" data-gate-mode="count" data-swipe="next" aria-disabled="true">${L('Start')} <span class="gate-n"></span>${I.arrow}<span class="fill" aria-hidden="true"></span></button>`,
});
function scenarioCard() {
  return `<article class="scenario" aria-label="${esc(L('Your scenario'))}">
    <p class="clock">${L('What happened')}</p><p>${L(SCN.a)}</p>
    <p class="clock">${L('Your situation')}</p><p>${L(SCN.b)}</p>
    <p class="clock">${L('Your task')}</p><p>${L(SCN.c)}</p>
  </article>`;
}

/* ---------- 9. TASK 1 — Report ---------- */
function optCards(key, opts) {
  const cur = getPath(key);
  return `<div class="opt-list">${opts.map(([val, t, s]) => `<button type="button" class="opt" data-act="pick" data-key="${key}" data-val="${esc(val)}" aria-pressed="${cur === val}"><span><span class="t">${L(t)}</span>${s ? `<span class="s">${L(s)}</span>` : ''}</span><span class="sel">${L('Selected')}</span></button>`).join('')}</div>`;
}
function appBtn(label, act, require = '') {
  return `<button type="button" class="a-btn" data-act="${act}" ${require ? `data-require="${require}"` : ''}>${L(label)}</button>`;
}

SCREENS.r1 = () => taskStage(TASK1, appShell(`
  <p class="step">${L('Step {n} of 4', { n: 1 })}</p>
  <h1 class="a-h1">${L("What's happened?")}</h1>
  <p class="a-sub">${L("Choose the option that fits best.")}</p>
  ${optCards('report.problem', [['Won\'t start', 'Won\'t start'], ['Flat tyre', 'Flat tyre'], ['Accident', 'Accident'], ['Other', 'Other']])}
`, { foot: appBtn('Continue', 'next', 'report.problem') }));

function mapSvg() {
  return `<svg viewBox="0 0 350 190" role="img" aria-label="Map showing your location at Riverside Retail Park">
    <rect width="350" height="190" fill="#EEF1EC"/>
    <path d="M0 150 C80 140 120 175 220 160 S330 150 350 158 L350 190 L0 190Z" fill="#CFE3F0"/>
    <path d="M-10 40 L360 70" stroke="#fff" stroke-width="14"/><path d="M250 -10 L210 200" stroke="#fff" stroke-width="12"/>
    <path d="M-10 40 L360 70" stroke="#F4D56A" stroke-width="3" opacity=".8"/>
    <rect x="60" y="78" width="140" height="62" rx="4" fill="#E2E5E0"/>
    ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${72 + i * 18} 84 v18 M${72 + i * 18} 116 v18" stroke="#fff" stroke-width="2"/>`).join('')}
    <rect x="215" y="88" width="90" height="46" rx="4" fill="#D6D9D3"/>
    <text x="260" y="115" text-anchor="middle" font-family="Arial" font-size="9" fill="#777">Shops</text>
    <circle cx="128" cy="110" r="26" fill="#007781" opacity=".12"/>
    <path d="M128 112 c-9-9-14-14-14-21a14 14 0 0 1 28 0c0 7-5 12-14 21z" fill="#FFD300" stroke="#111" stroke-width="1.5"/>
    <circle cx="128" cy="91" r="5" fill="#111"/>
  </svg>`;
}
SCREENS.r2 = () => taskStage(TASK1, appShell(`
  <p class="step">${L('Step {n} of 4', { n: 2 })}</p>
  <h1 class="a-h1">${L("Where are you?")}</h1>
  <p class="a-sub">${L("We've found your location using your phone.")}</p>
  <div class="map">${mapSvg()}</div>
  <div class="loc-card"><span style="color:var(--aa-teal)">${I.pin}</span><span><span class="t">${L('Riverside Retail Park')}</span><span class="s">${L('Detected automatically')}</span></span></div>
`, { back: true, foot: appBtn('Confirm', 'next') }));

function detailRow(item, addedList, act) {
  const on = addedList.includes(item.id);
  return `<button type="button" class="row ${on ? 'is-added' : ''}" data-act="${act}" data-val="${esc(item.id)}" aria-pressed="${on}" aria-label="${esc(L(item.id))}">
    <span class="ic">${item.icon}</span><span class="tx"><span class="t">${L(item.id)}</span><span class="s">${L(item.s)}</span></span>
    <span class="end">${on ? `<span class="added">${L('Added ✓')}</span>` : I.plus}</span></button>`;
}
SCREENS.r4 = () => {
  const open = !!S.seen.r4open;
  return taskStage(TASK1, appShell(`
  <p class="step">${L('Step {n} of 4', { n: 3 })}</p>
  <h1 class="a-h1">${L("Describe what's happened to the vehicle")}</h1>
  <p class="a-sub">${L("Share what you've noticed about the issue with the vehicle. Even if you're not sure what's wrong, any extra details may help us get you back on the road quicker.")}</p>
  <label class="sr-only" for="f-desc">${L('Description')}</label>
  <textarea class="a-input a-field" id="f-desc" rows="4" maxlength="${MAX_TEXT}" data-bind="report.description">${esc(S.report.description)}</textarea>
  <button type="button" class="collapse-btn" data-act="toggle-details" aria-expanded="${open}" aria-controls="more-details">${L('Add more details (optional)')} ${I.down}</button>
  <div class="collapse-body" id="more-details" ${open ? '' : 'hidden'}>${DETAIL_ITEMS.map(it => detailRow(it, S.h1.addedDuringReport, 'add-report')).join('')}</div>
`, { back: true, foot: appBtn('Continue', 'next') }));
};

SCREENS.r5 = () => taskStage(TASK1, appShell(`
  <p class="step">${L('Step {n} of 4', { n: 4 })}</p>
  <h1 class="a-h1">${L("Personal details")}</h1>
  <div class="a-field"><label class="a-label" for="f-fn">${L('First name')}</label><input class="a-input" id="f-fn" data-bind="report.firstName" value="${esc(S.report.firstName)}" autocomplete="off"></div>
  <div class="a-field"><label class="a-label" for="f-ln">${L('Last name')}</label><input class="a-input" id="f-ln" data-bind="report.lastName" value="${esc(S.report.lastName)}" autocomplete="off"></div>
  <div class="a-field"><label class="a-label" for="f-ph">${L('Phone number (mobile if possible)')}</label><span class="a-help">${L('We\'ll send updates about your breakdown')}</span><input class="a-input" id="f-ph" type="tel" data-bind="report.phone" value="${esc(S.report.phone)}" autocomplete="off"></div>
  <h2 class="a-h2">${L('Tell us more about your situation')}</h2>
  <label class="a-help" for="f-more">${L('Optional')}</label>
  <textarea class="a-input" id="f-more" rows="4" maxlength="${MAX_TEXT}" data-bind="report.more">${esc(S.report.more)}</textarea>
`, { back: true, foot: appBtn('Continue', 'next') }));

const SUM_ROWS = [['location', 'Your location'], ['situation', 'Your situation'], ['car', 'Car'], ['problem', 'Problem']];
SCREENS.r6 = () => taskStage(TASK1, appShell(`
  <h1 class="a-h1">${L("Have we got this right?")}</h1>
  <p class="a-sub">${L("Check what we've understood before sending your report.")}</p>
  ${SUM_ROWS.map(([k, label]) => {
    const editing = S.report.editing === k;
    return `<div class="sum-row ${editing ? 'editing' : ''}">
      <div class="sum-head"><span class="k" id="lbl-${k}">${L(label)}</span>
      <button type="button" class="link-btn" data-act="${editing ? 'sum-confirm' : 'sum-edit'}" data-val="${k}" aria-label="${esc(L(editing ? 'Confirm' : 'Change') + ' · ' + L(label))}">${L(editing ? 'Confirm' : 'Change')}</button></div>
      ${editing
        ? `<input class="a-input" id="sum-${k}" aria-labelledby="lbl-${k}" data-bind="report.sum.${k}" value="${esc(S.report.sum[k])}" maxlength="200">`
        : `<p class="v">${esc(S.report.sum[k])}</p>`}
    </div>`;
  }).join('')}
`, { back: true, foot: appBtn('Send report', 'send-report') }));

/* ---------- 10. QUESTION SHEETS (bottom sheet over the dimmed app, max 3 taps) ---------- */
const DO_OPTS = ['I\'d just wait', 'I\'d check the app again', 'I\'d send a message', 'I\'d call the AA', 'Something else'];
const NA = ['not at all', 'completely'];
const EFFECT = [
  ['Yes, the patrol may come sooner', 'Sooner'],
  ['Yes, the patrol may come later', 'Later'],
  ['No, the arrival time stays the same', 'No change'],
  ['Not sure', 'Not sure'],
];
const SHEETS = {
  q1: { under: 'r6', items: () => [
    { t: 'choice', key: 'h2.noticed', label: 'Was everything on the summary correct for your situation?', options: [['No', 'Yes, all correct'], ['Yes', 'Something was wrong'], ['Not sure', 'Not sure']] }, // stored as field 11: Yes = noticed something wrong
    { t: 'rate', key: 'h1.effort', label: 'How much effort did reporting take?', ends: ['very little', 'a lot'] },
  ] },
  q2: { under: 't2', items: () => [
    { t: 'rate', key: 'h3.confidence', label: 'I\'m confident the patrol will arrive in the time I chose.', ends: NA },
  ] },
  q5a: { under: 'wait', items: () => [
    { t: 'choice', key: 'h4.wait.do', label: 'Looking at this screen, what would you do now?', options: DO_OPTS },
    ...(S.h1.addedWhileWaiting.length ? [{ t: 'choice', key: 'h1.expectedEffect', label: 'You added more details to your report. Do you think this will change when the patrol arrives?', options: EFFECT.map(e => e[0]) }] : []),
  ] },
  q5b: { under: 'moved', items: () => [
    { t: 'choice', key: 'h4.moved.reason', label: 'Why do you think your time slot changed?', options: [...(S.reasonOrder || REASONS.slice(0, 3)), REASONS[3]] },
    { t: 'choice', key: 'h4.moved.do', label: 'Looking at this screen, what would you do now?', options: DO_OPTS },
    { t: 'rate', key: 'h4.moved.acceptable', label: 'The reason for the change makes sense to me and I can accept it.', ends: NA },
  ] },
};
Object.keys(SHEETS).forEach(id => { SCREENS[id] = { sheet: id }; });

function sheetHtml(id) {
  const items = SHEETS[id].items();
  const qs = items.map(it => it.t === 'rate' ? rating(it.key, it.label, it.ends[0], it.ends[1]) : choiceQ(it.key, it.label, it.options)).join('');
  return `<div class="psheet-scrim" aria-hidden="true"></div>
  <section class="psheet" role="dialog" aria-modal="true" aria-label="${esc(L('A quick question about what you just saw.'))}" tabindex="-1">
    <button type="button" class="psheet-toggle" data-act="sheet-toggle" aria-expanded="true">
      <span class="grab" aria-hidden="true"><span></span></span>
      <span class="psheet-toggle-t" data-when="open">${L('Look at the screen again')} ${I.down}</span>
      <span class="psheet-toggle-t" data-when="lowered">${L('Back to the questions')} <span class="up">${I.down}</span></span>
    </button>
    <p class="psheet-label">${L('A quick question about what you just saw.')}</p>
    ${qs}
    <div class="psheet-foot"><button type="button" class="btn btn-primary" data-act="sheet-done" data-require-any="${items.map(i => i.key).join(',')}">${L('Continue')} ${I.arrow}</button></div>
  </section>`;
}
// Locks the app underneath (not tappable, Scenario button hidden).
function lockApp() {
  hideToast();
  document.querySelector('.modal')?.remove();
  root.querySelector('.stage')?.classList.add('sheet-open');
  root.querySelectorAll('.app, .dock, .scn-btn').forEach(el => { el.inert = true; });
}
// Lower the sheet to look at the screen again (it stays readable but not tappable); raise it to answer.
function setSheetLowered(low) {
  const sh = document.querySelector('.psheet'); if (!sh) return;
  sh.classList.toggle('lowered', low);
  document.querySelector('.psheet-scrim')?.classList.toggle('lowered', low);
  root.querySelector('.stage')?.classList.toggle('peeking', low);
  const app = root.querySelector('.app'); if (app) app.inert = !low; // un-inert so it can scroll; taps are blocked below
  sh.querySelector('.psheet-toggle')?.setAttribute('aria-expanded', String(!low));
  if (low) { S.peeks = S.peeks || {}; S.peeks[S.screen] = (S.peeks[S.screen] || 0) + 1; save(); }
}
function mountSheet(id) {
  const phone = root.querySelector('.phone');
  if (!phone) return;
  lockApp();
  phone.insertAdjacentHTML('beforeend', sheetHtml(id));
  updateGates();
  later(() => { const sh = phone.querySelector('.psheet'); if (sh) { sh.classList.add('settled'); sh.focus(); } }, 260);
}

/* ---------- 11. TASK 2 — Choose a time ---------- */
SCREENS.t2 = () => taskStage(TASK2, appShell(`
  <h1 class="a-h1">${L("When do you need us?")}</h1>
  <p class="a-sub">${L("Safe where you are? Pick a time that works for you, and help us get to urgent cases first.")}</p>
  ${optCards('h3.slot', [['ASAP', 'As soon as possible', L('Estimated arrival {t}', { t: STORY.asapEta })]])}
  <p class="or-line">${L('or choose a later time')}</p>
  ${optCards('h3.slot', SLOTS.map(s => [s, s]))}
`, { clock: STORY.choiceClock, foot: appBtn('Done', 'next', 'h3.slot') }));

/* ---------- 12. TASK 3 — Waiting (one design only) ---------- */
function trackingApp(moved) {
  const win = arrivalWindow(moved);
  const nextUp = moved ? STORY.nextUpdate2 : STORY.nextUpdate1;
  const latest = moved
    ? { t: L('Your slot moved to {w}.', { w: movedPhrase() }), b: L('Urgent cases came in nearby. We\'ll update you again by {t}.', { t: STORY.nextUpdate2 }) }
    : { t: L('We\'re still arranging your patrol.'), b: L('Your time slot is booked. We\'ll let you know when a patrol is assigned.') };
  const rows = [
    ['noop', I.share, 'Share your rescue', 'Let someone follow your progress.'],
    [moved ? 'noop' : 'open-add', I.image, 'Add more details', 'Help us better understand your breakdown.'],
    ['noop', I.cup, 'Make the wait easier', 'Find places to rest and recharge.'],
  ];
  return appShell(`
    <h1 class="a-h1" style="font-size:17px;margin-bottom:12px">${L('Track rescue')}</h1>
    <div class="track-card ${moved ? 'flash' : ''}">
      <div class="date">${L(STORY.date)}</div>
      <div class="win">${win}</div>
      <span class="van">${I.van}</span>
      <ol class="prog"><li class="done">${L('Reported')}</li><li>${L('Assigned')}</li><li>${L('Getting ready')}</li><li>${L('Arrived')}</li></ol>
    </div>
    <div class="next-up"><div class="k">${L('Next update')}<span>${nextUp}</span></div><p>${L('We\'ll update you by then, even if nothing changes.')}</p></div>
    <div class="latest-head"><h3>${L('Latest update')}</h3><span class="all">${L('All')} ${I.down}</span></div>
    <div class="update"><span class="now-chip">${L('Now')}</span><div><span class="t">${latest.t}</span><p class="b">${latest.b}</p></div></div>
    <div class="rows">${rows.map(([act, ic, t, s]) => `<button type="button" class="row" data-act="${act}"><span class="ic">${ic}</span><span class="tx"><span class="t">${L(t)}</span><span class="s">${L(s)}</span></span><span class="end">${I.chev}</span></button>`).join('')}</div>
  `, { clock: moved ? STORY.moveClock : STORY.waitClock });
}
function waitDock(seconds) {
  return `<div class="dock"><p>${L('Take your time to look at the screen.')}</p><button type="button" class="btn btn-primary gated" data-act="next" data-gate="${seconds}" data-gate-mode="appear" aria-disabled="true" hidden>${L('Next')} ${I.arrow}</button></div>`;
}
function interstitial(pre, time, msg) {
  return `<button type="button" class="inter" data-act="next" aria-label="${esc(pre + ' ' + time + '. ' + (msg || ''))}">
    <span class="bar" style="animation-duration:${STORY.interMs}ms"></span>
    ${pre ? `<p class="pre">${pre}</p>` : ''}<p class="time">${time}</p>${msg ? `<p class="msg">${msg}</p>` : ''}
    <span class="skip">${L('Tap to skip')}</span></button>`;
}
SCREENS.i1 = { inter: () => interstitial(L(STORY.waitPre), STORY.waitClock, '') };
SCREENS.wait = () => taskStage(TASK3, trackingApp(false), waitDock(STORY.minWaitSeconds));
SCREENS.i2 = { inter: () => interstitial(L('It\'s'), STORY.moveClock, L(STORY.moveMsg)) };
SCREENS.moved = () => taskStage(TASK3, trackingApp(true), waitDock(STORY.minMovedSeconds));

SCREENS.add = () => {
  const pend = S.h1.pending;
  return taskStage(TASK3, appShell(`
  <h1 class="a-h1">${L("Add more detail")}</h1>
  <p class="a-sub">${L("Extra details can help us understand your breakdown and prepare for your rescue.")}</p>
  <div class="rows">${WAIT_ITEMS.map(it => detailRow(it, pend, 'add-wait')).join('')}</div>
`, { clock: STORY.waitClock, back: true, foot: `<button type="button" class="a-btn" data-act="add-wait-done" ${pend.length ? '' : 'disabled'}>${L('Add to my report')}</button>` }));
};

/* ---------- 13. WRAP-UP, DEBRIEF, SUBMIT ---------- */
SCREENS.wrap = () => `<main class="page from-right">
  ${topline('wrap')}
  <p class="eyebrow">${L('Last bit · optional')}</p>
  <h1 class="h2">${L('Looking back on <em>the whole thing</em>')}</h1>
  ${textQ('wrap.change', 'One thing you would change?', { optional: true, rows: 3 })}
  <div class="spacer"></div>
  <div class="actions">${primary('Continue', 'next')}</div>
</main>`;

// Titles of the 21 Google Form questions, in order.
const FIELD_LABELS = [
  'Participant ID', 'Drive frequency', 'Broken down before', 'Age range',
  'H1 report time', 'H1 effort (1–5)', 'H1 added details during report', 'H1 added details while waiting',
  'H1 expected arrival if details added', 'H2 location fixed', 'H2 noticed something wrong',
  'Scenario opened', 'H3 slot chosen', 'H3 seconds to decide', 'H3 confidence (1–5)',
  'H4 waiting: what they would do', 'H4 moved: reason chosen', 'H4 moved: what they would do', 'H4 moved: acceptable (1–5)',
  'One thing to change', 'Question sheet lowered',
];
const FREE_TEXT = [19]; // 0-based indexes of free-text fields

function stamp() {
  const d = new Date(); const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const clip = (s, n = MAX_TEXT) => { s = String(s ?? '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const ob = v => (v === null || v === undefined || v === '') ? '—' : v;
// "Row B" in English, B구역/B열 in Korean, B区/B排 in Chinese — and no mention of A.
const ROW = '(구역|열|줄|区|排|列|區)';
const isRowB = t => (/row\s*b\b/i.test(t) || /,\s*b\s*$/i.test(t) || new RegExp('\\bB\\s*' + ROW, 'i').test(t) || new RegExp('B\\s*' + ROW).test(t))
  && !(/row\s*a\b/i.test(t) || new RegExp('A\\s*' + ROW).test(t));

// How often each question sheet was lowered to look at the screen again, e.g. "3 · moved 2, waiting 1".
const SHEET_NAMES = { q1: 'report', q2: 'time', q5a: 'waiting', q5b: 'moved' };
function peekText() {
  const p = S.peeks || {};
  const parts = Object.keys(SHEET_NAMES).filter(k => p[k]).map(k => `${SHEET_NAMES[k]} ${p[k]}`);
  const total = Object.values(p).reduce((a, b) => a + b, 0);
  return total ? `${total} · ${parts.join(', ')}` : '0';
}
function rawFields() {
  const a = S.about, h1 = S.h1, h2 = S.h2, h3 = S.h3, w = S.h4.wait, m = S.h4.moved;
  const steps = REPORT_STEPS.slice(0, 4).map(k => secs(h1.steps[k]).toFixed(1)).join(',');
  const during = h1.addedDuringReport.length ? `yes · ${h1.addedDuringReport.join(', ')}` : (h1.openedDuringReport ? 'no · opened' : 'no');
  const waiting = h1.addedWhileWaiting.length ? `yes · ${h1.addedWhileWaiting.join(', ')}` : (h1.whileWaitingOpened ? 'no · opened' : 'no');
  const effect = (EFFECT.find(e => e[0] === h1.expectedEffect) || [])[1];
  const finalLoc = h2.final ?? S.report.sum.location;
  const fixed = h2.fixed ?? isRowB(finalLoc);
  const opens = S.scen.opens;
  const verdict = !m.reason ? '' : m.reason === REASONS[0] ? 'correct' : m.reason === REASONS[3] ? 'don\'t know' : 'wrong';
  return [
    `${S.pid || '—'} · ${stamp()} · ${S.device} · ${(S.lang || 'en').toUpperCase()}${DEBUG ? ' · DEBUG' : ''}`,
    ob(a.drive),
    ob(a.brokenDown),
    ob(a.age),
    h1.total == null ? '—' : `total=${h1.total.toFixed(1)}; steps=${steps}; summary=${secs(h1.steps.r6).toFixed(1)}`,
    ob(h1.effort),
    during,
    waiting,
    h1.addedWhileWaiting.length ? ob(effect) : 'n.a.',
    `${fixed ? 'yes' : 'no'} · "${finalLoc}" · Change taps ${h2.changeTaps} (location ${h2.locationTaps}) · ${secs(h1.steps.r6).toFixed(1)}s`,
    ob(h2.noticed),
    opens.length ? `${opens.length} · ${opens.join(', ')}` : '0',
    h3.slot === 'ASAP' ? `ASAP (around ${STORY.asapEta})` : ob(h3.slot),
    h3.slot ? secs(h3.decideSecs).toFixed(1) : '—',
    ob(h3.confidence),
    ob(w.do),
    m.reason ? `${m.reason} · ${verdict}` : '—',
    ob(m.do),
    ob(m.acceptable),
    ob(S.wrap.change),
    peekText(),
  ].map(v => clip(v));
}
const formReady = () => !/FORM_ID/.test(FORM_CONFIG.baseUrl) && FORM_CONFIG.entries.length === 21;
const urlFrom = f => `${FORM_CONFIG.baseUrl}?usp=pp_url&${FORM_CONFIG.entries.map((id, i) => `${encodeURIComponent(id)}=${encodeURIComponent(f[i])}`).join('&')}`;
// Returns fields that fit in MAX_URL; trims the longest free-text answers if needed.
function buildFields() {
  const f = rawFields();
  let truncated = false;
  while (urlFrom(f).length > MAX_URL) {
    const i = FREE_TEXT.reduce((best, k) => (f[k].length > f[best].length ? k : best), FREE_TEXT[0]);
    if (f[i].length <= 20) break;
    f[i] = f[i].slice(0, Math.floor(f[i].length * 0.8)) + '…';
    truncated = true;
  }
  buildFields.truncated = truncated;
  return f;
}
const formUrl = () => urlFrom(buildFields());
function answersText() { return buildFields().map((v, i) => `${i + 1}. ${FIELD_LABELS[i]}: ${v}`).join('\n'); }

SCREENS.debrief = () => {
  const f = buildFields();
  const showUrl = DEBUG || !formReady();
  return `<main class="page from-right">
  ${topline('debrief')}
  <p class="eyebrow">${L('Thank you')}</p>
  <h1 class="h2">${L('Thank <em>you</em>.')}</h1>
  <div class="panel"><p>${L('One detail was deliberately wrong: the summary showed Row A, but you parked in Row B. We wanted to see whether checking the summary helps people catch mistakes. This was not a test of you.')}</p></div>
  <div class="callout">${L('A Google Form will open with your answers already filled in. Please press <strong>Submit</strong> there.')}</div>
  <p class="privacy-note">${L("Your answers are anonymous. The code (e.g. P-9247) is random and only helps us tell responses apart, together with the time and device type. We don't collect your name, email or any personal details.")}</p>
  <div class="actions" style="margin-bottom:24px">
    ${showUrl
      ? `<button type="button" class="btn btn-primary" data-act="show-url">${L('Submit results')} ${I.arrow}</button>`
      : `<a class="btn btn-primary" href="${esc(urlFrom(f))}" target="_blank" rel="noopener" data-act="submitted">${L('Submit results')} ${I.arrow}</a>`}
    <button type="button" class="btn btn-ghost" data-act="copy">${L('Copy my answers')}</button>
  </div>
  <div id="url-out"></div>
  <details class="panel" style="padding:14px 16px"><summary style="cursor:pointer;min-height:28px">${L('What will be sent ({n} answers)', { n: FIELD_LABELS.length })}</summary>
  <ol class="result-list" style="margin-top:12px">${f.map((v, i) => `<li><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="k">${FIELD_LABELS[i]}</span><span class="v">${esc(v)}</span></li>`).join('')}</ol></details>
  <p class="footer-note">${L('If the form doesn\'t open, tap “Copy my answers” and send them to the person who shared this link.')}</p>
</main>`;
};
SCREENS.done = () => `<main class="page">
  ${topline('debrief')}
  <p class="eyebrow">${L('All done')}</p>
  <h1 class="display">${L('Thank <em>you</em>.')}</h1>
  <p class="lede">${L('Remember to press <b>Submit</b> in the Google Form tab. You can close this page now.')}</p>
  <div class="spacer"></div>
  <div class="actions"><button type="button" class="btn btn-ghost" data-act="back-to-debrief">${L('I didn\'t see the form — show it again')}</button></div>
</main>`;

/* ---------- 14. NAVIGATION, TIMING, RENDER ---------- */
const TIMED = [...REPORT_STEPS, 't2'];
function leaveTiming(id) {
  if (!TIMED.includes(id) || S.timing.enterAbs == null) return;
  const dt = nowAbs() - S.timing.enterAbs;
  if (id === 't2') S.h3.decideSecs += dt; else S.h1.steps[id] += dt;
  S.timing.enterAbs = null;
}
function enterTiming(id) {
  // Step 1 starts on the first tap (see pointerdown listener); later steps start on arrival.
  if (id === 'r1') { S.timing.enterAbs = S.h1.startAbs ? nowAbs() : null; return; }
  S.timing.enterAbs = TIMED.includes(id) ? nowAbs() : null;
}

function go(id, dir = 1) {
  clearTimers();
  leaveTiming(S.screen);
  const from = S.screen;
  S.dir = dir;
  S.screen = id;
  enterTiming(id);
  save();
  // questions slide up over the same app screen, ~600 ms after the last action
  if (SHEETS[id] && SHEETS[id].under === from && root.querySelector('.phone')) {
    lockApp();
    later(() => { mountSheet(id); renderDebug(); }, 600);
    renderDebug();
    return;
  }
  render();
  window.scrollTo(0, 0);
  if (id === 'r6') hideToast(); // never a reminder on the summary screen
  const tipKey = { r1: 'tip1', t2: 'tip2', wait: 'tip3' }[id];
  if (tipKey && !S.seen[tipKey]) { S.seen[tipKey] = true; save(); later(() => toast(L(TIP), STORY.tipMs, true), 400); }
}

function render() {
  const def = SCREENS[S.screen] || SCREENS.o1;
  overlayRoot.innerHTML = '';
  document.querySelector('.modal')?.remove();
  if (typeof def === 'function') {
    root.innerHTML = def();
  } else if (def.inter) {
    root.innerHTML = '';
    overlayRoot.innerHTML = def.inter();
    later(() => { if (SCREENS[S.screen] === def) next(); }, STORY.interMs);
    overlayRoot.querySelector('.inter').focus();
  } else if (def.sheet) {
    // e.g. after a reload: draw the screen they just left, then the sheet over it
    root.innerHTML = SCREENS[SHEETS[def.sheet].under]();
    mountSheet(def.sheet);
  }
  updateGates();
  startGates();
  renderDebug();
}

const filled = k => { const v = getPath(k); return v !== null && v !== undefined && String(v).trim() !== ''; };
function updateGates() {
  document.querySelectorAll('[data-require-any]').forEach(btn => {
    const ok = btn.dataset.requireAny.split(',').some(filled);
    btn.disabled = !ok; btn.setAttribute('aria-disabled', String(!ok));
  });
  document.querySelectorAll('[data-require]').forEach(btn => {
    const ok = btn.dataset.require.split(',').every(k => { const v = getPath(k); return v !== null && v !== undefined && String(v).trim() !== ''; });
    btn.disabled = !ok;
    if (!btn.classList.contains('a-btn')) btn.setAttribute('aria-disabled', String(!ok));
  });
}
function startGates() {
  document.querySelectorAll('[data-gate]').forEach(btn => {
    const key = 'gate_' + S.screen;
    const total = Number(btn.dataset.gate);
    const startedAt = S.seen[key] || Date.now();
    if (!S.seen[key]) { S.seen[key] = startedAt; save(); }
    const mode = btn.dataset.gateMode;
    const fill = btn.querySelector('.fill');
    const n = btn.querySelector('.gate-n');
    const tick = () => {
      const p = Math.min(1, (Date.now() - startedAt) / (total * 1000));
      if (fill) fill.style.transform = `scaleX(${1 - p})`;
      if (n) n.textContent = p < 1 ? `(${Math.ceil(total * (1 - p))})` : '';
      if (p >= 1) {
        btn.setAttribute('aria-disabled', 'false');
        if (fill) fill.remove();
        if (mode === 'appear' && btn.hidden) { btn.hidden = false; btn.classList.add('appear'); }
      } else later(tick, 100);
    };
    tick();
  });
}

/* ---------- 15. EVENTS ---------- */
document.addEventListener('pointerdown', e => {
  // H1 timer starts at the first tap on Step 1
  if (S.screen === 'r1' && !S.h1.startAbs && e.target.closest('.app')) {
    S.h1.startAbs = nowAbs(); S.timing.enterAbs = S.h1.startAbs; save();
  }
}, true);

document.addEventListener('input', e => {
  const el = e.target.closest('[data-bind]');
  if (!el) return;
  setPath(el.dataset.bind, el.value.slice(0, MAX_TEXT));
  const c = document.querySelector(`[data-counter="${el.dataset.bind}"]`);
  if (c) c.textContent = `${el.value.length}/${MAX_TEXT}`;
  updateGates();
});

document.addEventListener('click', e => {
  if (root.querySelector('.stage.sheet-open') && e.target.closest('.app')) { e.preventDefault(); e.stopPropagation(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.getAttribute('aria-disabled') === 'true' || el.disabled) { e.preventDefault(); return; }
  ACTIONS[el.dataset.act]?.(el, el.dataset.val, e);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { const m = document.querySelector('.modal'); if (m) m.remove(); return; }
  if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && document.querySelector('[data-swipe-area]') && !e.target.closest('input,textarea')) {
    swipe(e.key === 'ArrowRight' ? 'next' : 'back');
  }
});

/* swipe between slides */
let touch0 = null;
document.addEventListener('touchstart', e => {
  if (!e.target.closest('[data-swipe-area]') || e.target.closest('input,textarea')) { touch0 = null; return; }
  touch0 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!touch0) return;
  const dx = e.changedTouches[0].clientX - touch0.x;
  const dy = e.changedTouches[0].clientY - touch0.y;
  touch0 = null;
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  swipe(dx < 0 ? 'next' : 'back');
}, { passive: true });
let sheetTouch = null;
document.addEventListener('touchstart', e => {
  const sh = e.target.closest('.psheet');
  sheetTouch = sh && (e.target.closest('.psheet-toggle') || sh.scrollTop <= 0) ? e.touches[0].clientY : null;
}, { passive: true });
document.addEventListener('touchend', e => {
  if (sheetTouch == null) return;
  const dy = e.changedTouches[0].clientY - sheetTouch; sheetTouch = null;
  const sh = document.querySelector('.psheet'); if (!sh) return;
  if (dy > 50 && !sh.classList.contains('lowered')) setSheetLowered(true);
  else if (dy < -50 && sh.classList.contains('lowered')) setSheetLowered(false);
}, { passive: true });
function swipe(which) {
  const btn = document.querySelector(`[data-swipe="${which}"]`);
  if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') return;
  btn.click();
}

const ACTIONS = {
  next: () => next(),
  back: () => prev(),
  noop: () => {},
  agree: () => { S.consent = true; if (!S.pid) S.pid = randomId(); next(); },
  'set-lang': (el, val) => { chooseLang(val); next(); },
  'toast-close': () => hideToast(),
  'app-back': () => { if (S.screen === 'add') { go('wait', -1); return; } prev(); },
  pick: (el, val) => {
    const key = el.dataset.key;
    const v = el.dataset.num ? Number(val) : val;
    setPath(key, v);
    document.querySelectorAll(`[data-act="pick"][data-key="${key}"]`).forEach(b => {
      const on = b.dataset.val === String(val);
      b.setAttribute('aria-pressed', String(on));
      if (b.getAttribute('role') === 'radio') b.setAttribute('aria-checked', String(on));
    });
    updateGates();
  },
  scenario: () => {
    S.scen.opens.push(SCREEN_NAMES[S.screen] || S.screen); save();
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(L('Your scenario'))}" tabindex="-1">
      <div class="sheet-top"><p class="eyebrow">${L('Your scenario')}</p><button type="button" class="chip-btn" data-act="close-modal">${L('Close')}</button></div>${scenarioCard()}
      <div class="actions"><button type="button" class="btn btn-ghost" data-act="close-modal">${L('Back to the app')}</button></div></section>`;
    m.addEventListener('click', ev => { if (ev.target === m) m.remove(); });
    document.body.appendChild(m);
    m.querySelector('.sheet').focus();
    renderDebug();
  },
  'close-modal': el => el.closest('.modal')?.remove(),

  /* sheets */
  'sheet-toggle': () => setSheetLowered(!document.querySelector('.psheet')?.classList.contains('lowered')),
  'sheet-done': el => {
    // every question on the sheet still needs an answer: bring the next unanswered one into view
    const missing = el.dataset.requireAny.split(',').find(k => !filled(k));
    if (missing) {
      const q = document.querySelector(`.psheet [data-key="${missing}"]`)?.closest('.q');
      if (q) { q.scrollIntoView({ behavior: 'smooth', block: 'center' }); q.classList.remove('q-missing'); void q.offsetWidth; q.classList.add('q-missing'); }
      return;
    }
    el.disabled = true;
    document.querySelector('.psheet')?.classList.add('closing');
    document.querySelector('.psheet-scrim')?.classList.add('closing');
    later(() => next(), 250);
  },

  /* Task 1 */
  'toggle-details': el => {
    const body = document.getElementById('more-details');
    const open = body.hidden;
    body.hidden = !open;
    el.setAttribute('aria-expanded', String(open));
    S.seen.r4open = open;
    if (open) S.h1.openedDuringReport = true;
    save();
  },
  'add-report': (el, val) => {
    const list = S.h1.addedDuringReport;
    const i = list.indexOf(val); if (i >= 0) list.splice(i, 1); else list.push(val);
    save();
    el.outerHTML = detailRow(DETAIL_ITEMS.find(d => d.id === val), list, 'add-report');
  },
  'sum-edit': (el, k) => {
    S.h2.changeTaps += 1;
    if (k === 'location') S.h2.locationTaps += 1;
    S.report.editing = k; save(); rerenderKeepScroll();
    const inp = document.getElementById('sum-' + k);
    if (inp) { inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n); }
  },
  'sum-confirm': (el, k) => {
    const inp = document.getElementById('sum-' + k);
    if (inp) S.report.sum[k] = inp.value.trim() || S.report.sum[k];
    S.report.editing = ''; save(); rerenderKeepScroll();
  },
  'send-report': () => {
    if (S.report.editing) {
      const inp = document.getElementById('sum-' + S.report.editing);
      if (inp) S.report.sum[S.report.editing] = inp.value.trim() || S.report.sum[S.report.editing];
      S.report.editing = '';
    }
    const end = nowAbs();
    S.h1.endAbs = end;
    S.h1.total = S.h1.startAbs ? secs(end - S.h1.startAbs) : null;
    const final = S.report.sum.location.trim();
    S.h2.final = final;
    S.h2.fixed = isRowB(final);
    save();
    next();
  },

  /* Task 3 */
  'open-add': () => { S.h1.whileWaitingOpened = true; S.h1.pending = []; save(); go('add'); },
  'add-wait': (el, val) => {
    const list = S.h1.pending;
    const i = list.indexOf(val); if (i >= 0) list.splice(i, 1); else list.push(val);
    save(); rerenderKeepScroll();
  },
  'add-wait-done': () => {
    S.h1.pending.forEach(x => { if (!S.h1.addedWhileWaiting.includes(x)) S.h1.addedWhileWaiting.push(x); });
    S.h1.pending = []; save();
    go('wait', -1);
    toast(L('Added to your report'));
  },

  /* Submit */
  'show-url': () => {
    const out = document.getElementById('url-out');
    const url = formUrl();
    const note = formReady() ? 'Debug mode: the form URL is shown instead of opened.' : L('The Google Form isn\'t connected yet. Please use “Copy my answers”.');
    out.innerHTML = `<div class="panel"><p class="panel-label">${DEBUG ? 'Debug · Form URL' : L('Form not connected')}</p><p class="muted small" style="margin-bottom:10px">${note}</p>${DEBUG ? `<div class="urlbox">${esc(url)}</div><p class="small muted" style="margin-top:8px">${url.length} characters${buildFields.truncated ? ' · WARNING: some long answers were shortened to fit' : ''}</p>` : ''}</div>`;
  },
  submitted: () => {
    clearSaved();
    setTimeout(() => { S.screen = 'done'; render(); }, 300);
  },
  'back-to-debrief': () => { S.screen = 'debrief'; render(); },
  copy: async () => {
    const text = `Living Care Case user test\n${answersText()}`;
    try { await navigator.clipboard.writeText(text); toast(L('Copied ✓')); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(L('Copied ✓')); } catch (_) { toast(L('Could not copy — please screenshot this page')); } ta.remove();
    }
  },
};

function rerenderKeepScroll() {
  const body = document.getElementById('app-body');
  const y = body ? body.scrollTop : 0;
  render();
  const nb = document.getElementById('app-body');
  if (nb) nb.scrollTop = y;
}

/* ---------- 16. DEBUG ---------- */
function renderDebug() {
  if (!DEBUG) return;
  const host = document.getElementById('debug-root');
  const open = host.dataset.open === '1';
  const all = [...FLOW, ...SIDE];
  const url = formUrl();
  host.innerHTML = `<button type="button" class="dbg-toggle" id="dbg-t">DEBUG · ${esc(S.screen)}</button>
  ${open ? `<div class="dbg">
    <div class="r"><select id="dbg-s" aria-label="Skip to step">${all.map(s => `<option ${s === S.screen ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <button type="button" id="dbg-go">Go</button><button type="button" id="dbg-reset">Reset all</button></div>
    <p>form: ${formReady() ? 'connected' : 'PLACEHOLDER'} · URL ${url.length} chars${buildFields.truncated ? ' · <b style="color:#f66">TRUNCATED</b>' : ''}</p>
    <pre>${esc(answersText())}</pre>
    <details><summary>Raw state</summary><pre>${esc(JSON.stringify(S, null, 1))}</pre></details>
    <details><summary>Form URL</summary><pre>${esc(url)}</pre></details>
  </div>` : ''}`;
  host.querySelector('#dbg-t').onclick = () => { host.dataset.open = open ? '0' : '1'; renderDebug(); };
  if (open) {
    host.querySelector('#dbg-go').onclick = () => { const id = host.querySelector('#dbg-s').value; if (!S.pid) S.pid = randomId(); S.consent = true; go(id); };
    host.querySelector('#dbg-reset').onclick = () => { clearSaved(); S = freshState(); applyLang(); go('lang'); };
  }
}

/* ---------- 17. BOOT ---------- */
function chooseLang(lang) {
  if (!LANGS[lang]) return;
  const changed = S.lang !== lang;
  S.lang = lang;
  // texts typed in the report stay as they are once Part 1 has started
  if (changed && !S.h1.startAbs) setReportTexts();
  applyLang(); save();
}
// ?lang=ko or ?lang=zh preselects a language and skips the language screen
const URL_LANG = params.get('lang');
if (LANGS[URL_LANG] && S.screen === 'lang') { chooseLang(URL_LANG); S.screen = 'o1'; }
if (!SCREENS[S.screen]) S.screen = 'lang';
applyLang();
// on reload, don't resume inside a timed interstitial — move on to its next screen
if (SCREENS[S.screen].inter) S.screen = FLOW[FLOW.indexOf(S.screen) + 1];
render();
