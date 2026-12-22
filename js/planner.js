// Picks when and where to take the rat out, then fits the other work around it.
// Nothing here touches the screen or the phone, so it can move into a native app as it is.
import { addDays, daysBetween, weekday, weekOf, clock, short, overlap, DAYS } from './time.js';
import { history } from './stats.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- is a college in class on this day?
const PULL = { start: 1.2, middle: 1, end: .8, finals: .5, movein: 1.05, holiday: .3, break: .08 };
export function collegeOn(c, day) {
  for (const q of c?.terms || []) {
    const last = q.finalsEnd || q.classesEnd; if (!last) continue;
    const t = q.classesStart ? q : { ...q, classesStart: addDays(q.classesEnd, -100) }; // some calendars only list how the term ends
    if (t.moveIn && day >= t.moveIn && day < t.classesStart) return { state: 'movein', pull: PULL.movein, say: `${c.name} is moving in` };
    if (day < t.classesStart || day > last) continue;
    const off = (t.breaks || []).find(b => day >= b.start && day <= (b.end || b.start));
    if (off) { const long = daysBetween(off.start, off.end || off.start) > 2; return { state: 'break', pull: long ? PULL.break : PULL.holiday, say: `${c.name} is off for ${off.name}` }; }
    if (day > t.classesEnd) return { state: 'finals', pull: PULL.finals, say: `${c.name} is in finals` };
    if (daysBetween(t.classesStart, day) < 28) return { state: 'start', pull: PULL.start, say: `${c.name} is in its first weeks of class` };
    if (daysBetween(day, t.classesEnd) < 21) return { state: 'end', pull: PULL.end, say: `${c.name} is in its last weeks of class` };
    return { state: 'middle', pull: PULL.middle, say: `${c.name} is in class` };
  }
  const known = (c?.terms || []).some(t => (t.classesStart || t.classesEnd) && (t.classesStart || '') <= addDays(day, 60) && (t.finalsEnd || t.classesEnd || '') >= addDays(day, -60));
  return known ? { state: 'break', pull: PULL.break, say: `${c.name} is between semesters` } : { state: 'unknown', pull: .5, say: `${c?.name || 'This college'}’s dates are not loaded` };
}
export const PARTS = { movein: 'Move-in', start: 'First 4 weeks', middle: 'Middle of semester', end: 'Last 3 weeks', finals: 'Finals', break: 'Breaks and holidays', unknown: 'Other' };
export function partOf(spot, day, colleges) { const id = spot?.colleges?.[0]?.id || 'emerson'; return collegeOn(colleges.find(c => c.id === id), day).state; }

// ---- weather. wx: { "2026-12-15": [{ feels, chance, rain, wind } x 24] }
export function weatherAt(wx, day, from, to) {
  const list = []; for (let h = Math.floor(from / 60); h < Math.ceil(to / 60); h++) { const r = wx?.[addDays(day, Math.floor(h / 24))]?.[h % 24]; if (r && r.feels !== null) list.push(r); }
  if (!list.length) return null;
  const feels = Math.round(list.reduce((s, r) => s + r.feels, 0) / list.length), chance = Math.max(...list.map(r => r.chance ?? 0)), rain = list.reduce((s, r) => s + (r.rain || 0), 0), wind = Math.max(...list.map(r => r.wind || 0));
  let k = feels < 12 ? .12 : feels < 22 ? .4 : feels < 32 ? .72 : feels < 45 ? .9 : feels <= 84 ? 1 : feels <= 94 ? .7 : .3;
  const wet = chance >= 60 && rain > .02, maybe = !wet && chance >= 35; k *= wet ? .22 : maybe ? .75 : 1; if (wind > 28) k *= .6;
  return { k, feels, wet, say: `Feels like ${feels}°, ${wet ? (feels < 33 ? 'snow or ice likely' : 'rain likely') : maybe ? 'might be wet' : 'dry'}${wind > 28 ? ', very windy' : ''}` };
}

// ---- when is the crowd outside an event?
export function eventWindow(e, day, len) {
  const at = s => s?.length > 10 ? +s.slice(11, 13) * 60 + +s.slice(14, 16) : null, first = e.start.slice(0, 10), last = (e.end || e.start).slice(0, 10), from = at(e.start);
  if (day < first || day > last) return null;
  const long = first !== last, till = at(e.end);
  if (e.kind === 'concert' && from !== null && day === first) {
    const out = till !== null ? till + (last > first ? 1440 : 0) : from + 180;
    return { from: out - 20, to: out + 55, say: till !== null ? `Lets out at ${clock(out)}` : `Likely lets out around ${clock(out)}. Check the set time that day` };
  }
  if (from === null) return { from: 14 * 60, to: 14 * 60 + len, say: 'Hours are not listed. Check before you go', loose: true };
  let end = till === null ? from + 180 : till; if (end <= from) end += 1440;
  const start = till === null ? from : clamp(Math.round((from + (end - from) * .4) / 30) * 30, from, Math.max(from, end - len)); // once the crowd has built up
  return { from: start, to: Math.min(start + len, Math.max(end, start + 60)), say: long && till === null ? 'Check today’s hours before you go' : till === null ? `Starts at ${clock(from)}` : `Runs ${clock(from)} to ${clock(end)}` };
}

