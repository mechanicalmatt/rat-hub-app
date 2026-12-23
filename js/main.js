import * as T from './time.js';
import { planWeek, swaps, weatherAt, rate, partOf, PARTS, dayName, collegeOn } from './planner.js';
import { group, total, usual, len, timeOfDay } from './stats.js';
import { read } from './read.js';
import { calendar, moneySheet, give } from './files.js';
import * as trail from './trail.js';
import { state, save, snapshot, restore, id, broken } from './store.js';

const $ = i => document.getElementById(i), view = $('view'), sheet = $('sheet');
const data = { colleges: [], events: [], film: [], checked: '', wx: null, wxFail: false };
let tab = 'home', week = null, measure = 'people';
const today = () => T.toDay(new Date()), now = () => T.nowMin(new Date()), cash = n => '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0 });

// ---- small helpers
function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name); if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) if (v === undefined || v === null || v === false) continue; else if (k.startsWith('on')) el[k.toLowerCase()] = v; else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  el.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false && x !== '')); return el;
}
const btn = (text, onClick, cls = '') => h('button.btn' + (cls && '.' + cls.replace(/ /g, '.')), { type: 'button', onClick }, text);
let toastTimer; function toast(text, undo) { trail.result(text); const t = $('toast'); t.replaceChildren(h('span', {}, text), ...(undo ? [h('button', { type: 'button', onClick: () => { t.hidden = true; undo(); } }, 'Undo')] : [])); t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 6000); }
function act(text, fn) { const was = snapshot(); fn(); const ok = save(); close(); draw(); if (!ok) return toast('This phone is out of space, so that was not saved.'); if (text) toast(text, () => { restore(was); draw(); }); }
function open(...kids) { sheet.removeAttribute('data-quiet'); sheet.replaceChildren(...kids.flat().filter(Boolean)); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; } function close() { if (sheet.open) sheet.close(); }
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
const quiet = el => { el.setAttribute('data-quiet', ''); return el; };
const closer = (text = 'Close') => h('button.plain.wide', { type: 'button', style: 'text-align:center', onClick: close }, text);

// One form builder for every form. fields: [key, label, type, extra]
function form(title, intro, fields, v, onSave, { button = 'Save', extra } = {}) {
  const get = {}, body = fields.map(([k, label, type, x = {}]) => {
    const full = x.half ? '' : '.full';
    if (type === 'pick') { let cur = v[k]; get[k] = () => cur; const b = x.options.map(([val, text]) => h('button', { type: 'button', 'aria-pressed': String(val === cur), onClick: e => { cur = val; for (const q of e.currentTarget.parentNode.children) q.setAttribute('aria-pressed', String(q === e.currentTarget)); } }, text)); return h('fieldset' + full, {}, h('legend', {}, label), h('div.seg', {}, b)); }
    if (type === 'days') { const cur = new Set(v[k] || []); get[k] = () => [...cur].sort(); return h('fieldset.full', {}, h('legend', {}, label), h('div.seg', {}, [1, 2, 3, 4, 5, 6, 0].map(d => h('button', { type: 'button', 'aria-label': T.DAYS[d], 'aria-pressed': String(cur.has(d)), onClick: e => { cur.has(d) ? cur.delete(d) : cur.add(d); e.currentTarget.setAttribute('aria-pressed', String(cur.has(d))); } }, T.DAYS[d].slice(0, 2))))); }
    if (type === 'check') { const i = h('input', { type: 'checkbox', checked: !!v[k] }); get[k] = () => i.checked; return h('label.check' + full, {}, i, label); }
    if (type === 'range') { const o = h('span', {}, x.say(v[k])), i = h('input', { type: 'range', min: x.min, max: x.max, step: x.step, value: v[k], oninput: () => { o.textContent = x.say(+i.value); } }); get[k] = () => +i.value; return h('label.full', {}, h('span', {}, label + ': ', o), i); }
    if (type === 'select') { const i = h('select', {}, x.options.map(([val, text]) => h('option', { value: val, selected: val === (v[k] ?? '') }, text))); get[k] = () => i.value; return h('label' + full, {}, label, i); }
    if (type === 'long') { const i = h('textarea', { rows: 3, value: v[k] || '', placeholder: x.hint || '' }); get[k] = () => i.value.trim(); return h('label.full', {}, label, i); }
    const i = h('input', { type: type === 'money' || type === 'number' ? 'text' : type, inputMode: type === 'money' ? 'decimal' : type === 'number' ? 'numeric' : undefined, value: type === 'time' ? T.toField(v[k] ?? 720) : v[k] || (type === 'money' || type === 'number' ? '' : v[k] ?? ''), required: !!x.need, placeholder: x.hint || '' });
    get[k] = () => type === 'money' || type === 'number' ? (i.value.trim() ? Math.max(0, +i.value.replace(/[$,\s]/g, '')) : type === 'number' ? null : 0) : type === 'time' ? T.fromField(i.value || '12:00') : i.value.trim();
    return h('label' + full, {}, label, i);
  });
  const say = h('p.warn.full', { role: 'alert', hidden: true });
  const f = h('form.form', { onsubmit: e => { e.preventDefault(); const out = { ...v }; for (const k in get) out[k] = get[k](); const bad = fields.some(([k, , t]) => (t === 'money' || t === 'number') && Number.isNaN(out[k])) ? 'One of the numbers has letters in it.' : onSave(out); if (typeof bad === 'string') { say.textContent = bad; say.hidden = false; } } }, body, say, h('button.btn.main.full', {}, button));
  open(h('h2', {}, title), intro && h('p.dim', {}, intro), f, extra, closer('Cancel'));
}
const late = (o, f = 'from', t = 'to') => { if (o[t] <= o[f]) o[t] += 1440; return o; };
const remove = (what, list, item) => h('div.acts', {}, btn('Delete ' + what, () => act('Deleted.', () => { state[list] = state[list].filter(x => x.id !== item.id); }), 'bad'));

// ---- planning
const events = () => [...data.events, ...state.events].map(e => ({ ...e, hidden: state.hidden.includes(e.id) }));
const ctx = () => ({ prefs: state.prefs, spots: state.spots, colleges: data.colleges, events: events(), film: data.film, filmed: state.filmed, wx: data.wx, log: state.log, off: state.off, today: today(), now: now() });
const blocksOf = w => state.weeks[w]?.blocks || [];
function replan(w = week) {
  const d = today(), m = now(), keep = blocksOf(w).filter(b => b.pinned || b.status !== 'planned' || b.kind === 'own' || b.date < d || (b.date === d && b.from < m + 45)), r = planWeek(ctx(), w, keep);
  state.weeks[w] = { blocks: r.blocks, rest: r.rest, short: r.short, why: r.why, wx: !!data.wx, at: Date.now() };
}
const edit = (b, fn) => { const w = T.monday(b.date), l = state.weeks[w]?.blocks; const x = l?.find(q => q.id === b.id); if (x) fn(x, l, state.weeks[w]); };
const waiting = () => Object.values(state.weeks).flatMap(w => w.blocks).filter(b => b.kind === 'outing' && b.status === 'planned' && (b.date < today() || (b.date === today() && b.to < now()))).sort((a, b) => b.date.localeCompare(a.date));
const due = p => p.snooze && p.snooze > today() ? p.snooze : T.addDays(p.since, p.days ?? (p.turn === 'me' ? state.prefs.myDays : state.prefs.waitDays));
const openPeople = () => state.people.filter(p => !p.done).sort((a, b) => due(a).localeCompare(due(b))), duePeople = () => openPeople().filter(p => due(p) <= today());

