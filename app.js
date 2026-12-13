/* =====================================================================
   Living Care Case — remote user test (v6b: paired comparison, as-is vs redesign)
   RCA MA Service Design · Group 5 · with the AA
   ---------------------------------------------------------------------
   1) Paste your Google Form details into form-config.js (FORM_CONFIG).
   2) URL flags:  ?debug=1   ?reset=1   ?lang=ko|zh|en
   ===================================================================== */

/* ---------- 1. STORY CONSTANTS ---------- */
const STORY = {
  appClock: '14:15',
  asapEta: '15:10',                                   // F3, version A
  plantedLocation: 'Riverside Retail Park, Row A',    // F2, version B (the scenario says Row B)
  f5: {
    date: 'Mon 7 Dec',
    clock: '14:15', clockAfter: '14:20',
    aEta: '15:10', aEtaAfter: '15:40',
    bWin: '14:50–15:20', bWinAfter: '15:20–15:50',
    nextBefore: '14:30', nextAfter: '14:50',
  },
  preSheetSeconds: 10,     // F5: how long they look at the first state before the first question
  changeAfterSeconds: 8,   // F5: seconds after that question until the time changes
  afterChangeSeconds: 3,   // F5: minimum time on the changed screen; then they tap Next
  doneScreenMs: 2500,      // F2 version A: "Your report has been completed!"
  sentScreenMs: 1500,      // F4 version A: how long the sent message stays visible
  tipMs: 4000,
};
const MAX_TEXT = 300;
const MAX_URL = 1800;
const STORE_KEY = 'aa-living-care-test-v8';
const TIP = 'Tip: tap the scenario bar to read it in full.';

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
function detectDevice() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPod|Android.+Mobile|Mobile Safari|Windows Phone/i.test(ua)) return 'mobile';
  if (/iPad|Android/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua))) return 'tablet';
  return 'desktop';
}
const FNS = ['f1', 'f2', 'f3', 'f4', 'f5'];
function freshState() {
  const r = {};
  FNS.forEach(k => { r[k] = { A: {}, B: {}, pref: '' }; });   // A = as-is, B = ours (never shown to the participant)
  return {
    v: 8,
    lang: null,
    pid: null,
    device: detectDevice(),
    screen: 'lang',
    dir: 1,
    consent: false,
    // 'AB' = version A (as-is) is Version 1, 'BA' = version B is Version 1. Random per participant, per function.
    order: Object.fromEntries(FNS.map(k => [k, shuffle(['A', 'B']).join('')])),
    about: { drive: '', brokenDown: '', age: '' },
    report: { firstName: 'Emma', lastName: 'Clarke', phone: '+44 7700 900123', sum: { location: null, situation: null, car: null, problem: null }, editing: '' },
    r,
    scen: { opens: [] },
    wrap: { change: '' },
    t0: null, tEnd: null,
    peeks: {},
    seen: {},
  };
}
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && s.v === 8 ? s : null;
  } catch (e) { return null; }
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {} }
function clearSaved() { try { localStorage.removeItem(STORE_KEY); } catch (e) {} }
// Every visit starts from the very beginning (nothing is resumed), so repeat testers on the same device get a clean run.
clearSaved();
let S = freshState();

function getPath(path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), S); }
function setPath(path, val) {
  const keys = path.split('.'); const last = keys.pop();
  const obj = keys.reduce((o, k) => o[k], S); obj[last] = val; save();
}
const nowAbs = () => performance.timeOrigin + performance.now();
const secs = ms => Math.round(ms / 100) / 10;

/* ---------- 4. FLOW ---------- */
// Per function k (f1…f5): scenario → Version 1 → questions → Version 2 → questions → preference.
const FLOW = ['lang', 'o1', 'o2', 'o3', 'o3b', 'o4', 'o5', 'about'];
FNS.forEach(k => FLOW.push(k + 's', k + 'i1', k + 'v1', k + 'q1', k + 'i2', k + 'v2', k + 'q2'));
FLOW.push('wrap', 'debrief');
function next() { const i = FLOW.indexOf(S.screen); go(FLOW[Math.min(i + 1, FLOW.length - 1)], 1); }
function prev() { const i = FLOW.indexOf(S.screen); if (i > 0) go(FLOW[i - 1], -1); }
const fnOf = id => { const m = /^(f[1-5])/.exec(id || ''); return m ? m[1] : null; };
const fnNum = k => Number(k[1]);
// {k, n, v} for a version or question screen: function, 1|2, and which design (A/B) is shown
function verOf(id) {
  const m = /^(f[1-5])[vq]([12])$/.exec(id || '');
  return m ? { k: m[1], n: Number(m[2]), v: S.order[m[1]][Number(m[2]) - 1] } : null;
}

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

/* ---------- 7. SHARED UI PIECES ---------- */
const STAGES = ['intro', 'about', 'f1', 'f2', 'f3', 'f4', 'f5', 'wrap', 'debrief'];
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
function textQ(key, label, { optional = false, rows = 3, placeholder = '', max = MAX_TEXT } = {}) {
  const id = 'f-' + key.replace(/\./g, '-');
  const val = getPath(key) || '';
  return `<div class="q"><label class="q-label" for="${id}">${esc(L(label))}${optional ? `<span class="hint">${L('Optional')}</span>` : ''}</label>
    <textarea class="field" id="${id}" rows="${rows}" maxlength="${max}" data-bind="${key}" placeholder="${esc(placeholder)}">${esc(val)}</textarea>
    <span class="counter" data-counter="${key}">${val.length}/${max}</span></div>`;
}
function primary(label, act, { require = '', extra = '' } = {}) {
  return `<button type="button" class="btn btn-primary" data-act="${act}" ${require ? `data-require="${require}"` : ''} ${extra}>${L(label)} ${I.arrow}</button>`;
}