// Every reasonable outing on one day, best first. Each carries the reasons it was picked.
export function options(ctx, day) {
  const { prefs, spots, colleges, events, wx, log } = ctx, len = prefs.outing * 60, wd = weekday(day), weekend = wd === 0 || wd === 6, night = wd >= 4, out = [];
  const add = o => {
    const w = weatherAt(wx, day, o.from, o.to), past = history(log, o, { goal: prefs.goal, weekend }); let score = o.base * (w ? w.k : .92) * past.k;
    const why = [...o.why]; why.push(w ? w.say : 'Too far ahead for a forecast'); if (past.say) why.push(past.say);
    out.push({ kind: 'outing', date: day, from: o.from, to: o.to, title: o.title, place: o.place, spotId: o.spotId || null, eventId: o.eventId || null, source: o.source || null, key: `${o.spotId || o.eventId}|${day}|${o.slot}`, score, why, wet: !!w?.wet });
  };
  for (const s of spots) {
    if (s.hidden) continue;
    const best = (s.colleges || []).map(q => { const c = collegeOn(colleges.find(x => x.id === q.id), day); return { ...c, pull: c.pull * q.weight }; }).sort((a, b) => b.pull - a.pull)[0];
    const fans = [.6, .8, 1][(s.fans || 2) - 1];
    const slots = [['lunch', 11.5 * 60, weekend ? .35 : .95], ['after class', 16 * 60, weekend ? .55 : .9], ['evening', 19 * 60, night ? .9 : .6]];
    const town = [['afternoon', 14 * 60, weekend ? .72 : .4], ['evening', 18.5 * 60, wd === 5 || wd === 6 ? .75 : .42]];
    if (best) for (const [slot, from, k] of slots) add({ spotId: s.id, title: s.name, place: s.place, slot, from, to: from + len, base: fans * best.pull * k, why: [best.say] });
    if (s.town) for (const [slot, from, k] of town) add({ spotId: s.id, title: s.name, place: s.place, slot: 'town ' + slot, from, to: from + len, base: fans * s.town * k, why: [weekend || (wd === 5 && from > 1000) ? 'Busy on weekends' : 'People pass here all week'] });
  }
  for (const e of events) {
    if (e.hidden) continue; const w = eventWindow(e, day, len); if (!w) continue;
    const size = e.capacity ? clamp(.12 * Math.log2(e.capacity / 600), -.1, .4) : .05, long = daysBetween(e.start.slice(0, 10), (e.end || e.start).slice(0, 10)) > 4;
    add({ eventId: e.id, title: e.name, place: e.venue, slot: 'event', source: e.source, from: w.from, to: w.to, base: ([.45, .78, 1.12][(e.fit || 2) - 1] + size) * (long ? .7 : 1) * (w.loose ? .75 : 1) * (e.sure === false ? .85 : 1), why: [w.say, ...(e.sure === false ? ['Not confirmed. Check the venue’s page first'] : []), ...(e.why ? [e.why] : [])] });
  }
  return out.sort((a, b) => b.score - a.score);
}

// ---- free time
export function busy(ctx, day, blocks) {
  const wd = weekday(day), out = [];
  for (const o of ctx.off) if (o.date ? day >= o.date && day <= (o.until || o.date) : o.days?.includes(wd)) out.push([o.from ?? 0, o.to ?? 1800]);
  for (const b of blocks) if (b.date === day && b.status !== 'skipped') out.push([b.from - 30, b.to + 30]);
  return out;
}
const free = (list, a, b) => !list.some(([c, d]) => overlap(a, b, c, d));

