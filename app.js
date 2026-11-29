(() => {
'use strict';
const CFG = window.SOSTAV_CONFIG || {};
const KEY = 'sostav.progress.v1', CKEY = 'sostav.course.override';

/* ---------- хранилище ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const pad = n => String(n).padStart(2, '0');
const dstr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return dstr(d); };
const INTERVALS = [0, 1, 3, 7, 14, 30];
const LEVELS = [['Стажёр', 0], ['Практик', 150], ['Знаток', 400], ['Эксперт', 800], ['Наставник', 1500]];
const defaults = () => ({ v: 1, xp: 0, goal: 20, theme: 'auto', remind: '20:00', lessons: {}, cards: {}, days: {}, bookmarks: [] });
let S = Object.assign(defaults(), LS.get(KEY, {}));
const save = () => LS.set(KEY, S);
const day = () => (S.days[dstr()] ||= { sec: 0, xp: 0, q: 0, ok: 0 });

/* ---------- мелкие помощники ---------- */
const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'selected']);
const h = (tag, a, ...kids) => {
  const el = document.createElement(tag);
  if (a) for (const [k, v] of Object.entries(a)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = k => { if (k == null || k === false) return; if (Array.isArray(k)) k.forEach(add); else el.append(k.nodeType ? k : document.createTextNode(String(k))); };
  kids.forEach(add);
  return el;
};
const svgEl = (inner, size = 24, extra = '') => {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</svg>`;
  return t.content.firstChild;
};
const ICONS = {
  today: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>',
  course: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  ref: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 2h13v-4"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  ask: '<path d="M4 5h16v11H9l-5 4z"/>'
};
const ico = (n, s) => svgEl(ICONS[n], s);
const rich = s => String(s).split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map(p => p.startsWith('**') ? h('strong', null, p.slice(2, -2)) : p);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const $ = s => document.querySelector(s);
const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const plural = (n, f) => { const m = Math.abs(n) % 100, k = m % 10; return f[m > 10 && m < 20 ? 2 : k > 1 && k < 5 ? 1 : k === 1 ? 0 : 2]; };

function toast(msg, act) {
  const el = h('div', { class: 'tst' }, h('span', null, msg), act && h('button', { on: { click: () => { act.fn(); el.remove(); } } }, act.label));
  $('#toast').append(el);
  setTimeout(() => el.remove(), act ? 12000 : 3200);
}
function sheet(build) {
  const host = $('#sheet-host');
  const close = () => host.replaceChildren();
  const scrim = h('div', { class: 'scrim', on: { click: e => { if (e.target === scrim) close(); } } },
    h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'grab' }), build(close)));
  host.replaceChildren(scrim);
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- учёт времени ---------- */
let lastTick = Date.now(), lastSave = 0;
function tick() {
  const n = Date.now(), dt = (n - lastTick) / 1000; lastTick = n;
  if (document.visibilityState === 'visible') day().sec += Math.min(dt, 45);
  if (n - lastSave > 4000) { save(); lastSave = n; }
}
addEventListener('pointerdown', tick, true);
document.addEventListener('visibilitychange', () => { tick(); save(); });
addEventListener('pagehide', () => { tick(); save(); });

/* ---------- курс ---------- */
let C = null;
function setCourse(course) {
  const lessons = course.modules.flatMap(m => m.lessons.map(l => Object.assign({ mod: m.id }, l)));
  const L = {}, Q = {}, A = {};
  lessons.forEach(l => { L[l.id] = l; l.steps.forEach(s => { if (s.t === 'choice' || s.t === 'casus') Q[s.id] = Object.assign({ lesson: l.id, lessonTitle: l.title }, s); }); });
  course.articles.forEach(a => { A[a.num] = a; });
  C = { course, lessons, L, Q, A, J: course.jurisdiction || null };
}
const artLabel = k => { const a = C.A[k]; return a && a.short ? a.short : 'ст. ' + k; };
const artNo = a => a.no || a.num;
async function loadCourse() {
  let bundled = null;
  try { const r = await fetch('course.json'); if (r.ok) bundled = await r.json(); } catch (e) { /* офлайн без кэша */ }
  const ov = LS.get(CKEY, null);
  const best = ov && (!bundled || cmp(ov.version, bundled.version) > 0) ? ov : bundled;
  if (best) setCourse(best);
  return !!best;
}
async function checkUpdate() {
  if (!navigator.onLine || !C) return;
  const base = CFG.UPDATE_URL || '';
  try {
    const r = await fetch(base + 'course.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    if (j && j.modules && cmp(j.version, C.course.version) > 0) {
      LS.set(CKEY, j); setCourse(j);
      toast('Курс обновлён до версии ' + j.version);
      render();
    }
  } catch (e) { /* нет сети — не страшно */ }
}

/* ---------- прогресс, повторение ---------- */
const levelOf = xp => { let i = 0; LEVELS.forEach((l, k) => { if (xp >= l[1]) i = k; }); const nx = LEVELS[i + 1]; return { name: LEVELS[i][0], next: nx ? nx[1] : null, nextName: nx ? nx[0] : null }; };
function recordQ(id, ok) {
  const d = day(), t = dstr();
  d.q++; if (ok) { d.ok++; d.xp += 10; S.xp += 10; }
  const c = S.cards[id] || { box: 0, due: t, seen: 0, wrong: 0 };
  c.seen++;
  if (ok) { c.box = Math.min(c.box + 1, 5); c.due = addDays(t, INTERVALS[c.box]); }
  else { c.box = 0; c.wrong++; c.due = t; }
  S.cards[id] = c; save();
}
const dueIds = () => { const t = dstr(); return Object.keys(S.cards).filter(id => C.Q[id] && S.cards[id].due <= t).sort((a, b) => S.cards[a].due.localeCompare(S.cards[b].due) || S.cards[a].box - S.cards[b].box); };
const lessonDone = id => !!(S.lessons[id] && S.lessons[id].done);
const nextLesson = () => C.lessons.find(l => !lessonDone(l.id)) || null;
function streak() {
  let n = 0, d = dstr();
  const active = s => { const x = S.days[s]; return x && (x.q > 0 || x.sec >= 120); };
  if (!active(d)) d = addDays(d, -1);
  while (active(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- «Спросить Claude» ---------- */
const HEAD = () => `Я изучаю уголовное право РФ в приложении «Состав» (версия курса ${C.course.version}; тексты статей сверены ${C.course.lawCheckedAt}).`;
const TAIL = 'Объясни простыми словами, назови номера статей УК РФ. Если мой ответ или текст в приложении расходится с действующей редакцией закона — скажи об этом прямо.';
function askQuestion(q, picked) {
  return `${HEAD()}\nУрок «${q.lessonTitle}».\n${q.scenario ? 'Ситуация: ' + q.scenario + '\n' : ''}Вопрос: ${q.q}\nВарианты: ${q.options.map((o, i) => `${i + 1}) ${o}`).join('; ')}.\n${picked != null ? 'Мой ответ: ' + q.options[picked] + '.\n' : ''}В приложении верным считается: ${q.options[q.answer]}. Объяснение в приложении: ${q.why}\n${TAIL}`;
}
const askLesson = l => `${HEAD()}\nУрок «${l.title}». Цель урока: ${l.goal}\nКакие вопросы по этой теме чаще всего вызывают затруднения у новичков и как их проверить на практике?\n${TAIL}`;
const askArticle = a => a.code
  ? `${HEAD()}\nСтатья ${artNo(a)} ${a.code} «${a.title}». Покажи действующий текст, разбери по частям и объясни, как это применяют на практике в оперативной работе.\n${TAIL}`
  : `${HEAD()}\nСтатья ${a.num} УК РФ «${a.title}». Покажи действующий текст статьи, разложи её по четырём элементам состава и объясни, как её применяют на практике в оперативной работе.\n${TAIL}`;
const askJur = () => {
  const J = C.J, fmt = it => it.n + (it.part ? ' (' + it.part + ')' : '');
  const direct = J.direct.flatMap(g => g.items).map(fmt).join(', ');
  return `${HEAD()}\nПроверь по действующей редакции ст. 151 УПК РФ перечни подследственности следователей ФСБ и дознавателей пограничных органов ФСБ и скажи, какие статьи или части в них изменились (приведи подтверждающий текст). В приложении (${J.edition}) записано так.\nП. 2 ч. 2 (прямая): ${direct}.\nЧ. 4 (по лицу): ${J.person.items.map(fmt).join(', ')}.\nЧ. 3 п. 3 (дознание пограничных органов ФСБ): ${J.border ? J.border.items.map(fmt).join(', ') : ''}.\nЧ. 5 (альтернативная): ${J.alt.list}.\n${TAIL}`;
};
const askUpdate = () => `${HEAD()}\nПроверь, не менялись ли с ${C.course.lawCheckedAt} статьи, которые есть в моём курсе: ${C.course.articles.map(a => a.short || ('ст. ' + a.num + ' УК')).join(', ')}. Если менялись — перечисли, что именно, и что нужно поправить в курсе. Отдельно сверь пункты, которые в приложении помечены «требует сверки».`;
function openAsk(title, text) {
  sheet(close => {
    const ta = h('textarea', { readonly: true }, text);
    ta.value = text;
    const copy = async () => {
      try { await navigator.clipboard.writeText(text); } catch (e) { ta.select(); try { document.execCommand('copy'); } catch (e2) { /* ничего */ } }
      toast('Вопрос скопирован');
    };
    return h('div', { class: 'stack' },
      h('h2', null, title),
      h('p', { class: 'muted small' }, 'Вопрос уже собран вместе с контекстом. Откройте Claude и отправьте его — или вставьте в уже открытый чат.'),
      ta,
      h('div', { class: 'row' },
        h('button', { class: 'btn block', on: { click: copy } }, 'Скопировать'),
        h('a', { class: 'btn primary block', href: 'https://claude.ai/new?q=' + encodeURIComponent(text), target: '_blank', rel: 'noopener', on: { click: () => { copy(); } } }, 'Открыть Claude')),
      h('button', { class: 'btn ghost block', on: { click: close } }, 'Закрыть'));
  });
}
const askBtn = (title, text, cls = 'btn sm') => h('button', { class: cls, on: { click: () => openAsk(title, typeof text === 'function' ? text() : text) } }, ico('ask', 18), 'Спросить Claude');

/* ---------- навигация ---------- */
const NAV = [['today', 'Сегодня'], ['course', 'Курс'], ['ref', 'Справочник'], ['profile', 'Профиль']];
function drawNav(active, hide) {
  const nav = $('#nav');
  nav.classList.toggle('hide', !!hide);
  nav.replaceChildren(h('div', { class: 'bar' }, NAV.map(([id, label]) => h('a', { href: '#/' + id, class: id === active ? 'on' : '', 'aria-current': id === active ? 'page' : null }, ico(id), label))));
}
const go = hash => { if (location.hash === hash) { render(); window.scrollTo(0, 0); } else location.hash = hash; };
const topBar = (title, back) => h('div', { class: 'top' },
  back ? h('button', { class: 'iconbtn', 'aria-label': 'Назад', on: { click: () => (typeof back === 'string' ? go(back) : back()) } }, ico('back')) : null,
  h('h2', { class: 'grow' }, title));

/* ---------- экран «Сегодня» ---------- */
function ring(pct, big, small) {
  const r = 44, c = 2 * Math.PI * r;
  const wrap = h('div', { class: 'ring' });
  wrap.append(svgEl(`<circle class="tr" cx="50" cy="50" r="${r}" stroke-width="9" fill="none"/><circle class="pg" cx="50" cy="50" r="${r}" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - pct)).toFixed(1)}"/>`, 104, 'viewBox="0 0 100 100"'));
  wrap.firstChild.setAttribute('viewBox', '0 0 100 100'); wrap.firstChild.setAttribute('stroke-width', '9');
  wrap.append(h('div', { class: 'ct' }, h('b', null, big), h('span', null, small)));
  return wrap;
}
function viewToday() {
  const d = day(), goal = S.goal, mins = Math.floor(d.sec / 60), pct = Math.min(1, d.sec / (goal * 60));
  const hr = new Date().getHours(), greet = hr < 5 ? 'Доброй ночи' : hr < 12 ? 'Доброе утро' : hr < 18 ? 'Добрый день' : 'Добрый вечер';
  const lv = levelOf(S.xp), nxt = nextLesson(), due = dueIds().length, st = streak();
  const week = [...Array(7)].map((_, i) => { const s = addDays(dstr(), i - 6), x = S.days[s]; return { s, sec: x ? x.sec : 0, today: i === 6 }; });
  const maxSec = Math.max(goal * 60, ...week.map(w => w.sec));
  const wd = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  return h('div', null,
    h('div', { class: 'top' }, h('div', { class: 'brand grow' }, h('div', { class: 'logo' }, h('i'), h('i'), h('i'), h('i')), 'Состав'),
      h('span', { class: 'chip amber' }, ico('star', 14), h('b', null, lv.name))),
    h('h1', null, greet + '.'),
    h('p', { class: 'muted' }, `Цель на сегодня — ${goal} мин. Серия: ${st} ${plural(st, ['день', 'дня', 'дней'])}.`),
    h('div', { class: 'card hero row' }, ring(pct, mins, 'из ' + goal + ' мин'),
      h('div', { class: 'grow' }, h('div', { class: 'label' }, 'Сегодня'),
        h('p', { style: 'margin:0' }, d.q ? `Отвечено ${d.q} ${plural(d.q, ['вопрос', 'вопроса', 'вопросов'])}, верно ${d.ok}.` : 'Начните с одного урока — этого достаточно, чтобы серия продолжилась.'))),
    h('div', { class: 'sp' }),
    nxt ? h('button', { class: 'card tap', on: { click: () => { startLesson(nxt.id); } } },
      h('div', { class: 'label' }, 'Продолжить'),
      h('h3', null, nxt.title),
      h('p', { class: 'muted small', style: 'margin:6px 0 12px' }, nxt.goal),
      h('span', { class: 'btn primary block' }, `Начать · ${nxt.minutes} мин`))
      : h('div', { class: 'card' }, h('div', { class: 'label' }, 'Курс'), h('h3', null, 'Все уроки модуля пройдены'), h('p', { class: 'muted small' }, 'Новые уроки появятся с обновлением курса. Пока — повторение.')),
    h('button', { class: 'card tap', disabled: !due, on: { click: () => due && startReview() } },
      h('div', { class: 'label' }, 'Повторение'),
      h('div', { class: 'row between' }, h('h3', null, due ? `${due} ${plural(due, ['карточка', 'карточки', 'карточек'])} ждёт` : 'На сегодня всё повторено'),
        due ? h('span', { class: 'btn primary sm' }, 'Повторить') : null),
      !due && Object.keys(S.cards).length === 0 ? h('p', { class: 'muted small', style: 'margin:6px 0 0' }, 'Карточки появятся после первого урока.') : null),
    h('div', { class: 'card' }, h('div', { class: 'label' }, 'Неделя, минуты'),
      h('div', { class: 'week' }, week.map(w => h('div', null, h('i', { class: w.sec >= goal * 60 ? 'on' : '', style: `height:${Math.max(6, Math.round(w.sec / maxSec * 44))}px` }), h('span', null, w.today ? 'сег' : wd[new Date(w.s + 'T12:00:00').getDay()]))))),
    h('div', { class: 'card' }, h('div', { class: 'label' }, 'Состав в четырёх вопросах'),
      h('div', { class: 'four' },
        h('div', { style: '--c:var(--e-obj)' }, h('b', null, 'ОБЪЕКТ'), 'Что охраняем?'),
        h('div', { style: '--c:var(--e-obs)' }, h('b', null, 'ОБЪЕКТИВНАЯ'), 'Что сделано?'),
        h('div', { style: '--c:var(--e-sub)' }, h('b', null, 'СУБЪЕКТ'), 'Кто совершил?'),
        h('div', { style: '--c:var(--e-sbj)' }, h('b', null, 'СУБЪЕКТИВНАЯ'), 'С каким намерением?'))));
}

