const CACHE='preapr-1.6.8b-web';
const ARQS=["app.css", "app.js", "assinaturas/daniel-saldanha.png", "assinaturas/francineudo-silva.png", "assinaturas/francisco-vagner.png", "assinaturas/jose-cleilton.png", "assinaturas/lista.json", "assinaturas/lucivan-felix.png", "assinaturas/mauricio-castro.png", "assinaturas/natanael-santiago.png", "assinaturas/paulo-roberto.png", "assinaturas/robson-leite.png", "assinaturas/rodrigo-castro.png", "fonts/Carlito-Bold.ttf", "fonts/Carlito-Regular.ttf", "icons/apple-touch-icon-v2.png", "icons/icon-192-v3.png", "icons/icon-512-v3.png", "icons/maskable-512-v2.png", "img/logo.png", "index.html", "layout.json", "../comum/lib/fontkit.umd.min.js", "../comum/lib/pdf-lib.min.js", "../comum/lib/pdf.min.js", "../comum/lib/pdf.worker.min.js", "manifest.webmanifest", "template.pdf"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./'].concat(ARQS).map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('preapr-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(EH_PAGINA(e.request,u)){e.respondWith(redePrimeiro(e.request,CACHE));return;}
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)));});

// página e manifest vêm sempre da internet (para nunca instalar com ícone/versão velha);
// sem sinal (ou internet muito lenta, mais de 4 s), usa a cópia guardada no aparelho
function redePrimeiro(req, nomeCache){
  return caches.open(nomeCache).then(c => new Promise(res => {
    let feito = false;
    const fim = r => { if (!feito && r) { feito = true; res(r); } };
    const guardada = () => c.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? c.match('./') : null));
    const t = setTimeout(() => guardada().then(fim), 4000);
    fetch(req, { cache: 'no-cache' }).then(x => {
      if (x.ok) c.put(req, x.clone()).catch(() => {});
      clearTimeout(t); fim(x);
    }).catch(() => guardada().then(r => { clearTimeout(t); fim(r || Response.error()); }));
  }));
}
const EH_PAGINA = (req, u) => req.mode === 'navigate' || /(\/|index\.html|manifest\.webmanifest)$/.test(u.pathname);
