// Turns one typed sentence into a filled-in form: an outing, a gig, a person to reply to, time off, or a plan.
import { addDays, weekday, DAYS, MONTHS, monday } from './time.js';
const num = s => +s.replace(/,/g, '');

export function findDay(q, today, past) {
  if (/\byesterday|last night\b/.test(q)) return addDays(today, -1);
  if (/\b(today|tonight|this (morning|afternoon|evening))\b/.test(q)) return today;
  if (/\btomorrow\b/.test(q)) return addDays(today, 1);
  const ago = /\b(\d+|an?|one|two|three|four|five|six|couple(?: of)?|few) (day|week)s? ago\b/.exec(q); if (ago) return addDays(today, -({ a: 1, an: 1, one: 1, two: 2, couple: 2, 'couple of': 2, three: 3, few: 3, four: 4, five: 5, six: 6 }[ago[1]] ?? +ago[1]) * (ago[2] === 'week' ? 7 : 1));
  const fit = (m, d) => { const y = +today.slice(0, 4), at = n => `${n}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (m < 1 || m > 12 || d < 1 || d > 31) return null; const c = [at(y - 1), at(y), at(y + 1)]; return past ? c.filter(x => x <= today).at(-1) : c.find(x => x >= today); };
  let m = new RegExp(`\\b(${MONTHS.map(x => x.slice(0, 3)).join('|')})[a-z]*\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i').exec(q); if (m) return fit(MONTHS.findIndex(x => x.slice(0, 3).toLowerCase() === m[1].toLowerCase()) + 1, +m[2]);
  m = /\b(\d{1,2})\/(\d{1,2})\b/.exec(q); if (m) return fit(+m[1], +m[2]);
  m = /\b(next |last |this )?(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?s?\b/.exec(q);
  if (m) { const w = DAYS.findIndex(d => d.toLowerCase().startsWith(m[2].slice(0, 3))); if (past) return addDays(today, -((weekday(today) - w + 7) % 7 || (m[1] === 'last ' ? 7 : 0))); let d = addDays(today, (w - weekday(today) + 7) % 7); if (m[1] === 'next ' && monday(d) === monday(today)) d = addDays(d, 7); return d; }
  return null;
}
// returns { from, to }, either may be null
export function findTime(q) {
  const T = '(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?', val = (h, m, ap, hint) => { let x = +h % 24; const p = (ap || hint || '')[0]; if (p === 'p' && x < 12) x += 12; else if (p === 'a' && x === 12) x = 0; else if (!p && x >= 1 && x <= 9) x += 12; return x * 60 + +(m || 0); };
  q = q.replace(/\$\s*[\d,.]+/g, ' ').replace(/\bnoon\b/g, '12pm').replace(/\bmidnight\b/g, '11:59pm');
  let m = new RegExp(`(?:from |between )?\\b${T}\\s*(?:-|–|to|and|until|till)\\s*${T}(?![\\d/])`, 'i').exec(q);
  if (m && (m[3] || m[6] || m[2] || m[5] || /from |between /.test(m[0]))) { const b = val(m[4], m[5], m[6]); let a = val(m[1], m[2], m[3], m[6]); if (!m[3] && m[6] && a > b) a -= 720; return { from: Math.max(0, a), to: b <= a ? b + 1440 : b }; }
  m = new RegExp(`\\b(after|before|until|till|at|by|around)\\s+${T}(?!\\d|\\s*(?:people|students|fans|dollars|bucks|percent|hours))`, 'i').exec(q);
  if (m && (m[4] || m[3] || /after|before|until|till|at|by/.test(m[1]))) { const t = val(m[2], m[3], m[4]); return /after/i.test(m[1]) ? { from: t, to: null } : /before|until|till/i.test(m[1]) ? { from: null, to: t } : { from: t, to: null, at: true }; }
  m = new RegExp(`\\b(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)\\b`, 'i').exec(q); if (m) return { from: val(m[1], m[2], m[3]), to: null, at: true };
  return { from: null, to: null };
}
export function findMoney(q) {
  const out = { cash: 0, venmo: 0, zelle: 0, other: 0, bigTip: 0, tipNote: '' }, A = '\\$?\\s*([\\d,]+(?:\\.\\d{1,2})?)\\s*(?:dollars|bucks)?', used = []; let hit = false;
  const free = m => !used.some(([a, b]) => m.index < b && m.index + m[0].length > a), take = m => { used.push([m.index, m.index + m[0].length]); hit = true; return num(m.at(1)); };
  // "a $50 tip" or "someone tipped me $50" is a note about one person, already part of the totals
  for (const re of [new RegExp(`(?:a |one |an? extra )?\\$\\s*([\\d,]+(?:\\.\\d{1,2})?)\\s*(?:dollars?|bucks)?[ -]*(?:big |huge |single )?tip\\b`, 'g'), new RegExp(`(?:tipped|gave|handed)(?: me)?(?: an?)? ${A}`, 'g')]) for (const m of q.matchAll(re)) if (free(m)) out.bigTip = Math.max(out.bigTip, take(m));
  for (const k of ['cash', 'venmo', 'zelle']) for (const re of [new RegExp(`\\$\\s*([\\d,]+(?:\\.\\d{1,2})?)\\s*(?:dollars |bucks )?(?:in |on |from |through |via |of )?(?:my )?${k}`, 'g'), new RegExp(`\\b([\\d,]+(?:\\.\\d{1,2})?)\\s*(?:dollars |bucks )?(?:in |on |from |through |via )?${k}`, 'g'), new RegExp(`${k}(?:ed)?(?: was| of|:| me)?\\s*\\$?\\s*([\\d,]+(?:\\.\\d{1,2})?)(?!\\s*(?:people|students|fans|hours?|pm|am|:))`, 'g')]) for (const m of q.matchAll(re)) if (free(m)) out[k] += take(m);
  for (const m of q.matchAll(/\$\s*([\d,]+(?:\.\d{1,2})?)|\b([\d,]+(?:\.\d{1,2})?)\s*(?:dollars|bucks)\b/g)) if (free(m)) { used.push([m.index, m.index + m[0].length]); hit = true; out.other += num(m[1] || m[2]); }
  if (out.bigTip && !(out.cash + out.venmo + out.zelle + out.other)) out.cash = out.bigTip; // only the tip was mentioned
  return { ...out, hit };
}
function findSpot(q, spots, events) {
  let best = null, at = 0; const try_ = (name, o) => { const n = name.toLowerCase(); if (n.length > 1 && n.length > at && new RegExp(`\\b${n.replace(/[^a-z0-9 ]/g, '.?')}\\b`).test(q)) { at = n.length; best = o; } };
  for (const s of spots) for (const n of [s.name, ...(s.words || [])]) try_(n, { spotId: s.id, place: s.name });
  for (const e of events) try_(e.name, { eventId: e.id, place: e.name }); return best;
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

export function read(text, { today, now, spots, events = [] }) {
  const raw = text.trim().replace(/[’]/g, "'"), full = raw, q = ' ' + raw.toLowerCase().replace(/\s+/g, ' ') + ' ', money = findMoney(q), time = findTime(q), spot = findSpot(q, spots, events);
  const who = s => cap(s.replace(/\s+(?:\d+|an?|one|two|three|four|five|six|couple(?: of)?|few) (?:day|week)s? ago\b.*$/i, '').replace(/\b(?:about|for|to|regarding|re|on|because|today|yesterday|tomorrow|last|this|and|wants|asked|via|through|if)\b.*$/i, '').replace(/[.,!]+$/, '').replace(/^(?:an?|the|my)\s+/i, '').trim());
  const about = () => { const raw = full.replace(/\s+(?:a |an )?(?:\d+|one|two|three|four|five|six|couple(?: of)?|few)?\s*(?:day|week)s? ago\b/i, ''), m = /\b(?:about|for|regarding)\s+(.+?)(?:\s+(?:today|yesterday|last night|on (?:mon|tue|wed|thu|fri|sat|sun)\w*))?[.!]?$/i.exec(raw); return m ? m[1].trim() : ''; };

  // people
  let m = /\bI(?:'ve| have| just)*\s+(?:reached out to|emailed|messaged|texted|dm'?e?d|called|wrote(?: to)?|contacted|replied to|responded to|got back to|followed up with)\s+(.+)/i.exec(raw) || /^(?:reached out to|emailed|messaged|texted|dm'?e?d|contacted|replied to|followed up with)\s+(.+)/i.exec(raw);
  if (m && who(m[1])) return { type: 'person', name: who(m[1]), what: about(), turn: 'them', since: findDay(q, today, true) || today };
  m = /^(?:got an? (?:email|message|text|dm|call) from)\s+(.+)/i.exec(raw) || /^(.+?)\s+(?:reached out|emailed|messaged|texted|dm'?e?d|wrote(?: to)? me|contacted me|got in touch|wants|want|asked|replied|responded|invited me)\b/i.exec(raw);
  if (m && who(m[1]) && !/^(i|we|people|students|everyone|someone|they|about \d+.*|\d+.*)$/i.test(m[1].trim()) && !money.hit && m[1].split(' ').length < 7) return { type: 'person', name: who(m[1]), what: about() || (/interview/i.test(raw) ? 'an interview' : /collab/i.test(raw) ? 'a collaboration' : ''), turn: 'me', since: findDay(q, today, true) || today };

  // time off
  if (/\b(not free|not available|unavailable|can'?t (?:go|do|work|make)|cannot|busy|day off|off work|out of town|away|vacation|don'?t (?:plan|schedule|book))\b/.test(q) && !money.hit) {
    const every = /\b(every|always|each|usually)\b|\b(?:sun|mon|tues|wednes|thurs|fri|satur)days\b/.test(q), days = DAYS.map((d, i) => new RegExp(`\\b${d.slice(0, 3).toLowerCase()}[a-z]*\\b`).test(q) ? i : -1).filter(i => i >= 0);
    if (/\bweekdays\b/.test(q)) days.push(1, 2, 3, 4, 5); if (/\bweekends\b/.test(q)) days.push(0, 6);
    const base = { type: 'off', from: time.from ?? 0, to: time.to ?? 1800, label: '' };
    if ((every || /week(days|ends)/.test(q)) && days.length) return { ...base, days: [...new Set(days)] };
    const first = findDay(q, today, false); if (first) { const r = /(?:to|through|until|-)\s+((?:[a-z]+\s+)?\d{1,2}(?:\/\d{1,2})?|[a-z]+day)\b(?!\s*(?:am|pm|:))/.exec(q), last = r && time.from === null && time.to === null ? findDay(' ' + r[1] + ' ', first, false) : null; return { ...base, date: first, until: last && last > first ? last : first }; }
  }
  // paid gigs
  if (/\b(gig|booked|paid me|got paid|invoice|fee|hired|appearance)\b/.test(q) && money.hit) { const sum = money.cash + money.venmo + money.zelle + money.other, how = money.venmo ? 'Venmo' : money.zelle ? 'Zelle' : money.cash ? 'Cash' : 'Other', at = /\b(?:at|for|from)\s+(?:the\s+)?([A-Z0-9][\w'&. ]+?)(?:\s+(?:on|for|last|yesterday|today|paid|and)\b|[.,$]|$)/.exec(raw); return { type: 'gig', date: findDay(q, today, true) || today, name: spot?.place || at?.[1]?.trim() || '', amount: sum, how, note: raw }; }
  // outings
  const crowd = /(?:about |around |roughly |like |over |maybe |almost )?\b([\d,]+)\+?\s*(?:[a-z']+\s+){0,2}?(?:people|students|fans|kids|folks|humans|person|photos|pictures)\b/.exec(q), many = /\b(hundreds|dozens)\b/.exec(q);
  const felt = /\b(amazing|incredible|loved|very excited|so excited|super excited|went crazy|obsessed|best|packed|huge crowd|great)\b/.test(q) && !/\bnot (great|excited)\b/.test(q) ? 3 : /\b(slow|dead|quiet|empty|nobody|no one|boring|bad|ignored|not (?:great|excited|many)|meh)\b/.test(q) ? 1 : 2;
  if (money.hit || crowd || many || /\b(went out|took the rat|i was (?:at|out)|performed|outing)\b/.test(q) || (spot && felt !== 2)) {
    const h = /\b(\d+(?:\.\d+)?|an?|one|two|three|four|half an)\s*(?:hours?|hrs?)\b/.exec(q), words = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, 'half an': .5 }, l = h ? Math.round((words[h[1]] ?? +h[1]) * 60) : null, day = findDay(q, today, true) || today;
    let from = time.from, to = time.to; if (from === null && to !== null) from = to - (l || 120); if (from === null) from = day === today && !/\b(tonight|lunch|morning)\b/.test(q) ? Math.max(0, Math.round(now / 30) * 30 - (l || 120)) : /\b(lunch|midday|noon)\b/.test(q) ? 720 : /\bmorning\b/.test(q) ? 600 : /\bafternoon\b/.test(q) ? 900 : 1140; if (to === null || to <= from) to = from + (l || 120);
    return { type: 'outing', date: day, from, to, spotId: spot?.spotId || null, eventId: spot?.eventId || null, place: spot?.place || '', people: crowd ? num(crowd[1]) : many ? (many[1] === 'hundreds' ? 200 : 36) : null, mood: felt, cash: money.cash, venmo: money.venmo, zelle: money.zelle, other: money.other, bigTip: money.bigTip, note: raw };
  }
  // anything else with a day is a plan
  const day = findDay(q, today, false);
  if (day) { const title = cap(raw.replace(/\b(?:on |this |next )?(?:today|tonight|tomorrow|(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?)\b/ig, ' ').replace(/\b(?:at|from|between)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:(?:-|to|until)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?\b(?=\s*$|\s+with|\s*[.,])/ig, ' ').replace(/\s+/g, ' ').replace(/\s+([.,])/g, '$1').trim()); const from = time.from ?? 720; return { type: 'plan', date: day, from, to: time.to ?? from + 60, title: title || 'Plan' }; }
  return { type: 'unknown' };
}