/* ---------- экран «Курс» ---------- */
function viewCourse() {
  const wrap = h('div', null, h('div', { class: 'top' }, h('h1', { class: 'grow' }, 'Курс')));
  C.course.modules.forEach(m => {
    const done = m.lessons.filter(l => lessonDone(l.id)).length;
    wrap.append(h('div', { class: 'mod' }, h('div', { class: 'label' }, `Модуль · ${done} из ${m.lessons.length}`), h('h2', null, m.title), h('p', { class: 'muted small', style: 'margin:6px 0 0' }, m.blurb)));
    const nxt = nextLesson();
    m.lessons.forEach((l, i) => {
      const p = S.lessons[l.id], isDone = lessonDone(l.id), isNext = nxt && nxt.id === l.id;
      wrap.append(h('button', { class: 'card tap lesson ' + (isDone ? 'done' : isNext ? 'todo' : ''), style: 'margin-top:10px', on: { click: () => startLesson(l.id) } },
        h('div', { class: 'num' }, isDone ? '✓' : String(i + 1)),
        h('div', { class: 'grow' }, h('div', { class: 't' }, l.title),
          h('span', { class: 'pill' }, `${l.minutes} мин`),
          l.articles.map(n => h('span', { class: 'pill' }, artLabel(n))),
          p ? h('span', { class: 'pill ' + (p.done ? 'ok' : 'part') }, `лучший результат ${Math.round(p.best * 100)}%`) : null)));
    });
  });
  wrap.append(h('p', { class: 'muted small', style: 'margin-top:20px' }, 'Урок засчитывается при результате от 80%. Ошибки разбираются в конце, а вопросы попадают в повторение.'));
  return wrap;
}

