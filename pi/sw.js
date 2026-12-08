const CACHE='pi-59a25e62cd';
const ARQS=["app.css", "app.js", "fonts/Carlito-Bold.ttf", "fonts/Carlito-BoldItalic.ttf", "fonts/Carlito-Italic.ttf", "fonts/Carlito-Regular.ttf", "fonts/LiberationSans-Bold.ttf", "fonts/LiberationSans-Regular.ttf", "icons/apple-touch-icon-v2.png", "icons/icon-192-v2.png", "icons/icon-512-v2.png", "icons/maskable-512-v2.png", "img/logo.png", "index.html", "../comum/lib/fontkit.umd.min.js", "../comum/lib/pdf-lib.min.js", "manifest.webmanifest", "pi-pdf.js", "sgd.js", "tpl/cauda.json", "tpl/cauda_LM.pdf", "tpl/cauda_LV.pdf", "tpl/logo_pi.jpg"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./'].concat(ARQS))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('pi-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||!(u.pathname.includes('/pi/')||u.pathname.includes('/comum/')))return;
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(x=>{if(x.ok&&/\/lib\//.test(u.pathname))c.put(e.request,x.clone());return x;}))));});
