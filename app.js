// 화면과 저장소를 잇는다. 계산은 src/의 함수(테스트됨)를 쓴다.

import { firebaseConfig, isConfigured } from './firebase-config.js';
import { toKey, periodRange, inRange } from './src/dates.js';
import { formatAmount, formatMinutes, safeLink } from './src/format.js';
import { normalizeActivity, normalizeLog, normalizeApplication, STATUSES } from './src/validate.js';
import { activitySummary, applicationSummary, groupActivities, dailySeries, sumLogs } from './src/stats.js';
import { createMemoryBackend } from './src/memory-backend.js';

const TYPE_LABEL = { count: '개수', time: '시간', note: '메모·링크' };
const PERIOD_LABEL = { day: '오늘', week: '이번 주', month: '이번 달', all: '전체' };
const GOAL_PERIOD_LABEL = { day: '하루', week: '1주', month: '한 달' };

const today = () => toKey(new Date());

const state = {
  mode: 'loading', // loading | setup | login | app
  user: null,
  backend: null,
  unsubs: [],
  activities: [],
  logs: [],
  apps: [],
  loaded: { activities: false, logs: false, apps: false },
  tab: 'record',
  date: today(),
  statsPeriod: 'week',
  openForm: null, // 기록 탭에서 열린 입력칸의 활동 id
  editingActivity: null, // 'new' | 활동 id | null
  editingApp: null, // 'new' | 지원 id | null
  showCompany: false,
  error: '',
};

let fb = null; // Firebase 연결 (체험 모드에서는 null)

// ── 작은 도구 ──
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && typeof v !== 'string') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// 저장 요청. 기다리지 않고, 실패하면 알린다 (오프라인이면 연결 후 자동 저장)
function save(promise) {
  Promise.resolve(promise).catch((e) => {
    console.error(e);
    toast(e?.code === 'permission-denied' ? '저장 권한이 없어요. 보안 규칙을 확인해 주세요.' : '저장하지 못했어요. 다시 시도해 주세요.');
  });
}

const byCreated = (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0);
const activityById = (id) => state.activities.find((a) => a.id === id);

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

// ── 시작 ──
async function start() {
  const demo = new URLSearchParams(location.search).has('demo');
  if (demo) {
    useBackend(createMemoryBackend(), { displayName: '체험 모드' });
    return;
  }
  if (!isConfigured) {
    state.mode = 'setup';
    render();
    return;
  }
  try {
    const { createFirebase } = await import('./src/firebase-backend.js');
    fb = await createFirebase(firebaseConfig);
  } catch (e) {
    console.error(e);
    state.mode = 'login';
    state.error = 'Firebase를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
    render();
    return;
  }
  fb.onUser((user) => {
    if (user) useBackend(fb.backendFor(user.uid), user);
    else {
      stopSubs();
      state.user = null;
      state.mode = 'login';
      render();
    }
  });
}

function stopSubs() {
  for (const off of state.unsubs) off();
  state.unsubs = [];
}

function useBackend(backend, user) {
  stopSubs();
  state.backend = backend;
  state.user = user;
  state.mode = 'app';
  state.loaded = { activities: false, logs: false, apps: false };
  for (const name of ['activities', 'logs', 'apps']) {
    state.unsubs.push(backend.subscribe(name, (rows) => {
      state[name] = rows.sort(byCreated);
      state.loaded[name] = true;
      render();
    }, (err) => {
      console.error(err);
      toast('기록을 불러오지 못했어요. 보안 규칙이나 연결을 확인해 주세요.');
    }));
  }
  render();
}