/* app chrome */
function appShell(body, { clock = STORY.appClock, foot = '', back = false } = {}) {
  return `<div class="app" role="region" aria-label="AA app prototype">
    <div class="app-top"><div class="app-status"><span>${clock}</span>${I.status}</div><span class="aa-logo" aria-label="AA">AA</span></div>
    <div class="app-body" id="app-body">${back ? `<button type="button" class="back-link" data-act="app-back">${I.back} ${L('Back')}</button>` : ''}${body}</div>
    ${foot ? `<div class="app-foot">${foot}</div>` : ''}
  </div>`;
}
function taskStage(task, appHtml, dock = '') {
  return `<div class="stage ${task.n ? 'ver-' + task.n : ''}">
    <div class="taskbar"><div class="task-name"><b>${task.kicker}</b><span class="ver-pill">${task.title}</span></div></div>
    ${task.strip || ''}
    <div class="phone">${appHtml}</div>
    ${dock}
  </div>`;
}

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
  stage: 'intro', group: [1, 6],
  body: `<div class="ill-row">${tile(ILL.hello)}</div>
    <h1 class="h2">${L('Hello!')}</h1>
    <p class="slide-text">${L('We are service design students at the Royal College of Art. There are no right or wrong answers, and honest criticism is the most helpful thing you can give us.')}</p>
    <div class="panel consent"><p class="panel-label">${L('Consent')}</p>
      <p>${L('This is a student project at the Royal College of Art, working with the AA. We\'re testing an app prototype, not you. It takes about 15 minutes. We don\'t collect your name, email or contact details. Your anonymous answers may appear in our presentation. You can stop at any time by closing this page. Do you agree to take part?')}</p></div>`,
  nextBtn: S.consent
    ? `<button type="button" class="btn btn-primary" data-act="next" data-swipe="next">${L('Next')} ${I.arrow}</button>`
    : `<button type="button" class="btn btn-primary" data-act="agree">${L('I agree')} ${I.arrow}</button>`,
});

SCREENS.o2 = () => slide({
  stage: 'intro', group: [2, 6],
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
  stage: 'intro', group: [3, 6],
  body: `<h1 class="h2">${L('What you will do')}</h1>
    <p class="slide-text">${L('You will try 5 short tasks in a prototype of an AA app:')}</p>
    <ol class="parts"><li><span class="n">1</span>${L('report a breakdown')}</li><li><span class="n">2</span>${L('send your report')}</li><li><span class="n">3</span>${L('arrange when help comes')}</li><li><span class="n">4</span>${L('tell someone you trust')}</li><li><span class="n">5</span>${L('wait for the patrol')}</li></ol>
    <p class="slide-text">${L('Every task has two versions. You try both, one after the other, and answer a few quick questions after each.')}</p>`,
});

SCREENS.o3b = () => slide({
  stage: 'intro', group: [4, 6],
  body: `<div class="ill-row">${tile(ILL.tap)}</div>
    <h1 class="h2">${L('Spot the difference')}</h1>
    <p class="slide-text">${L('The two versions of a task look alike, but they are not the same. As you use each one, notice:')}</p>
    <ol class="parts"><li><span class="n">1</span>${L('what you see on the screen')}</li><li><span class="n">2</span>${L('what the app asks you to do')}</li><li><span class="n">3</span>${L('how it feels to use')}</li></ol>
    <p class="slide-text">${L('There is no right answer. Just answer honestly from how it felt.')}</p>`,
});

SCREENS.o4 = () => slide({
  stage: 'intro', group: [5, 6],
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
  stage: 'intro', group: [6, 6],
  body: `<h1 class="h2">${L('You play Emma')}</h1>
    <p class="slide-text">${L('In this test you play <strong>Emma Clarke</strong>. Some details are filled in for you. Imagine yourself in her situation.')}</p>
    ${emmaCard()}`,
});

/* About you */
SCREENS.about = () => `<main class="page ${S.dir < 0 ? 'from-left' : 'from-right'}">
  ${topline('about')}
  <p class="eyebrow">${L('About you · 3 quick questions')}</p>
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

/* Scenario pages: one per function, shown before Version 1 and reopened by the yellow Scenario button */
const SCN = {
  f1: ["You're in an underground car park. Your car has stopped and smoke is coming out from under the bonnet.", "Use the app to report the breakdown. Describe what's wrong in as much detail as you can."],
  f2: ["Same car park, same smoking car. You parked in Row B.", "Report the breakdown and send your report."],
  f3: ["Your car has broken down right outside your home. You're safe, and you're busy cooking dinner, so there's no rush.", "Choose when you'd like the patrol to come."],
  f4: ["You've had a minor accident. You're safe, but you were meant to pick up your child from school at 15:30.", "Get your partner to pick them up. Tell them what's happening and when help will arrive."],
  f5: ["You've pulled over on the hard shoulder and you're safe. The AA has given you an arrival time.", "Wait for the patrol, and use the app the way you normally would."],
};
const scnHtml = k => `<div class="scn-block"><p class="scn-k">${L('The situation')}</p><p class="slide-text big">${L(scnSituation(k))}</p>
  <p class="scn-k">${L('Your task')}</p><p class="slide-text big">${L(SCN[k][1])}</p></div>`;
const SCN_ILL = { f1: 'carWarn', f2: 'carWarn', f3: 'clock', f4: 'person', f5: 'van' };
function scenarioPage(k) {
  return `<main class="page ${S.dir < 0 ? 'from-left' : 'from-right'}">
  ${topline(k)}
  <p class="eyebrow">${L('Part {n} of 5', { n: fnNum(k) })}</p>
  <div class="ill-row">${tile(ILL[SCN_ILL[k]])}</div>
  <h1 class="h2">${L('Your scenario')}</h1>
  ${scnHtml(k)}
  <p class="slide-text muted-note">${L('You will try this task in two versions. They differ in small ways, so notice what feels different. The scenario stays in the bar at the top of the screen. Tap it to read it in full.')}</p>
  <div class="spacer"></div>
  <div class="nav-row">
    <button type="button" class="btn btn-ghost" data-act="back">${I.arrowL} ${L('Back')}</button>
    <button type="button" class="btn btn-primary" data-act="next">${L('Start')} ${I.arrow}</button>
  </div>