// ---- week
function drawWeek() {
  const t = today(), w = state.weeks[week], here = week === T.monday(t), blocks = blocksOf(week), outs = blocks.filter(b => b.kind === 'outing' && b.status !== 'skipped'), mins = outs.reduce((s, b) => s + b.to - b.from, 0), ask = waiting()[0], soon = duePeople();
  const title = here ? 'This week' : week === T.addDays(T.monday(t), 7) ? 'Next week' : `Week of ${T.short(week)}`;
  const kids = [h('div.top', {}, h('button.plain', { type: 'button', 'aria-label': 'Previous week', onClick: () => { week = T.addDays(week, -7); draw(); } }, '‹ Back'), h('button.plain', { type: 'button', onClick: rules }, 'My schedule rules'), h('button.plain', { type: 'button', 'aria-label': 'Next week', onClick: () => { week = T.addDays(week, 7); draw(); } }, 'Next ›')), h('h1', {}, title)];
  if (broken) kids.push(h('p.warn.small', {}, 'The saved data could not be read, so this is a fresh start. The old data is still on the phone.'));
  if (!w) kids.push(h('p.dim', { style: 'margin:8px 0 14px' }, `Get ${state.prefs.hours} hours of outings where the crowds are, with editing, filming and messages fitted around them.`), btn('Plan this week for me', () => act('', () => replan()), 'main wide'));
  else {
    kids.push(h('p', { style: 'margin-top:6px' }, mins ? `${T.hours(mins)} of outings planned${outs.length > 1 ? ` over ${outs.length} trips` : ''}.` : 'No outings planned.'));
    if (w.short >= 20 && w.why) kids.push(h('p.dim.small', {}, `That is ${T.hours(w.short)} under your goal. ${w.why}.`));
    if (!data.wx) kids.push(h('p.dim.small', {}, data.wxFail ? 'The weather did not load, so this plan ignores it.' : 'Getting the weather…'));
    if (w && !w.wx && data.wx && T.addDays(week, 6) >= t) kids.push(h('p.dim.small', {}, 'Made before the forecast loaded. Plan again to use it.'));
  }
  if (here && ask) kids.push(h('div.card', {}, h('h2', {}, `How was ${ask.title}?`), h('p.dim.small', {}, `${T.nice(ask.date)}, ${T.span(ask.from, ask.to)}. Crowd and money notes make the next plan better.`), h('div.acts', {}, btn('Add how it went', () => logForm(fromBlock(ask)), 'main'), btn('Did not go', () => act('Marked as skipped.', () => edit(ask, b => { b.status = 'skipped'; }))))));
  if (here && soon.length) kids.push(h('button.card.row', { type: 'button', onClick: () => go('people') }, h('span', {}, h('b', {}, soon.length === 1 ? `Check in with ${soon[0].name}` : `${soon.length} people to get back to`), h('small', {}, soon.length === 1 ? soon[0].what || (soon[0].turn === 'me' ? 'Waiting for your reply' : 'No answer yet') : soon.map(p => p.name).slice(0, 3).join(', '))), h('em', {}, 'Open')));
  for (const d of T.weekOf(week)) {
    if (!w && !state.off.some(o => o.date) && !blocks.length) break;
    const list = blocks.filter(b => b.date === d).sort((a, b) => a.from - b.from), sky = weatherAt(data.wx, d, 780, 1200), off = state.off.filter(o => o.date ? d >= o.date && d <= (o.until || o.date) : o.days?.includes(T.weekday(d)));
    kids.push(h('section.day' + (d < t ? '.past' : d === t ? '.today' : ''), {}, h('header', {}, h('b', {}, String(+d.slice(8))), h('span', {}, T.DAYS[T.weekday(d)].slice(0, 3))), h('div', {}, sky && d >= t && h('div.sky', {}, sky.say),
      off.map(o => h('button.plain.small', { type: 'button', style: 'display:block;min-height:36px;padding:4px 0', onClick: () => offForm(o) }, `Not free${(o.from || 0) > 0 || (o.to || 1800) < 1440 ? ' ' + ((o.from || 0) === 0 ? 'until ' + T.clock(o.to) : (o.to || 1800) >= 1440 ? 'after ' + T.clock(o.from) : T.span(o.from, o.to)) : ''}${o.label ? ': ' + o.label : ''}`)),
      list.map(blockView), !list.length && !off.length && h('p.dim.small', { style: 'padding:4px 0' }, w && d === w.rest ? 'Clear day. See your friends.' : 'Nothing planned'))));
  }
  if (w) kids.push(h('div.acts', {}, btn('Plan again', () => act('Planned again. Anything you kept, moved or finished stayed put.', () => replan())), btn('Add to phone calendar', () => share())), h('p.dim.small', { style: 'margin-top:8px' }, 'The phone calendar gives you the alerts: an hour before each outing, and on the day someone needs a reply.'));
  return kids;
}
function blockView(b) { const kind = b.kind === 'work' ? '.work' : b.kind === 'own' ? '.own' : ''; return h('button.block' + kind + (b.status !== 'planned' ? '.' + b.status : ''), { type: 'button', onClick: () => blockSheet(b) }, h('span.when', {}, T.span(b.from, b.to) + (b.pinned && b.status === 'planned' ? ', kept' : '')), h('b', {}, b.title), (b.why?.[0] || b.place) && h('span', {}, b.status === 'done' ? 'Done' : b.status === 'skipped' ? 'Skipped' : b.why?.[0] || b.place)); }
function blockSheet(b) {
  const past = b.date < today() || (b.date === today() && b.from < now()), src = safe(b.source), idea = b.ideaName;
  open(h('h2', {}, b.title), h('p', {}, `${dayName(b.date, today())}, ${T.short(b.date)}, ${T.span(b.from, b.to)}`), b.place && h('p.dim', {}, h('a', { href: 'https://maps.apple.com/?q=' + encodeURIComponent(b.place + ', Boston area'), target: '_blank', rel: 'noopener' }, b.place)),
    b.kind === 'outing' && b.score && h('p', { style: 'margin-top:10px;font-weight:600' }, rate(b.score)), b.why?.length > 0 && h('ul', {}, b.why.map(w => h('li', {}, w))), src && h('p.small', {}, h('a', { href: src, target: '_blank', rel: 'noopener' }, 'Event page')),
    h('div.acts', {}, b.kind === 'outing' && b.status !== 'done' && (past ? btn('Add how it went', () => logForm(fromBlock(b)), 'main') : btn('Somewhere else', () => swapSheet(b), 'main')), b.kind === 'work' && b.status !== 'done' && btn('Done', () => act('Nice.', () => { edit(b, x => { x.status = 'done'; }); if (idea) state.filmed.push(idea); }), 'main'),
      btn('Change time', () => moveForm(b)), b.status === 'planned' && b.kind !== 'own' && btn(b.pinned ? 'Let it move' : 'Keep this', () => act(b.pinned ? 'This can move when you plan again.' : 'This stays when you plan again.', () => edit(b, x => { x.pinned = !x.pinned; }))),
      b.kind === 'own' ? btn('Delete', () => act('Deleted.', () => edit(b, (x, l) => l.splice(l.indexOf(x), 1))), 'bad') : btn(b.status === 'skipped' ? 'Put it back' : 'Skip', () => act(b.status === 'skipped' ? 'Back on.' : 'Skipped. Plan again to fill the gap.', () => edit(b, x => { x.status = x.status === 'skipped' ? 'planned' : 'skipped'; })))), closer());
}
function swapSheet(b) { const l = swaps(ctx(), b, blocksOf(T.monday(b.date))); open(h('h2', {}, `Instead of ${b.title}`), l.length ? l.map(o => h('button.row', { type: 'button', onClick: () => act(`Changed to ${o.title}.`, () => edit(b, (x, list) => { list[list.indexOf(x)] = { ...o, id: o.key, status: 'planned', pinned: true }; })) }, h('span', {}, h('b', {}, o.title), h('small', {}, `${T.DAYS[T.weekday(o.date)]}, ${T.span(o.from, o.to)}. ${o.why[0]}`)), h('em', {}, rate(o.score)))) : h('p.dim', {}, 'Nothing else fits your free time this week.'), closer()); }
function moveForm(b) { form(`Change ${b.title}`, '', [['date', 'Day', 'date', { need: 1 }], ['from', 'From', 'time', { half: 1 }], ['to', 'To', 'time', { half: 1 }]], b, o => { late(o); act('Moved.', () => edit(b, (x, l) => { l.splice(l.indexOf(x), 1); const nw = T.monday(o.date), sky = o.why?.filter(y => !/^Feels like|^Too far ahead/.test(y)); (state.weeks[nw] ||= { blocks: [] }).blocks.push({ ...o, why: sky, pinned: true }); })); }); }
function planForm(v) { form(v.id ? 'Change this plan' : 'Add a plan', 'The planner works around it.', [['title', 'What', 'text', { need: 1 }], ['date', 'Day', 'date', { need: 1 }], ['from', 'From', 'time', { half: 1 }], ['to', 'To', 'time', { half: 1 }], ['place', 'Where', 'text']], v, o => { late(o); act('Added.', () => { const w = T.monday(o.date); (state.weeks[w] ||= { blocks: [] }).blocks.push({ ...o, id: id(), kind: 'own', status: 'planned', why: [] }); if (state.weeks[w].at && state.weeks[w].blocks.some(b => b.kind !== 'own' && b.status === 'planned' && b.date === o.date && T.overlap(b.from, b.to, o.from, o.to))) replan(w); }); }); }
async function share() { const from = today(), blocks = Object.values(state.weeks).flatMap(w => w.blocks).filter(b => b.date >= from && b.status === 'planned'); const ok = await give('rat-hub.ics', calendar(blocks, openPeople().map(p => ({ ...p })), p => due(p) < from ? from : due(p)), 'text/calendar'); if (ok) toast(matchMedia('(pointer: coarse)').matches ? 'If Calendar is not in the list, choose Save to Files, then open the file in Files to add it.' : 'Open the file to add it to your calendar.'); }

