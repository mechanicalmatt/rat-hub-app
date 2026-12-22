// Everything the app remembers, kept on this phone. A native app only has to replace this file.
import { SPOTS, PREFS } from './places.js';
const KEY = 'rat-hub', copy = x => JSON.parse(JSON.stringify(x));
const fresh = () => ({ v: 1, ready: false, prefs: copy(PREFS), spots: copy(SPOTS), off: [], weeks: {}, log: [], gigs: [], people: [], videos: [], events: [], hidden: [], filmed: [], notes: [], backup: null });
export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function shape(o) { // fill in anything an older save is missing
  const f = fresh(); if (!o || typeof o !== 'object' || o.v !== 1) throw new Error('That is not a Rat Hub backup.');
  for (const k of Object.keys(f)) if (o[k] === undefined || Array.isArray(f[k]) !== Array.isArray(o[k])) o[k] = f[k];
  o.prefs = { ...f.prefs, ...o.prefs }; return o;
}
export let state = fresh(), broken = false;
try { const s = localStorage.getItem(KEY); if (s) state = shape(JSON.parse(s)); } catch (e) { console.error(e); broken = true; try { localStorage.setItem(KEY + '-damaged', localStorage.getItem(KEY)); } catch {} }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
export const snapshot = () => JSON.stringify(state);
export function restore(text) { state = shape(JSON.parse(text)); save(); }
navigator.storage?.persist?.().catch(() => {});