// Plans one week. `keep` holds what must stay: pinned, finished, skipped and hand-made blocks.
export function planWeek(ctx, start, keep = []) {
  const { prefs, today, now } = ctx, days = weekOf(start).filter(d => d >= today), blocks = keep.map(b => ({ ...b })), no = new Set(keep.filter(b => b.status === 'skipped').map(b => b.key));
  const used = k => blocks.filter(b => b.kind === 'outing' && b.status !== 'skipped' && (b.spotId || b.eventId) === k).length;
  const goal = prefs.hours * 60, done = () => blocks.filter(b => b.kind === 'outing' && b.status !== 'skipped').reduce((s, b) => s + b.to - b.from, 0);
  const ok = o => !no.has(o.key) && o.from >= prefs.earliest && o.to <= prefs.latest && (o.date > today || o.from >= now + 45) && free(busy(ctx, o.date, blocks), o.from, o.to);
  const all = days.flatMap(d => options(ctx, d)), taken = () => new Set(blocks.filter(b => b.status !== 'skipped').map(b => b.date));
  let rest = null; // keep one day completely clear: the one that costs the least
  if (prefs.restDay && days.length > 3) { const busyDays = taken(); rest = days.filter(d => !busyDays.has(d) && (d > today || now < 660)).map(d => [d, Math.max(0, ...all.filter(o => o.date === d && ok(o)).map(o => o.score))]).sort((a, b) => a[1] - b[1])[0]?.[0] || null; }
  while (done() < goal - 20) {
    let best = null, top = .3; // below this it is not worth getting into the suit
    for (const o of all) {
      if (o.date === rest || !ok(o)) continue; const same = blocks.filter(b => b.kind === 'outing' && b.date === o.date && b.status !== 'skipped').length; if (same >= prefs.perDay) continue;
      const s = o.score * .6 ** used(o.spotId || o.eventId) * (same ? .8 : 1); if (s > top) { top = s; best = o; }
    }
    if (!best) break; blocks.push({ ...best, id: best.key, status: 'planned' });
  }
  const short_ = Math.max(0, goal - done());
  // other work goes into the emptiest days, away from outings
  for (const job of prefs.jobs) {
    let left = job.hours * 60 - blocks.filter(b => b.jobId === job.id && b.status !== 'skipped').reduce((s, b) => s + b.to - b.from, 0); const size = Math.min(job.block, job.hours) * 60;
    for (let guard = 0; left > 10 && guard < 14; guard++) {
      const need = Math.min(size, left); let best = null, top = -1e9;
      for (const d of days) {
        if (d === rest) continue; const b = busy(ctx, d, blocks), load = blocks.filter(x => x.date === d && x.status !== 'skipped').reduce((s, x) => s + x.to - x.from, 0), twice = blocks.some(x => x.date === d && x.jobId === job.id);
        for (let t = Math.max(prefs.earliest, job.from); t + need <= job.to; t += 30) {
          if (d === today && t < now + 30) continue; if (!free(b, t, t + need) || no.has(`${job.id}|${d}|${t}`)) continue;
          let s = -load / 60 - (twice ? 4 : 0) - (t - job.from) / 600; if (job.outside) { const w = weatherAt(ctx.wx, d, t, t + need); if (w) s += (w.k - 1) * 8; }
          if (s > top) { top = s; best = { d, t }; }
        }
      }
      if (!best) break; const idea = job.outside ? filmIdea(ctx, best.d, blocks) : null, w = job.outside ? weatherAt(ctx.wx, best.d, best.t, best.t + need) : null;
      blocks.push({ id: `${job.id}|${best.d}|${best.t}`, key: `${job.id}|${best.d}|${best.t}`, jobId: job.id, kind: 'work', date: best.d, from: best.t, to: best.t + need, title: idea ? `${job.title}: ${idea.name}` : job.title, place: idea?.place || '', ideaName: idea?.name, why: [...(idea ? [idea.idea, idea.songs?.length ? `Songs to try: ${idea.songs.join(', ')}` : ''] : []), w?.say || ''].filter(Boolean), status: 'planned' });
      left -= need;
    }
  }
  blocks.sort((a, b) => a.date.localeCompare(b.date) || a.from - b.from);
  return { blocks, rest, short: short_, why: short_ < 20 ? '' : shortReason(ctx, days, all) };
}
function shortReason(ctx, days, all) {
  if (days.length < 3) return 'The week is almost over';
  const wet = days.filter(d => all.some(o => o.date === d && o.wet)).length, cold = days.filter(d => { const w = weatherAt(ctx.wx, d, 780, 960); return w && w.feels < 22; }).length;
  const away = ctx.colleges.length && ctx.colleges.every(c => ['break', 'unknown'].includes(collegeOn(c, days[days.length >> 1]).state));
  return away ? 'Colleges are on break' : cold >= 3 ? 'It is too cold on most days' : wet >= 3 ? 'It is wet on most days' : 'Nothing else worth going to fits your free time';
}
function filmIdea(ctx, day, blocks) { const used = new Set(blocks.map(b => b.ideaName)); return (ctx.film || []).filter(f => f.from <= day && f.to >= day && !used.has(f.name) && !ctx.filmed?.includes(f.name)).sort((a, b) => a.to.localeCompare(b.to))[0] || null; }

// Other good choices in place of one outing
export function swaps(ctx, block, blocks, count = 4) {
  const others = blocks.filter(b => b.id !== block.id), seen = new Set([block.spotId || block.eventId]), out = [], week = weekOf(addDays(block.date, -((weekday(block.date) + 6) % 7)));
  const list = week.filter(d => d >= ctx.today).flatMap(d => options(ctx, d)).map(o => ({ ...o, s: o.score * (o.date === block.date ? 1.25 : 1) })).sort((a, b) => b.s - a.s);
  for (const o of list) {
    const k = o.spotId || o.eventId; if (seen.has(k) || o.score < .2 || o.from < ctx.prefs.earliest || o.to > ctx.prefs.latest || (o.date === ctx.today && o.from < ctx.now + 30) || !free(busy(ctx, o.date, others), o.from, o.to)) continue;
    seen.add(k); out.push(o); if (out.length === count) break;
  }
  return out;
}
export const rate = s => s >= .95 ? 'Best bet' : s >= .6 ? 'Good' : 'Worth a try';
export const dayName = (day, today) => day === today ? 'Today' : day === addDays(today, 1) ? 'Tomorrow' : `${DAYS[weekday(day)]}`;
export { short };
