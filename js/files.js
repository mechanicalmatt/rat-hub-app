// Files the app hands out: a calendar, a money spreadsheet, a backup.
import { addDays } from './time.js';
import { total } from './stats.js';
const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const at = (day, m) => `${addDays(day, Math.floor(m / 1440)).replace(/-/g, '')}T${String(Math.floor(m % 1440 / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
function fold(line) { const b = [...line], out = []; let cur = '', n = 0; for (const c of b) { const w = new TextEncoder().encode(c).length; if (n + w > 73) { out.push(cur); cur = ' '; n = 1; } cur += c; n += w; } return [...out, cur].join('\r\n'); }

// Times are written without a zone, so the phone shows them as local time. Same ids each time, so adding again updates.
export function calendar(blocks, people, due, stampNow = new Date()) {
  const stamp = stampNow.toISOString().replace(/[-:]|\.\d+/g, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rat Hub//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const add = (uid, day, from, to, title, place, note, warn) => L.push('BEGIN:VEVENT', `UID:${esc(uid)}@rat-hub`, `DTSTAMP:${stamp}`, `DTSTART:${at(day, from)}`, `DTEND:${at(day, to)}`, `SUMMARY:${esc(title)}`, ...(place ? [`LOCATION:${esc(place)}`] : []), ...(note ? [`DESCRIPTION:${esc(note)}`] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, `TRIGGER:-PT${warn}M`, 'END:VALARM', 'END:VEVENT');
  for (const b of blocks) add(b.id.replace(/[^\w-]/g, '-'), b.date, b.from, b.to, b.kind === 'outing' ? `Rat: ${b.title}` : b.title, b.place, (b.why || []).join('\n'), b.kind === 'outing' ? 60 : 10);
  for (const p of people) add('person-' + p.id, due(p), 660, 675, p.turn === 'me' ? `Reply to ${p.name}` : `Has ${p.name} replied?`, '', p.what, 0);
  return [...L, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function moneySheet(log, gigs) {
  const rows = [...log.map(o => [o.date, 'Outing', o.place, o.cash || 0, o.venmo || 0, o.zelle || 0, o.other || 0, total(o), o.bigTip || 0, o.note]), ...gigs.map(g => [g.date, 'Gig', g.name, ...['Cash', 'Venmo', 'Zelle'].map(k => g.how === k ? g.amount : 0), ['Cash', 'Venmo', 'Zelle'].includes(g.how) ? 0 : g.amount, g.amount, 0, g.note])].sort((a, b) => a[0].localeCompare(b[0]));
  return '\ufeff' + [['Date', 'Type', 'Place', 'Cash', 'Venmo', 'Zelle', 'Other', 'Total', 'Big tip (included in total)', 'Note'], ...rows].map(r => r.map(cell).join(',')).join('\r\n');
}
export async function give(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
}