// ---- rules
function rules() {
  const p = state.prefs, j = k => p.jobs.find(x => x.id === k).hours;
  form('My schedule rules', state.ready ? '' : 'Set these once. You can change them any time.', [
    ['hours', 'Hours out as the rat each week', 'range', { min: 0, max: 25, step: 1, say: n => n }], ['outing', 'Length of one outing', 'range', { min: 1, max: 4, step: .5, say: n => `${n} hour${n === 1 ? '' : 's'}` }],
    ['goal', 'What matters most', 'pick', { options: [[0, 'Being seen'], [.5, 'Both'], [1, 'Money']] }], ['perDay', 'Outings in one day', 'pick', { options: [[1, 'One'], [2, 'Up to two']] }],
    ['earliest', 'Never before', 'time', { half: 1 }], ['latest', 'Home by', 'time', { half: 1 }], ['restDay', 'Keep one day a week completely clear', 'check'],
    ['edit', 'Editing videos each week', 'range', { min: 0, max: 20, step: 1, say: n => `${n} hours` }], ['film', 'Filming each week', 'range', { min: 0, max: 12, step: 1, say: n => `${n} hours` }], ['reply', 'Answering messages each week', 'range', { min: 0, max: 8, step: .5, say: n => `${n} hours` }],
    ['waitDays', 'If someone has not replied, remind me after', 'range', { min: 1, max: 14, step: 1, say: n => `${n} day${n === 1 ? '' : 's'}` }],
  ], { ...p, latest: p.latest % 1440, edit: j('edit'), film: j('film'), reply: j('reply') }, o => {
    if (o.latest <= o.earliest) o.latest += 1440; if (o.latest - o.earliest < 120) return 'That leaves less than two hours a day.';
    act('Saved.', () => { const { edit: e, film, reply, ...rest } = o; state.prefs = { ...rest, jobs: p.jobs.map(x => ({ ...x, hours: { edit: e, film, reply }[x.id] })) }; state.ready = true; replan(week); });
  }, { button: 'Save and plan', extra: h('div', {}, h('h2', { style: 'margin-top:22px;font-size:17px' }, 'When I am not free'), state.off.map(o => h('button.row', { type: 'button', onClick: () => offForm(o) }, h('span', {}, o.label || 'Not free', h('small', {}, offText(o))), h('em', {}, 'Change'))), h('div.acts', {}, btn('Add a time I am not free', () => offForm({ date: today(), from: 0, to: 1800, allDay: true })), btn('My places', spotsSheet), btn('Backup', backupSheet), quiet(btn('Something to change?', notesSheet)))) });
}
const offText = o => `${o.date ? T.nice(o.date) + (o.until && o.until > o.date ? ' to ' + T.nice(o.until) : '') : 'Every ' + o.days.map(d => T.DAYS[d]).join(', ')}${(o.from || 0) === 0 && (o.to ?? 1800) >= 1440 ? ', all day' : ', ' + ((o.from || 0) === 0 ? 'until ' + T.clock(o.to) : o.to >= 1440 ? 'after ' + T.clock(o.from) : T.span(o.from, o.to))}`;
function offForm(o) {
  const all = (o.from || 0) === 0 && (o.to ?? 1800) >= 1440, v = { label: '', ...o, repeat: !!o.days, days: o.days || [], date: o.date || today(), until: o.until || o.date || today(), allDay: all, a: all ? 540 : o.from || 0, b: all ? 1020 : Math.min(o.to ?? 1439, 1439) };
  form('When I am not free', 'Outings and work get planned around it.', [['label', 'What for (optional)', 'text', { hint: 'Work, class, trip' }], ['repeat', 'How often', 'pick', { options: [[false, 'One time'], [true, 'Every week']] }], ['days', 'Every week on', 'days'], ['date', 'One time: first day', 'date', { half: 1 }], ['until', 'Last day', 'date', { half: 1 }], ['allDay', 'All day', 'check'], ['a', 'Or from', 'time', { half: 1 }], ['b', 'To', 'time', { half: 1 }]], v, x => {
    if (x.repeat && !x.days.length) return 'Choose at least one day of the week.'; if (!x.repeat && (!x.date || x.until < x.date)) return 'The last day is before the first day.'; if (!x.allDay && x.b <= x.a) x.b = 1800;
    const n = { id: o.id || id(), label: x.label, from: x.allDay ? 0 : x.a, to: x.allDay || x.b >= 1439 ? 1800 : x.b, ...(x.repeat ? { days: x.days.map(Number) } : { date: x.date, until: x.until }) };
    act('Saved. Plans were moved around it.', () => { state.off = [...state.off.filter(q => q.id !== n.id), n]; const hit = b => b.status === 'planned' && b.kind !== 'own' && b.date >= today() && (n.days ? n.days.includes(T.weekday(b.date)) : b.date >= n.date && b.date <= n.until) && T.overlap(b.from, b.to, n.from, n.to);
      for (const w of Object.keys(state.weeks)) if (T.addDays(w, 6) >= today()) { state.weeks[w].blocks = state.weeks[w].blocks.filter(b => !hit(b)); if (state.weeks[w].at) replan(w); } }); // even an outing marked Keep gives way when the day is taken
  }, { extra: o.id && remove('this', 'off', o) });
}
function spotsSheet() { open(h('h2', {}, 'My places'), h('p.dim.small', {}, 'The planner starts from a guess about each place. Your own outings correct it.'), state.spots.map(s => h('button.row', { type: 'button', onClick: () => spotForm(s) }, h('span', {}, s.name, h('small', {}, s.place)), h('em', {}, s.hidden ? 'Off' : ['Some fans', 'Good', 'Big fans'][s.fans - 1]))), h('div.acts', {}, btn('Add a place', () => spotForm({ name: '', place: '', fans: 2, town: .75 }), 'main')), closer()); }
function spotForm(s) { form(s.id ? s.name : 'Add a place', '', [['name', 'Name', 'text', { need: 1 }], ['place', 'Address or corner', 'text'], ['fans', 'How much do people there like the rat?', 'pick', { options: [[1, 'A bit'], [2, 'Good'], [3, 'A lot']] }], ['college', 'College crowd', 'select', { options: [['', 'None'], ...data.colleges.map(c => [c.id, c.name])] }], ['on', 'Use this place in plans', 'check']], { ...s, college: s.colleges?.[0]?.id || '', on: !s.hidden }, o => { const { college, on, ...n } = o, colleges = college === (s.colleges?.[0]?.id || '') ? s.colleges : college ? [{ id: college, weight: 1 }] : undefined; act('Saved.', () => { const x = { ...n, id: s.id || id(), hidden: !on, colleges }; s.id ? state.spots[state.spots.findIndex(q => q.id === s.id)] = x : state.spots.push(x); }); }); }