/* ---------- вопрос (общий для урока и повторения) ---------- */
const FIXED_FIRST = new Set(['Небольшой тяжести', 'Объект']);
function questionView(q, { onAnswer, onNext, nextLabel }) {
  const fixed = FIXED_FIRST.has(q.options[0]);
  const order = (fixed ? q.options.map((t, i) => ({ t, i })) : shuffle(q.options.map((t, i) => ({ t, i }))));
  const fb = h('div'), dock = h('div', { class: 'dock' });
  const opts = h('div', { class: 'opts' });
  let picked = false;
  order.forEach((o, idx) => {
    const b = h('button', { class: 'opt' }, h('span', { class: 'k' }, String.fromCharCode(1040 + idx)), h('span', null, o.t));
    b.addEventListener('click', () => {
      if (picked) return; picked = true; tick();
      const ok = o.i === q.answer;
      opts.classList.add('locked');
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) [...opts.children].forEach((el, k) => { if (order[k].i === q.answer) el.classList.add('right'); });
      fb.replaceChildren(h('div', { class: 'fb ' + (ok ? 'ok' : 'no') },
        h('h3', null, ok ? 'Верно' : 'Не совсем'), h('p', null, rich(q.why)),
        askBtn('Разобрать вопрос', () => askQuestion(q, o.i))));
      dock.append(h('button', { class: 'btn primary block', on: { click: onNext } }, nextLabel || 'Дальше'));
      fb.scrollIntoView && fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      onAnswer(ok, o.i);
    });
    opts.append(b);
  });
  return h('div', { class: 'read' },
    h('div', { class: 'qlabel' }, q.label || 'Вопрос'),
    q.scenario ? h('div', { class: 'scenario' }, q.scenario) : null,
    h('div', { class: 'qtext' }, q.q), opts, fb, dock);
}

