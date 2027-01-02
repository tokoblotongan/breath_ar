// Service worker Napas Jernih AR: aplikasi bisa dibuka tanpa internet setelah
// kunjungan pertama yang berhasil. Naikkan VERSION bila isi daftar PRECACHE berubah.
const VERSION = 'nj-v7';
const CACHE = VERSION;

const PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/privasi.html',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/illustrations/santai.webp',
  '/illustrations/kotak.webp',
  '/illustrations/4-7-8.webp',
  '/illustrations/bibir-mengerucut.webp',
  '/illustrations/seimbang.webp',
  '/illustrations/napas.webp',
  '/models/face_landmarker.task',
  '/mediapipe/wasm/vision_wasm_module_internal.js',
  '/mediapipe/wasm/vision_wasm_module_internal.wasm',
];

async function precacheAll() {
  const cache = await caches.open(CACHE);
  // Satu file gagal tidak boleh membatalkan instalasi.
  await Promise.allSettled(PRECACHE.map((u) => cache.add(new Request(u, { cache: 'reload' }))));
  // Ambil juga berkas JS/CSS berhash yang disebut di index.html.
  try {
    const res = await fetch('/', { cache: 'reload' });
    const html = await res.text();
    const urls = new Set(html.match(/\/assets\/[^"'\s)]+/g) || []);
    // JS utama menyebut berkas lain (mis. vision.worker-xxxx.js): ambil juga.
    for (const u of [...urls].filter((x) => x.endsWith('.js'))) {
      try {
        const js = await (await fetch(u)).text();
        for (const m of js.match(/\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)/g) || []) urls.add(m);
      } catch {
        // abaikan
      }
    }
    await Promise.allSettled([...urls].map((u) => cache.add(new Request(u, { cache: 'reload' }))));
  } catch {
    // offline saat instalasi: abaikan
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAll().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  // Halaman: coba jaringan dulu (agar versi baru terambil), lalu cadangan dari cache.
  // Hanya halaman utama yang disimpan sebagai '/', halaman lain disimpan per alamat.
  if (req.mode === 'navigate') {
    const key = url.pathname === '/' ? '/' : url.pathname;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(key, copy));
          }
          return res;
        })
        .catch(async () => {
          const hit = await caches.match(key, { ignoreSearch: true, ignoreVary: true });
          // Salinan hasil pengalihan tidak boleh dipakai untuk membuka halaman.
          if (hit && !hit.redirected) return hit;
          return (await caches.match('/', { ignoreSearch: true })) || Response.error();
        })
    );
    return;
  }

  // Berkas lain: cache dulu, bila belum ada ambil dari jaringan lalu simpan.
  event.respondWith(
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
    )
  );
});