// ---- outing log
const places = () => [['', 'Somewhere else'], ...state.spots.map(s => ['s:' + s.id, s.name]), ...events().filter(e => e.start.slice(0, 10) <= today() && e.start.slice(0, 10) >= T.addDays(today(), -60)).map(e => ['e:' + e.id, e.name])];
const fromBlock = b => ({ blockId: b.id, date: b.date, from: b.from, to: b.to, spotId: b.spotId, eventId: b.eventId, place: b.title, mood: 2, people: null });
function logForm(v) {
  const where = v.spotId ? 's:' + v.spotId : v.eventId ? 'e:' + v.eventId : '', opts = places(); if (where && !opts.some(o => o[0] === where)) opts.push([where, v.place]);
  form(v.id ? 'Change this outing' : 'How did it go?', v.note && !v.id ? 'Check the details, then save.' : '', [['where', 'Place', 'select', { options: opts }], ['place', 'Name, if somewhere else', 'text'], ['date', 'Day', 'date', { need: 1 }], ['from', 'From', 'time', { half: 1 }], ['to', 'To', 'time', { half: 1 }], ['people', 'About how many people came up?', 'number', { hint: '100' }], ['mood', 'The crowd was', 'pick', { options: [[1, 'Quiet'], [2, 'Good'], [3, 'Amazing']] }],
    ['cash', 'Cash', 'money', { half: 1, hint: '$0' }], ['venmo', 'Venmo', 'money', { half: 1, hint: '$0' }], ['zelle', 'Zelle', 'money', { half: 1, hint: '$0' }], ['other', 'Other', 'money', { half: 1, hint: '$0' }], ['bigTip', 'Biggest single tip, if it stood out (already counted above)', 'money', { hint: '$50' }], ['note', 'Notes', 'long']], { ...v, where }, o => {
    if (o.date > today()) return 'That day has not happened yet.'; late(o); if (o.bigTip > total(o)) return 'The biggest tip is more than the total. Add it to cash, Venmo or Zelle too.';
    const [k, ref] = [o.where[0], o.where.slice(2)], spot = k === 's' ? state.spots.find(s => s.id === ref) : null; if (!k && !o.place) return 'Choose a place, or type its name.';
    const { where: _, blockId, ...n } = o; Object.assign(n, { id: v.id || id(), spotId: spot ? ref : null, eventId: k === 'e' ? ref : null, place: k ? opts.find(q => q[0] === o.where)[1] : o.place, part: partOf(spot, o.date, data.colleges) });
    act(total(n) ? `Saved. ${cash(total(n))} in ${T.hours(n.to - n.from)}.` : 'Saved.', () => {
      state.log = [...state.log.filter(q => q.id !== n.id), n].sort((a, b) => b.date.localeCompare(a.date) || b.from - a.from);
      const all = Object.values(state.weeks).flatMap(w => w.blocks), b = blockId ? all.find(q => q.id === blockId) : all.find(q => q.kind === 'outing' && q.status === 'planned' && q.date === n.date && (q.spotId ? q.spotId === n.spotId : q.eventId === n.eventId)); if (b) b.status = 'done';
    });
  }, { extra: v.id && remove('this outing', 'log', v) });
}