/* ---------- урок ---------- */
let run = null;
function startLesson(id) { run = { id, i: 0, ok: 0, n: 0, wrong: [], fin: null }; go('#/lesson/' + id); }
function viewLesson(id) {
  const l = C.L[id]; if (!l) return notFound();
  if (!run || run.id !== id) run = { id, i: 0, ok: 0, n: 0, wrong: [], fin: null };
  const total = l.steps.length;
  const bar = h('div', { class: 'lbar' },
    h('button', { class: 'iconbtn', 'aria-label': 'Закрыть урок', on: { click: () => go('#/course') } }, ico('close')),
    h('div', { class: 'prog' }, h('i', { style: `width:${Math.round(Math.min(run.i, total) / total * 100)}%` })));
  if (run.i >= total) return h('div', null, bar, lessonEnd(l));
  const s = l.steps[run.i];
  const next = () => { run.i++; render(); window.scrollTo(0, 0); };
  let body;
  if (s.t === 'read' || s.t === 'elements') {
    body = h('div', { class: 'read' }, h('h2', null, s.h),
      s.t === 'elements' ? s.items.map(it => h('div', { class: 'el', style: `--c:var(--e-${it.k})` }, h('div', { class: 'n' }, it.name), h('div', { class: 'q' }, it.q), h('div', { class: 'd' }, it.d))) : null,
      (s.p || []).map(p => typeof p === 'string' ? h('p', null, rich(p))
        : p.quote ? h('blockquote', { class: 'quote' }, p.quote, h('cite', null, p.src))
          : h('ul', null, p.list.map(x => h('li', null, rich(x))))),
      s.tip ? h('div', { class: 'tip' }, h('b', null, 'Запомнить. '), rich(s.tip)) : null,
      h('div', { class: 'dock' }, h('button', { class: 'btn primary block', on: { click: next } }, 'Дальше')));
  } else {
    const q = C.Q[s.id];
    body = questionView(q, {
      onAnswer: ok => { run.n++; if (ok) run.ok++; else run.wrong.push(q.id); recordQ(q.id, ok); },
      onNext: next, nextLabel: run.i === total - 1 ? 'Завершить урок' : 'Дальше'
    });
  }
  return h('div', null, bar, body);
}
function lessonEnd(l) {
  if (!run.fin) {
    const score = run.n ? run.ok / run.n : 1, pass = score >= 0.8;
    const prev = S.lessons[l.id] || { best: 0, done: false, attempts: 0 };
    let bonus = 0;
    if (pass && !prev.done) { bonus = 30; S.xp += 30; day().xp += 30; }
    S.lessons[l.id] = { best: Math.max(prev.best, score), done: prev.done || pass, attempts: prev.attempts + 1, last: dstr() };
    save(); run.fin = { score, pass, bonus };
  }
  const f = run.fin, idx = C.lessons.findIndex(x => x.id === l.id), nxt = C.lessons[idx + 1];
  return h('div', { class: 'read' },
    h('div', { class: 'score ' + (f.pass ? 'pass' : 'fail') }, h('div', { class: 'label' }, f.pass ? 'Урок пройден' : 'Почти получилось'),
      h('div', { class: 'big' }, `${run.ok}/${run.n}`),
      h('p', { class: 'muted' }, f.pass ? `Порог 80% взят.${f.bonus ? ' +' + f.bonus + ' очков.' : ''}` : 'Для зачёта нужно 80%. Разберите ошибки и пройдите ещё раз.')),
    run.wrong.length ? h('div', null, h('h3', { style: 'margin:14px 0 10px' }, 'Разбор ошибок'),
      run.wrong.map(id => { const q = C.Q[id]; return h('div', { class: 'mist' }, h('b', null, q.q), 'Верно: ' + q.options[q.answer] + '. ', rich(q.why)); })) : null,
    h('div', { class: 'dock' }, h('div', { class: 'stack' },
      f.pass && nxt ? h('button', { class: 'btn primary block', on: { click: () => startLesson(nxt.id) } }, 'Следующий урок') : null,
      !f.pass ? h('button', { class: 'btn primary block', on: { click: () => startLesson(l.id) } }, 'Пройти заново') : h('button', { class: 'btn block', on: { click: () => startLesson(l.id) } }, 'Пройти ещё раз'),
      askBtn('Вопрос по уроку', () => askLesson(l), 'btn ghost block'),
      h('button', { class: 'btn ghost block', on: { click: () => go('#/course') } }, 'К курсу'))));
}

