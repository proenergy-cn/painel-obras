const CACHE='preapr-1.4.5-web-c69163ec62';
const ARQS=["app.css", "app.js", "assinaturas/daniel-saldanha.png", "assinaturas/francineudo-silva.png", "assinaturas/francisco-wagner-punho.png", "assinaturas/jose-cleilton-punho.png", "assinaturas/lista.json", "assinaturas/lucivan-felix.png", "assinaturas/mauricio-castro.png", "assinaturas/natanael-santiago.png", "assinaturas/paulo-roberto.png", "assinaturas/robson-leite.png", "assinaturas/rodrigo-castro-punho.png", "fonts/Carlito-Bold.ttf", "fonts/Carlito-Regular.ttf", "icons/apple-touch-icon-v2.png", "icons/icon-192-v2.png", "icons/icon-512-v2.png", "icons/maskable-512-v2.png", "img/logo.png", "index.html", "layout.json", "../comum/lib/fontkit.umd.min.js", "../comum/lib/pdf-lib.min.js", "manifest.webmanifest", "template.pdf"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./'].concat(ARQS))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('preapr-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)));});
