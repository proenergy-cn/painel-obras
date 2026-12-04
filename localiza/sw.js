// Service worker do Localiza Obras: guarda o app e os dados para abrir sem internet
const VERSAO = 'localiza-web-1.8-mapa-tela-cheia';
const ARQUIVOS = ['./', './index.html', './dados.js', './linhas.bin', './manifest.webmanifest',
                  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('localiza-') && k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // login/registro (POST) vai direto para a internet
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;              // fundo de mapa: o app trata (guarda no aparelho)
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