// ---- people
function drawPeople() {
  const list = openPeople(), t = today(), line = p => { const d = due(p), n = T.daysBetween(t, d); return h('button.row', { type: 'button', onClick: () => personSheet(p) }, h('span', {}, h('b', {}, p.name), h('small', {}, [p.what, p.turn === 'me' ? 'waiting for you' : `you wrote ${T.short(p.since)}`].filter(Boolean).join(', '))), h('em' + (n <= 0 ? '.late' : ''), {}, n < 0 ? `${-n} day${n === -1 ? '' : 's'} late` : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : T.short(d))); };
  const mine = list.filter(p => p.turn === 'me'), theirs = list.filter(p => p.turn === 'them'), done = state.people.filter(p => p.done);
  return [h('h1', {}, list.length ? (duePeople().length ? `${duePeople().length} to handle today` : 'Nobody is waiting today') : 'Keep track of who you owe a reply'), !list.length && h('p.dim', { style: 'margin-top:8px' }, 'Type “I emailed DJ Kay about a show” below. If there is no answer, you get a reminder here.'),
    mine.length > 0 && [h('h2', {}, 'You need to reply'), mine.map(line)], theirs.length > 0 && [h('h2', {}, 'Waiting to hear back'), theirs.map(line)], h('div.acts', { style: 'margin-top:20px' }, btn('Add a person', () => personForm({ turn: 'them', since: t }))), done.length > 0 && [h('h2', {}, 'Finished'), done.slice(-15).reverse().map(p => h('button.row', { type: 'button', onClick: () => personForm(p) }, h('span', {}, p.name, h('small', {}, p.what || ''))))]].flat(9);
}
function personSheet(p) {
  const set = (text, o) => btn(text, () => act('Updated.', () => Object.assign(state.people.find(x => x.id === p.id), { since: today(), snooze: null, days: undefined, ...o })));
  open(h('h2', {}, p.name), p.what && h('p', {}, p.what), h('p.dim', {}, p.turn === 'me' ? `Waiting for your reply since ${T.nice(p.since)}.` : `You wrote on ${T.nice(p.since)}.`), p.how && h('p.dim', {}, p.how), p.note && h('p', { style: 'margin-top:8px;white-space:pre-wrap' }, p.note),
    h('div.acts', {}, p.turn === 'me' ? set('I replied', { turn: 'them' }) : [set('They replied', { turn: 'me' }), set('I wrote again', { turn: 'them' })], btn('Remind me in 3 days', () => act('You will see this again in 3 days.', () => { state.people.find(x => x.id === p.id).snooze = T.addDays(today(), 3); })), btn('Finished', () => act('Finished.', () => { state.people.find(x => x.id === p.id).done = today(); })), btn('Change details', () => personForm(p))), closer());
}
function personForm(v) { form(v.id ? 'Change details' : 'Who is it?', '', [['name', 'Name', 'text', { need: 1 }], ['what', 'What about', 'text', { hint: 'Festival booking, interview, collab' }], ['turn', 'Who writes next?', 'pick', { options: [['me', 'I do'], ['them', 'They do']] }], ['since', 'Last message on', 'date', { need: 1 }], ['how', 'Where you talk', 'text', { hint: 'Instagram, email' }], ['note', 'Notes', 'long'], ...(v.id ? [['over', 'Finished', 'check']] : [])], { ...v, over: !!v.done }, o => { const { over, ...n } = o; act('Saved.', () => { n.id = v.id || id(); n.done = over ? v.done || today() : null; if (v.since !== n.since || v.turn !== n.turn) n.snooze = null; state.people = [...state.people.filter(x => x.id !== n.id), n]; }); }, { extra: v.id && remove('this person', 'people', v) }); }

// ---- money
let period = 'month';
function drawMoney() {
  const t = today(), from = { week: T.monday(t), month: t.slice(0, 8) + '01', year: t.slice(0, 5) + '01-01', all: '0' }[period], log = state.log.filter(o => o.date >= from), gigs = state.gigs.filter(g => g.date >= from), kinds = ['cash', 'venmo', 'zelle', 'other'].map(k => [{ cash: 'Cash', venmo: 'Venmo', zelle: 'Zelle', other: 'Other' }[k], log.reduce((s, o) => s + (o[k] || 0), 0) + gigs.filter(g => (['Cash', 'Venmo', 'Zelle'].includes(g.how) ? g.how.toLowerCase() : 'other') === k).reduce((s, g) => s + g.amount, 0)]).filter(x => x[1]);
  const street = log.reduce((s, o) => s + total(o), 0), gig = gigs.reduce((s, g) => s + g.amount, 0), tips = log.filter(o => o.bigTip), hrs = log.reduce((s, o) => s + len(o), 0), all = [...log.map(o => ({ ...o, sum: total(o), go: () => logForm(o) })), ...gigs.map(g => ({ ...g, place: g.name || 'Gig', sum: g.amount, gig: 1, go: () => gigForm(g) }))].sort((a, b) => b.date.localeCompare(a.date));
  return [h('div.seg', { role: 'group', 'aria-label': 'Time period' }, [['week', 'Week'], ['month', 'Month'], ['year', 'Year'], ['all', 'All']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(k === period), onClick: () => { period = k; draw(); } }, n))),
    h('p.big', { style: 'margin-top:18px' }, cash(street + gig)), h('p.dim', {}, street + gig ? [street && `${cash(street)} from outings`, gig && `${cash(gig)} from gigs`].filter(Boolean).join(', ') : 'Nothing recorded for this period yet. Type “$85 cash, $40 Venmo at Emerson” below.'),
    street > 0 && h('p.dim', {}, `${cash(Math.round(street / hrs))} an hour${tips.length ? `, or ${cash(Math.round(log.reduce((s, o) => s + usual(o), 0) / hrs))} without ${tips.length === 1 ? 'one big tip' : tips.length + ' big tips'}` : ''}`),
    kinds.length > 0 && [h('h2', {}, 'How it was paid'), bars(kinds.map(([n, v]) => [n, v, cash(v)]))], tips.length > 0 && [h('h2', {}, 'Big tips'), tips.map(o => h('button.row', { type: 'button', onClick: () => logForm(o) }, h('span', {}, o.place, h('small', {}, T.nice(o.date))), h('b', {}, cash(o.bigTip))))],
    all.length > 0 && [h('h2', {}, 'Every entry'), all.slice(0, 60).map(o => h('button.row', { type: 'button', onClick: o.go }, h('span', {}, o.place, h('small', {}, T.nice(o.date) + (o.gig ? ', gig' : ''))), h('b', {}, cash(o.sum))))], h('div.acts', { style: 'margin-top:20px' }, btn('Add an outing', () => logForm({ date: t, from: 1140, to: 1260, mood: 2 })), btn('Add a gig', () => gigForm({ date: t, how: 'Venmo' })), (state.log.length + state.gigs.length) > 0 && btn('Save as spreadsheet', () => give('rat-money.csv', moneySheet(state.log, state.gigs), 'text/csv')))].flat(9);
}
const bars = list => { const top = Math.max(...list.map(x => x[1]), 1); return h('div.bars', {}, list.map(([n, v, text, sub]) => h('div.bar', {}, h('span', {}, n, sub && h('small', {}, ' ' + sub)), h('span', {}, text), h('i', { style: `width:${Math.max(0, v / top * 100)}%` })))); };
function gigForm(v) { form(v.id ? 'Change this gig' : 'Add a gig', '', [['name', 'Event or client', 'text', { need: 1 }], ['date', 'Day', 'date', { need: 1 }], ['amount', 'Paid', 'money', { hint: '$300' }], ['how', 'How', 'pick', { options: ['Cash', 'Venmo', 'Zelle', 'Other'].map(x => [x, x]) }], ['note', 'Notes', 'long']], v, o => { if (!o.amount) return 'Add how much it paid.'; act('Saved.', () => { o.id = v.id || id(); delete o.type; state.gigs = [...state.gigs.filter(x => x.id !== o.id), o]; }); }, { extra: v.id && remove('this gig', 'gigs', v) }); }