</main>`;
}
function scenarioCard() {
  const k = fnOf(S.screen) || 'f1';
  return `<article class="scenario" aria-label="${esc(L('Your scenario'))}">
    <p class="clock">${L('Part {n} of 5', { n: fnNum(k) })}</p>${scnHtml(k)}
  </article>`;
}

/* ---------- 9. APP PIECES KEPT FROM THE EARLIER VERSION ---------- */
function optCards(key, opts) {
  const cur = getPath(key);
  return `<div class="opt-list">${opts.map(([val, t, s]) => `<button type="button" class="opt" data-act="pick" data-key="${key}" data-val="${esc(val)}" aria-pressed="${cur === val}"><span><span class="t">${L(t)}</span>${s ? `<span class="s">${L(s)}</span>` : ''}</span><span class="sel">${L('Selected')}</span></button>`).join('')}</div>`;
}
function appBtn(label, act, require = '') {
  return `<button type="button" class="a-btn" data-act="${act}" ${require ? `data-require="${require}"` : ''}>${L(label)}</button>`;
}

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
function detailRow(item, addedList, act) {
  const on = addedList.includes(item.id);
  return `<button type="button" class="row ${on ? 'is-added' : ''}" data-act="${act}" data-val="${esc(item.id)}" aria-pressed="${on}" aria-label="${esc(L(item.id))}">
    <span class="ic">${item.icon}</span><span class="tx"><span class="t">${L(item.id)}</span><span class="s">${L(item.s)}</span></span>
    <span class="end">${on ? `<span class="added">${L('Added ✓')}</span>` : I.plus}</span></button>`;
}
/* ---------- 9. THE FIVE FUNCTIONS (each: scenario → Version 1 → questions → Version 2 → questions → preference) ---------- */
const stepLbl = n => `<p class="step">${L('Step {n} of 5', { n })}</p>`;
const rx = (k, v) => S.r[k][v];
// Summary rows start empty (null) and fall back to these defaults in the participant's language.
const sumDefault = () => ({
  location: L(STORY.plantedLocation),
  situation: L('Safe · Waiting in the car park · Phone battery low'),
  car: 'White MG HS · AB12 CDE',
  problem: L('A warning light came on, then the engine cut out. It won\'t start now.'),
});
const sumVal = k => S.report.sum[k] ?? sumDefault()[k];
const APP = {};

/* F1 · Adaptive reporting */
APP.f1 = (v, n) => {
  const x = rx('f1', v);
  const head = `${stepLbl(4)}
  <h1 class="a-h1">${L("Describe what's happened to the vehicle")}</h1>
  <p class="a-sub">${L("Share what you've noticed about the issue with the vehicle. Even if you're not sure what's wrong, any extra details may help us get you back on the road quicker.")}</p>
  <label class="sr-only" for="f-desc">${L('Description')}</label>`;
  if (v === 'A') {
    return appShell(`${head}
  <textarea class="a-input a-field f1-ta" id="f-desc" rows="3" maxlength="${MAX_TEXT}" data-bind="r.f1.A.text">${esc(x.text || '')}</textarea>`,
    { back: n === 1, foot: appBtn('Confirm problem details', 'finish') });
  }
  const open = !!x.open, added = x.added || [];
  return appShell(`${head}
  <textarea class="a-input a-field f1-ta" id="f-desc" rows="3" maxlength="${MAX_TEXT}" data-bind="r.f1.B.text">${esc(x.text ?? L('A warning light came on, then the engine cut out.'))}</textarea>
  <p class="a-hint">${L('Got a moment? A little more detail could help')}</p>
  <button type="button" class="collapse-btn" data-act="f1-toggle" aria-expanded="${open}" aria-controls="more-details">${L('Add more details (optional)')} ${I.down}</button>
  <div class="collapse-body" id="more-details" ${open ? '' : 'hidden'}>${DETAIL_ITEMS.map(it => detailRow(it, added, 'f1-add')).join('')}</div>`,
  { back: n === 1, foot: `${appBtn('Continue', 'finish')}<button type="button" class="link-btn" data-act="finish">${L('Continue without details')}</button>` });
};

/* F2 · Mutual understanding — both versions run the same two lead-in steps, then A ends, B shows the summary */
const SUM_ROWS = [['location', 'Your location'], ['situation', 'Your situation'], ['car', 'Car'], ['problem', 'Problem']];
APP.f2 = (v, n) => {
  const step = rx('f2', v).step || 'where';
  if (step === 'where') {
    return appShell(`
  <h1 class="a-h1">${L("Where are you?")}</h1>
  <p class="a-sub">${L("We've found your location using your phone.")}</p>
  <div class="map">${mapSvg()}</div>
  <div class="loc-card"><span style="color:var(--aa-teal)">${I.pin}</span><span><span class="t">${L('Riverside Retail Park')}</span><span class="s">${L('Detected automatically')}</span></span></div>`,
    { back: n === 1, foot: appBtn('Confirm', 'f2-next') });
  }
  if (step === 'details') {
    return appShell(`
  <h1 class="a-h1">${L("Personal details")}</h1>
  <div class="a-field"><label class="a-label" for="f-fn">${L('First name')}</label><input class="a-input" id="f-fn" data-bind="report.firstName" value="${esc(S.report.firstName)}" autocomplete="off"></div>
  <div class="a-field"><label class="a-label" for="f-ln">${L('Last name')}</label><input class="a-input" id="f-ln" data-bind="report.lastName" value="${esc(S.report.lastName)}" autocomplete="off"></div>
  <div class="a-field"><label class="a-label" for="f-ph">${L('Phone number (mobile if possible)')}</label><span class="a-help">${L('We\'ll send updates about your breakdown')}</span><input class="a-input" id="f-ph" type="tel" data-bind="report.phone" value="${esc(S.report.phone)}" autocomplete="off"></div>`,
    { back: true, foot: appBtn('Continue', 'f2-next') });
  }
  if (step === 'done') {
    return appShell(`<div class="done-msg"><h1 class="a-h1">${L('Your report has been completed!')}</h1></div>`);
  }
  return appShell(`
  <h1 class="a-h1">${L("Summary of your report")}</h1>
  <p class="a-sub">${L("Here's what you told us. Please check it, and change anything that's wrong.")}</p>
  ${SUM_ROWS.map(([k, label]) => {
    const editing = S.report.editing === k;
    return `<div class="sum-row ${editing ? 'editing' : ''}">
      <div class="sum-head"><span class="k" id="lbl-${k}">${L(label)}</span>
      <button type="button" class="link-btn" data-act="${editing ? 'sum-confirm' : 'sum-edit'}" data-val="${k}" aria-label="${esc(L(editing ? 'Confirm' : 'Change') + ' · ' + L(label))}">${L(editing ? 'Confirm' : 'Change')}</button></div>
      ${editing
        ? `<input class="a-input" id="sum-${k}" aria-labelledby="lbl-${k}" data-bind="report.sum.${k}" value="${esc(sumVal(k))}" maxlength="200">`
        : `<p class="v">${esc(sumVal(k))}</p>`}
    </div>`;
  }).join('')}`,
  { back: true, foot: appBtn('Continue', 'f2-send') });
};

/* F3 · Give waiting back */
const F3_OPTS = [
  ['1h', 'About 1 hour', 'Standard arrival'],
  ['2h', 'About 2 hours', 'Helps us reach urgent cases first'],
  ['3h', 'About 3 hours', 'Helps us reach urgent cases first'],
];
APP.f3 = (v, n) => v === 'A'
  ? appShell(`
  <h1 class="a-h1">${L('Your arrival time')}</h1>
  <p class="a-sub">${L("We've found a patrol for you.")}</p>
  <div class="eta-box"><b>${L('Estimated arrival')}</b><span>${STORY.asapEta}</span></div>
  <p class="a-fine">${L('Please note, our estimated arrival time may change.')}</p>`,
  { back: n === 1, foot: appBtn('Done', 'finish') })
  : appShell(`
  <h1 class="a-h1">${L('When would you like us to come?')}</h1>
  <p class="a-sub">${L("You're safe, so you can choose. If you're not in a rush, a later window helps us reach people in urgent situations first.")}</p>
  ${optCards('r.f3.B.slot', F3_OPTS)}`,
  { back: n === 1, foot: appBtn('Done', 'finish', 'r.f3.B.slot') });

/* F4 · Shared care */
const CONTACTS = [
  { id: 'alex', name: 'Alex', rel: 'Partner', tel: '+44 7700 900456', ini: 'A' },
  { id: 'priya', name: 'Priya', rel: 'Friend', tel: '+44 798457892', ini: 'P' },
];
function msgApp(x) {
  const sent = x.sent;
  return `<div class="app msg-app" role="region" aria-label="Messages prototype">
    <div class="msg-top"><div class="app-status"><span>${STORY.appClock}</span>${I.status}</div>
      <div class="msg-head"><span class="msg-chev" aria-hidden="true">‹</span><span class="msg-avatar" aria-hidden="true">A</span><span class="msg-name">${L('Alex (partner)')} ›</span></div></div>
    <div class="msg-body"><p class="msg-time">${L('Today 14:12')}</p>${sent ? `<div class="bubble out">${esc(sent)}</div>` : ''}</div>
    <div class="msg-bar">
      <textarea class="msg-in" id="msg-in" rows="1" maxlength="${MAX_TEXT}" placeholder="${esc(L('Text Message'))}" aria-label="${esc(L('Text Message'))}" data-bind="r.f4.A.text" ${sent ? 'disabled' : ''}>${esc(sent ? '' : (x.text || ''))}</textarea>
      <button type="button" class="msg-send" data-act="f4-send" aria-label="${esc(L('Send'))}" ${sent || !String(x.text || '').trim() ? 'disabled' : ''}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>
  </div>`;
}
APP.f4 = (v, n) => {
  const x = rx('f4', v);
  if (v === 'A') return msgApp(x);
  const picked = x.picked || [];
  return appShell(`
  <h1 class="a-h1">${L('Share your rescue')}</h1>
  <p class="a-sub">${L('Choose someone to keep updated on your rescue.')}</p>
  <h2 class="a-h2 tight">${L('Recently shared with')}</h2>
  ${CONTACTS.map(c => `<button type="button" class="contact" data-act="f4-pick" data-val="${c.id}" aria-pressed="${picked.includes(c.id)}">
    <span class="av" aria-hidden="true">${c.ini}</span><span><span class="nm">${c.name}</span><span class="sb">${L(c.rel)} &nbsp; ${c.tel}</span></span>
    <span class="ck" aria-hidden="true">${picked.includes(c.id) ? '✓' : ''}</span></button>`).join('')}
  <button type="button" class="add-new" data-act="noop"><span aria-hidden="true">+</span> ${L('Add someone new')}<small>${L('Contacts or number')}</small></button>
  <h2 class="a-h2">${L("What they'll see")}</h2>
  <ul class="bullets"><li>${L('Your arrival time and patrol progress')}</li><li>${L('Any delays or changes')}</li></ul>
  <div class="control-box"><b>${L('You stay in control')}</b><p>${L('You can stop sharing at any time. Access ends automatically when your rescue is complete.')}</p></div>`,
  { back: n === 1, foot: appBtn('Send invite', 'finish', 'r.f4.B.picked') });
};

/* F5 · Dual-clock + transparent status (the screen changes by itself, in place) */
const GOOD_AFTERNOON = 'Good afternoon Emma, we\'ve received your breakdown details. We\'re searching for a patrol to rescue you and will let you know when help is on the way.';
function f5Map() {
  return `<svg viewBox="0 0 350 150" role="img" aria-label="Map" preserveAspectRatio="xMidYMid slice">
    <rect width="350" height="150" fill="#EDEBE4"/><rect width="350" height="34" fill="#B8DCEA"/>
    <path d="M0 96h350" stroke="#fff" stroke-width="8"/><path d="M118 34v116" stroke="#fff" stroke-width="8"/>
    <rect x="168" y="62" width="34" height="22" rx="5" fill="#FFD300"/><text x="185" y="77" text-anchor="middle" font-family="Arial" font-weight="700" font-size="11" fill="#111">You</text>
  </svg>`;
}
const updTag = after => after ? `<span class="upd-tag">${L('Updated')}</span>` : '';
function f5A(after, back) {
  const f = STORY.f5;
  const updates = after ? [[f.clockAfter, L('Your estimated arrival time is now {t}.', { t: f.aEtaAfter })], ['14:05', L(GOOD_AFTERNOON)]] : [['14:05', L(GOOD_AFTERNOON)]];
  return appShell(`
  <h1 class="a-h1" style="font-size:17px;margin-bottom:12px">${L('Track rescue')}</h1>
  <div class="a-map">${f5Map()}</div>
  <div class="eta-card ${after ? 'chg' : ''}">${updTag(after)}<p>${L('Estimated arrival')}</p><p class="t">${after ? f.aEtaAfter : f.aEta}</p></div>
  <p class="a-fine">${L('Please note, our estimated arrival time may change.')}</p>
  <div class="latest-head"><h3>${L('Latest updates')}</h3><span class="live">${L('LIVE')}</span></div>
  ${updates.map(([t, txt], i) => `<div class="update ${after && i === 0 ? 'chg' : ''}">${after && i === 0 ? updTag(true) : ''}<span class="time-chip">${t}</span><p class="b">${txt}</p></div>`).join('')}`,
  { clock: after ? f.clockAfter : f.clock, back });
}
function f5B(after, back) {
  const f = STORY.f5;
  const win = after ? f.bWinAfter : f.bWin;
  const nextUp = after ? f.nextAfter : f.nextBefore;
  const latest = after
    ? { t: L('Your slot moved to {w}.', { w: f.bWinAfter }), b: L('Urgent cases came in nearby. We\'ll update you again by {t}.', { t: f.nextAfter }) }
    : { t: L('We\'re still arranging your patrol.'), b: L('Your time slot is booked. We\'ll let you know when a patrol is assigned.') };
  const rows = [
    [I.share, 'Share your rescue', 'Let someone follow your progress.'],
    [I.image, 'Add more details', 'Help us better understand your breakdown.'],
    [I.cup, 'Make the wait easier', 'Find places to rest and recharge.'],
  ];
  return appShell(`
    <h1 class="a-h1" style="font-size:17px;margin-bottom:12px">${L('Track rescue')}</h1>
    <div class="track-card ${after ? 'chg' : ''}">${updTag(after)}
      <div class="date">${L(f.date)}</div>
      <div class="win">${win}</div>
      <span class="van">${I.van}</span>
      <ol class="prog"><li class="done">${L('Reported')}</li><li>${L('Assigned')}</li><li>${L('Getting ready')}</li><li>${L('Arrived')}</li></ol>
    </div>
    <div class="next-up ${after ? 'chg' : ''}">${updTag(after)}<div class="k">${L('Next update')}<span>${nextUp}</span></div><p>${L('We\'ll update you by then, even if nothing changes.')}</p></div>
    <div class="latest-head"><h3>${L('Latest update')}</h3><span class="all">${L('All')} ${I.down}</span></div>
    <div class="update ${after ? 'chg' : ''}">${updTag(after)}<span class="now-chip">${L('Now')}</span><div><span class="t">${latest.t}</span><p class="b">${latest.b}</p></div></div>
    <div class="rows">${rows.map(([ic, t, s]) => `<button type="button" class="row" data-act="noop"><span class="ic">${ic}</span><span class="tx"><span class="t">${L(t)}</span><span class="s">${L(s)}</span></span><span class="end">${I.chev}</span></button>`).join('')}</div>`,
  { clock: after ? f.clockAfter : f.clock, back });
}
APP.f5 = (v, n) => {
  const after = rx('f5', v).phase === 'after';
  const back = n === 1 && !after && rx('f5', v).phase !== 'hold';   // no way back once the time has started to change
  return v === 'A' ? f5A(after, back) : f5B(after, back);
};

/* the screens: scenario page, Version 1/2, preference */
// The scenario stays pinned above the app. In F5 it moves on once the time has changed.
function scnSituation(k) {
  const m = /^f5[vq]([12])$/.exec(S.screen);
  if (k === 'f5' && m && S.r.f5[S.order.f5[Number(m[1]) - 1]].phase === 'after') return 'Time has passed and you are still waiting for the patrol.';
  return SCN[k][0];
}
const scnStrip = k => `<button type="button" class="scn-strip" data-act="strip-toggle" aria-expanded="${innerHeight > 700}"><span class="scn-strip-k">${L('Scenario')}</span><span class="scn-strip-t">${esc(L(scnSituation(k)))} ${esc(L(SCN[k][1]))}</span><span class="scn-strip-m"><span class="m-open">${L('Read all')}</span><span class="m-close">${L('Hide')}</span></span></button>`;
const taskInfo = (k, n) => ({ kicker: L('Part {n} of 5', { n: fnNum(k) }), title: L('Version {v}', { v: n }), n, strip: scnStrip(k) });
let f5End = 0, f5TickId = 0;
const f5Left = () => Math.max(0, Math.ceil((f5End - nowAbs()) / 1000));
function f5Dock(x) {
  const hold = x.phase === 'hold', after = x.phase === 'after';
  return `<div class="dock"><p>${L(hold ? 'Take your time to look at the screen.' : after ? 'Look at what has changed. Tap Next when you are ready.' : 'Take a look at the screen.')}</p>
    <button type="button" class="btn btn-primary" id="f5-next" data-act="f5-skip" ${after ? 'disabled' : ''}>${L('Next')}</button></div>`;   // no number shown; f5Count/f5Left still drive the timing
}
function f5Tick(id) {
  if (id !== f5TickId) return;
  const el = document.querySelector('#f5-next .cd'); if (!el) return;
  el.textContent = L('{n}s', { n: f5Left() });
  later(() => f5Tick(id), 250);
}
function f5Count(sec) { f5End = nowAbs() + sec * 1000; f5Tick(++f5TickId); }
function versionScreen(k, n) {
  const v = S.order[k][n - 1];
  const dock = k === 'f5' ? f5Dock(S.r.f5[v]) : '';
  return taskStage(taskInfo(k, n), APP[k](v, n), dock);
}
function dividerPage(k, n) {
  const first = n === 1;
  return `<main class="page ver-intro ver-${n} ${S.dir < 0 ? 'from-left' : 'from-right'}">
  ${topline(k)}
  <p class="eyebrow">${L('Part {n} of 5', { n: fnNum(k) })}</p>
  <div class="ver-card"><span class="ver-num" aria-hidden="true">${n}</span><h1>${L('Version {v}', { v: n })}</h1></div>
  <p class="slide-text big">${L(first ? 'Try the task with this first version.' : 'Now do the same task again with the second version.')}</p>
  <p class="slide-text muted-note">${L(first ? 'Look at what you see and how it feels to use.' : 'Notice what is different from Version 1.')}</p>
  <div class="spacer"></div>
  <div class="nav-row">
    ${first ? `<button type="button" class="btn btn-ghost" data-act="back">${I.arrowL} ${L('Back')}</button>` : ''}
    <button type="button" class="btn btn-primary" data-act="next">${L('Start')} ${I.arrow}</button>
  </div>
