/* Ajustes de leitura dos painéis (geral e fechamento): selo do usuário no topo, aviso de tabela larga,
   textos longos recolhidos e rótulos de gráfico inclinados quando ficam um por cima do outro.
   Não muda nenhum número: só a apresentação. */
(function () {
  var ocupado = false, t = 0;

  // ícone e "instalar como app" de cada painel: a página de dentro vinha com o ícone do Localiza (20/12/2026)
  (function () {
    var m = /\/(geral|fechamento|acessos|emergencial)\.html/.exec(location.pathname); if (!m) return;
    var b = '/painel-obras/icones/' + m[1] + '/', q = function (s) { return document.querySelector(s); };
    var a = q('link[rel="apple-touch-icon"]'), i = q('link[rel="icon"]');
    if (a) a.href = b + 'apple-touch-icon.png';
    if (i) i.href = b + 'icon-192-v3.png';
    if (m[1] !== 'emergencial' && !q('link[rel="manifest"]')) { var l = document.createElement('link'); l.rel = 'manifest'; l.href = b + 'manifest.webmanifest'; document.head.appendChild(l); }
  })();

  function selo() {
    var s = document.getElementById('pxSelo'); if (!s || s.dataset.px) return;
    var f = document.querySelector('.frame') || document.body; s.dataset.px = '1'; s.classList.add('px-selo-topo');
    f.insertBefore(s, f.firstChild);
  }

  function tabelas() {
    var ws = document.querySelectorAll('.tw');
    for (var i = 0; i < ws.length; i++) (function (w) {
      if (!w.dataset.px) {
        w.dataset.px = '1';
        var d = document.createElement('div'); d.className = 'px-dica-mais'; d.textContent = 'arraste para o lado para ver mais colunas →';
        w.parentNode.insertBefore(d, w.nextSibling);
        w.addEventListener('scroll', function () { marca(w); }, { passive: true });
      }
      marca(w);
    })(ws[i]);
  }
  function marca(w) {
    var d = w.nextSibling, mais = w.offsetParent !== null && w.scrollWidth > w.clientWidth + 4 && w.scrollLeft < 10;
    if (d && d.className && d.className.indexOf('px-dica-mais') === 0) d.classList.toggle('on', mais);
  }

  function textos() {
    var ps = document.querySelectorAll('p.cn');
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], n = (p.textContent || '').trim().length;
      if (p.dataset.px || n < 200) continue;
      p.dataset.px = '1'; p.classList.add('px-recolhe');
      var b = document.createElement('button'); b.type = 'button'; b.className = 'px-lermais'; b.textContent = 'ler mais ▾';
      b.onclick = (function (p, b) { return function () { var r = p.classList.toggle('px-recolhe'); b.textContent = r ? 'ler mais ▾' : 'ler menos ▴'; }; })(p, b);
      p.parentNode.insertBefore(b, p.nextSibling);
    }
  }

  function graficos() {
    var svgs = document.querySelectorAll('.chart svg');
    for (var i = 0; i < svgs.length; i++) {
      var sv = svgs[i]; if (sv.getBoundingClientRect().width === 0) continue;
      var grupos = {}, ts = sv.querySelectorAll('text');
      for (var j = 0; j < ts.length; j++) {
        var x = ts[j]; if (x.dataset.px === 'gira') continue;
        var r = x.getBoundingClientRect(); if (!r.width) continue;
        var k = Math.round(r.top / 4); (grupos[k] = grupos[k] || []).push([r, x]);
      }
      for (var g in grupos) {
        var l = grupos[g]; if (l.length < 4) continue;
        l.sort(function (a, b) { return a[0].left - b[0].left; });
        var bate = false;
        for (var m = 1; m < l.length; m++) if (l[m][0].left < l[m - 1][0].right - 1) { bate = true; break; }
        if (!bate) continue;
        for (m = 0; m < l.length; m++) {
          var e = l[m][1], ex = +(e.getAttribute('x') || 0), ey = +(e.getAttribute('y') || 0);
          e.dataset.px = 'gira';
          e.setAttribute('transform', (e.getAttribute('transform') || '') + ' rotate(-38 ' + ex + ' ' + ey + ')');
          e.style.textAnchor = 'end'; e.style.fontSize = '10px';
        }
        var c = sv.closest('.chart'); if (c) c.style.paddingBottom = '38px';
      }
    }
  }

  function tudo() {
    if (ocupado) return; ocupado = true;
    try { selo(); tabelas(); textos(); graficos(); } catch (e) {}
    setTimeout(function () { ocupado = false; }, 50);
  }
  function agenda() { clearTimeout(t); t = setTimeout(tudo, 300); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', agenda); else agenda();
  window.addEventListener('load', agenda);
  window.addEventListener('resize', agenda);
  document.addEventListener('click', agenda, true);
  try { new MutationObserver(function () { if (!ocupado) agenda(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