// ---- what works
function drawWorks() {
  const log = state.log, key = measure, show = l => bars(l.filter(g => g[key]).sort((a, b) => b[key] - a[key]).map(g => [g.name, g[key], key === 'money' ? `${cash(Math.round(g.money))} an hour` : `${Math.round(g.people)} an hour`, `${g.n} outing${g.n === 1 ? '' : 's'}`]));
  const kids = [h('h1', {}, 'Where the rat does best')]; if (!log.length) return [...kids, h('p.dim', { style: 'margin-top:8px' }, 'After your first outing, this shows the best places, times of day and parts of the semester. Type “about 100 people at Emerson, $85 cash” below to add one.')];
  kids.push(h('p.dim', { style: 'margin:4px 0 12px' }, `From ${log.length} outing${log.length === 1 ? '' : 's'}.${log.length < 8 ? ' Too few to trust yet.' : ''}${key === 'money' ? ' Big tips are left out.' : ''}`), h('div.seg', { role: 'group', 'aria-label': 'Compare by' }, [['people', 'People'], ['money', 'Money']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(k === key), onClick: () => { measure = k; draw(); } }, n))));
  for (const [title, f] of [['By place', o => o.place], ['By time of day', o => timeOfDay(o.from)], ['By day', o => T.DAYS[T.weekday(o.date)]], ['By part of the semester', o => PARTS[o.part] || 'Other']]) { const g = group(log, f); kids.push(h('h2', {}, title), g.some(x => x[key]) ? show(g) : h('p.dim.small', {}, key === 'money' ? 'No money recorded yet.' : 'No crowd sizes recorded yet.')); }
  return kids;
}

