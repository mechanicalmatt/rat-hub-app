// Keeps Rat Hub opening with no signal. Each file comes from the network when it answers within 3 seconds, so updates
// arrive on their own; otherwise the last saved copy is used. Weather is never stored here: the app says when it is missing.
const CACHE = 'rat-hub-6', SHELL = ['./', 'index.html', 'style.css', 'app.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/gate.js', 'js/main.js', 'js/time.js', 'js/planner.js', 'js/stats.js', 'js/read.js', 'js/places.js', 'js/store.js', 'js/files.js', 'js/trail.js', 'js/inbox.js', 'data/colleges.json', 'data/events.json', 'data/film.json',
  'cam/', 'cam/index.html', 'cam/js/camera.js', 'cam/js/curve.js', 'cam/js/inbox.js', 'cam/js/main.js', 'cam/js/media.js', 'cam/js/song.js', 'cam/js/style.js', 'cam/js/tracker.js', 'cam/js/trail.js', 'cam/js/words.js', 'cam/style.css', 'cam/vendor/mediabunny.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), saved = c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(res => { if (res.ok && !res.redirected && res.type === 'basic') c.put(r, res.clone()); return res; }); // a redirect is a sign-in page: never store it as the app
    const slow = new Promise(ok => setTimeout(ok, 3000));
    try { const first = await Promise.race([net, slow.then(() => saved)]); if (first) return first; return await net; }
    catch { return (await saved) || (r.mode === 'navigate' && await c.match('index.html')) || Response.error(); }
  })());
});
