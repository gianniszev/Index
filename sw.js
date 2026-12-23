// Service worker των Σημειώσεων: κρατά αντίγραφο της εφαρμογής στο κινητό,
// ώστε να ανοίγει και χωρίς ίντερνετ. Τα δεδομένα (σημειώσεις) ΔΕΝ περνούν από εδώ.
// Αν αλλάξεις κάτι σε αυτό το αρχείο, άλλαξε και τον αριθμό έκδοσης.
// Σβήνει μόνο τα δικά του παλιά αντίγραφα (simeioseis-*), όχι τις προεπισκοπήσεις αρχείων.
const CACHE = 'simeioseis-v4';
const FILES = ['./', './index.html', './icon.jpg', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'];
 
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c =>
    Promise.all(FILES.map(u => c.add(u).catch(() => {}))) // αν λείπει κάποιο (π.χ. icon), συνέχισε
  ).then(() => self.skipWaiting()));
});
 
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('simeioseis-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
 
// Πρώτα από το ίντερνετ (για να παίρνεις πάντα τη νέα έκδοση), αλλιώς από το αντίγραφο.
// Αν το ίντερνετ αργεί πάνω από 4 δευτ. και υπάρχει αντίγραφο, ανοίγει το αντίγραφο.
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Η εφαρμογή «Περιουσία» μένει σε υποφάκελο και δεν πρέπει να μπαίνει στο αντίγραφο των Σημειώσεων
  if (url.origin === location.origin && url.pathname.includes('/ependyseis/')) return;
  if (req.method !== 'GET' || url.hostname.endsWith('supabase.co')) return;
  if (url.origin !== location.origin && url.hostname !== 'cdn.jsdelivr.net') return;
 
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? './' : req;
    // Η σελίδα ρωτάει πάντα το GitHub αν άλλαξε (όχι από την προσωρινή μνήμη του browser),
    // ώστε μια νέα έκδοση να φαίνεται αμέσως
    const net = (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(res => {
      if (res && (res.ok || res.type === 'opaque') && !(req.mode === 'navigate' && res.redirected)) cache.put(key, res.clone());
      return res;
    });
    const old = await cache.match(key, { ignoreSearch: req.mode === 'navigate' })
      || (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
    if (!old) return net;
    net.catch(() => {});
    const slow = new Promise(r => setTimeout(() => r(old), 4000));
    return Promise.race([net.catch(() => old), slow]);
  })());
});
 