// ---- ideas
const safe = u => /^https:\/\//.test(u || '') ? u : null;
function drawIdeas() {
  const t = today(), ev = events().filter(e => !e.hidden && (e.end || e.start).slice(0, 10) >= t).sort((a, b) => a.start.localeCompare(b.start)), film = data.film.filter(f => f.to >= t && f.from <= T.addDays(t, 21) && !state.filmed.includes(f.name)).sort((a, b) => a.to.localeCompare(b.to)), best = [...state.videos].sort((a, b) => b.views - a.views), next = remix(best, film);
  const when = e => e.start.slice(0, 10) === (e.end || e.start).slice(0, 10) || e.start.length > 10 && T.daysBetween(e.start.slice(0, 10), (e.end || e.start).slice(0, 10)) < 2 ? T.nice(e.start.slice(0, 10)) : `${T.short(e.start.slice(0, 10))} to ${T.short(e.end.slice(0, 10))}`;
  const campus = data.colleges.map(c => [c, collegeOn(c, t)]);
  return [h('h1', {}, 'What to film and where to be'), film.length > 0 && [h('h2', {}, 'Film it while it is up'), film.slice(0, 8).map(f => h('button.row', { type: 'button', onClick: () => filmSheet(f) }, h('span', {}, f.name, h('small', {}, f.songs?.length ? `Play ${f.songs[0]}` : f.idea)), h('em', {}, f.from > t ? `${f.from === f.to ? 'On' : 'From'} ${T.short(f.from)}` : f.open ? 'Up now' : `Until ${T.short(f.to)}`)))],
    next.length > 0 && [h('h2', {}, 'Try next, based on your best videos'), next.map(x => h('p.row', { style: 'margin:0' }, h('span', {}, x)))], h('h2', {}, 'Your videos'), best.length ? best.slice(0, 10).map(v => h('button.row', { type: 'button', onClick: () => videoForm(v) }, h('span', {}, v.title, h('small', {}, [v.song, v.place].filter(Boolean).join(', '))), h('em', {}, `${(+v.views || 0).toLocaleString()} views`))) : h('p.dim.small', {}, 'Add a few that did well. The app suggests new mixes of their songs and places.'), h('div.acts', {}, btn('Add a video', () => videoForm({}))),
    h('h2', {}, 'Coming up in Boston'), ev.length ? ev.slice(0, 60).map(e => h('button.row', { type: 'button', onClick: () => eventSheet(e) }, h('span', {}, e.name, h('small', {}, e.venue)), h('em', {}, when(e)))) : h('p.dim.small', {}, 'No events loaded.'), h('div.acts', {}, btn('Add an event', () => eventForm({ kind: 'concert', fit: 2 }))), campus.length > 0 && [h('h2', {}, 'Colleges today'), campus.map(([c, s]) => h('button.row', { type: 'button', onClick: () => collegeSheet(c) }, h('span', {}, s.say), h('em', {}, 'Dates')))], data.checked && h('p.dim.small', { style: 'margin-top:16px' }, `Events and college dates were last checked on ${T.short(data.checked)}. Weather from Open-Meteo.`)].flat(9);
}
function remix(best, film) { if (!best.length) return []; const a = best[0], b = best.find(v => v.place && v.place !== a.place), out = []; if (a.song && b) out.push(`${a.song} at ${b.place}. Your top song has not been there.`); if (a.place && film[0]?.songs?.[0]) out.push(`${film[0].songs[0]} at ${a.place}, where your top video was filmed.`); if (a.song && film[0]) out.push(`${a.song} at ${film[0].name}${film[0].open ? '' : ', before it ends on ' + T.short(film[0].to)}.`); if (best[1]) out.push(`A second part to “${best[1].title}”, opening on its best moment.`); return out.slice(0, 4); }
function filmSheet(f) { open(h('h2', {}, f.name), h('p.dim', {}, f.place), h('p', { style: 'margin-top:8px' }, f.idea), f.songs?.length > 0 && h('p', { style: 'margin-top:8px' }, `Songs to try: ${f.songs.join(', ')}`), h('p.dim', { style: 'margin-top:8px' }, f.open ? 'No end date is posted, so check that it is still up.' : `${T.short(f.from)} to ${T.short(f.to)}`), safe(f.source) && h('p.small', {}, h('a', { href: f.source, target: '_blank', rel: 'noopener' }, 'Where this came from')), h('div.acts', {}, btn('Put it on a day', () => planForm({ title: 'Film: ' + f.name, place: f.place, date: today() < f.from ? f.from : T.addDays(today(), 1), from: 960, to: 1080 }), 'main'), btn('Already filmed', () => act('Crossed off.', () => state.filmed.push(f.name)))), closer()); }
function videoForm(v) { form(v.id ? 'Change this video' : 'Add a video', '', [['title', 'What happens in it', 'text', { need: 1 }], ['song', 'Song', 'text', { half: 1 }], ['place', 'Where', 'text', { half: 1 }], ['views', 'Views', 'number', { hint: '25000' }]], v, o => act('Saved.', () => { o.id = v.id || id(); o.views ||= 0; state.videos = [...state.videos.filter(x => x.id !== o.id), o]; }), { extra: v.id && remove('this video', 'videos', v) }); }
function eventSheet(e) { const own = state.events.some(x => x.id === e.id), d = e.start.slice(0, 10), time = e.start.length > 10 ? ', ' + T.clock(+e.start.slice(11, 13) * 60 + +e.start.slice(14)) : ''; open(h('h2', {}, e.name), h('p', {}, T.nice(d) + time), h('p.dim', {}, [e.venue, e.area].filter(Boolean).join(', ')), e.why && h('p', { style: 'margin-top:8px' }, e.why), e.sure === false && h('p.warn.small', { style: 'margin-top:8px' }, 'This date came from a listings site. Check the venue’s page before you go.'), safe(e.source) && h('p.small', {}, h('a', { href: e.source, target: '_blank', rel: 'noopener' }, 'Event page')), h('div.acts', {}, btn('See that week', () => { week = T.monday(d < today() ? today() : d); close(); go('week'); }, 'main'), own ? btn('Change', () => eventForm(e)) : btn('Not for the rat', () => act('Hidden from plans.', () => state.hidden.push(e.id)))), closer()); }
function eventForm(v) { form(v.id ? 'Change this event' : 'Add an event', 'The planner weighs it against everything else that week.', [['name', 'Name', 'text', { need: 1 }], ['kind', 'Kind', 'pick', { options: [['concert', 'Concert'], ['festival', 'Festival'], ['other', 'Other']] }], ['day', 'Day', 'date', { need: 1 }], ['a', 'Starts', 'time', { half: 1 }], ['b', 'Ends', 'time', { half: 1 }], ['venue', 'Where', 'text', { need: 1 }], ['fit', 'Are these rat fans?', 'pick', { options: [[1, 'Some'], [2, 'Likely'], [3, 'Definitely']] }]], { ...v, day: v.start?.slice(0, 10) || today(), a: v.start?.length > 10 ? T.fromField(v.start.slice(11)) : 1170, b: v.end?.length > 10 ? T.fromField(v.end.slice(11)) : 1350 }, o => { const { day, a, b, ...n } = o; act('Added. Plan the week again to use it.', () => { n.id = v.id || id(); n.start = `${day}T${T.toField(a)}`; n.end = `${b <= a ? T.addDays(day, 1) : day}T${T.toField(b)}`; state.events = [...state.events.filter(x => x.id !== n.id), n]; }); }, { extra: v.id && remove('this event', 'events', v) }); }
function collegeSheet(c) { open(h('h2', {}, c.name), (c.terms || []).filter(t => (t.finalsEnd || t.classesEnd || '') >= today()).map(t => h('div', { style: 'margin-top:12px' }, h('b', {}, t.name), h('ul', {}, [['Move-in', t.moveIn], ['Classes start', t.classesStart], ['Classes end', t.classesEnd], ['Finals', t.finalsStart, t.finalsEnd], ['Graduation', t.commencement], ...(t.breaks || []).map(b => [b.name, b.start, b.end])].filter(x => x[1]).map(([n, a, b]) => h('li', {}, `${n}: ${T.short(a)}${b && b !== a ? ' to ' + T.short(b) : ''}`))))), safe(c.source) && h('p.small', {}, h('a', { href: c.source, target: '_blank', rel: 'noopener' }, 'College calendar')), closer()); }

// ---- backup and notes
function backupSheet() {
  const pick = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async e => { const f = e.target.files[0]; if (!f) return; const was = snapshot(); try { restore(await f.text()); close(); draw(); toast('Backup loaded.', () => { restore(was); draw(); }); } catch (x) { close(); toast(x instanceof SyntaxError ? 'That file is not a Rat Hub backup.' : x.message); } } });
  open(h('h2', {}, 'Backup'), h('p.dim', {}, 'Everything is stored on this phone only. Save a copy to Files or iCloud now and then, and before you change phones.'), state.backup && h('p.dim.small', { style: 'margin-top:6px' }, `Last backup: ${T.nice(state.backup)}`), h('div.acts', {}, btn('Save a backup', async () => { if (await give(`rat-hub-backup-${today()}.json`, snapshot(), 'application/json')) act('', () => { state.backup = today(); }); }, 'main'), btn('Load a backup', () => pick.click())), pick, closer());
}
const phone = () => `${matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'Home screen app' : 'In the browser'}, screen ${innerWidth} by ${innerHeight}`;
function notesSheet() {
  const past = trail.steps(), waiting = state.notes.length, on = sheet.open ? sheet.querySelector('h2')?.textContent || SCREENS[tab][0] : SCREENS[tab][0];
  form('What should change in this app?', waiting ? `${waiting} unsent note${waiting === 1 ? '' : 's'} will go with it.` : 'Write it the way you would say it. You choose who gets it, by text or email.', [['text', 'Your note', 'long', { hint: 'Example: plan more evenings near Berklee' }], ...(past.length ? [['steps', 'Send my last steps too, so it is clear what I mean', 'check']] : [])], { steps: true }, o => {
    if (o.text) { state.notes.push({ text: o.text, at: new Date().toISOString(), screen: on, steps: o.steps ? past : [], phone: phone() }); save(); } if (!state.notes.length) return 'Write something first.';
    const text = trail.message(state.notes), sent = () => act(navigator.share ? 'Sent.' : 'Copied. Paste it into a message.', () => { state.notes = []; }), kept = () => { close(); draw(); toast('Not sent. Your note is kept here.'); };
    (navigator.share ? navigator.share({ text }) : navigator.clipboard.writeText(text)).then(sent, kept);
  }, { button: 'Send', extra: past.length > 0 && h('details', { style: 'margin-top:14px' }, h('summary', { style: 'min-height:44px;padding:10px 0;cursor:pointer' }, 'See the steps that go with it'), h('ul.small.dim', {}, past.map(s => h('li', {}, trail.line(s))))) });
  quiet(sheet); // writing the note is not one of the steps
}