// ── 그리기 ──
function render() {
  const view = document.getElementById('view');
  const nav = document.getElementById('nav');
  // 입력 중인 칸이 있으면 다시 그린 뒤에도 그 칸에 머무르고, 적던 내용을 지키게 한다
  // (다른 기기에서 기록이 들어와 화면이 다시 그려져도 입력 중인 글이 사라지지 않게)
  const focusId = document.activeElement?.id;
  const drafts = new Map();
  for (const f of view.querySelectorAll('form[data-key]')) {
    drafts.set(f.dataset.key, [...f.elements].filter((x) => x.name && x.type !== 'radio').map((x) => [x.name, x.value]));
  }
  view.replaceChildren();
  nav.hidden = state.mode !== 'app';

  if (state.mode === 'loading') view.append(el('p', { class: 'muted center', text: '불러오는 중…' }));
  else if (state.mode === 'setup') view.append(renderSetup());
  else if (state.mode === 'login') view.append(renderLogin());
  else {
    for (const b of nav.querySelectorAll('button')) {
      if (b.dataset.tab === state.tab) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
    const ready = Object.values(state.loaded).every(Boolean);
    if (!ready) view.append(el('p', { class: 'muted center', text: '기록을 불러오는 중…' }));
    else if (state.tab === 'record') view.append(renderRecord());
    else if (state.tab === 'stats') view.append(renderStats());
    else if (state.tab === 'apps') view.append(renderApps());
    else view.append(renderManage());
  }
  for (const f of view.querySelectorAll('form[data-key]')) {
    for (const [name, value] of drafts.get(f.dataset.key) ?? []) {
      const field = f.elements.namedItem(name);
      if (field && 'value' in field) field.value = value;
    }
  }
  if (focusId) document.getElementById(focusId)?.focus();
}

function renderSetup() {
  return el('div', { class: 'card setup' },
    el('h2', { text: '처음 한 번 설정이 필요해요' }),
    el('p', {}, '기록을 PC·휴대폰 어디서나 보려면 Firebase 연결이 필요해요. 방법은 저장소의 ', el('code', { text: 'README.md' }), '에 있어요.'),
    el('ol', {},
      el('li', { text: 'Firebase 프로젝트 만들기 (구글 계정)' }),
      el('li', { text: 'Authentication에서 Google 로그인 켜기' }),
      el('li', { text: 'Firestore 만들고 firestore.rules 붙여넣기' }),
      el('li', {}, '웹 앱 설정값을 ', el('code', { text: 'firebase-config.js' }), '에 넣기'),
    ),
    el('p', {}, '먼저 둘러보려면 ', el('a', { href: '?demo', text: '체험 모드' }), '로 열어 보세요. (저장되지 않음)'),
  );
}

function renderLogin() {
  return el('div', { class: 'login' },
    el('h2', { text: '내 취업 활동을 숫자로' }),
    el('p', { text: '구글 계정으로 로그인하면 PC와 휴대폰에서 같은 기록을 볼 수 있어요. 기록은 본인만 볼 수 있어요.' }),
    el('button', {
      class: 'btn primary big', type: 'button', text: '구글로 로그인',
      onclick: async () => {
        state.error = '';
        try { await fb.signIn(); } catch (e) {
          console.error(e);
          state.error = e.code === 'auth/unauthorized-domain'
            ? '이 주소가 Firebase 승인된 도메인에 없어요. README의 설정 5번을 확인해 주세요.'
            : e.code === 'auth/popup-closed-by-user' ? '' : '로그인하지 못했어요. 다시 시도해 주세요.';
          render();
        }
      },
    }),
    state.error && el('p', { class: 'error', text: state.error }),
  );
}

// ── 기록 탭 ──
function renderRecord() {
  const wrap = el('div');
  const t = today();
  wrap.append(el('div', { class: 'datebar' },
    el('input', {
      type: 'date', id: 'date', value: state.date, max: t, 'aria-label': '기록할 날짜',
      onchange: (e) => {
        const v = e.target.value;
        state.date = v && v <= t ? v : t;
        state.openForm = null;
        render();
      },
    }),
    state.date !== t && el('button', { class: 'btn', type: 'button', text: '오늘로', onclick: () => { state.date = t; render(); } }),
  ));

  const groups = groupActivities(state.activities);
  if (groups.length === 0) {
    wrap.append(el('div', { class: 'card empty' },
      el('p', { text: '아직 기록할 활동이 없어요.' }),
      el('p', { class: 'small', text: '활동 탭에서 직무·분류와 활동을 직접 만들어 보세요. 예: 버그 리포트(개수), 공부(시간), 작동 영상(링크)' }),
      el('button', { class: 'btn primary', type: 'button', text: '활동 만들러 가기', onclick: () => { state.tab = 'manage'; state.editingActivity = 'new'; render(); } }),
    ));
    return wrap;
  }

  for (const g of groups) {
    wrap.append(el('h2', { text: g.group || '분류 없음' }));
    for (const a of g.items) wrap.append(renderRecordCard(a));
  }

  // 그날 기록 목록
  const dayLogs = state.logs.filter((l) => l.date === state.date).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  wrap.append(el('h2', { text: `${state.date === t ? '오늘' : state.date} 기록 ${dayLogs.length}건` }));
  const list = el('div', { class: 'card' });
  if (dayLogs.length === 0) list.append(el('p', { class: 'muted center small', text: '아직 기록이 없어요.' }));
  for (const l of dayLogs) list.append(renderLogRow(l));
  wrap.append(list);
  return wrap;
}

function renderRecordCard(a) {
  const amount = sumLogs(state.logs, a.id, { from: state.date, to: state.date });
  const card = el('div', { class: 'card' },
    el('div', { class: 'card-head' },
      el('span', { class: 'name', text: a.name }),
      el('span', { class: 'badge', text: TYPE_LABEL[a.type] }),
      el('span', { class: 'amount', text: formatAmount(a.type, amount) }),
    ),
  );
  if (a.goal) card.append(renderGoal(activitySummary(a, state.logs, state.date).goal, a.type));

  const quick = (n, label) => el('button', {
    class: 'btn big', type: 'button', text: label,
    onclick: () => addLog(a, { date: state.date, amount: n }),
  });
  const row = el('div', { class: 'row' });
  if (a.type === 'count') row.append(quick(1, '+1'));
  if (a.type === 'time') row.append(quick(30, '+30분'), quick(60, '+1시간'));
  row.append(el('button', {
    class: a.type === 'note' ? 'btn primary' : 'btn', type: 'button',
    text: a.type === 'note' ? '기록 추가' : '직접 입력',
    'aria-expanded': String(state.openForm === a.id),
    onclick: () => { state.openForm = state.openForm === a.id ? null : a.id; render(); },
  }));
  if (amount > 0) row.append(el('button', { class: 'btn ghost', type: 'button', text: '되돌리기', onclick: () => undoLast(a) }));
  card.append(row);
  if (state.openForm === a.id) card.append(renderLogForm(a));
  return card;
}

function renderLogForm(a) {
  const err = el('p', { class: 'error', hidden: true });
  const form = el('form', {
    'data-key': `log-${a.id}`,
    onsubmit: (e) => {
      e.preventDefault();
      const v = formValues(form);
      let amount = v.amount;
      if (a.type === 'time') amount = Number(v.hours || 0) * 60 + Number(v.minutes || 0);
      const ok = addLog(a, { date: state.date, amount, note: v.note, link: v.link }, err);
      if (ok) { state.openForm = null; render(); }
    },
  });
  if (a.type === 'count') {
    form.append(el('label', { class: 'field' }, el('span', { text: '개수' }),
      el('input', { type: 'number', name: 'amount', id: `amt-${a.id}`, min: 1, max: 999, step: 1, inputmode: 'numeric', required: true })));
  } else if (a.type === 'time') {
    form.append(el('div', { class: 'field' }, el('span', { text: '시간' }),
      el('div', { class: 'inline' },
        el('input', { type: 'number', name: 'hours', id: `h-${a.id}`, min: 0, max: 24, step: 1, inputmode: 'numeric', 'aria-label': '시간', placeholder: '0' }), '시간',
        el('input', { type: 'number', name: 'minutes', min: 0, max: 59, step: 1, inputmode: 'numeric', 'aria-label': '분', placeholder: '0' }), '분')));
  }
  form.append(
    el('label', { class: 'field' }, el('span', { text: a.type === 'note' ? '메모' : '메모 (선택)' }),
      el('textarea', { name: 'note', id: `note-${a.id}`, maxlength: 500, placeholder: '무엇을 했는지 한 줄' })),
    el('label', { class: 'field' }, el('span', { text: '링크 (선택)' }),
      el('input', { type: 'url', name: 'link', placeholder: 'https://… (영상, 문서, 저장소 등)' })),
    err,
    el('div', { class: 'row' },
      el('button', { class: 'btn primary', type: 'submit', text: '저장' }),
      el('button', { class: 'btn ghost', type: 'button', text: '취소', onclick: () => { state.openForm = null; render(); } })),
  );
  return form;
}

function addLog(a, input, errEl) {
  const r = normalizeLog(input, a, today());
  if (!r.ok) {
    if (errEl) { errEl.textContent = r.error; errEl.hidden = false; } else toast(r.error);
    return false;
  }
  save(state.backend.add('logs', { ...r.value, activityId: a.id, createdAt: Date.now() }));
  toast(`${a.name} ${formatAmount(a.type, r.value.amount)} 기록`);
  return true;
}

function undoLast(a) {
  const mine = state.logs.filter((l) => l.activityId === a.id && l.date === state.date);
  const last = mine.sort((x, y) => (y.createdAt ?? 0) - (x.createdAt ?? 0))[0];
  if (!last) return;
  save(state.backend.remove('logs', last.id));
  toast(`${a.name} 마지막 기록(${formatAmount(a.type, last.amount)})을 지웠어요`);
}

function renderLogRow(l) {
  const a = activityById(l.activityId);
  const link = safeLink(l.link);
  return el('div', { class: 'log' },
    el('div', { class: 'body' },
      el('div', {}, el('b', { text: a ? a.name : '(지운 활동)' }), ' · ', formatAmount(a?.type ?? 'count', l.amount)),
      l.note && el('div', { class: 'note', text: l.note }),
      link && el('a', { href: link, target: '_blank', rel: 'noopener noreferrer', class: 'small', text: link }),
    ),
    el('button', {
      class: 'btn ghost danger', type: 'button', text: '삭제', 'aria-label': '이 기록 삭제',
      onclick: () => { if (confirm('이 기록을 지울까요?')) save(state.backend.remove('logs', l.id)); },
    }),
  );
}

function renderGoal(goal, type) {
  if (!goal) return null;
  const pct = Math.round(goal.ratio * 100);
  return el('div', { class: 'goal' },
    el('div', { class: 'goal-text' },
      el('span', { text: `${GOAL_PERIOD_LABEL[goal.period]} 목표 ${formatAmount(type, goal.done)} / ${formatAmount(type, goal.target)}` }),
      el('span', { text: goal.met ? '달성' : `${pct}%` })),
    el('div', { class: `bar${goal.met ? ' met' : ''}`, role: 'progressbar', 'aria-valuenow': String(pct), 'aria-valuemin': '0', 'aria-valuemax': '100' },
      el('i', { style: `width:${pct}%` })),
  );
}

// ── 통계 탭 ──
function renderStats() {
  const wrap = el('div');
  const t = today();
  const range = periodRange(state.statsPeriod, t);

  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': '기간' });
  for (const p of ['week', 'month', 'all']) {
    seg.append(el('button', {
      type: 'button', text: PERIOD_LABEL[p], 'aria-pressed': String(state.statsPeriod === p),
      onclick: () => { state.statsPeriod = p; render(); },
    }));
  }
  wrap.append(seg);

  const periodLogs = state.logs.filter((l) => inRange(l.date, range));
  const activeDays = new Set(periodLogs.map((l) => l.date)).size;
  const appSum = applicationSummary(state.apps, range);
  wrap.append(el('div', { class: 'tiles' },
    el('div', { class: 'tile' }, el('b', { text: String(activeDays) }), el('span', { text: '기록한 날' })),
    el('div', { class: 'tile' }, el('b', { text: String(periodLogs.length) }), el('span', { text: '기록 건수' })),
    el('div', { class: 'tile' }, el('b', { text: String(appSum.total) }), el('span', { text: '지원한 곳' })),
  ));

  if (appSum.total > 0) {
    const chips = el('div', { class: 'chips' });
    for (const s of STATUSES) if (appSum.byStatus[s]) chips.append(el('span', { class: 'chip', text: `${s} ${appSum.byStatus[s]}` }));
    wrap.append(el('div', { class: 'card' }, el('div', { class: 'small muted', text: `${PERIOD_LABEL[state.statsPeriod]} 지원 진행 상태` }), chips));
  }

  const groups = groupActivities(state.activities);
  if (groups.length === 0) {
    wrap.append(el('p', { class: 'empty', text: '활동을 만들고 기록하면 여기에 숫자가 모여요.' }));
    return wrap;
  }
  for (const g of groups) {
    wrap.append(el('h2', { text: g.group || '분류 없음' }));
    for (const a of g.items) {
      const s = activitySummary(a, state.logs, t);
      const series = dailySeries(state.logs, a.id, t, 7);
      const max = Math.max(1, ...series.map((d) => d.amount));
      const card = el('div', { class: 'card' },
        el('div', { class: 'card-head' },
          el('span', { class: 'name', text: a.name }),
          el('span', { class: 'amount', text: formatAmount(a.type, s[state.statsPeriod]) })),
        el('div', { class: 'small muted', text: `오늘 ${formatAmount(a.type, s.day)} · 이번 주 ${formatAmount(a.type, s.week)} · 이번 달 ${formatAmount(a.type, s.month)} · 전체 ${formatAmount(a.type, s.all)}` }),
      );
      if (s.goal) card.append(renderGoal(s.goal, a.type));
      const spark = el('div', { class: 'spark', 'aria-label': `최근 7일 ${series.map((d) => formatAmount(a.type, d.amount)).join(', ')}` });
      for (const d of series) {
        spark.append(el('i', { class: d.amount ? 'has' : '', style: `height:${Math.max(4, Math.round((d.amount / max) * 100))}%`, title: `${d.date} ${formatAmount(a.type, d.amount)}` }));
      }
      card.append(spark, el('div', { class: 'spark-labels', 'aria-hidden': 'true' }, ...series.map((d) => el('span', { text: d.date.slice(8) }))));
      wrap.append(card);
    }
  }
  return wrap;
}

// ── 지원 탭 ──
function renderApps() {
  const wrap = el('div');
  wrap.append(el('div', { class: 'row', style: 'margin:0 0 14px' },
    el('button', {
      class: 'btn primary', type: 'button', text: '+ 지원 기록 추가',
      onclick: () => { state.editingApp = 'new'; render(); },
    }),
    el('button', {
      class: 'btn', type: 'button', 'aria-pressed': String(state.showCompany),
      text: state.showCompany ? '회사명 숨기기' : '회사명 보기',
      onclick: () => { state.showCompany = !state.showCompany; render(); },
    }),
  ));
  wrap.append(el('p', { class: 'small muted', text: '회사명은 대외비라 기본으로 가려 둬요. 화면 공유할 때도 가려진 채로 보여요.' }));

  if (state.editingApp === 'new') wrap.append(renderAppForm(null));

  const list = [...state.apps].sort((a, b) => (b.appliedDate.localeCompare(a.appliedDate)) || ((b.createdAt ?? 0) - (a.createdAt ?? 0)));
  if (list.length === 0 && state.editingApp !== 'new') {
    wrap.append(el('div', { class: 'card empty', text: '아직 지원 기록이 없어요.' }));
  }
  for (const app of list) {
    if (state.editingApp === app.id) { wrap.append(renderAppForm(app)); continue; }
    const select = el('select', {
      'aria-label': '진행 상태',
      onchange: (e) => save(state.backend.update('apps', app.id, { status: e.target.value, updatedAt: Date.now() })),
    }, ...STATUSES.map((s) => el('option', { value: s, text: s, selected: s === app.status })));
    wrap.append(el('div', { class: 'card' },
      el('div', { class: 'card-head' },
        state.showCompany ? el('span', { class: 'name', text: app.company }) : el('span', { class: 'name masked', text: '●●●●' }),
        el('span', { class: 'small muted', text: app.appliedDate })),
      app.role && el('div', { class: 'small', text: app.role }),
      state.showCompany && app.memo && el('div', { class: 'small muted note', text: app.memo }),
      el('div', { class: 'row' }, select,
        el('button', { class: 'btn ghost', type: 'button', text: '수정', onclick: () => { state.editingApp = app.id; state.showCompany = true; render(); } }),
        el('button', {
          class: 'btn ghost danger', type: 'button', text: '삭제',
          onclick: () => { if (confirm('이 지원 기록을 지울까요?')) save(state.backend.remove('apps', app.id)); },
        })),
    ));
  }
  return wrap;
}

function renderAppForm(app) {
  const err = el('p', { class: 'error', hidden: true });
  const form = el('form', {
    class: 'card',
    'data-key': `app-${app?.id ?? 'new'}`,
    onsubmit: (e) => {
      e.preventDefault();
      const r = normalizeApplication(formValues(form));
      if (!r.ok) { err.textContent = r.error; err.hidden = false; return; }
      if (app) save(state.backend.update('apps', app.id, { ...r.value, updatedAt: Date.now() }));
      else save(state.backend.add('apps', { ...r.value, createdAt: Date.now(), updatedAt: Date.now() }));
      toast(app ? '지원 기록을 고쳤어요' : '지원 기록을 추가했어요');
      state.editingApp = null;
      render();
    },
  },
    el('label', { class: 'field' }, el('span', { text: '회사명 (대외비)' }),
      el('input', { type: 'text', name: 'company', id: 'app-company', maxlength: 60, required: true, value: app?.company ?? '', autocomplete: 'off' })),
    el('label', { class: 'field' }, el('span', { text: '직무 (선택)' }),
      el('input', { type: 'text', name: 'role', maxlength: 60, value: app?.role ?? '' })),
    el('label', { class: 'field' }, el('span', { text: '지원일' }),
      el('input', { type: 'date', name: 'appliedDate', required: true, value: app?.appliedDate ?? today() })),
    el('label', { class: 'field' }, el('span', { text: '진행 상태' }),
      el('select', { name: 'status' }, ...STATUSES.map((s) => el('option', { value: s, text: s, selected: s === (app?.status ?? '서류 제출') })))),
    el('label', { class: 'field' }, el('span', { text: '메모 (선택)' }),
      el('textarea', { name: 'memo', maxlength: 500, text: app?.memo ?? '' })),
    err,
    el('div', { class: 'row' },
      el('button', { class: 'btn primary', type: 'submit', text: '저장' }),
      el('button', { class: 'btn ghost', type: 'button', text: '취소', onclick: () => { state.editingApp = null; render(); } })),
  );
  return form;
}

// ── 활동 탭 (활동 만들기·관리, 계정) ──
function renderManage() {
  const wrap = el('div');
  wrap.append(el('p', { class: 'small muted', text: '직무와 활동은 직접 정해요. 분류에 직무 이름(예: 기획, QA)을 적으면 묶어서 보여 줘요. 아직 정하지 않았다면 비워 두세요.' }));
  if (state.editingActivity === 'new') wrap.append(renderActivityForm(null));
  else wrap.append(el('button', { class: 'btn primary', type: 'button', text: '+ 활동 만들기', onclick: () => { state.editingActivity = 'new'; render(); } }));

  const active = state.activities.filter((a) => !a.archived);
  const archived = state.activities.filter((a) => a.archived);
  wrap.append(el('h2', { text: `활동 ${active.length}개` }));
  if (active.length === 0) wrap.append(el('p', { class: 'muted small', text: '아직 없어요.' }));
  for (const a of active) {
    if (state.editingActivity === a.id) { wrap.append(renderActivityForm(a)); continue; }
    wrap.append(el('div', { class: 'card' },
      el('div', { class: 'card-head' },
        el('span', { class: 'name', text: a.name }),
        el('span', { class: 'badge', text: TYPE_LABEL[a.type] }),
        a.group && el('span', { class: 'small muted', text: a.group })),
      a.goal && el('div', { class: 'small muted', text: `목표: ${GOAL_PERIOD_LABEL[a.goal.period]} ${formatAmount(a.type, a.goal.amount)}` }),
      el('div', { class: 'row' },
        el('button', { class: 'btn', type: 'button', text: '수정', onclick: () => { state.editingActivity = a.id; render(); } }),
        el('button', {
          class: 'btn ghost', type: 'button', text: '보관',
          onclick: () => { save(state.backend.update('activities', a.id, { archived: true })); toast('보관했어요. 기록은 그대로 남아요.'); },
        })),
    ));
  }

  if (archived.length) {
    wrap.append(el('h2', { text: `보관한 활동 ${archived.length}개` }));
    for (const a of archived) {
      const count = state.logs.filter((l) => l.activityId === a.id).length;
      wrap.append(el('div', { class: 'card' },
        el('div', { class: 'card-head' }, el('span', { class: 'name', text: a.name }), el('span', { class: 'small muted', text: `기록 ${count}건` })),
        el('div', { class: 'row' },
          el('button', { class: 'btn', type: 'button', text: '되살리기', onclick: () => save(state.backend.update('activities', a.id, { archived: false })) }),
          el('button', {
            class: 'btn ghost danger', type: 'button', text: '완전히 삭제',
            onclick: () => {
              if (!confirm(`"${a.name}"과 기록 ${count}건을 모두 지울까요? 되돌릴 수 없어요.`)) return;
              for (const l of state.logs.filter((x) => x.activityId === a.id)) save(state.backend.remove('logs', l.id));
              save(state.backend.remove('activities', a.id));
            },
          })),
      ));
    }
  }

  // 계정과 백업
  wrap.append(el('h2', { text: '계정' }));
  wrap.append(el('div', { class: 'card' },
    el('div', { text: state.backend.kind === 'memory' ? '체험 모드 (새로고침하면 사라져요)' : `${state.user?.displayName || '로그인됨'}` }),
    el('div', { class: 'row' },
      el('button', { class: 'btn', type: 'button', text: '백업 파일 내려받기', onclick: downloadBackup }),
      fb && el('button', {
        class: 'btn ghost', type: 'button', text: '로그아웃',
        onclick: async () => {
          if (!confirm('로그아웃할까요? 이 기기에 남은 기록 사본도 지워요.')) return;
          await fb.signOut();
          location.reload();
        },
      })),
    el('p', { class: 'small muted', text: '백업 파일에는 회사명(대외비)도 들어 있어요. 공용 PC나 공개된 곳에 두지 마세요.' }),
  ));
  return wrap;
}

function renderActivityForm(a) {
  const hasLogs = a && state.logs.some((l) => l.activityId === a.id);
  const groups = [...new Set(state.activities.map((x) => x.group).filter(Boolean))];
  const err = el('p', { class: 'error', hidden: true });
  const goalHours = a?.type === 'time' && a.goal ? Math.floor(a.goal.amount / 60) : '';
  const goalMinutes = a?.type === 'time' && a.goal ? a.goal.amount % 60 : '';

  const form = el('form', {
    class: 'card',
    'data-key': `act-${a?.id ?? 'new'}`,
    onsubmit: (e) => {
      e.preventDefault();
      const v = formValues(form);
      const type = hasLogs ? a.type : v.type;
      let goalAmount = v.goalAmount;
      if (type === 'time') {
        const total = Number(v.goalHours || 0) * 60 + Number(v.goalMinutes || 0);
        goalAmount = total > 0 ? total : '';
      }
      const r = normalizeActivity({ name: v.name, type, group: v.group, goal: { amount: goalAmount, period: v.goalPeriod } });
      if (!r.ok) { err.textContent = r.error; err.hidden = false; return; }
      if (a) save(state.backend.update('activities', a.id, r.value));
      else save(state.backend.add('activities', { ...r.value, archived: false, createdAt: Date.now() }));
      toast(a ? '활동을 고쳤어요' : '활동을 만들었어요');
      state.editingActivity = null;
      render();
    },
  });

  const typeChoices = el('div', { class: 'choices', role: 'radiogroup', 'aria-label': '기록 형태' });
  for (const t of ['count', 'time', 'note']) {
    typeChoices.append(el('label', {},
      el('input', {
        type: 'radio', name: 'type', value: t, checked: (a?.type ?? 'count') === t, disabled: hasLogs,
        onchange: () => syncGoalInputs(form),
      }),
      TYPE_LABEL[t]));
  }

  form.append(
    el('label', { class: 'field' }, el('span', { text: '활동 이름' }),
      el('input', { type: 'text', name: 'name', id: 'act-name', maxlength: 40, required: true, value: a?.name ?? '', placeholder: '예: 버그 리포트, 기획서, 프로그래밍 공부' })),
    el('div', { class: 'field' }, el('span', { text: hasLogs ? '기록 형태 (기록이 있어 바꿀 수 없어요)' : '기록 형태' }), typeChoices),
    el('label', { class: 'field' }, el('span', { text: '분류 / 직무 (선택)' }),
      el('input', { type: 'text', name: 'group', maxlength: 20, value: a?.group ?? '', list: 'group-list', placeholder: '비워 두면 "분류 없음"' }),
      el('datalist', { id: 'group-list' }, ...groups.map((g) => el('option', { value: g })))),
    el('div', { class: 'field' }, el('span', { text: '목표 (선택)' }),
      el('div', { class: 'inline' },
        el('select', { name: 'goalPeriod', 'aria-label': '목표 기간' },
          ...['day', 'week', 'month'].map((p) => el('option', { value: p, text: GOAL_PERIOD_LABEL[p], selected: (a?.goal?.period ?? 'week') === p }))),
        el('input', { type: 'number', name: 'goalAmount', 'data-goal': 'plain', min: 1, step: 1, inputmode: 'numeric', 'aria-label': '목표 숫자', placeholder: '비워 두면 목표 없음', value: a?.type !== 'time' && a?.goal ? a.goal.amount : '' }),
        el('input', { type: 'number', name: 'goalHours', 'data-goal': 'time', min: 0, step: 1, inputmode: 'numeric', 'aria-label': '목표 시간', placeholder: '시간', value: goalHours }),
        el('input', { type: 'number', name: 'goalMinutes', 'data-goal': 'time', min: 0, max: 59, step: 1, inputmode: 'numeric', 'aria-label': '목표 분', placeholder: '분', value: goalMinutes }))),
    err,
    el('div', { class: 'row' },
      el('button', { class: 'btn primary', type: 'submit', text: a ? '저장' : '만들기' }),
      el('button', { class: 'btn ghost', type: 'button', text: '취소', onclick: () => { state.editingActivity = null; render(); } })),
  );
  syncGoalInputs(form);
  return form;
}

// 시간형이면 목표를 시간·분으로, 아니면 숫자 하나로 받는다
function syncGoalInputs(form) {
  const checked = form.querySelector('input[name="type"]:checked');
  const isTime = checked?.value === 'time';
  for (const i of form.querySelectorAll('[data-goal="plain"]')) i.hidden = isTime;
  for (const i of form.querySelectorAll('[data-goal="time"]')) i.hidden = !isTime;
}

function downloadBackup() {
  const data = {
    app: 'job-activity-tracker',
    exportedAt: new Date().toISOString(),
    activities: state.activities,
    logs: state.logs,
    apps: state.apps,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `job-activity-backup-${today()}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ── 메뉴, 연결 상태 ──
document.getElementById('nav').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  state.tab = b.dataset.tab;
  state.openForm = null;
  state.editingActivity = null;
  state.editingApp = null;
  if (state.tab === 'record' && state.date > today()) state.date = today();
  render();
  window.scrollTo(0, 0);
});

function updateNet() { document.getElementById('net').hidden = navigator.onLine; }
window.addEventListener('online', updateNet);
window.addEventListener('offline', updateNet);
updateNet();

// 체험 모드 표시
if (new URLSearchParams(location.search).has('demo')) {
  document.querySelector('.top h1').textContent = '취업 활동 기록 (체험 모드)';
}

start();
