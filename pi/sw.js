const CACHE='pi-59a25e62cd';
const ARQS=["app.css", "app.js", "fonts/Carlito-Bold.ttf", "fonts/Carlito-BoldItalic.ttf", "fonts/Carlito-Italic.ttf", "fonts/Carlito-Regular.ttf", "fonts/LiberationSans-Bold.ttf", "fonts/LiberationSans-Regular.ttf", "icons/apple-touch-icon-v2.png", "icons/icon-192-v2.png", "icons/icon-512-v2.png", "icons/maskable-512-v2.png", "img/logo.png", "index.html", "../comum/lib/fontkit.umd.min.js", "../comum/lib/pdf-lib.min.js", "manifest.webmanifest", "pi-pdf.js", "pi-docx.js", "lib/fflate.min.js", "sgd.js", "tpl/modelo_FOR_LM.docx", "tpl/modelo_FOR_LV.docx", "tpl/cauda.json", "tpl/cauda_LM.pdf", "tpl/cauda_LV.pdf", "tpl/logo_pi.jpg"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./'].concat(ARQS).map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('pi-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||!(u.pathname.includes('/pi/')||u.pathname.includes('/comum/')))return;
  if(u.pathname.includes('/pi/')&&EH_PAGINA(e.request,u)){e.respondWith(redePrimeiro(e.request,CACHE));return;}
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(x=>{if(x.ok&&/\/lib\//.test(u.pathname))c.put(e.request,x.clone());return x;}))));});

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