/* ---------- повторение ---------- */
let rv = null;
function startReview() { rv = { queue: dueIds().slice(0, 20), i: 0, ok: 0, n: 0, retried: new Set() }; go('#/review'); }
function viewReview() {
  if (!rv) return h('div', null, topBar('Повторение', '#/today'), h('p', { class: 'muted' }, 'Нет активной сессии.'), h('button', { class: 'btn primary block', on: { click: startReview } }, 'Начать повторение'));
  const bar = h('div', { class: 'lbar' }, h('button', { class: 'iconbtn', 'aria-label': 'Закрыть', on: { click: () => go('#/today') } }, ico('close')),
    h('div', { class: 'prog' }, h('i', { style: `width:${Math.round(rv.i / Math.max(1, rv.queue.length) * 100)}%` })));
  if (rv.i >= rv.queue.length) {
    if (!rv.done) { rv.done = true; S.xp += 5; day().xp += 5; save(); }
    return h('div', { class: 'read' }, bar, h('div', { class: 'score pass' }, h('div', { class: 'label' }, 'Повторение завершено'), h('div', { class: 'big' }, `${rv.ok}/${rv.n}`), h('p', { class: 'muted' }, 'Верные ответы отодвигают карточку на 1, 3, 7, 14 и 30 дней. Ошибка возвращает её на сегодня.')),
      h('div', { class: 'dock' }, h('div', { class: 'stack' }, dueIds().length ? h('button', { class: 'btn primary block', on: { click: startReview } }, 'Ещё карточки: ' + dueIds().length) : null, h('button', { class: 'btn block', on: { click: () => go('#/today') } }, 'На главный экран'))));
  }
  const id = rv.queue[rv.i], q = C.Q[id];
  return h('div', null, bar, questionView(q, {
    onAnswer: ok => { rv.n++; if (ok) rv.ok++; else if (!rv.retried.has(id)) { rv.retried.add(id); rv.queue.push(id); } recordQ(id, ok); },
    onNext: () => { rv.i++; render(); window.scrollTo(0, 0); }, nextLabel: 'Дальше'
  }));
}

