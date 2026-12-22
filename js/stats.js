// What the outing log says: crowds and money by place, time of day and part of the semester.
import { weekday } from './time.js';
export const total = o => (o.cash || 0) + (o.venmo || 0) + (o.zelle || 0) + (o.other || 0);
export const usual = o => Math.max(0, total(o) - (o.bigTip || 0)); // without the one-off big tip
export const len = o => Math.max(.5, (o.to - o.from) / 60);
const avg = (l, f) => l.length ? l.reduce((s, o) => s + f(o), 0) / l.length : 0;

// How much past outings at this place should raise or lower its score. A few outings count a little, many count a lot.
export function history(log, o, { goal = .5 } = {}) {
  const here = log.filter(l => (o.spotId && l.spotId === o.spotId) || (o.eventId && l.eventId === o.eventId)); if (!here.length) return { k: 1, say: '' };
  const worth = l => { const p = allP ? (l.people || 0) / len(l) / allP : 1, m = allM ? usual(l) / len(l) / allM : 1, mood = [0, .8, 1, 1.2][l.mood || 2]; return (p * (1 - goal) + m * goal) * mood; };
  const allP = avg(log.filter(l => l.people), l => l.people / len(l)), allM = avg(log.filter(l => total(l)), l => usual(l) / len(l));
  const late = m => m >= 1080, wk = d => [0, 6].includes(weekday(d)); let sum = 0, n = 0;
  for (const l of here) { const w = 1 * (late(l.from) === late(o.from) ? 1 : .4) * (!o.date || wk(l.date) === wk(o.date) ? 1 : .7); sum += worth(l) * w; n += w; }
  const k = Math.max(.4, Math.min(2, (sum + 2) / (n + 2))), ppl = here.filter(l => l.people), p = Math.round(avg(ppl, l => l.people / len(l))), m = Math.round(avg(here, l => usual(l) / len(l)));
  return { k, say: `Your ${here.length === 1 ? 'last outing' : here.length + ' outings'} here: ${[ppl.length ? `about ${p} people an hour` : '', m ? `$${m} an hour` : ''].filter(Boolean).join(', ') || 'logged'}` };
}
export function group(log, key) {
  const g = new Map(); for (const o of log) { const k = key(o); if (!k) continue; (g.get(k) || g.set(k, []).get(k)).push(o); }
  return [...g].map(([name, l]) => ({ name, n: l.length, people: avg(l.filter(o => o.people), o => o.people / len(o)), money: avg(l, o => usual(o) / len(o)), sum: l.reduce((s, o) => s + total(o), 0) }));
}
export const timeOfDay = m => m < 840 ? 'Midday' : m < 1080 ? 'Afternoon' : m < 1260 ? 'Evening' : 'Late night';