// ---- type anything
$('tell').onsubmit = e => {
  e.preventDefault(); const text = $('say').value.trim(); if (!text) return; trail.add(`Typed “${text}” on ${SCREENS[tab][0]}`); const r = read(text, { today: today(), now: now(), spots: state.spots, events: events() }); $('say').blur(); const type = r.type; delete r.type;
  if (type === 'outing') logForm(r); else if (type === 'person') personForm(r); else if (type === 'gig') gigForm(r); else if (type === 'off') offForm(r); else if (type === 'plan') planForm(r);
  else { open(h('h2', {}, 'What is this about?'), h('p.dim', {}, `“${text}”`), h('div.acts', {}, btn('An outing', () => logForm({ date: today(), from: 1140, to: 1260, mood: 2, note: text })), btn('A person', () => personForm({ turn: 'them', since: today(), name: '', note: text })), btn('A plan', () => planForm({ title: text, date: today(), from: 720, to: 780 })), btn('A time I am not free', () => offForm({ date: today(), from: 0, to: 1800, label: text }))), closer()); return; }
  $('say').value = '';
};

// ---- main menu: every part of the app, one tap away
function drawHome() {
  const t = today(), next = Object.values(state.weeks).flatMap(w => w.blocks).filter(b => b.status === 'planned' && (b.date > t || (b.date === t && b.to > now()))).sort((a, b) => a.date.localeCompare(b.date) || a.from - b.from)[0], n = duePeople().length, month = [...state.log.map(o => [o.date, total(o)]), ...state.gigs.map(g => [g.date, g.amount])].filter(([d]) => d.slice(0, 7) === t.slice(0, 7)).reduce((s, [, v]) => s + v, 0);
  const tile = (name, say, onClick, cls = '') => h('button.tile' + cls, { type: 'button', onClick }, h('b', {}, name), h('span', {}, say));
  return [h('h1', {}, 'What do you want to do?'), h('div.menu', {},
    h('a.tile.lead', { href: 'cam/' }, h('b', {}, 'Edit a video'), h('span', {}, 'Pick a clip and get four versions with the camera work done')),
    tile('My week', !state.ready ? 'Get a plan for where to perform. Takes a minute to set up' : next ? `Next: ${next.title}, ${T.nice(next.date)}` : 'Where to perform and when to work', () => go('week')),
    tile('Replies', n ? `${n} to handle today` : 'Who is waiting to hear from you', () => go('people')),
    tile('Money', month ? `${cash(month)} so far this month` : 'Cash, Venmo and tips added up', () => go('money')),
    tile('Results', 'Which places and times do best', () => go('works')),
    tile('Ideas', 'Places to film, songs to play, events to be at', () => go('ideas')),
    tile('My schedule rules', 'When you work and when you are not free', rules),
    tile('Backup', 'Save a copy of your schedule, money and replies', backupSheet),
    quiet(tile('Give feedback', 'Say what to change in this app', notesSheet)))];
}

// ---- screens
const SCREENS = { home: ['Menu', drawHome], week: ['Week', drawWeek], people: ['Replies', drawPeople], money: ['Money', drawMoney], works: ['Results', drawWorks], ideas: ['Ideas', drawIdeas] };
const TABS = ['home', 'video', 'week', 'people', 'money']; // Results and Ideas open from the menu
function go(t) { tab = t; draw(); view.scrollTop = 0; view.focus({ preventScroll: true }); if (t === 'week' && !state.ready) rules(); }
function draw() {
  const keep = view.scrollTop; view.replaceChildren(...SCREENS[tab][1]().flat(9).filter(Boolean), ...(tab === 'home' ? [] : [quiet(h('button.plain.small.note', { type: 'button', onClick: notesSheet }, 'Something to change in this app?'))])); view.scrollTop = keep; const n = duePeople().length;
  $('tabs').replaceChildren(...TABS.map(k => h('button', { type: 'button', 'aria-current': k === (TABS.includes(tab) ? tab : 'home') ? 'page' : null, onClick: () => k === 'video' ? location.assign('cam/') : go(k) }, k === 'video' ? 'Video' : SCREENS[k][0], k === 'people' && n > 0 && h('i', { 'aria-label': `${n} due` }, String(n)))));
}
async function weather() {
  if (data.wxAt && Date.now() - data.wxAt < 36e5) return;
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=42.355&longitude=-71.066&hourly=apparent_temperature,precipitation_probability,precipitation,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=America%2FNew_York&forecast_days=16'); if (!r.ok) throw new Error(r.status);
    const { hourly: q } = await r.json(), wx = {}; q.time.forEach((t, i) => { (wx[t.slice(0, 10)] ||= [])[+t.slice(11, 13)] = { feels: q.apparent_temperature[i], chance: q.precipitation_probability[i], rain: q.precipitation[i], wind: q.wind_speed_10m[i] }; }); data.wx = wx; data.wxAt = Date.now(); data.wxFail = false;
  } catch (e) { console.warn('weather', e); data.wxFail = !data.wx; }
}
const load = f => fetch(`data/${f}.json`).then(r => r.ok ? r.json() : Promise.reject(new Error(f + ' ' + r.status))).catch(e => { console.warn(e); return null; });
trail.watch(() => SCREENS[tab][0]); trail.add('Opened the app'); week = T.monday(today()); draw();
const [c, e, f] = await Promise.all([load('colleges'), load('events'), load('film'), weather()]); data.colleges = c?.list || []; data.events = e?.list || []; data.film = f?.list || []; data.checked = e?.checked || ''; draw();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(e => console.warn('offline copy', e)); // lets it open with no signal
document.addEventListener('visibilitychange', async () => { if (document.hidden) return; await weather(); if (!sheet.open) draw(); });