/* ---------- справочник ---------- */
let refTab = 'art', refQ = '';
const CHECK = { ok: ['ok', 'сверено'], part: ['part', 'сверено частично'], todo: ['todo', 'требует сверки'] };
function viewRef() {
  const list = h('div');
  const draw = () => {
    const q = refQ.trim().toLowerCase(); list.replaceChildren();
    if (refTab === 'art') {
      const arr = C.course.articles.filter(a => !q || (a.num + ' ' + a.title + ' ' + a.plain + ' ' + a.parts.map(p => p.text).join(' ')).toLowerCase().includes(q) || ('ст ' + a.num).includes(q));
      arr.forEach(a => list.append(h('button', { class: 'card tap art row', style: 'margin-top:10px', on: { click: () => go('#/ref/' + a.num) } },
        h('div', { class: 'no' }, artNo(a), a.code ? h('small', null, 'УПК') : null), h('div', { class: 'grow' }, h('div', { style: 'font-weight:600' }, a.title), h('div', { class: 'muted small' }, a.plain.slice(0, 90) + (a.plain.length > 90 ? '…' : ''))), S.bookmarks.includes(a.num) ? h('span', { class: 'chip amber' }, '★') : null)));
      if (!arr.length) list.append(h('p', { class: 'muted', style: 'margin-top:14px' }, 'Ничего не найдено. Попробуйте номер статьи или слово из названия.'));
    } else if (refTab === 'jur') {
      drawJur(list, q);
    } else {
      const arr = C.course.glossary.filter(g => !q || (g.term + ' ' + g.def).toLowerCase().includes(q));
      arr.forEach(g => list.append(h('div', { class: 'card', style: 'margin-top:10px' }, h('h3', null, g.term), h('p', { class: 'muted', style: 'margin:6px 0 0;font-size:15px' }, g.def), g.art ? h('a', { class: 'pill', href: '#/ref/' + g.art, style: 'text-decoration:none' }, artLabel(g.art)) : null)));
      if (!arr.length) list.append(h('p', { class: 'muted', style: 'margin-top:14px' }, 'Ничего не найдено.'));
    }
  };
  const inp = h('input', { class: 'search', type: 'search', placeholder: 'Номер статьи или слово', value: refQ, 'aria-label': 'Поиск' });
  inp.addEventListener('input', () => { refQ = inp.value; draw(); });
  const seg = h('div', { class: 'seg' }, [['art', 'Статьи'], ['jur', 'Подследств.'], ['term', 'Термины']].map(([k, t]) => h('button', { class: refTab === k ? 'on' : '', on: { click: () => { refTab = k; render(); } } }, t)));
  draw();
  return h('div', null, h('div', { class: 'top' }, h('h1', { class: 'grow' }, 'Справочник')), inp, seg, list,
    h('p', { class: 'muted small', style: 'margin-top:18px' }, 'Редакция: ' + C.course.lawEdition + '.'));
}

/* ---------- справочник: подследственность ФСБ ---------- */
const ART_RANGE = /^\d+(?:\.\d+)?$/;
function jurLink(n, extra) {
  const has = ART_RANGE.test(n) && C.A[n];
  return has ? h('a', { class: 'pill link', href: '#/ref/' + n }, extra) : h('span', { class: 'pill' }, extra);
}
function drawJur(list, q) {
  const J = C.J;
  if (!J) { list.append(h('p', { class: 'muted' }, 'В этой версии курса данных о подследственности нет.')); return; }
  const hit = (...t) => !q || t.join(' ').toLowerCase().includes(q) || ('ст ' + t[0]).toLowerCase().includes(q);
  list.append(h('div', { class: 'card jur-note', style: 'margin-top:10px' }, h('div', { class: 'label' }, 'Источник: ' + J.source), h('p', { class: 'muted small', style: 'margin:6px 0 0' }, J.edition),
    h('div', { style: 'margin-top:10px' }, askBtn('Проверить перечни', askJur, 'btn sm'))));
  const sec = (title, sub) => { list.append(h('h3', { style: 'margin:18px 0 4px' }, title)); if (sub) list.append(h('p', { class: 'muted small', style: 'margin:0 0 4px' }, sub)); };
  const row = it => h('div', { class: 'jrow' }, h('div', { class: 'jn' }, it.n, it.part ? h('small', null, it.part) : null), h('div', { class: 'grow' }, it.t),
    ART_RANGE.test(it.n) && C.A[it.n] ? h('a', { class: 'pill link', href: '#/ref/' + it.n, 'aria-label': 'Открыть статью ' + it.n }, 'есть в курсе') : null);
  let shown = 0;
  sec('Прямая подследственность ФСБ', 'п. 2 ч. 2 ст. 151 УПК');
  J.direct.forEach(g => {
    const items = g.items.filter(it => hit(it.n, it.t, g.group, it.part || ''));
    if (!items.length) return;
    shown += items.length;
    list.append(h('div', { class: 'card jgroup' }, h('div', { class: 'label' }, g.group), items.map(row)));
  });
  const P = J.person, pItems = P.items.filter(it => hit(it.n, it.t, 'по лицу'));
  if (pItems.length || (!q)) {
    sec(P.title); list.append(h('p', { class: 'muted small', style: 'margin:0 0 8px' }, P.text));
    if (pItems.length) { shown += pItems.length; list.append(h('div', { class: 'card jgroup' }, pItems.map(row))); }
  }
  if (J.border) {
    const B = J.border, bItems = B.items.filter(it => hit(it.n, it.t, 'дознание пограничные границ'));
    if (bItems.length || !q) {
      sec(B.title); list.append(h('p', { class: 'muted small', style: 'margin:0 0 8px' }, B.text));
      if (bItems.length) { shown += bItems.length; list.append(h('div', { class: 'card jgroup' }, bItems.map(row))); }
      if (!q) list.append(h('p', { class: 'muted small' }, B.note));
    }
  }
  const Al = J.alt, aItems = Al.list.split(';').map(x => x.trim()).filter(Boolean).filter(x => hit(x, 'альтернативная'));
  if (aItems.length || !q) {
    sec(Al.title); list.append(h('p', { class: 'muted small', style: 'margin:0 0 8px' }, Al.text));
    shown += aItems.length;
    list.append(h('div', { class: 'card' }, h('div', { class: 'chips' }, aItems.map(x => { const n = x.split(' ')[0]; return jurLink(n, x); })), h('p', { class: 'muted small', style: 'margin:10px 0 0' }, Al.hint)));
  }
  if (!q) { sec('Связанные дела (ч. 6–7)'); list.append(h('p', { class: 'muted small' }, J.link)); }
  if (q && !shown) list.append(h('p', { class: 'muted', style: 'margin-top:14px' }, 'Ничего не найдено. Попробуйте номер статьи (например, 275) или слово из названия.'));
}
function viewArticle(num) {
  const a = C.A[num]; if (!a) return notFound();
  const bm = S.bookmarks.includes(num);
  return h('div', null, topBar('Статья ' + artNo(a) + (a.code ? ' ' + a.code : ''), '#/ref'),
    h('h1', { style: 'margin-bottom:14px' }, a.title),
    h('div', { class: 'card' }, h('div', { class: 'label' }, 'Простыми словами'), h('p', { style: 'margin:0' }, a.plain)),
    h('div', { class: 'sp' }),
    a.parts.map(p => { const c = CHECK[p.check || 'todo']; return h('div', { class: 'part' },
      h('div', { class: 'pl' }, `Часть: ${p.label}`, h('span', { class: 'pill ' + c[0], style: 'margin:0' }, c[1]), p.paraphrase ? h('span', { class: 'pill', style: 'margin:0' }, 'изложение') : null),
      h('div', { class: 'tx' }, p.text), p.hint ? h('div', { class: 'muted small', style: 'margin-top:6px' }, p.hint) : null); }),
    h('div', { class: 'stack', style: 'margin-top:16px' },
      a.lesson ? h('button', { class: 'btn block', on: { click: () => startLesson(a.lesson) } }, 'Урок по теме: ' + C.L[a.lesson].title) : null,
      askBtn('Вопрос по статье ' + artNo(a), () => askArticle(a), 'btn block'),
      h('a', { class: 'btn block', href: a.officialUrl || C.course.officialUrl, target: '_blank', rel: 'noopener' }, 'Открыть официальный текст ↗'),
      h('button', { class: 'btn ghost block', on: { click: () => { S.bookmarks = bm ? S.bookmarks.filter(x => x !== num) : [...S.bookmarks, num]; save(); render(); } } }, bm ? '★ Убрать из закладок' : '☆ В закладки')),
    h('p', { class: 'muted small', style: 'margin-top:16px' }, 'Пометки показывают, насколько текст сверен с официальным: «изложение» — это пересказ, а не дословный текст. Для работы опирайтесь на официальную публикацию (дата проверки курса: ' + C.course.lawCheckedAt + ').'));
}

