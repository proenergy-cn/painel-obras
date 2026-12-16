/* Leitura do SGD (PDF Enel) a partir do OCR – Proenergy / App PI
   Entrada: páginas [{W, H, linhas:[{t, b:{x0,y0,x1,y1}, w:[{t, b}]}]}]  (saída do Tesseract)
   Saída: objeto com os campos do SGD. */
(function (root) {
'use strict';

const norm = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toUpperCase();
const limpa = s => String(s || '').replace(/[|\[\]{}"“”=—–_]+/g, ' ').replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- correções típicas do OCR
const CABOS = ['4', '2', '1/0', '2/0', '4/0', '25', '35', '50', '70', '95', '120', '150', '185', '025', '035', '050', '070', '095'];
function corrigirTokens(s, ctx) {
  ctx = ctx || {};
  let t = ' ' + String(s || '') + ' ';
  // alimentador: XXX01Y9  (ex.: CATO1C8, QXDO01P6, OXDO1P6)
  t = t.replace(/(?<![A-Z0-9])([A-Z0O]{3})[O0Q]{1,2}[1IlL|]([A-Z])([0-9OSIlA-F])(?![A-Z0-9])/g, (m, a, b, c) => {
    const alim = a.replace(/^0/, 'O') + '01' + b + c.replace(/O/, '0').replace(/[Il]/, '1').replace(/S/, '5');
    return ' '.slice(1) + alim;
  });
  if (ctx.alimentador) {     // pode ter mais de um (JMA01M4/JMA01M8): fica com o mais parecido
    const AS = ctx.alimentador.split('/').map(x => x.trim()).filter(Boolean);
    t = t.replace(/(?<![A-Z0-9])[A-Z0O]{3}[0O]{1,2}1[A-Z][0-9A-F](?![A-Z0-9])/g, m => {
      if (AS.indexOf(m) >= 0) return m;
      let melhor = m, md = 3;
      for (const A of AS) { const dd = Math.min(dist(m.replace(/^O/, 'Q'), A), dist(m, A)); if (dd < md) { md = dd; melhor = A; } }
      return melhor;
    });
  }
  // cabos AM50 / AM050 / CA4 (OCR: AMOSO, AMB5O, AMO5O, AMB50O)
  t = t.replace(/(?<![A-Z0-9])AM[B8]?([0-9OSB]{1,4})(?![A-Z0-9])/g, (m, d) => {
    let n = d.replace(/O/g, '0').replace(/S/g, '5').replace(/B/g, '');
    if (CABOS.indexOf(n) < 0) {
      const sub = (c, x) => { let i = 0; for (const ch of x) if (ch === c[i]) i++; return i === c.length; };
      const cand = CABOS.filter(c => /^\d+$/.test(c) && sub(c, n)).sort((a, b) => b.length - a.length);
      if (cand.length) n = cand[0];
    }
    return 'AM' + n;
  });
  // equipamentos: T/F/S/R + 2 letras + 4 dígitos (THGS903 → THG5903)
  t = t.replace(/(?<![A-Z0-9])([TFSRDLCM][A-Z]{2})([0-9OSIl]{4})(?![A-Z0-9])/g, (m, a, d) => a + d.replace(/O/g, '0').replace(/S/g, '5').replace(/[Il]/g, '1'));
  // números com letra O no meio (8733O82, 2O26)
  t = t.replace(/(?<![A-Z])(\d[\dO]*O[\dO]*|O\d[\dO]*)(?![A-Z])/g, m => m.replace(/O/g, '0'));
  // "300/1O,5" etc.
  t = t.replace(/(\d)\/(\d*)O/g, (m, a, b) => a + '/' + b + '0');
  return t.trim().replace(/\s+/g, ' ');
}
function dist(a, b) {         // Levenshtein
  a = String(a); b = String(b);
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
// nome "SOBRENOMES ; NOME" → casa com a lista de pessoas conhecidas
function casarNome(nome, pessoas) {
  nome = limpa(nome).replace(/^[^A-ZÀ-Ú]+/i, '').replace(/\s*;\s*/, ' ; ').toUpperCase();
  if (!nome || !pessoas || !pessoas.length) return nome;
  let melhor = null, md = 1e9;
  const n = norm(nome).replace(/[^A-Z; ]/g, '');
  for (const p of pessoas) {
    const k = norm(p).replace(/[^A-Z; ]/g, '');
    const dd = dist(n, k);
    if (dd < md) { md = dd; melhor = p; }
  }
  if (melhor && md <= Math.max(2, Math.round(n.length * 0.18))) return melhor;
  const sub = pessoas.find(p => { const k = norm(p).replace(/[^A-Z; ]/g, ''); return n.length >= 10 && k.indexOf(n) >= 0 && n.length / k.length > 0.7; });
  return sub || nome;
}

// ---------------------------------------------------------------- utilidades de layout
function palavrasEntre(l, W, xa, xb) {
  return (l.w || []).filter(w => { const xc = (w.b.x0 + w.b.x1) / 2 / W; return xc >= xa && xc < xb; }).map(w => w.t).join(' ');
}
const alturaLinha = p => {
  const hs = p.linhas.map(l => l.b.y1 - l.b.y0).filter(h => h > 5).sort((a, b) => a - b);
  return hs.length ? hs[Math.floor(hs.length / 2)] : 40;
};
const dataRe = /(\d{2})\s*[-\/.]?\s*(\d{2})\s*[-\/.]?\s*(\d{4})\s*(\d{2})\s*[:.]?\s*(\d{2})/;

function ler(paginas, ctx) {
  ctx = ctx || {};
  const r = { avisos: [] };
  const todas = [];
  paginas.forEach((p, pi) => p.linhas.forEach(l => todas.push({ ...l, p: pi, W: p.W, H: p.H, T: limpa(l.t) })));

  // tipo do documento
  const tit = todas.find(l => /Rede\s+(Des)?energizada/i.test(l.T));
  if (tit && /Desenergizada/i.test(tit.T)) {
    r.tipoDoc = 'DESL';
    r.nivel = /AT\s*\/?\s*MT/i.test(tit.T) ? 'MT' : /\bBT\b/.test(tit.T) ? 'BT' : '';
  } else if (tit) r.tipoDoc = 'TET';
  const cl = todas.find(l => /Classe/i.test(l.T));
  if (cl) { const m = cl.T.match(/Classe\s+(BT|MT|AT)\s*-/i); if (m) r.nivel = r.nivel || m[1].toUpperCase(); }

  // número
  for (const l of todas) {
    const m = l.T.match(/Ref\.?\s*(?:Plano|Autoriza\S*)\s*de\s*Trabalho\s*(\d[\dO]{7})/i);
    if (m) { r.sgd = m[1].replace(/O/g, '0'); break; }
  }
  // datas
  for (const l of todas) {
    let m;
    if (!r.ini && /Data\s*In/i.test(l.T) && (m = l.T.replace(/O/g, '0').match(dataRe))) r.ini = m;
    if (!r.fim && /Data\s*Fin/i.test(l.T) && (m = l.T.replace(/O/g, '0').match(dataRe))) r.fim = m;
  }
  const fmt = m => m ? { data: `${m[1]}/${m[2]}/${m[3]}`, hora: `${m[4]}:${m[5]}` } : null;
  r.ini = fmt(r.ini); r.fim = fmt(r.fim);

  // instalação solicitada / elementos de corte (página 1)
  const p1 = paginas[0], L1 = todas.filter(l => l.p === 0).sort((a, b) => a.b.y0 - b.b.y0), lh1 = alturaLinha(p1);
  const iSol = L1.findIndex(l => /Solicitante|Nome\s+[A-Z]/i.test(l.T) && l.b.y0 / p1.H < 0.45);
  r.instalacao = []; r.elementos = [];
  if (iSol >= 0) {
    let ult = L1[iSol].b.y1, primeira = true;
    for (let i = iSol + 1; i < L1.length; i++) {
      const l = L1[i];
      if (/Instala..o\s+solicitada|Elementos\s+de\s+corte/i.test(l.T)) { ult = l.b.y1; continue; }
      if (/Aterram|Curto|Trabalhos\s+previstos|Elementos\s+(abertos|bloqueados)/i.test(l.T)) break;
      if (l.b.y0 - ult > lh1 * (primeira ? 3.8 : 1.9)) break;
      primeira = false;
      const esq = limpa(palavrasEntre(l, p1.W, 0, 0.505)), dir = limpa(palavrasEntre(l, p1.W, 0.505, 1));
      if (esq) r.instalacao.push(esq);
      if (dir && dir.replace(/[^A-Z0-9]/gi, '').length >= 5 && /\d/.test(dir)) r.elementos.push(dir);
      ult = l.b.y1;
    }
  }
  // instalações em duas linhas: "DesdeDM ... THG5903-" + "THG5903|FHG5890 ..." → junta
  const juntar = arr => arr.reduce((acc, s) => { if (acc.length && /[-\/]$/.test(acc[acc.length - 1])) acc[acc.length - 1] += s; else acc.push(s); return acc; }, []);
  r.instalacao = juntar(r.instalacao).map(s => corrigirTokens(s, ctx));
  r.elementos = juntar(r.elementos).map(s => corrigirTokens(s, ctx));

  // trabalhos previstos
  {
    const iTp = todas.findIndex(l => /Trabalhos\s+previstos/i.test(l.T));
    const blocos = []; let bloco = null;
    if (iTp >= 0) {
      const pg = todas[iTp].p, P = paginas[pg], lh = alturaLinha(P);
      const L = todas.filter(l => l.p === pg && l.b.y0 >= todas[iTp].b.y0 - 2).sort((a, b) => a.b.y0 - b.b.y0);
      let ult = null;
      const ys = L.map(l => l.b.y0), difs = ys.slice(1).map((y, i) => y - ys[i]).filter(d => d > lh * 0.6).sort((a, b) => a - b);
      const passo = difs.length ? difs[Math.floor(difs.length / 3)] : lh * 1.5;
      for (const l of L) {
        if (/^Afeta|Afetac|Desligamentos\s+relacionados/i.test(l.T)) break;
        const txt = limpa(palavrasEntre(l, P.W, 0.2, 1));
        if (!txt) continue;
        const x0 = Math.min(...(l.w || []).filter(w => (w.b.x0 + w.b.x1) / 2 / P.W >= 0.2).map(w => w.b.x0)) / P.W;
        const categoria = x0 > 0.25 && x0 < 0.31 && txt.split(' ').length <= 4;
        if (categoria) { if (bloco) { bloco.categoria = txt; blocos.push(bloco); } bloco = null; ult = null; continue; }
        if (!bloco) bloco = { par: [[]] };
        if (ult !== null && l.b.y0 - ult > passo * 1.45) bloco.par.push([]);
        bloco.par[bloco.par.length - 1].push(txt);
        ult = l.b.y0;
      }
      if (bloco) blocos.push(bloco);
    }
    r.blocosPrevistos = blocos.map(b => b.par.map(p => p.join(' ')));
    const b0 = r.blocosPrevistos[0] || [];
    let serv = '', conj = '';
    b0.forEach((par, i) => {
      par = corrigirTokens(par, ctx);
      const k = par.search(/SGDs?\s+EM\s+CONJUNTO/i);
      if (k >= 0) { conj = par.slice(k); par = par.slice(0, k).trim(); if (!par) return; }
      if (i === 0) serv = par;
    });
    serv = serv.replace(/^.*?\bSERVI[CÇ]O\s*:?\s*/i, '');
    if (serv === b0[0]) serv = serv.replace(/^(Melhora da red|Outros trabalhos( ou repara\S+)?|Manuten\S+)\s*-\s*/i, '');
    r.servico = serv.replace(/\s+([.,;])/g, '$1').replace(/\(\s+/g, '(').trim();
    r.conjunto = conj.replace(/(\d{8})\d+/g, '$1');
    r.extrasPrevistos = b0.slice(1).filter(p => !/SGDs?\s+EM\s+CONJUNTO/i.test(p));
  }

  // observações
  {
    const iOb = todas.findIndex(l => /\bOT\s*[:.]?\s*\d/.test(l.T.replace(/O(?=\d)/g, '0')) || (/Observa..es/i.test(l.T) && !/CC/.test(l.T) && /\d{7}/.test(l.T)));
    r.obs = {};
    if (iOb >= 0) {
      const pg = todas[iOb].p, P = paginas[pg];
      const L = todas.filter(l => l.p === pg && l.b.y0 >= todas[iOb].b.y0 - 2).sort((a, b) => a.b.y0 - b.b.y0);
      const soltas = [];
      for (const l of L) {
        let t = limpa(palavrasEntre(l, P.W, 0.19, 1));
        if (/Observa..es\s+CC|Pessoal\s+da/i.test(l.T)) break;
        if (!t) continue;
        t = t.replace(/^[^A-Z0-9]*?(?=[A-Z0-9])/i, '');
        let m;
        if ((m = t.match(/^[O1I]?[T7]\s*[:.]\s*([\dO]{7,})/i)) || (/Observa/i.test(l.T) && (m = l.T.match(/(\d{7})\s*$/)))) r.obs.ot = m[1].replace(/O/g, '0');
        else if ((m = t.match(/^OS\s*[:.]\s*([\dO]+)/i))) r.obs.os = m[1].replace(/O/g, '0');
        else if ((m = t.match(/^INT\S*\s*[:.]?\s*(.*)$/i))) r.obs.int = m[1];
        else if ((m = t.match(/^END\S*\s*[:.]\s*(.*)$/i))) r.obs.endereco = m[1];
        else if ((m = t.match(/^MUN\S*\s*[:.]\s*(.*)$/i))) r.obs.municipio = m[1];
        else if ((m = t.match(/^(AL|ALM|ALIM)\s*[:.]\s*(.*)$/i))) r.obs.alim = corrigirTokens(m[2], ctx);
        else if ((m = t.match(/PR.\s*APR\s*FEITA\s*PEL[OA]\s*[:.]?\s*(.*)$/i))) r.obs.preAprPor = m[1];
        else if (/^ID\b|REALIZADA EM|^PR.\s*APR/i.test(t)) { /* ignora */ }
        else soltas.push(t);
      }
      if (!r.obs.endereco && soltas[0]) r.obs.endereco = soltas[0];
      if (!r.obs.municipio && soltas[1]) r.obs.municipio = soltas[1];
      if (r.obs.endereco) r.obs.endereco = r.obs.endereco.replace(/\s+O$/, ' 0').replace(/\s+O(\d)/g, ' 0$1');
    }
  }

  // assinaturas: responsável instal. elétrica (inspetor Enel)
  {
    const iA = todas.findIndex(l => /Respons.vel\s+Instal/i.test(l.T));
    if (iA >= 0) {
      const a = todas[iA], P = paginas[a.p];
      const L = todas.filter(l => l.p === a.p && l.b.y0 > a.b.y1 - 2 && !/^Data/i.test(l.T)).sort((x, y) => x.b.y0 - y.b.y0).slice(0, 2)
        .filter(l => l.b.y0 - a.b.y1 < alturaLinha(P) * 4);
      r.inspetorSGD = limpa(L.map(l => palavrasEntre(l, P.W, 0.272, 0.495)).join(' '));
    }
  }
  // pessoal da intervenção
  {
    r.pessoal = {};
    const papeis = [
      [/Resp\S*\s*pel[oa]\s*Desl/i, 'resp'], [/Resp\S*\s*pel[oa]\s*Interv/i, 'resp'],
      [/Resp\S*\s*(Desl|Interv)\S*\s*Supl/i, 'suplente'], [/Encarreg\S*\s*de\s*Trabalho\s*1/i, 'enc1'],
      [/Encarreg\S*\s*de\s*Trabalho\s*2/i, 'enc2'], [/Encarreg\S*\s*de\s*Trabalho\s*3/i, 'enc3'], [/T.cnico/i, 'tecnico']];
    for (const l of todas) {
      const P = paginas[l.p];
      for (const [re, k] of papeis) {
        if (re.test(l.T) && !r.pessoal[k]) {
          const nome = limpa(palavrasEntre(l, P.W, 0.228, 0.583)).replace(/^[^A-Z]+/i, '');
          if (nome) r.pessoal[k] = casarNome(nome, ctx.pessoas);
          break;
        }
      }
    }
  }
  // procedimento de execução (TET)
  {
    const l = todas.find(x => /Procedimento\s+execu/i.test(x.T));
    if (l) { const m = l.t.match(/N\S*\s*([|\/lI1]?T\s*-?\s*\d+)/i); if (m) r.procedimento = m[1].replace(/\s/g, '').toUpperCase().replace(/^[|\/L1I]?T/, 'IT'); }
  }
  return r;
}

const api = { ler, corrigirTokens, casarNome, dist, norm };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SGD = api;
})(typeof window !== 'undefined' ? window : globalThis);
