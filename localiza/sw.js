// Service worker do Localiza Obras: guarda o app e os dados para abrir sem internet
// 06/12/2026: a base vai criptografada (dados.enc e linhas.enc); a chave fica no aparelho depois do login.
const VERSAO = 'localiza-web-2.0-base-20261207-kmz-dez';
const ARQUIVOS = ['./', './index.html', './dados.enc', './linhas.enc', './pako_inflate.min.js', './manifest.webmanifest',
                  './icon-192-v2.png', './icon-512-v2.png', './icon-maskable-512-v2.png', './apple-touch-icon-v2.png'];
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
  if (EH_PAGINA(req, url)) {
    e.respondWith(redePrimeiro(req, VERSAO));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});

// página e manifest vêm sempre da internet (para nunca instalar com ícone/versão velha);
// sem sinal (ou internet muito lenta, mais de 4 s), usa a cópia guardada no aparelho
function redePrimeiro(req, nomeCache){
  return caches.open(nomeCache).then(c => new Promise(res => {
    let feito = false;
    const fim = r => { if (!feito && r) { feito = true; res(r); } };
    const guardada = () => c.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? c.match('./index.html') : null));
    const t = setTimeout(() => guardada().then(fim), 4000);
    fetch(req, { cache: 'no-cache' }).then(x => {
      if (x.ok) c.put(req, x.clone()).catch(() => {});
      clearTimeout(t); fim(x);
    }).catch(() => guardada().then(r => { clearTimeout(t); fim(r || Response.error()); }));
  }));
}
const EH_PAGINA = (req, u) => req.mode === 'navigate' || /(\/|index\.html|manifest\.webmanifest)$/.test(u.pathname);