/* ---------- профиль ---------- */
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if (location.hash.startsWith('#/profile')) render(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function applyTheme() {
  const el = document.documentElement;
  if (S.theme === 'auto') el.removeAttribute('data-theme'); else el.dataset.theme = S.theme;
  const dark = S.theme === 'dark' || (S.theme === 'auto' && !matchMedia('(prefers-color-scheme: light)').matches);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#16181d' : '#f5f0e6';
}
function makeIcs() {
  const [hh, mm] = (S.remind || '20:00').split(':').map(Number), now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm);
  if (start < now) start.setDate(start.getDate() + 1);
  const f = `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}T${pad(hh)}${pad(mm)}00`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sostav//RU', 'BEGIN:VEVENT', 'UID:sostav-daily@sostav.local', `DTSTAMP:${dstr().replace(/-/g, '')}T000000Z`, `DTSTART:${f}`, `DURATION:PT${S.goal}M`, 'RRULE:FREQ=DAILY',
    `SUMMARY:Состав: ${S.goal} минут`, 'DESCRIPTION:Урок или повторение в приложении «Состав»', 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Время учиться', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
function viewProfile() {
  const lv = levelOf(S.xp), passed = C.lessons.filter(l => lessonDone(l.id)).length;
  const tq = Object.values(S.days).reduce((a, d) => a + d.q, 0), tok = Object.values(S.days).reduce((a, d) => a + d.ok, 0);
  const tmin = Math.round(Object.values(S.days).reduce((a, d) => a + d.sec, 0) / 60);
  const boxes = [0, 1, 2, 3, 4, 5].map(b => Object.keys(S.cards).filter(id => C.Q[id] && S.cards[id].box === b).length), mx = Math.max(1, ...boxes);
  const seg3 = (opts, cur, set) => h('div', { class: 'opt3' }, opts.map(([v, t]) => h('button', { class: cur === v ? 'on' : '', on: { click: () => { set(v); save(); render(); } } }, t)));
  const imp = h('input', { type: 'file', accept: 'application/json,.json' });
  imp.addEventListener('change', async () => {
    try { const j = JSON.parse(await imp.files[0].text()); if (!j || j.v !== 1 || typeof j.cards !== 'object') throw 0; S = Object.assign(defaults(), j); save(); applyTheme(); toast('Прогресс загружен'); render(); }
    catch (e) { toast('Файл не похож на копию прогресса'); }
  });
  const time = h('input', { class: 'timeinput', type: 'time', value: S.remind || '20:00' });
  time.addEventListener('change', () => { S.remind = time.value; save(); });
  return h('div', null, h('div', { class: 'top' }, h('h1', { class: 'grow' }, 'Профиль')),
    h('div', { class: 'card hero' }, h('div', { class: 'row between' }, h('div', null, h('div', { class: 'label' }, 'Уровень'), h('h2', null, lv.name)), h('span', { class: 'chip amber' }, h('b', null, S.xp), ' очков')),
      h('p', { class: 'muted small', style: 'margin:8px 0 14px' }, lv.next ? `До уровня «${lv.nextName}» — ${lv.next - S.xp} очков.` : 'Высший уровень.'),
      h('div', { class: 'stat' }, h('div', null, h('b', null, passed + '/' + C.lessons.length), h('span', null, 'уроков')), h('div', null, h('b', null, tq ? Math.round(tok / tq * 100) + '%' : '—'), h('span', null, 'верно')), h('div', null, h('b', null, tmin), h('span', null, 'минут')))),
    h('div', { class: 'card' }, h('div', { class: 'label' }, 'Карточки по ящикам повторения'),
      h('div', { class: 'boxes' }, boxes.map((n, b) => h('div', null, h('i', { style: `height:${Math.max(3, Math.round(n / mx * 36))}px` }), ['новые', '1д', '3д', '7д', '14д', '30д'][b] + ' · ' + n)))),
    h('div', { class: 'card' }, h('div', { class: 'label' }, 'Цель на день'), seg3([[10, '10 мин'], [20, '20 мин'], [30, '30 мин']], S.goal, v => { S.goal = v; }),
      h('div', { class: 'label', style: 'margin-top:16px' }, 'Оформление'), seg3([['auto', 'Авто'], ['dark', 'Тёмная'], ['light', 'Светлая']], S.theme, v => { S.theme = v; applyTheme(); })),
    h('div', { class: 'card' }, h('div', { class: 'label' }, 'Напоминание'),
      h('p', { class: 'muted small' }, 'Создаст ежедневное событие. Откройте файл — телефон предложит добавить его в календарь.'),
      h('div', { class: 'row' }, time, h('button', { class: 'btn grow', on: { click: () => download('sostav-reminder.ics', makeIcs(), 'text/calendar') } }, 'Скачать напоминание'))),
    h('div', { class: 'card' }, h('div', { class: 'label' }, 'Актуальность закона'),
      h('p', { class: 'small' }, `Версия курса ${C.course.version}. ${C.course.lawEdition}.`),
      h('div', { class: 'stack' }, askBtn('Проверить актуальность', askUpdate, 'btn block'),
        h('a', { class: 'btn block', href: C.course.officialUrl, target: '_blank', rel: 'noopener' }, 'Официальный текст УК РФ ↗'),
        h('button', { class: 'btn block', on: { click: async () => { toast('Проверяю обновления…'); const v = C.course.version; await checkUpdate(); if (C.course.version === v) toast('У вас последняя версия курса'); } } }, 'Проверить обновление курса'))),
    h('div', { class: 'card' }, h('div', { class: 'label' }, 'Копия прогресса'),
      h('p', { class: 'muted small' }, 'Прогресс хранится только на телефоне. Раз в неделю выгружайте копию — она спасёт при смене телефона или очистке данных.'),
      h('div', { class: 'row' }, h('button', { class: 'btn grow', on: { click: () => download(`sostav-progress-${dstr()}.json`, JSON.stringify(S, null, 1), 'application/json') } }, 'Выгрузить'),
        h('label', { class: 'btn grow', style: 'cursor:pointer' }, 'Загрузить', imp))),
    !standalone() && deferredInstall ? h('button', { class: 'btn primary block', style: 'margin-top:12px', on: { click: async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); } } }, 'Установить на главный экран') : null,
    h('button', { class: 'btn ghost block', style: 'margin-top:12px;color:var(--bad)', on: { click: () => { if (confirm('Стереть весь прогресс на этом телефоне? Действие нельзя отменить.')) { S = defaults(); save(); applyTheme(); toast('Прогресс сброшен'); render(); } } } }, 'Сбросить прогресс'),
    h('p', { class: 'muted small', style: 'margin-top:14px' }, 'Состав · учебный курс для личного пользования. Не заменяет официальный текст закона и консультацию юриста.'));
}
const notFound = () => h('div', null, topBar('Не найдено', '#/today'), h('p', { class: 'muted' }, 'Такой страницы нет.'));

