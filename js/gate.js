// A light front door that keeps crawlers and passers-by out. It is not security: the app's code is public. Asked once per phone.
const KEY = 'rat-hub-in', CODE = '652897e5e73c25bb3ec04c790b4fe610630e75511075f168950948ce4d2ca1e4', gate = document.getElementById('gate');
const remembered = () => { try { return localStorage.getItem(KEY) === CODE; } catch { return false; } };
const enter = () => { gate.remove(); import('./main.js'); };
if (remembered()) enter();
else {
  gate.hidden = false;
  gate.onsubmit = async e => {
    e.preventDefault(); const word = document.getElementById('code').value.toLowerCase().replace(/\s/g, '');
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(word)))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (sum !== CODE) { document.getElementById('wrong').hidden = false; return; }
    try { localStorage.setItem(KEY, CODE); } catch {} enter();
  };
}
