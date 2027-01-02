// Deixa o app abrir sem internet. VERSION e FILES são preenchidos no build (vite.config.ts).
const VERSION = '__VERSION__';
const FILES = __FILES__;
const PREFIX = 'pontinho-';
const SLOW = 3000;
/** Alguns servidores respondem com Vary, o que faria a cópia não ser encontrada. */
const ANY = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PREFIX + VERSION)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== PREFIX + VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : caches.match(request, ANY).then((hit) => hit ?? fetch(request)));
});

/** A página vem da rede, para pegar a versão nova; sem sinal, ou com sinal ruim, vem da cópia. */
async function page(request) {
  const saved = await caches.match('/', ANY);
  if (!saved) return fetch(request);
  const network = fetch(request).then((res) => (res.ok ? res : saved), () => saved);
  return Promise.race([network, new Promise((done) => setTimeout(done, SLOW, saved))]);
}