/* ---------- маршрутизация ---------- */
function render() {
  if (!C) return;
  const parts = location.hash.replace(/^#\/?/, '').split('/'), r = parts[0] || 'today', a = decodeURIComponent(parts[1] || '');
  const view = $('#view'); let el, active = r, hide = false;
  if (r === 'lesson') { el = viewLesson(a); hide = true; }
  else if (r === 'review') { el = viewReview(); hide = true; }
  else if (r === 'course') el = viewCourse();
  else if (r === 'ref') { el = a ? viewArticle(a) : viewRef(); active = 'ref'; }
  else if (r === 'profile') el = viewProfile();
  else { el = viewToday(); active = 'today'; }
  view.classList.toggle('focus', hide);
  view.replaceChildren(el);
  view.style.animation = 'none'; void view.offsetWidth; view.style.animation = '';
  drawNav(active, hide);
}
addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

/* ---------- запуск ---------- */
async function boot() {
  applyTheme();
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* не критично */ }
  const ok = await loadCourse();
  if (!ok) {
    $('#view').replaceChildren(h('div', { class: 'card', style: 'margin-top:40px' }, h('h2', null, 'Курс не загрузился'), h('p', { class: 'muted' }, 'Откройте приложение один раз при подключении к интернету — после этого оно будет работать без сети.'), h('button', { class: 'btn primary block', on: { click: () => location.reload() } }, 'Повторить')));
    return;
  }
  render();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const hadCtl = !!navigator.serviceWorker.controller; let reloading = false;
    const offer = w => toast('Вышла новая версия приложения', { label: 'Обновить', fn: () => w.postMessage('SKIP_WAITING') });
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => { const nw = reg.installing; if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) offer(nw); }); });
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);   // обновление скачано в прошлый раз, но не применено
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => { /* нет сети */ }); });
    }).catch(() => { /* без офлайна, но приложение работает */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtl && !reloading) { reloading = true; location.reload(); } });
  }
  setTimeout(checkUpdate, 1500);
}
boot();
})();