</main>`;
}
FNS.forEach(k => {
  const num = fnNum(k);
  [1, 2].forEach(n => { SCREENS[`${k}i${n}`] = () => dividerPage(k, n); });
  SCREENS[k + 's'] = () => scenarioPage(k);
  [1, 2].forEach(n => { SCREENS[`${k}v${n}`] = () => versionScreen(k, n); });
});

/* ---------- 10. QUESTION SHEETS (bottom sheet over the dimmed app, taps only, max 3) ---------- */
const DO_OPTS = ['I\'d just wait', 'Check the app again', 'Send a message', 'Call the AA', 'Something else'];
const DO_CODE = { 'I\'d just wait': 'wait', 'Check the app again': 'check', 'Send a message': 'msg', 'Call the AA': 'call', 'Something else': 'other' };
const NA = ['not at all', 'completely'];
const EFFORT = ['very little', 'a lot'];
// Both versions of a function get exactly the same questions.
const QDEF = {
  f1: [
    { id: 'q1', label: 'How much effort was this?', ends: EFFORT },
    { id: 'q2', label: 'I could describe my situation as fully as I wanted.', ends: NA },
  ],
  f2: [
    { id: 'q1', label: 'How sure are you that your report was sent correctly?', ends: ['not at all sure', 'completely sure'] },
    { id: 'q2', label: 'I could check what the AA understood.', ends: NA },
  ],
  f3: [
    { id: 'q1', label: 'This fits my situation.', ends: NA },
    { id: 'q2', label: 'I felt in control of my waiting.', ends: NA },
  ],
  f4: [
    { id: 'q1', label: 'I feel reassured that someone I trust is in the loop.', ends: NA },
    { id: 'q2', label: 'I\'m confident my partner knows what is happening and when help will arrive.', ends: NA },
    { id: 'q3', label: 'How much effort was this?', ends: EFFORT },
  ],
};
const SHEETS = {};
FNS.forEach(k => [1, 2].forEach(n => {
  const key = q => `r.${k}.${S.order[k][n - 1]}.${q}`;   // read lazily: the order is per participant
  if (k === 'f5') {
    // before the change: one question (opened by a timer, see onEnter); after the change: three
    SHEETS[`f5pre${n}`] = { under: `f5v${n}`, items: () => [{ t: 'choice', key: key('do1'), label: 'What would you do now?', options: DO_OPTS }] };
    SHEETS[`f5q${n}`] = { under: `f5v${n}`, items: () => [
      { t: 'choice', key: key('do2'), label: 'What would you do now?', options: DO_OPTS },
      { t: 'rate', key: key('why'), label: 'I understand why the time changed.', ends: NA },
      { t: 'rate', key: key('quick'), label: 'I could quickly see what was happening.', ends: NA },
    ] };
  } else {
    SHEETS[`${k}q${n}`] = { under: `${k}v${n}`, items: () => QDEF[k].map(d => ({ t: 'rate', key: key(d.id), label: d.label, ends: d.ends })) };
  }
}));
Object.keys(SHEETS).filter(id => !/^f5pre/.test(id)).forEach(id => { SCREENS[id] = { sheet: id }; });

/* sheet machinery */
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
    <div class="psheet-foot"><p class="psheet-left" aria-live="polite"></p><button type="button" class="btn btn-primary" data-act="sheet-done" data-sheet="${id}" data-require-any="${items.map(i => i.key).join(',')}">${L('Continue')} ${I.arrow}</button></div>
  </section>`;
}
// Locks the app underneath (not tappable, Scenario button hidden).
function lockApp() {
  hideToast();
  document.querySelector('.modal')?.remove();
  root.querySelector('.stage')?.classList.add('sheet-open');
  root.querySelectorAll('.app, .dock').forEach(el => { el.inert = true; });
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

// Removes a sheet and gives the app back to the participant (used by the F5 question that appears before the change).
function unmountSheet() {
  document.querySelector('.psheet')?.remove();
  document.querySelector('.psheet-scrim')?.remove();
  root.querySelector('.stage')?.classList.remove('sheet-open', 'peeking');
  root.querySelectorAll('.app, .dock').forEach(el => { el.inert = false; });
}

/* ---------- 13. WRAP-UP, DEBRIEF, SUBMIT ---------- */
// Korean/Chinese characters take 9 characters each in a URL, so those answers are kept shorter.
const wrapMax = () => (S.lang === 'ko' || S.lang === 'zh') ? 70 : MAX_TEXT;
SCREENS.wrap = () => `<main class="page from-right">
  ${topline('wrap')}
  <p class="eyebrow">${L('Last bit · optional')}</p>
  <h1 class="h2">${L('Looking back on <em>the whole thing</em>')}</h1>
  ${textQ('wrap.change', 'One thing you would change?', { optional: true, rows: 3, max: wrapMax() })}
  <div class="spacer"></div>
  <div class="actions">${primary('Continue', 'next')}</div>
</main>`;

// Titles of the 11 Google Form questions, in order.
const FIELD_LABELS = [
  'Participant ID · timestamp · device · language', 'Drive frequency', 'Ever had a car breakdown', 'Age range',
  'F1 · Adaptive reporting', 'F2 · Mutual understanding', 'F3 · Give waiting back', 'F4 · Shared care', 'F5 · Dual-clock + transparent status',
  'One thing to change', 'Meta (scenario opens · sheet lowered · total minutes)',
];
const FREE_TEXT = [9]; // 0-based indexes of free-text fields

function stamp() {
  const d = new Date(); const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const clip = (s, n = MAX_TEXT) => { s = String(s ?? '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const ob = v => (v === null || v === undefined || v === '') ? '—' : v;
const dash = v => (v === null || v === undefined || v === '') ? '-' : v;
// "Row B" in English, B구역/B열 in Korean, B区/B排 in Chinese — and no mention of A.
const ROW = '(구역|열|줄|区|排|列|區)';
const isRowB = t => (/row\s*b\b/i.test(t) || /,\s*b\s*$/i.test(t) || new RegExp('\\bB\\s*' + ROW, 'i').test(t) || new RegExp('B\\s*' + ROW).test(t))
  && !(/row\s*a\b/i.test(t) || new RegExp('A\\s*' + ROW).test(t));

// One function as short key=value pairs, e.g. order=AB;A:sec=14.2,q1=2,q2=4;B:sec=19.8,q1=2,q2=5,addopen=1
function verPart(k, v) {
  const x = S.r[k][v]; const p = [];
  if (k === 'f5') {
    p.push(`do1=${DO_CODE[x.do1] || '-'}`, `do2=${DO_CODE[x.do2] || '-'}`, `why=${dash(x.why)}`, `quick=${dash(x.quick)}`);
  } else {
    p.push(`sec=${x.sec == null ? '-' : x.sec.toFixed(1)}`);
    QDEF[k].forEach(d => p.push(`${d.id}=${dash(x[d.id])}`));
    if (k === 'f1' && v === 'B') p.push(`addopen=${x.open || (x.added || []).length ? 1 : 0}`);
    if (k === 'f2' && v === 'B') p.push(`fixed=${dash(x.fixed)}`, `taps=${x.taps || 0}`, `sum=${x.sum == null ? '-' : x.sum.toFixed(1)}`);
    if (k === 'f3' && v === 'B') p.push(`slot=${dash(x.slot)}`);
    if (k === 'f4' && v === 'A') p.push(`chars=${dash(x.chars)}`);
  }
  return `${v}:${p.join(',')}`;
}
function fnString(k) {
  const o = S.order[k];
  return `order=${o};${verPart(k, 'A')};${verPart(k, 'B')}`;
}
function rawFields() {
  const a = S.about;
  const lowered = Object.values(S.peeks || {}).reduce((s, n) => s + n, 0);
  const mins = S.t0 && S.tEnd ? ((S.tEnd - S.t0) / 60000).toFixed(1) : '-';
  return [
    `${S.pid || '—'} · ${stamp()} · ${S.device} · ${(S.lang || 'en').toUpperCase()}${DEBUG ? ' · DEBUG' : ''}`,
    ob(a.drive),
    ob(a.brokenDown),
    ob(a.age),
    ...FNS.map(fnString),
    ob(S.wrap.change),
    `scn=${S.scen.opens.length};lowered=${lowered};min=${mins}`,
  ].map(v => clip(v));
}
const formReady = () => !/FORM_ID/.test(FORM_CONFIG.baseUrl) && FORM_CONFIG.entries.length === 11;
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

const FN_NAMES = { f1: 'Describing the problem', f2: 'Sending your report', f3: 'Choosing when help comes', f4: 'Telling someone you trust', f5: 'Waiting for the patrol' };
SCREENS.debrief = () => {
  const f = buildFields();
  const showUrl = DEBUG || !formReady();
  return `<main class="page from-right">
  ${topline('debrief')}
  <p class="eyebrow">${L('Thank you')}</p>
  <h1 class="h2">${L('Thank <em>you</em>.')}</h1>
  <div class="panel"><p>${L('In every task you saw two versions: the AA app as it is today, and a redesign we made. The order was random for each task. For you, the redesign was:')}</p>
    <ul class="redesign-list">${FNS.map(k => `<li><span>${L('Task {n}', { n: fnNum(k) })} · ${L(FN_NAMES[k])}</span><span class="v">${L('Version {v}', { v: S.order[k].indexOf('B') + 1 })}</span></li>`).join('')}</ul></div>
  <div class="panel"><p>${L('One detail was deliberately wrong in the redesign of task 2: its summary showed Row A, but you were parked in Row B. We wanted to see whether the summary helps people catch mistakes. This was not a test of you.')}</p></div>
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
function go(id, dir = 1) {
  clearTimers();
  const from = S.screen;
  S.dir = dir;
  S.screen = id;
  if (id === 'debrief' && !S.tEnd) S.tEnd = nowAbs();
  // the clock for a version starts the first time its screen appears
  const cv = /^(f[1-5])v([12])$/.exec(id);
  if (cv) { const x = S.r[cv[1]][S.order[cv[1]][Number(cv[2]) - 1]]; if (x.t0 == null) x.t0 = nowAbs(); }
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
  if (id === 'f1v1' && !S.seen.tip1) { S.seen.tip1 = true; save(); later(() => toast(L(TIP), STORY.tipMs, true), 400); }
}

function render() {
  clearTimers();
  const def = SCREENS[S.screen] || SCREENS.o1;
  overlayRoot.innerHTML = '';
  document.querySelector('.modal')?.remove();
  if (typeof def === 'function') {
    root.innerHTML = def();
  } else if (def.sheet) {
    // e.g. after a reload: draw the screen they just left, then the sheet over it
    root.innerHTML = SCREENS[SHEETS[def.sheet].under]();
    mountSheet(def.sheet);
  }
  updateGates();
  onEnter();
  renderDebug();
}

// Things that happen by themselves on a version screen (re-armed after every render, so a reload is safe).
function onEnter() {
  const cv = /^(f[1-5])v([12])$/.exec(S.screen);
  if (!cv) return;
  const k = cv[1], n = Number(cv[2]), v = S.order[k][n - 1], x = S.r[k][v];
  if (k === 'f2' && x.step === 'done') later(() => next(), STORY.doneScreenMs);
  if (k === 'f4' && v === 'A' && x.sent) later(() => next(), STORY.sentScreenMs);
  if (k === 'f5') {
    if (!x.phase) { x.phase = 'before'; save(); }
    if (x.phase === 'before') f5Count(STORY.preSheetSeconds);
    if (x.phase === 'before') later(() => { if (S.screen === `f5v${n}` && !document.querySelector('.psheet')) mountSheet(`f5pre${n}`); }, STORY.preSheetSeconds * 1000);
    else if (x.phase === 'hold') startHold(n);
    else if (x.phase === 'after') {
      // stays on screen until they tap Next (after a short minimum, so the change can be noticed)
      f5Count(STORY.afterChangeSeconds);
      later(() => { const b = document.getElementById('f5-next'); if (b) { b.disabled = false; b.textContent = L('Next'); } }, STORY.afterChangeSeconds * 1000);
    }
  }
}
// F5: after the first question, the time changes by itself (and the screen is redrawn in place).
function startHold(n) {
  const x = S.r.f5[S.order.f5[n - 1]];
  x.phase = 'hold'; save();
  const dock = document.querySelector('.dock'); if (dock) dock.outerHTML = f5Dock(x);
  f5Count(STORY.changeAfterSeconds);
  later(() => { x.phase = 'after'; save(); render(); }, STORY.changeAfterSeconds * 1000);
}

const filled = k => { const v = getPath(k); return v !== null && v !== undefined && String(v).trim() !== ''; };
function updateGates() {
  // Buttons are never truly disabled: they look dimmed, and tapping one tells the person what is missing.
  document.querySelectorAll('[data-require-any]').forEach(btn => {
    const keys = btn.dataset.requireAny.split(',');
    const left = keys.filter(k => !filled(k)).length;
    btn.setAttribute('aria-disabled', String(left === keys.length));
    const note = btn.parentElement.querySelector('.psheet-left');
    if (note) { note.textContent = left ? L('{n} left to answer', { n: left }) : L('All answered ✓'); note.classList.toggle('done', !left); }
  });
  document.querySelectorAll('[data-require]').forEach(btn => {
    const ok = btn.dataset.require.split(',').every(filled);
    btn.setAttribute('aria-disabled', String(!ok));
  });
}
function remind(el) {
  if (el.dataset.requireAny) { ACTIONS['sheet-done'](el); return; }
  toast(L(el.classList.contains('a-btn') ? 'Please choose an option first.' : 'Please answer everything on this page first.'), 2400);
}

/* ---------- 15. EVENTS ---------- */
document.addEventListener('input', e => {
  const el = e.target.closest('[data-bind]');
  if (!el) return;
  const max = el.maxLength > 0 ? el.maxLength : MAX_TEXT;
  setPath(el.dataset.bind, el.value.slice(0, max));
  const c = document.querySelector(`[data-counter="${el.dataset.bind}"]`);
  if (c) c.textContent = `${el.value.length}/${max}`;
  if (el.id === 'msg-in') {
    el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 110) + 'px';
    const sb = document.querySelector('.msg-send'); if (sb) sb.disabled = !el.value.trim();
  }
  updateGates();
});

document.addEventListener('click', e => {
  if (root.querySelector('.stage.sheet-open') && e.target.closest('.app')) { e.preventDefault(); e.stopPropagation(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.getAttribute('aria-disabled') === 'true' || el.disabled) { e.preventDefault(); if (el.matches('[data-require],[data-require-any]')) remind(el); return; }
  ACTIONS[el.dataset.act]?.(el, el.dataset.val, e);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { const m = document.querySelector('.modal'); if (m) m.remove(); return; }
  if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'msg-in') { e.preventDefault(); document.querySelector('.msg-send')?.click(); return; }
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
  agree: () => { S.consent = true; if (!S.pid) S.pid = randomId(); if (!S.t0) S.t0 = nowAbs(); next(); },
  'set-lang': (el, val) => { chooseLang(val); next(); },
  'toast-close': () => hideToast(),
  'app-back': () => {
    const cv = verOf(S.screen);
    if (cv && cv.k === 'f2') {
      const x = S.r.f2[cv.v];
      if (x.step === 'details') { x.step = 'where'; save(); rerenderKeepScroll(); return; }
      if (x.step === 'summary') { x.step = 'details'; S.report.editing = ''; save(); rerenderKeepScroll(); return; }
    }
    prev();
  },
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
    S.scen.opens.push(S.screen); save();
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
  'f5-skip': () => {
    const m = /^f5v([12])$/.exec(S.screen); if (!m) return;
    const x = S.r.f5[S.order.f5[Number(m[1]) - 1]];
    if (x.phase === 'before') { clearTimers(); mountSheet(`f5pre${m[1]}`); }
    else if (x.phase === 'hold') { clearTimers(); x.phase = 'after'; save(); render(); }   // answered already: skip the wait
    else if (x.phase === 'after') next();
  },
  'strip-toggle': el => {
    const open = el.getAttribute('aria-expanded') !== 'true';
    S.scen.opens.push(S.screen); save();   // counts taps on the bar (expand or hide)
    el.setAttribute('aria-expanded', String(open));
  },
  'close-modal': el => el.closest('.modal')?.remove(),

  /* sheets */
  'sheet-toggle': () => setSheetLowered(!document.querySelector('.psheet')?.classList.contains('lowered')),
  'sheet-done': el => {
    // every question on the sheet still needs an answer: bring the next unanswered one into view
    const lacking = el.dataset.requireAny.split(',').filter(k => !filled(k));
    const missing = lacking[0];
    if (missing) {
      toast(L('Please answer all the questions. {n} left.', { n: lacking.length }), 2400);
      const q = document.querySelector(`.psheet [data-key="${missing}"]`)?.closest('.q');
      if (q) { q.scrollIntoView({ behavior: 'smooth', block: 'center' }); q.classList.remove('q-missing'); void q.offsetWidth; q.classList.add('q-missing'); }
      return;
    }
    el.disabled = true;
    document.querySelector('.psheet')?.classList.add('closing');
    document.querySelector('.psheet-scrim')?.classList.add('closing');
    const pre = /^f5pre([12])$/.exec(el.dataset.sheet || '');
    if (pre) { later(() => { unmountSheet(); startHold(Number(pre[1])); }, 260); return; }   // F5: the time changes by itself next
    later(() => next(), 250);
  },

  /* a version is done: keep the seconds from its first appearance to this tap */
  finish: () => {
    const cv = verOf(S.screen); if (!cv) return;
    const x = S.r[cv.k][cv.v];
    if (x.sec == null) x.sec = secs(nowAbs() - x.t0);
    save(); next();
  },

  /* F1 */
  'f1-toggle': el => {
    const body = document.getElementById('more-details');
    const open = body.hidden;
    body.hidden = !open;
    el.setAttribute('aria-expanded', String(open));
    if (open) { S.r.f1.B.open = 1; setTimeout(() => body.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50); }
    save();
  },
  'f1-add': (el, val) => {
    const x = S.r.f1.B; x.added = x.added || [];
    const i = x.added.indexOf(val); if (i >= 0) x.added.splice(i, 1); else x.added.push(val);
    save();
    el.outerHTML = detailRow(DETAIL_ITEMS.find(d => d.id === val), x.added, 'f1-add');
  },

  /* F2 */
  'f2-next': () => {
    const cv = verOf(S.screen), x = S.r.f2[cv.v];
    const step = x.step || 'where';
    if (step === 'where') x.step = 'details';
    else if (step === 'details') {
      if (cv.v === 'A') { x.step = 'done'; if (x.sec == null) x.sec = secs(nowAbs() - x.t0); }
      else { x.step = 'summary'; x.tSum = nowAbs(); }
    }
    save(); rerenderKeepScroll();
  },
  'sum-edit': (el, k) => {
    const x = S.r.f2.B;
    x.taps = (x.taps || 0) + 1;
    S.report.editing = k; save(); rerenderKeepScroll();
    const inp = document.getElementById('sum-' + k);
    if (inp) { inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n); }
  },
  'sum-confirm': (el, k) => {
    const inp = document.getElementById('sum-' + k);
    if (inp) S.report.sum[k] = inp.value.trim() || sumVal(k);
    S.report.editing = ''; save(); rerenderKeepScroll();
  },
  'f2-send': () => {
    const x = S.r.f2.B;
    if (S.report.editing) {
      const inp = document.getElementById('sum-' + S.report.editing);
      if (inp) S.report.sum[S.report.editing] = inp.value.trim() || sumVal(S.report.editing);
      S.report.editing = '';
    }
    const end = nowAbs();
    x.final = sumVal('location').trim();
    x.fixed = isRowB(x.final) ? 1 : 0;
    x.sum = secs(end - (x.tSum || end));
    if (x.sec == null) x.sec = secs(end - x.t0);
    save(); next();
  },

  /* F4 */
  'f4-pick': (el, val) => {
    const x = S.r.f4.B; x.picked = x.picked || [];
    const i = x.picked.indexOf(val); if (i >= 0) x.picked.splice(i, 1); else x.picked.push(val);
    save(); rerenderKeepScroll();
  },
  'f4-send': () => {
    const x = S.r.f4.A;
    const t = String(x.text || '').trim();
    if (!t || x.sent) return;
    x.sent = t; x.chars = t.length;
    if (x.sec == null) x.sec = secs(nowAbs() - x.t0);
    save(); render();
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
  const all = FLOW;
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
    host.querySelector('#dbg-go').onclick = () => { const id = host.querySelector('#dbg-s').value; if (!S.pid) S.pid = randomId(); S.consent = true; if (!S.t0) S.t0 = nowAbs(); go(id); };
    host.querySelector('#dbg-reset').onclick = () => { clearSaved(); S = freshState(); applyLang(); go('lang'); };
  }
}

/* ---------- 17. BOOT ---------- */
function chooseLang(lang) {
  if (!LANGS[lang]) return;
  S.lang = lang;
  applyLang(); save();
}
// ?lang=ko or ?lang=zh preselects a language and skips the language screen
const URL_LANG = params.get('lang');
if (LANGS[URL_LANG] && S.screen === 'lang') { chooseLang(URL_LANG); S.screen = 'o1'; }
if (!SCREENS[S.screen]) S.screen = 'lang';
applyLang();
render();
