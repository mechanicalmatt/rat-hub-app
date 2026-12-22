// Days are "2026-12-15". Times are minutes after midnight, and may pass 1440 for late nights.
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const two = n => String(n).padStart(2, '0');
export const toDay = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const toDate = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (day, n) => { const d = toDate(day); d.setDate(d.getDate() + n); return toDay(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const weekday = day => toDate(day).getDay();
export const monday = day => addDays(day, -((weekday(day) + 6) % 7));
export const weekOf = start => Array.from({ length: 7 }, (_, i) => addDays(start, i));
export const nowMin = d => d.getHours() * 60 + d.getMinutes();
export const short = day => `${MONTHS[+day.slice(5, 7) - 1].slice(0, 3)} ${+day.slice(8)}`;
export const nice = day => `${DAYS[weekday(day)].slice(0, 3)}, ${short(day)}`;
export function clock(m) { const h = Math.floor(m / 60) % 24, q = m % 60; return `${h % 12 || 12}${q ? ':' + two(q) : ''} ${h < 12 ? 'AM' : 'PM'}`; }
export function span(a, b) { const x = clock(a), y = clock(b); return x.slice(-2) === y.slice(-2) ? `${x.slice(0, -3)} to ${y}` : `${x} to ${y}`; }
export const toField = m => `${two(Math.floor(m / 60) % 24)}:${two(m % 60)}`;
export const fromField = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const hours = m => { const h = Math.round(m / 6) / 10; return `${h} hour${h === 1 ? '' : 's'}`; };
export const overlap = (a, b, c, d) => a < d && c < b;
