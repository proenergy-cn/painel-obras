/* App PI – Plano de Intervenção · Proenergy / Enel CE
   Lê o SGD (PDF), monta o PI no padrão validado pela Enel, numera, salva no Drive e prepara o e-mail. */
'use strict';
const VERSAO = 'PI-1.3.2';
const TOKEN_PI = 'piPROE-7Qm2xVt9Lk4sWd8N';                 // igual ao do servidor (Codigo.gs)
const TOKEN_LOGIN = 'tp8MPncpsYXsDEGTNcsDjGQ7';               // servidor da PRÉ APR (mesmo login)
const SERVIDOR_LOGIN = 'https://script.google.com/macros/s/AKfycbz1u2vr9KnoYabnb6GIZBokXFh9lrL-5tYW1-QF0-Rr-25ktVz91CIjYKYtYm4rGNw-gw/exec';
const SERVIDOR_PI_PADRAO = 'https://script.google.com/macros/s/AKfycbxybOVzxmAx4zWcT2RkK4nYubmZ7at1eouGLO4lTFjsp1nm-uWDkTHS938uAnq0lnag-w/exec';                               // URL do App da Web do Controle PI (ou colar na engrenagem)

// ---------------------------------------------------------------- utilidades
const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v; else if (k === 'value') e.value = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const norm = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
const espera = ms => new Promise(r => setTimeout(r, ms));
function toast(msg, ms = 2800) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, ms); }
const pad = n => String(n).padStart(2, '0');
const hojeBR = () => { const d = new Date(); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
const somaDias = (br, n) => { const [d, m, a] = br.split('/').map(Number); const x = new Date(a, m - 1, d + n); return pad(x.getDate()) + '/' + pad(x.getMonth() + 1) + '/' + x.getFullYear(); };
const brParaISO = br => br && br.includes('/') ? br.split('/').reverse().join('-') : br;
const isoParaBR = iso => iso && iso.includes('-') ? iso.split('-').reverse().join('/') : iso;
const traco = br => String(br || '').replace(/\//g, '-');
function b64(bytes) { let s = ''; const c = 0x8000; for (let i = 0; i < bytes.length; i += c) s += String.fromCharCode.apply(null, bytes.subarray(i, i + c)); return btoa(s); }
function deB64(s) { const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }

// ---------------------------------------------------------------- armazenamento local
const DB = (() => {
  let db;
  function open() {
    if (db) return Promise.resolve(db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('app-pi', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('cfg'); d.createObjectStore('pdf'); d.createObjectStore('rasc'); };
      r.onsuccess = () => { db = r.result; res(db); }; r.onerror = () => rej(r.error);
    });
  }
  async function op(store, mode, fn) { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); }
  return {
    get: (s, k) => op(s, 'readonly', o => o.get(k)), set: (s, k, v) => op(s, 'readwrite', o => o.put(v, k)),
    del: (s, k) => op(s, 'readwrite', o => o.delete(k)), keys: s => op(s, 'readonly', o => o.getAllKeys()),
  };
})();
const cfg = { get: k => DB.get('cfg', k), set: (k, v) => DB.set('cfg', k, v), del: k => DB.del('cfg', k) };

// ---------------------------------------------------------------- servidores
async function aparelho() { let a = await cfg.get('aparelho'); if (!a) { a = 'PI-WEB-' + Math.random().toString(36).slice(2, 6).toUpperCase(); await cfg.set('aparelho', a); } return a; }
const modelo = () => (navigator.userAgent.match(/\(([^)]+)\)/) || [, ''])[1].slice(0, 80);
function jsonp(url, obj, ms = 45000) {
  return new Promise((res, rej) => {
    const cb = '__jp' + Date.now() + Math.floor(Math.random() * 1e6), sc = document.createElement('script');
    const limpar = () => { clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } sc.remove(); };
    const t = setTimeout(() => { limpar(); rej(new Error('sem conexão com o servidor (tempo esgotado)')); }, ms);
    window[cb] = r => { limpar(); res(r); };
    sc.onerror = () => { limpar(); rej(new Error('sem conexão com o servidor')); };
    sc.src = url + '?cb=' + cb + '&d=' + encodeURIComponent(JSON.stringify(obj));
    document.head.append(sc);
  });
}
async function httpPost(url, obj) {
  const corpo = JSON.stringify(obj);
  let r;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tm = ctl ? setTimeout(() => ctl.abort(), 120000) : null;      // nunca fica "carregando" para sempre
  try { r = await fetch(url, { method: 'POST', body: corpo, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl ? ctl.signal : undefined }); }
  catch (e) {
    if (e && e.name === 'AbortError') throw new Error('o servidor demorou demais para responder; tente de novo');
    if (corpo.length < 6000) return jsonp(url, obj);
    throw new Error('sem conexão com o servidor (' + (e.message || e) + ')');
  }
  finally { if (tm) clearTimeout(tm); }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
// erros do app: guardados no aparelho e enviados ao servidor de acesso (mesmo da PRÉ APR) como evento "erro"
// (no máximo 10 por abertura, sem repetir). Aparecem na planilha de acessos junto com os eventos da PRÉ APR.
(function () {
  let n = 0; const vistos = {};
  async function envia() {
    try {
      const fila = (await cfg.get('eventos')) || [], ses = (await cfg.get('sessao')) || {};
      if (!fila.length || !ses.sessao || !navigator.onLine) return;
      const r = await httpPost(SERVIDOR_LOGIN, { token: TOKEN_LOGIN, acao: 'eventos', usuario: ses.usuario, sessao: ses.sessao,
        aparelho: await aparelho(), modelo: modelo(), versao: VERSAO, eventos: fila });
      if (r && r.ok) await cfg.set('eventos', ((await cfg.get('eventos')) || []).slice(fila.length));
    } catch (e) {}
  }
  async function anota(m) {
    m = String(m || 'erro').slice(0, 110); if (n >= 10 || vistos[m]) return; vistos[m] = 1; n++;
    try { const f = (await cfg.get('eventos')) || []; f.push({ quando: Date.now(), evento: 'erro', detalhe: m }); await cfg.set('eventos', f.slice(-100)); } catch (e) {}
    clearTimeout(anota._t); anota._t = setTimeout(envia, 5000);
  }
  window.addEventListener('error', e => anota((e.message || 'erro') + (e.lineno ? ' @' + e.lineno : '')));
  window.addEventListener('unhandledrejection', e => anota('promessa: ' + ((e.reason && e.reason.message) || e.reason)));
  window.addEventListener('online', envia); setTimeout(envia, 8000);
})();
async function servidorPI() { return (await cfg.get('servidorPI')) || SERVIDOR_PI_PADRAO; }
async function chamar(acao, extra) {
  const url = await servidorPI();
  if (!url) throw new Error('Servidor do PI não configurado: toque na engrenagem (⚙) e cole o endereço.');
  const ses = (await cfg.get('sessao')) || {};
  const r = await httpPost(url, Object.assign({ token: TOKEN_PI, acao, usuario: ses.usuario || '', sessao: ses.sessao || '',
    aparelho: await aparelho(), modelo: modelo(), versao: VERSAO, contrato: CONTRATO }, extra || {}));
  if (r && r.sair) { await cfg.del('sessao'); mostrarLogin(r.erro || 'Entre de novo.'); throw new Error('acesso negado'); }
  if (!r || !r.ok) throw new Error((r && r.erro) || 'falha no servidor');
  return r;
}
let TAB = null;      // tabelas do servidor (hospitais, inspetores, equipes, pessoas, config)
// contratos: CN = Centro Norte (PI numerado), FOR = Fortaleza (PI sem número, cada solicitante faz o seu)
let CONTRATO = 'CN';
const NOME_CTR = { CN: 'Centro Norte', FOR: 'Fortaleza' };
const ehFOR = p => (p && p.contrato) === 'FOR';
async function acertarContrato() {
  const lst = (TAB && TAB.contratos && TAB.contratos.length) ? TAB.contratos : ['CN'];
  const salvo = await cfg.get('contrato');
  CONTRATO = lst.includes(salvo) ? salvo : lst[0];
  return lst;
}
async function tabelas(forcar) {
  if (TAB && !forcar) return TAB;
  try { TAB = await chamar('tabelas'); await cfg.set('tabelas', TAB); }
  catch (e) { TAB = (await cfg.get('tabelas')) || { hospitais: [], inspetores: [], equipes: [], pessoas: [], config: {} }; if (/configurado/.test(e.message)) throw e; }
  await acertarContrato();
  return TAB;
}
const C = k => (TAB && TAB.config && TAB.config[k]) || ({
  SUPERVISOR_LM: 'ROBERTO DA SILVA LOURENCO ; PAULO', SUPERVISOR_LV: 'SILVA DE OLIVEIRA ; FRANCINEUDO', SUPLENTE_SUPERVISOR: '',
  ELABORADOR_LM: 'PAULO ROBERTO DA SILVA LOURENÇO', ELABORADOR_LV: 'FRANCINEUDO SILVA DE OLIVEIRA',
  EMAIL_CC: 'supervisao@grupoproenergy.com.br; supervisao2@grupoproenergy.com.br; obras3@grupoproenergy.com.br; obras14@grupoproenergy.com.br; obras1@grupoproenergy.com.br',
  ELABORADOR_LM_FOR: 'FRANCISCO VAGNER LIMA RODRIGUES', MATRICULA_LM_FOR: 'C82290', ELABORADOR_LV_FOR: 'JOSÉ CLEILTON MOURA DOS SANTOS', MATRICULA_LV_FOR: 'C80203',
  EMAIL_CC_FOR: 'obras7@grupoproenergy.com.br; obras15@grupoproenergy.com.br; obras6@grupoproenergy.com.br; supervisao4@grupoproenergy.com.br; supervisao7@grupoproenergy.com.br',
  EMAIL_CC_LV_FOR: 'linhaviva@grupoproenergy.com.br', EMAIL_PARA_FOR: 'patricia.viana@cosampa.com.br' })[k];
// quem assina como elaborador
function elaborador(p) {
  const lv = ehLV(p.tipo);
  if (ehFOR(p)) return { nome: C(lv ? 'ELABORADOR_LV_FOR' : 'ELABORADOR_LM_FOR'), matricula: C(lv ? 'MATRICULA_LV_FOR' : 'MATRICULA_LM_FOR') };
  return { nome: C(lv ? 'ELABORADOR_LV' : 'ELABORADOR_LM') };
}

// ---------------------------------------------------------------- navegação
let tela = '';
const TELAS = { login: '#telaLogin', lista: '#telaLista', entrada: '#telaEntrada', revisao: '#telaRevisao', pronto: '#telaPronto', email: '#telaEmail', config: '#telaConfig' };
function mostrar(t) {
  tela = t;
  for (const [k, s] of Object.entries(TELAS)) $(s).hidden = k !== t;
  $('#btnVoltar').hidden = t === 'lista' || t === 'login';
  $('#btnConfig').hidden = t === 'login';
  window.scrollTo(0, 0);
}
$('#btnVoltar').onclick = () => { if (tela === 'revisao' && atual && atual.modo === 'ot') return abrirOT(atual); if (tela === 'revisao') return mostrar('entrada'); irLista(); };
$('#btnConfig').onclick = renderConfig;
function abrirModal(conteudo) { const c = $('#modalConteudo'); c.innerHTML = ''; c.append(conteudo); $('#modal').hidden = false; }
function fecharModal() { $('#modal').hidden = true; }
function confirmar(msg, sim) { abrirModal(el('div', {}, el('p', {}, msg), el('div', { class: 'bts' }, el('button', { class: 'secundario', onclick: fecharModal }, 'Cancelar'), el('button', { class: 'primario', onclick: () => { fecharModal(); sim(); } }, 'Confirmar')))); }
const campo = (rotulo, input, etiqueta, extra) => el('div', { class: 'campo' + (extra || '') }, el('label', {}, rotulo, etiqueta ? el('span', { class: 'etiqueta ' + etiqueta[0] }, etiqueta[1]) : null), input);

// ---------------------------------------------------------------- login (mesmo cadastro da PRÉ APR)
function mostrarLogin(msg) { mostrar('login'); $('#loginMsg').textContent = msg || ''; $('#loginMsg').hidden = !msg; cfg.get('ultimoUsuario').then(v => { if (v && !$('#loginUsuario').value) $('#loginUsuario').value = v; }); }
$('#verSenha').onclick = () => { const i = $('#loginSenha'); i.type = i.type === 'password' ? 'text' : 'password'; };
$('#loginSenha').addEventListener('keydown', e => { if (e.key === 'Enter') fazerLogin(); });
$('#btnEntrar').onclick = fazerLogin;
async function fazerLogin() {
  const usuario = $('#loginUsuario').value.trim().toLowerCase(), senha = $('#loginSenha').value.trim(), msg = $('#loginMsg'), bt = $('#btnEntrar');
  if (!usuario || !senha) { msg.textContent = 'Informe usuário e senha.'; msg.hidden = false; return; }
  bt.disabled = true; bt.textContent = 'Entrando…'; msg.hidden = true;
  try {
    const r = await httpPost(SERVIDOR_LOGIN, { token: TOKEN_LOGIN, acao: 'login', usuario, senha, aparelho: await aparelho(), modelo: modelo(), versao: VERSAO });
    if (!r || !r.ok) throw new Error((r && r.erro) || 'falha no servidor');
    await cfg.set('sessao', { usuario: r.usuario, nome: r.nome, sessao: r.sessao, validado: Date.now() });
    await cfg.set('ultimoUsuario', r.usuario);
    $('#loginSenha').value = '';
    toast('Bem-vindo, ' + r.nome);
    irLista();
  } catch (e) { msg.textContent = e.message; msg.hidden = false; }
  finally { bt.disabled = false; bt.textContent = 'Entrar'; }
}

// ---------------------------------------------------------------- lista
$('#btnNovoSGD').onclick = () => novoSGD();
$('#btnNovoOT').onclick = () => abrirOT(null);
$('#btnNovoESC').onclick = () => abrirOT(null, 'ESC');
$('#btnEmail').onclick = () => renderEmail();
async function irLista() {
  mostrar('lista');
  const box = $('#lista'); box.innerHTML = ''; box.append(el('div', { class: 'vazio' }, 'Carregando…'));
  if (!(await servidorPI())) { box.innerHTML = ''; box.append(el('div', { class: 'aviso' }, 'Servidor do PI não configurado: toque na engrenagem (⚙) e cole o endereço do App da Web da planilha Controle PI.')); return; }
  try {
    const lst = await tabelas(true).then(acertarContrato).catch(() => [CONTRATO]);
    const r = await chamar('lista', { limite: 120 });
    box.innerHTML = '';
    if (lst.length > 1) box.append(el('div', { class: 'chips', style: 'margin-bottom:10px' }, lst.map(c => el('button', { class: c === CONTRATO ? 'on' : '',
      onclick: async () => { CONTRATO = c; await cfg.set('contrato', c); irLista(); } }, 'Contrato ' + NOME_CTR[c]))));
    else if (CONTRATO === 'FOR') box.append(el('div', { class: 'mini', style: 'margin-bottom:8px' }, 'Contrato Fortaleza'));
    $('#btnNovoESC').hidden = CONTRATO === 'FOR';
    if (!r.itens.length) box.append(el('div', { class: 'vazio' }, CONTRATO === 'FOR' ? 'Nenhum PI de Fortaleza gerado ainda.' : 'Nenhum PI gerado ainda. O primeiro será o nº 10500.'));
    for (const it of r.itens) {
      const forI = /^FOR-/.test(String(it.numero));
      box.append(el('div', { class: 'item' },
        el('div', { class: 't' }, (forI ? 'PI' : 'PI ' + it.numero) + ' · ' + (it.tipo || '') + ' · OT ' + it.ot),
        el('div', { class: 's' }, (it.data ? 'Execução ' + it.data + ' · ' : '') + (it.municipio || '') + (it.sgd ? ' · SGD ' + it.sgd : '') + (it.inspetor ? ' · ' + it.inspetor : '')),
        el('div', { class: 's' }, el('span', { class: 'status ' + it.status }, it.status), ' ', it.gerado + ' · ' + it.usuario),
        el('div', { class: 'bts' },
          it.link ? el('button', { onclick: () => window.open(it.link, '_blank') }, 'Abrir PDF') : null,
          it.status !== 'RESERVADO' ? el('button', { onclick: () => corrigir(it.numero) }, 'Corrigir') : el('button', { onclick: () => corrigir(it.numero) }, 'Continuar'),
          el('button', { class: 'perigo', onclick: () => apagarPI(it.numero) }, 'Apagar'))));
    }
  } catch (e) { box.innerHTML = ''; box.append(el('div', { class: 'aviso' }, 'Não consegui carregar a lista: ' + e.message)); }
}

// ---------------------------------------------------------------- bibliotecas pesadas (carregadas sob demanda)
let PDFJS = null;
async function pdfjs() {
  if (PDFJS) return PDFJS;
  PDFJS = await import(new URL('lib/pdfjs/pdf.min.js', location.href).href);
  PDFJS.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs/pdf.worker.min.js', location.href).href;
  return PDFJS;
}
let OCR = null;
async function ocrWorker(progresso) {
  if (OCR) return OCR;
  const base = new URL('lib/tesseract/', location.href).href;
  OCR = await Tesseract.createWorker('por', 1, {
    workerPath: base + 'worker.min.js', corePath: base, langPath: base + 'lang', gzip: true,
    logger: m => { if (progresso && m.status) progresso(m); },
  });
  await OCR.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  return OCR;
}
let ASSETS = null, MODELOS_FOR = null;
// assinaturas (imagens) usadas nos PIs de Fortaleza: vêm do servidor só para quem tem acesso a Fortaleza
async function assetsPara(p) {
  const a = await assets();
  if (!ehFOR(p)) return a;
  let im = await cfg.get('assinaturasFOR');
  if (!im || !Object.keys(im).length) { try { im = (await chamar('assinaturas')).imagens || {}; if (Object.keys(im).length) await cfg.set('assinaturasFOR', im); } catch (e) { im = {}; } }
  const sig = {}; for (const [k, v] of Object.entries(im || {})) sig[k] = deB64(v);
  // modelos Word de Fortaleza: vêm do servidor (uma vez por abertura do app; guarda cópia para usar sem internet)
  if (!MODELOS_FOR) {
    try { const r = await chamar('modelos'); if (r.modelos && r.modelos.LM) { MODELOS_FOR = r.modelos; await cfg.set('modelosFOR', r.modelos); } } catch (e) {}
    if (!MODELOS_FOR) MODELOS_FOR = await cfg.get('modelosFOR');
    if (!MODELOS_FOR || !MODELOS_FOR.LM) { MODELOS_FOR = null; throw new Error('não consegui baixar o modelo Word do PI (sem conexão com o servidor?)'); }
  }
  return Object.assign({}, a, { sigFOR: sig, docxLM: deB64(MODELOS_FOR.LM.b64), docxLV: deB64(MODELOS_FOR.LV.b64) });
}
// PI de Fortaleza em Word (é assim que vai para o validador; ele devolve em PDF)
const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
async function docxDoPI(p, agora) {
  const d = dadosPDF(p, p.numero, agora);
  return PIDOCX.gerar(fflate, await assetsPara(p), d, PIPDF.atividades(d));
}
const nomeDocx = p => nomeArquivo(p.numero, p).replace(/\.pdf$/i, '.docx');
async function assets() {
  if (ASSETS) return ASSETS;
  const b = async f => new Uint8Array(await (await fetch(f)).arrayBuffer());
  ASSETS = {
    fonts: { R: await b('fonts/Carlito-Regular.ttf'), B: await b('fonts/Carlito-Bold.ttf'), I: await b('fonts/Carlito-Italic.ttf'),
      BI: await b('fonts/Carlito-BoldItalic.ttf'), A: await b('fonts/LiberationSans-Regular.ttf'), AB: await b('fonts/LiberationSans-Bold.ttf') },
    logoPI: await b('tpl/logo_pi.jpg'), logoPng: await b('img/logo.png'),
    caudaLM: await b('tpl/cauda_LM.pdf'), caudaLV: await b('tpl/cauda_LV.pdf'), caudaJson: await (await fetch('tpl/cauda.json')).json(),
  };
  return ASSETS;
}

// ---------------------------------------------------------------- PI em edição
let atual = null;     // { modo:'sgd'|'ot', ...campos }

// ================================================================= ENTRADA: SGD + CROQUI
function novoSGD() {
  atual = { modo: 'sgd', uid: Date.now(), conferir: {}, contrato: CONTRATO };
  renderEntradaSGD();
}
function caixaArquivo(rotulo, aceita, ok, onFile, extra) {
  const inp = el('input', { type: 'file', accept: aceita, hidden: true, onchange: e => { const f = e.target.files[0]; if (f) onFile(f); e.target.value = ''; } });
  return el('div', { class: 'arquivo' + (ok ? ' ok' : '') }, inp,
    el('div', { class: 'n' }, ok || rotulo),
    el('button', { class: ok ? 'secundario' : 'primario', onclick: () => inp.click() }, ok ? 'Trocar' : 'Escolher'), extra || null);
}
function renderEntradaSGD() {
  mostrar('entrada');
  const t = $('#telaEntrada'); t.innerHTML = '';
  t.append(el('div', { class: 'card' }, el('h2', {}, '1 · SGD da obra (PDF da Enel)'), el('div', { class: 'corpo' },
    el('p', { class: 'ajuda' }, 'Anexe o PDF do SGD (Plano de Trabalho ou Autorização de Trabalho em Tensão). O app lê o documento e busca a obra na Planilha SGD.'),
    caixaArquivo('Nenhum SGD escolhido', 'application/pdf,.pdf', atual.sgdArquivo && ('✔ ' + atual.sgdArquivo), async f => {
      atual.sgdBytes = new Uint8Array(await f.arrayBuffer()); atual.sgdArquivo = f.name; renderEntradaSGD();
    }))));
  t.append(cardCroqui(renderEntradaSGD));
  t.append(el('div', { id: 'progresso' }));
  t.append(el('div', { class: 'acoes-fixas' },
    el('button', { class: 'primario', disabled: !atual.sgdBytes, onclick: lerSGD }, 'Ler SGD e montar o PI →')));
  t.append(el('footer', { class: 'credito' }, 'DESENVOLVIDO PELO SUPERVISOR MAURICIO CASTRO'));
}
function cardCroqui(rerender, opcional) {
  const prev = atual.croqui ? el('img', { class: 'croqui-prev', src: 'data:image/' + (atual.croqui.tipo === 'png' ? 'png' : 'jpeg') + ';base64,' + atual.croqui.b64 }) : null;
  return el('div', { class: 'card' }, el('h2', {}, '2 · Croqui' + (opcional ? ' (opcional)' : '')), el('div', { class: 'corpo' },
    el('p', { class: 'ajuda' }, 'Foto ou imagem do croqui, ou o PDF da PRÉ APR (o app procura a página do croqui e você ajusta o recorte).'),
    caixaArquivo('Nenhum croqui escolhido', 'image/*,application/pdf,.pdf', atual.croquiArquivo && ('✔ ' + atual.croquiArquivo), async f => {
      try { const r = await escolherCroqui(f); if (r) { atual.croqui = r; atual.croquiArquivo = f.name; rerender(); } }
      catch (e) { toast('Não consegui abrir o arquivo: ' + e.message, 5000); }
    }), prev,
    atual.croqui ? el('div', { class: 'bts', style: 'display:flex;gap:8px' },
      el('button', { class: 'secundario', onclick: async () => { atual.croqui = await girarImagem(atual.croqui); rerender(); } }, '↻ Girar'),
      el('button', { class: 'secundario', onclick: () => { atual.croqui = null; atual.croquiArquivo = ''; rerender(); } }, 'Remover')) : null));
}

// ---------------------------------------------------------------- croqui: imagem ou PDF (PRÉ APR) com recorte
async function escolherCroqui(f) {
  if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) return croquiDePDF(new Uint8Array(await f.arrayBuffer()));
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('imagem inválida')); i.src = url; });
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight; cv.getContext('2d').drawImage(img, 0, 0);
    return recortar(cv, null);
  } finally { URL.revokeObjectURL(url); }
}
async function croquiDePDF(bytes) {
  const pj = await pdfjs();
  const doc = await pj.getDocument({ data: bytes.slice() }).promise;
  // procura a página do croqui (PRÉ APR do app: "ANEXO 1 - PRÉ APR · CROQUI")
  let alvo = doc.numPages, achou = false;
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    if (/CROQUI/i.test(tc.items.map(x => x.str).join(' '))) { alvo = i; achou = true; if (/ANEXO 1.*CROQUI/i.test(tc.items.map(x => x.str).join(' '))) break; }
  }
  const pagina = async n => {
    const pg = await doc.getPage(n), vp = pg.getViewport({ scale: 2.4 });
    const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise;
    return { cv, caixa: await maiorImagem(pg, vp, pj) };
  };
  return new Promise(async res => {
    let n = alvo, atualPg = await pagina(n);
    const mini = el('div', { class: 'paginas' });
    for (let i = 1; i <= Math.min(doc.numPages, 12); i++) {
      const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 0.25 }), c = document.createElement('canvas');
      c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if (i === n) c.classList.add('on');
      c.onclick = async () => { mini.querySelectorAll('canvas').forEach(x => x.classList.remove('on')); c.classList.add('on'); n = i; atualPg = await pagina(i); ferramenta.trocar(atualPg.cv, atualPg.caixa); };
      mini.append(c);
    }
    const ferramenta = ferramentaRecorte(atualPg.cv, atualPg.caixa, res, el('p', { class: 'ajuda' }, achou ? 'Página do croqui encontrada. Ajuste o retângulo vermelho em volta do desenho.' : 'Escolha a página e arraste para marcar o croqui.'), mini);
  });
}
// localiza a maior imagem desenhada na página (croqui inserido na PRÉ APR)
async function maiorImagem(pg, vp, pj) {
  try {
    const ops = await pg.getOperatorList(), O = pj.OPS;
    let ctm = [1, 0, 0, 1, 0, 0]; const pilha = []; let melhor = null;
    const mult = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    for (let i = 0; i < ops.fnArray.length; i++) {
      const f = ops.fnArray[i], a = ops.argsArray[i];
      if (f === O.save) pilha.push(ctm.slice()); else if (f === O.restore) ctm = pilha.pop() || ctm;
      else if (f === O.transform) ctm = mult(ctm, a);
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject || f === O.paintJpegXObject) {
        const m = mult(vp.transform, ctm);
        const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]], ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]];
        const c = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
        if (c.w * c.h > 2000 && (!melhor || c.w * c.h > melhor.w * melhor.h)) melhor = c;
      }
    }
    if (melhor && melhor.w * melhor.h > vp.width * vp.height * 0.92) return null;   // página escaneada inteira: o usuário recorta
    return melhor;
  } catch (e) { return null; }
}
function recortar(cv, caixa) { return new Promise(res => ferramentaRecorte(cv, caixa, res, el('p', { class: 'ajuda' }, 'Arraste para marcar só o desenho do croqui (ou use a imagem inteira).'))); }
function ferramentaRecorte(cv0, caixa, fim, ...topo) {
  let cv = cv0, sel;
  const vis = el('div', { class: 'recorte' }), quadro = el('div', { class: 'sel' });
  const padrao = c => c ? { ...c } : { x: cv.width * 0.03, y: cv.height * 0.03, w: cv.width * 0.94, h: cv.height * 0.94 };
  function montar(c, cx) { cv = c; sel = padrao(cx); vis.innerHTML = ''; c.style.width = ''; vis.append(c, quadro); requestAnimationFrame(pintar); }
  function pintar() { const k = cv.clientWidth / cv.width; Object.assign(quadro.style, { left: sel.x * k + 'px', top: sel.y * k + 'px', width: sel.w * k + 'px', height: sel.h * k + 'px' }); }
  let ini = null;
  vis.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), k = cv.width / r.width; ini = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; vis.setPointerCapture(e.pointerId); });
  vis.addEventListener('pointermove', e => { if (!ini) return; const r = cv.getBoundingClientRect(), k = cv.width / r.width;
    const x = Math.max(0, Math.min(cv.width, (e.clientX - r.left) * k)), y = Math.max(0, Math.min(cv.height, (e.clientY - r.top) * k));
    sel = { x: Math.min(ini.x, x), y: Math.min(ini.y, y), w: Math.abs(x - ini.x), h: Math.abs(y - ini.y) }; pintar(); });
  vis.addEventListener('pointerup', () => { ini = null; if (sel.w < 20 || sel.h < 20) { sel = padrao(null); pintar(); } });
  montar(cv0, caixa);
  const ok = () => {
    const o = document.createElement('canvas'), esc = Math.min(1, 2000 / Math.max(sel.w, sel.h));
    o.width = Math.round(sel.w * esc); o.height = Math.round(sel.h * esc);
    const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height);
    g.drawImage(cv, sel.x, sel.y, sel.w, sel.h, 0, 0, o.width, o.height);
    fecharModal(); fim({ b64: o.toDataURL('image/jpeg', 0.88).split(',')[1], tipo: 'jpg' });
  };
  abrirModal(el('div', {}, el('h3', {}, 'Recortar o croqui'), ...topo, vis,
    el('div', { class: 'bts' }, el('button', { class: 'secundario', onclick: () => { fecharModal(); fim(null); } }, 'Cancelar'),
      el('button', { class: 'secundario', onclick: () => { sel = { x: 0, y: 0, w: cv.width, h: cv.height }; pintar(); } }, 'Imagem inteira'),
      el('button', { class: 'primario', onclick: ok }, 'Usar recorte'))));
  window.addEventListener('resize', pintar);
  return { trocar: (c, cx) => montar(c, cx) };
}
async function girarImagem(cq) {
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/jpeg;base64,' + cq.b64; });
  const c = document.createElement('canvas'); c.width = img.height; c.height = img.width;
  const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(img, 0, 0);
  return { b64: c.toDataURL('image/jpeg', 0.9).split(',')[1], tipo: 'jpg' };
}

// ---------------------------------------------------------------- leitura do SGD
function progresso(txt, frac) {
  const p = $('#progresso'); if (!p) return;
  p.innerHTML = ''; p.append(el('div', { class: 'card' }, el('div', { class: 'corpo' }, el('div', { class: 'progresso' }, el('div', { class: 'spinner' }), el('div', {}, txt)),
    el('div', { class: 'barra' }, el('div', { style: 'width:' + Math.round((frac || 0) * 100) + '%' })))));
}
async function lerSGD() {
  const bt = document.querySelector('#telaEntrada .acoes-fixas button'); bt.disabled = true;
  try {
    progresso('Abrindo o SGD…', 0.03);
    const pj = await pdfjs();
    const doc = await pj.getDocument({ data: atual.sgdBytes.slice() }).promise;
    const n = Math.min(doc.numPages, 2), paginas = [], imagens = [];
    const tab = await tabelas().catch(() => ({ pessoas: [] }));
    let w = null;
    const temTexto = (await (await doc.getPage(1)).getTextContent()).items.filter(x => x.str.trim()).length > 30;
    if (!temTexto) { progresso('Preparando a leitura (na primeira vez baixa ~6 MB)…', 0.08); w = await ocrWorker(); }
    for (let i = 1; i <= n; i++) {
      progresso(`Lendo a página ${i} de ${n} do SGD…`, 0.15 + (i - 1) * 0.38);
      const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 400 / 72 });
      const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: g, viewport: vp }).promise;
      // SGD com texto de verdade (ex.: Fortaleza): lê direto, sem OCR; SGD "desenhado" (Centro Norte): OCR
      let linhas = await linhasDoTexto(pj, pg, vp).catch(() => null);
      if (!linhas) {
        const r = await (w || (w = await ocrWorker())).recognize(cv, {}, { blocks: true, text: true });
        linhas = [];
        for (const b of r.data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines)
          linhas.push({ t: l.text.trim(), b: l.bbox, w: l.words.map(x => ({ t: x.text, b: x.bbox })) });
      }
      paginas.push({ W: cv.width, H: cv.height, linhas });
      const peq = document.createElement('canvas'); peq.width = 1100; peq.height = Math.round(cv.height * 1100 / cv.width);
      peq.getContext('2d').drawImage(cv, 0, 0, peq.width, peq.height); imagens.push(peq.toDataURL('image/jpeg', 0.8));
    }
    const nomeArq = (atual.sgdArquivo.match(/(4\d{7})/) || [])[1];
    let lido = SGD.ler(paginas, { pessoas: tab.pessoas });
    const numero = lido.sgd || nomeArq;
    progresso('Buscando o SGD ' + (numero || '') + ' na Planilha SGD…', 0.9);
    let plan = null;
    if (numero) { try { plan = (await chamar('sgd', { numero })).linha; } catch (e) { toast('Planilha SGD: ' + e.message, 5000); } }
    if (plan && plan.ALIMENTADOR) lido = SGD.ler(paginas, { pessoas: tab.pessoas, alimentador: plan.ALIMENTADOR });   // refaz com o alimentador para corrigir o OCR
    if (!lido.sgd && nomeArq) lido.sgd = nomeArq;
    montarDoSGD(lido, plan);
    atual.sgdImgs = imagens;
    renderRevisao();
  } catch (e) {
    console.error(e); $('#progresso').innerHTML = ''; $('#progresso').append(el('div', { class: 'aviso' }, 'Erro ao ler o SGD: ' + (e.message || e)));
  } finally { bt.disabled = false; }
}

// texto embutido no PDF → linhas no mesmo formato do OCR (coordenadas em 400 dpi)
async function linhasDoTexto(pj, pg, vp) {
  const tc = await pg.getTextContent();
  const itens = [];
  for (const it of tc.items) {
    const str = (it.str || '').replace(/\s+/g, ' ');
    if (!str.trim()) continue;
    const m = pj.Util.transform(vp.transform, it.transform);
    const fh = Math.hypot(m[2], m[3]) || 30, x0 = m[4], base = m[5];
    const larg = (it.width || 0) * vp.scale || str.length * fh * 0.5;
    itens.push({ str, x0, x1: x0 + larg, y0: base - fh * 0.8, y1: base + fh * 0.2, base, fh });
  }
  if (itens.length < 30) return null;
  itens.sort((a, b) => a.base - b.base || a.x0 - b.x0);
  const grupos = [];
  for (const it of itens) {
    const g = grupos[grupos.length - 1];
    if (g && Math.abs(it.base - g.base) <= Math.min(it.fh, g.fh) * 0.35) g.its.push(it); else grupos.push({ base: it.base, fh: it.fh, its: [it] });
  }
  return grupos.map(g => {
    const its = g.its.sort((a, b) => a.x0 - b.x0), w = [];
    for (const it of its) {
      const cw = (it.x1 - it.x0) / Math.max(1, it.str.length); let pos = 0;
      for (const parte of it.str.split(' ')) {
        if (parte) w.push({ t: parte, b: { x0: it.x0 + pos * cw, x1: it.x0 + (pos + parte.length) * cw, y0: it.y0, y1: it.y1 } });
        pos += parte.length + 1;
      }
    }
    const b = { x0: Math.min(...its.map(i => i.x0)), x1: Math.max(...its.map(i => i.x1)), y0: Math.min(...its.map(i => i.y0)), y1: Math.max(...its.map(i => i.y1)) };
    return { t: w.map(x => x.t).join(' '), b, w };
  });
}

// ---------------------------------------------------------------- regras de montagem do PI
const IT = { LM: 'IT-320, IT-323, IT-0065, IT-228, IT-1367 E IT-1346.', LV: 'IT-320, IT-323, IT-1403, IT-228, IT-1367 E IT-1346.' };
function tipoDe(lido, plan) {
  const tp = norm(plan && plan['TIPO SGD']);
  if (lido.tipoDoc === 'TET') return (lido.nivel === 'BT' || /TET BT/.test(tp)) && !/TET MT/.test(tp) ? 'TET_BT' : 'TET_MT';
  if (lido.tipoDoc === 'DESL') return lido.nivel === 'BT' ? 'DESL_BT' : 'DESL_MT';
  if (/TET MT/.test(tp)) return 'TET_MT'; if (/TET BT/.test(tp)) return 'TET_BT'; if (/DESL BT/.test(tp)) return 'DESL_BT';
  return 'DESL_MT';
}
const ehLV = tipo => tipo === 'TET_MT';
const IT_FOR = { LM: 'IT-320, IT-323, IT-0065, IT-228, IT-1367 E IT-1346.', LV: 'IT-320, IT-323, IT-0065, IT-228, IT-1367 E IT-1346.', OT: 'IT-323, IT-320, IT-065, IT-076 > ' };
const APOIO_FOR = 'Não aplicável na execução desta atividade\nNECESSITA APOIO NO TRÂNSITO?\nREMOÇÃO/DESLOC DE REDES COMPARTILHADAS?';
function descricaoPadrao(p) {
  if (ehFOR(p)) return p.tipo === 'OT' ? IT_FOR.OT + (p.servico || '') : ehLV(p.tipo) ? IT_FOR.LV : IT_FOR.LM;
  const conj = p.conjunto ? '\n' + p.conjunto : '';
  if (p.tipo === 'OT' || p.tipo === 'ESC') return IT.LM + ' SERVIÇOS: ' + (p.servico || '');
  if (p.tipo === 'TET_MT') return IT.LV + ' LV-SOLICITAR AUTORIZAÇÃO PARA INICIO DA ATIVIDADE PROGRAMADA AO CENTRO DE CONTROLE, LV-' + (p.servico || '') + conj;
  if (p.tipo === 'TET_BT') return IT.LM + ' LM-SOLICITAR AUTORIZAÇÃO PARA INICIO DA ATIVIDADE PROGRAMADA AO CENTRO DE CONTROLE; SERVIÇO: ' + (p.servico || '') + conj;
  return IT.LM + ' LM-SOLICITAR AUTORIZAÇÃO PARA INICIO DA ATIVIDADE PROGRAMADA AO CENTRO DE OPERAÇÕES, LM-' + (p.servico || '') + conj;
}
function hospitalDe(mun) { const h = ((TAB && TAB.hospitais) || []).find(x => norm(x.MUNICIPIO) === norm(mun)); return h ? { nome: h.HOSPITAL, endereco: h.ENDERECO, salvo: true } : { nome: '', endereco: '', salvo: false }; }
function inspetorDe(chave, nomeSGD) {
  const L = (TAB && TAB.inspetores) || [];
  const k = norm(chave);
  let i = L.find(x => k && norm(x.CHAVE_PLANILHA_SGD) === k) || L.find(x => nomeSGD && norm(x.NOME_NO_SGD) && norm(x.NOME_NO_SGD) === norm(nomeSGD));
  return i ? { chave: i.CHAVE_PLANILHA_SGD, nome: i.NOME || i.CHAVE_PLANILHA_SGD, email: i.EMAIL || '' } : { chave: chave || '', nome: chave || nomeSGD || '', email: '' };
}
// Centro Norte: CECO da obra pela OS (SOB). 8410 = manutenção; 8411 e as demais = obras.
// '?' = está na aba de manutenção da Planilha SGD, mas a OS não mostra o CECO (ex.: RECN..., nº do PGM ou vazia)
function cecoDe(p) {
  const os = [p.plan && p.plan.OS, p.os].map(x => String(x || '').replace(/\D/g, ''));
  if (os.some(x => /^8410\d{6}$/.test(x))) return '8410';
  if (os.some(x => /^8411\d{6}$/.test(x))) return '8411';
  return /^MANUT/i.test((p.plan && p.plan.ABA) || '') ? '?' : '8411';
}
const inspetorCadastrado = chave => ((TAB && TAB.inspetores) || []).find(x => norm(chave) && norm(x.CHAVE_PLANILHA_SGD) === norm(chave));
// Inspetor da MANUTENÇÃO (CECO 8410) por município: coluna MANUTENCAO_MUNICIPIOS da aba INSPETORES (planilha Controle PI).
// Município com "?" = sugestão ainda não confirmada: o app escolhe, mas pede para conferir. A lista abaixo só vale se a coluna não vier.
const MANUT_PADRAO = {
  WAGNER: 'QUIXERAMOBIM; QUIXADA?; BANABUIU?; IBARETAMA?; CHORO?; CHORO LIMAO?; MADALENA?; BOA VIAGEM?',
  MILTON: 'ITATIRA; CANINDE; CARIDADE?; PARAMOTI?',
  'SERGIO TAVARES': 'NOVA RUSSAS; TAMBORIL?; ARARENDA?; IPUEIRAS?; CATUNDA?; MONSENHOR TABOSA?; HIDROLANDIA?; IPU?; PIRES FERREIRA?; RERIUTABA?; VARJOTA?',
  'FABIO CARNEIRO': 'CRATEUS; INDEPENDENCIA?; NOVO ORIENTE?; PORANGA?; IPAPORANGA?',
};
function inspetoresManut() {
  const L = (TAB && TAB.inspetores) || [], temColuna = L.some(x => String(x.MANUTENCAO_MUNICIPIOS || '').trim());
  return L.map(x => ({ x, lista: String((temColuna ? x.MANUTENCAO_MUNICIPIOS : MANUT_PADRAO[norm(x.CHAVE_PLANILHA_SGD)]) || '').split(/[;,\n]/).map(m => ({ m: norm(m.replace('?', '')), certo: !m.includes('?') })).filter(m => m.m) }))
    .filter(x => x.lista.length);
}
const fichaInsp = x => ({ chave: x.CHAVE_PLANILHA_SGD, nome: x.NOME || x.CHAVE_PLANILHA_SGD, email: x.EMAIL || '' });
const mesmaPessoa = (x, nome) => { const t = PALAVRAS(nome), w = new Set(PALAVRAS([x.NOME, x.NOME_NO_SGD, x.CHAVE_PLANILHA_SGD].join(' '))); return t.filter(k => w.has(k)).length >= 2; };
function inspetorManut(municipio, nomeSGD) {
  const M = inspetoresManut(), m = norm(municipio);
  for (const certo of [true, false]) {
    if (!certo && nomeSGD) { const s = M.find(i => mesmaPessoa(i.x, nomeSGD)); if (s) return Object.assign(fichaInsp(s.x), { certo: false }); }   // sem município confirmado, vale quem o SGD traz
    const i = M.find(i => i.lista.some(l => l.m === m && l.certo === certo));
    if (i) return Object.assign(fichaInsp(i.x), { certo });
  }
  return { chave: '', nome: '', email: '', certo: false };
}
const ehManut = i => !!i && !!i.email && inspetoresManut().some(x => norm(x.x.EMAIL) === norm(i.email));
// regra do Maurício (15/12/2026): manutenção (CECO 8410) vai para o inspetor de manutenção do município;
// obra nunca vai para eles, e obra de Quixeramobim é do Wilderlandson (Gugu)
function inspetorCN(p, nomeSGD) {
  if (cecoDe(p) === '8410') { const { chave, nome, email } = inspetorManut(p.municipio, nomeSGD); return { chave, nome, email }; }
  const i = inspetorDe(p.plan && p.plan.INSPETOR, nomeSGD);
  if (cecoDe(p) !== '8411' || (i.email && !ehManut(i))) return i;
  if (norm(p.municipio) === 'QUIXERAMOBIM' || /^(GUGU|WILDERLAN)$/.test(norm(i.chave))) return inspetorDe('WILDERLAN', '');
  return ehManut(i) ? { chave: '', nome: '', email: '' } : i;
}
// precisa conferir o inspetor antes de gerar?
const inspetorIncerto = p => !p.inspetor.email || cecoDe(p) === '?' || (cecoDe(p) === '8410' && !inspetorManut(p.municipio, '').certo);
// Fortaleza: inspetor = responsável pela validação que aparece no SGD (procura por palavras do nome)
const PALAVRAS = s => norm(s).replace(/[;,.\/]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !['DOS', 'DAS', 'DES'].includes(w));
function inspetorFOR(nomeSGD, chavePlan) {
  const L = (TAB && TAB.inspetores) || [];
  const casa = q => {
    const t = PALAVRAS(q); if (!t.length) return null;
    const precisa = Math.min(2, t.length); let melhor = null, mn = 0;
    for (const x of L) { const w = new Set(PALAVRAS([x.NOME, x.NOME_NO_SGD, x.CHAVE_PLANILHA_SGD].join(' '))); const n = t.filter(k => w.has(k)).length; if (n >= precisa && n > mn) { mn = n; melhor = x; } }
    return melhor;
  };
  // vale o inspetor da Planilha SGD; o nome do SGD só entra se a planilha estiver sem inspetor
  const kp = norm(chavePlan);
  if (kp) {
    const x = L.find(r => norm(r.CHAVE_PLANILHA_SGD) === kp);
    return x ? { chave: x.CHAVE_PLANILHA_SGD, nome: x.NOME || x.CHAVE_PLANILHA_SGD, email: x.EMAIL || '' } : { chave: kp, nome: String(chavePlan).trim(), email: '' };
  }
  const i = casa(nomeSGD);
  if (i) return { chave: i.CHAVE_PLANILHA_SGD, nome: i.NOME || i.CHAVE_PLANILHA_SGD, email: i.EMAIL || '' };
  const nome = nomeSGD || chavePlan || '';
  const leg = String(nome).includes(';') ? nome.split(';').map(x => x.trim()).reverse().join(' ') : nome;      // "SOBRENOMES ; NOME" → "NOME SOBRENOMES"
  return { chave: norm(nome), nome: leg, email: '' };
}
function montarDoSGD(lido, plan) {
  const p = atual, ok = (v, onde) => { if (!v) p.conferir[onde] = true; return v || ''; };
  p.plan = plan || null; p.lido = lido;
  p.tipo = tipoDe(lido, plan);
  p.sgd = lido.sgd || (plan && plan['Nº SGD']) || '';
  p.ot = (lido.obs && lido.obs.ot) || (plan && plan.OT) || '';
  p.os = (lido.obs && lido.obs.os) || (plan && plan.OS) || '';
  if (plan && plan.OT && lido.obs && lido.obs.ot && plan.OT !== lido.obs.ot) p.conferir.ot = true;
  p.municipio = (plan && plan['MUNICÍPIO']) || (lido.obs && lido.obs.municipio) || '';
  p.endereco = (lido.obs && lido.obs.endereco) || (plan && plan.LOCALIDADE) || '';
  p.dataIni = lido.ini ? lido.ini.data : (plan && plan.DATA) || ''; p.horaIni = lido.ini ? lido.ini.hora : (plan && plan['HORA INÍCIO PROGRAMADA']) || '';
  p.dataFim = lido.fim ? lido.fim.data : p.dataIni; p.horaFim = lido.fim ? lido.fim.hora : (plan && plan['HORA FIM PROGRAMADA']) || '';
  p.dataValid = p.dataIni;
  p.servico = ok(lido.servico, 'servico'); p.conferir.servico = true;
  // SGDs em conjunto: confere com a planilha (mesma OT e data)
  let conj = lido.conjunto || '';
  if (conj && plan && plan.CONJUNTO && plan.CONJUNTO.length > 1) conj = 'SGDs EM CONJUNTO: ' + plan.CONJUNTO.join(' E ') + '.';
  p.conjunto = conj;
  const linhasLocal = [].concat(lido.instalacao || []);
  if (/^DESL/.test(p.tipo) && (lido.elementos || []).length) linhasLocal.push(...lido.elementos.map(e => 'ELEMENTO DE CORTE: ' + e));
  else if (/^DESL/.test(p.tipo) && plan && plan['ELEMENTO DE CORTE'] && plan['ELEMENTO DE CORTE'] !== '0') linhasLocal.push('ELEMENTO DE CORTE: ' + plan['ELEMENTO DE CORTE']);
  linhasLocal.push('ENDEREÇO: ' + p.endereco, 'MUNICÍPIO: ' + p.municipio);
  p.local = linhasLocal.join('\n'); p.conferir.local = true;
  const ps = lido.pessoal || {};
  if (ehFOR(p)) return montarFOR(p, lido, plan, ps, ok);
  p.encarregado = ok(ps.enc1 || ps.resp, 'encarregado');
  p.encSuplente = [ps.enc2, ps.suplente].find(x => x && x !== p.encarregado) || '';
  p.supervisor = ehLV(p.tipo) ? C('SUPERVISOR_LV') : C('SUPERVISOR_LM');
  p.supSuplente = C('SUPLENTE_SUPERVISOR') || '';
  const h = hospitalDe(p.municipio); p.hospital = { nome: h.nome, endereco: h.endereco }; if (!h.salvo) p.conferir.hospital = true;
  const ins = inspetorCN(p, lido.inspetorSGD); p.inspetor = ins; if (inspetorIncerto(p)) p.conferir.inspetor = true;
  p.descricao = descricaoPadrao(p); p.descricaoManual = false;
  p.interferente = false; p.apoio = 'NÃO SE APLICA';
}

function montarFOR(p, lido, plan, ps, ok) {
  const alim = (plan && plan.ALIMENTADOR) || (lido.obs && lido.obs.alim) || '';
  const inst = String((lido.instalacao || [])[0] || (plan && plan['ELEMENTO DE CORTE'] && plan['ELEMENTO DE CORTE'] !== '0' ? plan['ELEMENTO DE CORTE'] : '')).replace(/^EM\s+/i, '').trim();
  const cm = /\(?\s*(\d{6})\s*[,;]\s*(\d{7})\s*\)?/.exec(lido.servico || '');      // 1ª coordenada citada no serviço
  p.local = (p.tipo === 'TET_MT' || !inst ? '' : 'Instalação solicitada: ' + inst + '/ ') + 'Alimentador: ' + alim + '/ Coordenadas: ' + (cm ? cm[1] + ',' + cm[2] : '') +
    '\n' + [p.endereco, p.municipio].filter(Boolean).join(' - ');
  p.encarregado = ok(ps.resp || ps.enc1, 'encarregado');      // Fortaleza: encarregado = responsável pela intervenção/desligamento do SGD
  const outros = [ps.suplente, ps.enc1, ps.enc2, ps.enc3].filter(x => x && x !== p.encarregado);      // técnico de segurança não entra
  p.encSuplente = [...new Set(outros)].join('\n'); p.supSuplente = p.encSuplente;
  p.supervisor = '';
  const h = hospitalDe(p.municipio); p.hospital = { nome: h.nome, endereco: h.endereco }; if (!h.salvo) p.conferir.hospital = true;
  const ins = inspetorFOR(lido.inspetorSGD, plan && plan.INSPETOR); p.inspetor = ins; if (!ins.email) p.conferir.inspetor = true;
  p.preApr = p.os || '';
  p.descricao = descricaoPadrao(p); p.descricaoManual = false;
  p.interferente = false; p.apoio = APOIO_FOR;
}

// ================================================================= REVISÃO
function renderRevisao() {
  mostrar('revisao');
  const p = atual, t = $('#telaRevisao'); t.innerHTML = '';
  const cf = k => p.conferir[k] ? ' conferir' : '';
  const inp = (k, extra) => el('input', Object.assign({ type: 'text', value: p[k] || '', oninput: e => { p[k] = e.target.value.toUpperCase(); if (k === 'servico' && !p.descricaoManual) atualizarDescricao(); } }, extra || {}));
  const area = (k, linhas) => el('textarea', { rows: linhas || 3, oninput: e => { p[k] = e.target.value.toUpperCase(); if (k === 'descricao') p.descricaoManual = true; if (k === 'servico' && !p.descricaoManual) atualizarDescricao(); } }, p[k] || '');
  const dataInp = (k) => el('input', { type: 'date', value: brParaISO(p[k]), onchange: e => { p[k] = isoParaBR(e.target.value); if (k === 'dataIni' && p.modo === 'ot') {} } });
  const horaInp = k => el('input', { type: 'time', value: p[k] || '', onchange: e => p[k] = e.target.value });
  const descr = area('descricao', 5);
  function atualizarDescricao() { p.descricao = descricaoPadrao(p); descr.value = p.descricao; }
  const tipos = [['DESL_MT', 'DESL MT (LM)'], ['DESL_BT', 'DESL BT (LM)'], ['TET_BT', 'TET BT (LM)'], ['TET_MT', 'TET MT (Linha Viva)'], ['OT', 'OT (sem intervenção)']]
    .concat(ehFOR(p) ? [] : [['ESC', 'Escavação (locação e escavação)']]);
  const selTipo = el('select', { onchange: e => { p.tipo = e.target.value; if (!ehFOR(p)) p.supervisor = ehLV(p.tipo) ? C('SUPERVISOR_LV') : C('SUPERVISOR_LM'); if (!p.descricaoManual) p.descricao = descricaoPadrao(p); renderRevisao(); } },
    tipos.map(([v, n]) => el('option', { value: v, selected: v === p.tipo }, n)));
  const lv = ehLV(p.tipo);
  const avisos = [];
  if (!p.croqui) avisos.push('Sem croqui: a página 2 do PI vai sair com o quadro em branco.');
  if (!p.hospital.nome) avisos.push('Hospital de referência não cadastrado para ' + (p.municipio || 'este município') + ': preencha abaixo (fica salvo para as próximas).');
  if (!p.inspetor.email) avisos.push('E-mail do inspetor não cadastrado: preencha na seção E-mail.');
  if (!ehFOR(p)) {
    const ceco = cecoDe(p), sgdDiz = (p.lido && p.lido.inspetorSGD) || '', mu = p.municipio || 'este município', mi = inspetorManut(p.municipio, '');
    if (ceco === '?') avisos.push('Obra da aba de manutenção, mas a OS não mostra o CECO: se for CECO 8410, o inspetor é o da manutenção' + (mi.nome ? ' (' + mu + ': ' + mi.nome + ')' : '') + '; se for 8411, é o inspetor de obras. Confira na seção E-mail.');
    if (ceco === '8410' && !mi.certo) avisos.push(p.inspetor.nome ? 'Manutenção (CECO 8410) em ' + mu + ': o inspetor sugerido é ' + p.inspetor.nome + ', mas este município ainda não foi confirmado. Confira.'
      : 'Manutenção (CECO 8410): não há inspetor de manutenção definido para ' + mu + '. Preencha na seção E-mail.');
    if (ceco === '8410' && sgdDiz && p.inspetor.nome && !mesmaPessoa(inspetorCadastrado(p.inspetor.chave) || { NOME: p.inspetor.nome }, sgdDiz)) avisos.push('O SGD traz outro responsável: ' + sgdDiz + '. Confira o inspetor.');
    if (ceco === '8411' && ehManut(p.inspetor)) avisos.push('Esta obra não é da manutenção (CECO 8410) e está indo para ' + p.inspetor.nome + ', que é da manutenção. Confira o inspetor.');
  }
  if (p.modo === 'sgd' && !p.plan) avisos.push('O SGD ' + (p.sgd || '') + ' não foi encontrado na Planilha SGD: confira OT, OS e município.');

  const form = el('div', {},
    avisos.length ? el('div', { class: 'aviso' }, el('b', {}, 'Atenção: '), avisos.map(a => el('div', {}, '• ' + a))) : null,
    el('div', { class: 'aviso', style: 'background:#eef4fb;border-color:#b9cfe6' }, 'Campos em amarelo vieram da leitura automática do SGD: confira com a imagem ao lado antes de gerar.'),
    el('div', { class: 'card' }, el('h2', {}, 'Identificação'), el('div', { class: 'corpo' },
      el('div', { class: 'dois' }, campo('Tipo do PI', selTipo), campo('Nº do SGD', inp('sgd'), p.modo === 'sgd' ? ['ocr', 'SGD'] : null)),
      el('div', { class: 'dois' }, campo('OT', inp('ot'), p.plan ? ['plan', 'planilha'] : null, cf('ot')), campo('OS', inp('os'))),
      el('div', { class: 'dois' }, campo('Data de validação (PI)', dataInp('dataValid')), campo('Município', inp('municipio'))),
      ehFOR(p) ? campo('Identificação PRÉ-APR (normalmente a OS)', inp('preApr')) : null,
      p.numero && !ehFOR(p) ? el('p', { class: 'mini' }, 'Este PI já tem número: ' + p.numero + ' (ao gerar de novo, o PDF é substituído como correção).') : null)),
    el('div', { class: 'card' }, el('h2', {}, 'Atividade'), el('div', { class: 'corpo' },
      campo('Serviço (vai na descrição e na linha "SERVIÇO" do plano de execução)', area('servico', 4), ['ocr', 'conferir'], ' conferir'),
      p.modo === 'sgd' ? campo('SGDs em conjunto', inp('conjunto', { oninput: e => { p.conjunto = e.target.value.toUpperCase(); if (!p.descricaoManual) atualizarDescricao(); } })) : null,
      campo('Descrição da atividade (página 1)', descr, null),
      el('button', { class: 'secundario', onclick: () => { p.descricaoManual = false; atualizarDescricao(); } }, 'Refazer descrição a partir do serviço'),
      campo('Local de execução (instalação / endereço / município)', area('local', 5), p.modo === 'sgd' ? ['ocr', 'conferir'] : null, cf('local')))),
    el('div', { class: 'card' }, el('h2', {}, 'Datas'), el('div', { class: 'corpo' },
      el('div', { class: 'dois' }, campo('Data início', dataInp('dataIni')), campo('Hora início', horaInp('horaIni'))),
      el('div', { class: 'dois' }, campo('Data término', dataInp('dataFim')), campo('Hora término', horaInp('horaFim'))))),
    el('div', { class: 'card' }, el('h2', {}, 'Responsáveis e equipes'), el('div', { class: 'corpo' },
      ehFOR(p) ? el('div', { class: 'dois' }, campo('Responsável pela intervenção (supervisor)', inp('supervisor')), campo('Suplentes do supervisor (um por linha)', area('supSuplente', 3))) :
        el('div', { class: 'dois' }, campo('Responsável pela intervenção (supervisor)', inp('supervisor'), ['cfg', lv ? 'LV' : 'LM']), campo('Suplente do supervisor', inp('supSuplente'))),
      editorEquipes(p, cf('encarregado')),
      el('p', { class: 'mini' }, 'Elaborador que assina: ' + elaborador(p).nome + (elaborador(p).matricula ? ' (matrícula ' + elaborador(p).matricula + ')' : '')))),
    el('div', { class: 'card' }, el('h2', {}, 'Emergência'), el('div', { class: 'corpo' + cf('hospital') },
      campo('Hospital de referência', el('input', { type: 'text', value: p.hospital.nome, oninput: e => { p.hospital.nome = e.target.value.toUpperCase(); p.hospitalAlterado = true; } })),
      campo('Endereço do hospital', el('input', { type: 'text', style: 'text-transform:none', value: p.hospital.endereco, oninput: e => { p.hospital.endereco = e.target.value; p.hospitalAlterado = true; } })),
      el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!p.salvarHospital || !hospitalDe(p.municipio).salvo, onchange: e => p.salvarHospital = e.target.checked }), 'Salvar como padrão para ' + (p.municipio || 'este município')))),
    el('div', { class: 'card' }, el('h2', {}, 'E-mail de validação'), el('div', { class: 'corpo' + cf('inspetor') },
      el('div', { class: 'dois' }, campo(ehFOR(p) ? 'Validador (responsável pela validação no SGD)' : 'Inspetor Enel', el('input', { type: 'text', value: p.inspetor.nome, oninput: e => p.inspetor.nome = e.target.value })),
        campo('E-mail do inspetor', el('input', { type: 'text', style: 'text-transform:none', value: p.inspetor.email, oninput: e => { p.inspetor.email = e.target.value.trim(); p.inspetorAlterado = true; } }))),
      el('p', { class: 'mini' }, 'Trocar o inspetor aqui vale só para este PI. O cadastro fica na planilha Controle PI, aba INSPETORES.'))),
    cardCroqui(renderRevisao, p.modo === 'ot'));

  const lado = el('div', { class: 'lado' });
  if (p.sgdImgs && p.sgdImgs.length) { lado.append(el('h3', { class: 'secao-titulo' }, 'SGD ' + (p.sgd || '') + ' (para conferir)')); p.sgdImgs.forEach(s => lado.append(el('a', { href: s, target: '_blank' }, el('img', { src: s })))); }
  t.append(el('div', { class: 'revisao' }, form, lado));
  t.append(el('footer', { class: 'credito' }, 'DESENVOLVIDO PELO SUPERVISOR MAURICIO CASTRO'));
  t.append(el('div', { class: 'acoes-fixas' }, el('button', { class: 'primario', onclick: gerar },
    ehFOR(p) ? (p.numero ? 'Gerar PI de novo (correção)' : 'Gerar PI') : p.numero ? 'Gerar PI ' + p.numero + ' (correção)' : 'Gerar PI e numerar')));
}

// equipes do PI: uma linha por equipe (encarregado), com botão para acrescentar e tirar.
// Vale na montagem e na correção. Os nomes vão um por linha no campo "Encarregado de Trabalhos" do PI.
function editorEquipes(p, classeExtra) {
  const linhas = k => String(p[k] || '').split('\n').map(x => x.trim()).filter(Boolean);
  const lst = linhas('encarregado');
  if (!lst.length) lst.push('');
  const catalogo = ehFOR(p) ? [] : p.tipo === 'ESC' ? equipesEscavacao() :
    ((TAB && TAB.equipes) || []).filter(e => e.ENCARREGADO && e.TIPO !== 'ESC' && (e.TIPO === 'LV') === ehLV(p.tipo));
  const pessoas = [...new Set([].concat(catalogo.map(e => e.ENCARREGADO), (TAB && TAB.pessoas) || []))];
  const box = el('div', { class: 'campo' + (classeExtra || '') });
  const supl = el('textarea', { rows: 3, oninput: e => p.encSuplente = e.target.value.toUpperCase() }, p.encSuplente || '');
  const gravar = () => { p.encarregado = lst.map(x => x.trim().toUpperCase()).filter(Boolean).join('\n'); };
  const lista = el('div', {});
  const desenhar = () => {
    lista.innerHTML = '';
    lst.forEach((nome, i) => {
      const entrada = el('input', { type: 'text', list: 'pessoasEq', value: nome, placeholder: 'SOBRENOMES ; NOME do encarregado',
        oninput: e => { lst[i] = e.target.value.toUpperCase(); gravar(); } });
      lista.append(el('div', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:6px' },
        el('b', { style: 'min-width:70px;font-size:13px' }, 'Equipe ' + (i + 1)), el('div', { style: 'flex:1' }, entrada),
        el('button', { class: 'secundario perigo', title: 'Tirar esta equipe', style: 'padding:8px 12px',
          onclick: () => { lst.splice(i, 1); if (!lst.length) lst.push(''); gravar(); desenhar(); } }, '✕')));
    });
  };
  const juntarSuplente = nome => {
    if (!nome) return;
    const s = linhas('encSuplente'); if (!s.includes(nome)) { s.push(nome); p.encSuplente = s.join('\n'); supl.value = p.encSuplente; }
  };
  const adicionar = (nome, suplente) => {
    nome = String(nome || '').toUpperCase();
    if (nome && lst.includes(nome)) return toast('Essa equipe já está no PI');
    const vazio = lst.indexOf(''); if (vazio >= 0 && nome) lst[vazio] = nome; else lst.push(nome);
    juntarSuplente(String(suplente || '').toUpperCase()); gravar(); desenhar();
    if (!nome) { const ins = lista.querySelectorAll('input'); ins[ins.length - 1].focus(); }
  };
  desenhar();
  box.append(el('label', {}, 'Equipes (encarregados de trabalhos)', p.modo === 'sgd' ? el('span', { class: 'etiqueta ocr' }, 'SGD') : null),
    lista,
    el('button', { class: 'secundario', onclick: () => adicionar('') }, '＋ Adicionar equipe'),
    catalogo.length ? el('div', { style: 'margin-top:10px' }, el('div', { class: 'mini', style: 'margin-bottom:6px' }, 'Toque para acrescentar uma equipe cadastrada:'),
      el('div', { class: 'chips' }, catalogo.map(e => el('button', { onclick: () => adicionar(e.ENCARREGADO, e.SUPLENTE) }, e.EQUIPE)))) : null,
    el('datalist', { id: 'pessoasEq' }, pessoas.map(n => el('option', { value: n }))),
    el('div', { style: 'margin-top:12px' }, campo('Suplentes do encarregado (um por linha)', supl)));
  return box;
}

// ================================================================= PI DE OT
// equipes do PI para escavação: as da aba EQUIPES com TIPO = ESC (se houver); senão, estas
const EQUIPES_ESC = [
  { EQUIPE: 'PROENERGY (ALEX)', ENCARREGADO: 'ALEX INACIO DE SOUSA', SUPLENTE: '', TIPO: 'ESC' },
  { EQUIPE: 'KLC GUTEMBERG', ENCARREGADO: 'GUTEMBERG FARIAS BARBOSA DA SILVA (KLC)', SUPLENTE: '', TIPO: 'ESC' },
  { EQUIPE: 'KLC GERSON', ENCARREGADO: 'ANTONIO GERSON CHAVES LUCAS (KLC)', SUPLENTE: '', TIPO: 'ESC' }];
function equipesEscavacao() {
  const l = ((TAB && TAB.equipes) || []).filter(e => e.TIPO === 'ESC' && e.ENCARREGADO);
  return l.length ? l : EQUIPES_ESC;
}
async function abrirOT(base, tipoNovo) {
  const esc = base ? base.tipo === 'ESC' : tipoNovo === 'ESC';
  atual = base || { modo: 'ot', uid: Date.now(), conferir: {}, tipo: esc ? 'ESC' : 'OT', equipes: [], contrato: CONTRATO, encarregado: '', dataIni: hojeBR(), dataFim: somaDias(hojeBR(), 15), horaIni: '08:00', horaFim: '17:00',
    servico: esc ? 'LOCAÇÃO E ESCAVAÇÃO PARA IMPLANTAÇÃO DE POSTES' : 'ESCAVAÇÃO, IMPLANTAÇÃO DE POSTES, LANÇAMENTO DE CONDUTORES' };
  mostrar('entrada');
  const p = atual, t = $('#telaEntrada'); t.innerHTML = '';
  let tab; try { tab = await tabelas(); } catch (e) { tab = { equipes: [] }; }
  const equipes = ehFOR(p) ? [] : esc ? equipesEscavacao() : (tab.equipes || []).filter(e => e.TIPO !== 'LV' && e.TIPO !== 'ESC');
  const st = el('div', { class: 'mini' }, p.obraInfo ? '✔ ' + p.obraInfo : '');
  const buscar = async () => {
    const ot = (p.ot || '').replace(/\D/g, ''); if (!ot) return;
    st.textContent = 'Buscando a obra ' + ot + '…';
    try {
      const r = await chamar('obra', { ot });
      if (r.linha) { p.os = r.linha.OS || p.os || ''; p.municipio = r.linha['MUNICÍPIO'] || ''; p.endereco = r.linha.LOCALIDADE || ''; p.plan = r.linha;
        p.obraInfo = `OS ${p.os} · ${p.endereco} · ${p.municipio} (Planilha SGD, aba ${r.linha.ABA})`; }
      else { p.obraInfo = 'Obra não encontrada na Planilha SGD: preencha OS, endereço e município na próxima tela.'; }
      st.textContent = (r.linha ? '✔ ' : '⚠ ') + p.obraInfo;
    } catch (e) { st.textContent = '✖ ' + e.message; }
  };
  t.append(el('div', { class: 'card' }, el('h2', {}, esc ? 'PI para escavação (locação e escavação, rede desenergizada)' : 'PI de OT (sem intervenção elétrica)'), el('div', { class: 'corpo' },
    esc ? el('p', { class: 'mini' }, 'Plano de execução só com os riscos da locação e escavação (sinalização, posicionamento, interferências no solo, cava protegida). Assina o Paulo Roberto. As equipes podem ser trocadas aqui e na próxima tela.') : null,
    campo('Número da obra (OT)', el('input', { type: 'text', inputmode: 'numeric', value: p.ot || '', oninput: e => p.ot = e.target.value.trim(), onchange: buscar })), st,
    el('div', { class: 'dois' }, campo('Início', el('input', { type: 'date', value: brParaISO(p.dataIni), onchange: e => { p.dataIni = isoParaBR(e.target.value); } })),
      campo('Término', el('input', { type: 'date', value: brParaISO(p.dataFim), onchange: e => p.dataFim = isoParaBR(e.target.value) }))),
    ehFOR(p) ? campo('Encarregados das equipes (um por linha, ex.: VAGNER LIMA RODRIGUES ; FRANCISCO)',
      el('textarea', { rows: 4, list: 'pessoasPI', oninput: e => p.encarregado = e.target.value.toUpperCase() }, p.encarregado || '')) : el('div', { class: 'rotulo' }, esc ? 'Equipes de escavação' : 'Equipes'),
    ehFOR(p) ? null : el('div', { class: 'chips' }, equipes.map(eq => {
      const b = el('button', { class: p.equipes.includes(eq.EQUIPE) ? 'on' : '', onclick: () => {
        const i = p.equipes.indexOf(eq.EQUIPE); if (i >= 0) p.equipes.splice(i, 1); else p.equipes.push(eq.EQUIPE); b.classList.toggle('on'); } }, eq.EQUIPE + (eq.ENCARREGADO ? '' : ' (sem nome cadastrado)'));
      return b;
    })),
    campo('Serviço', el('textarea', { rows: 2, oninput: e => p.servico = e.target.value.toUpperCase() }, p.servico)))));
  if (ehFOR(p)) t.append(el('datalist', { id: 'pessoasPI' }, ((tab && tab.pessoas) || []).map(n => el('option', { value: n }))));
  t.append(cardCroqui(() => abrirOT(atual), true));
  t.append(el('div', { class: 'acoes-fixas' }, el('button', { class: 'primario', onclick: async () => {
    if (!p.ot) return toast('Informe a OT');
    if (ehFOR(p) ? !String(p.encarregado || '').trim() : !p.equipes.length) return toast(ehFOR(p) ? 'Informe pelo menos um encarregado' : 'Escolha pelo menos uma equipe');
    if (!p.obraInfo) await buscar();
    if (ehFOR(p)) {
      p.encarregado = String(p.encarregado).split('\n').map(x => x.trim()).filter(Boolean).join('\n'); p.encSuplente = p.encSuplente || '';
      p.supervisor = p.supervisor || ''; p.supSuplente = p.supSuplente || ''; p.preApr = p.preApr || p.os || ''; p.apoio = APOIO_FOR;
      p.local = 'Alimentador: ' + ((p.plan && p.plan.ALIMENTADOR) || '') + '/ Coordenadas: \n' + [p.endereco, p.municipio].filter(Boolean).join(' - ');
    } else {
      const eqs = equipes.filter(e => p.equipes.includes(e.EQUIPE));
      p.encarregado = eqs.map(e => e.ENCARREGADO || e.EQUIPE).join('\n'); p.encSuplente = '';
      p.supervisor = C('SUPERVISOR_LM'); p.supSuplente = C('SUPLENTE_SUPERVISOR') || '';
      p.local = (p.endereco || '') + '\n' + (p.municipio || '');
    }
    p.dataValid = p.dataIni;
    const h = hospitalDe(p.municipio); p.hospital = p.hospital && p.hospital.nome ? p.hospital : { nome: h.nome, endereco: h.endereco };
    if (!p.inspetor || p.inspetorOT !== p.ot) p.inspetor = ehFOR(p) ? inspetorFOR('', p.plan && p.plan.INSPETOR) : inspetorCN(p, '');      // trocou a obra = busca o inspetor de novo
    p.inspetorOT = p.ot; p.conferir.inspetor = !ehFOR(p) && inspetorIncerto(p);
    p.descricao = descricaoPadrao(p);
    renderRevisao();
  } }, 'Montar o PI →')));
  t.append(el('footer', { class: 'credito' }, 'DESENVOLVIDO PELO SUPERVISOR MAURICIO CASTRO'));
  if (p.ot && !p.obraInfo) buscar();
}

// ================================================================= GERAR
function faltando(p) {
  const f = [];
  if (!p.ot) f.push('OT'); if (!p.os && !ehFOR(p)) f.push('OS'); if (p.tipo !== 'OT' && p.tipo !== 'ESC' && !p.sgd) f.push('Nº do SGD');
  if (!p.servico) f.push('serviço'); if (!p.dataIni) f.push('data de início'); if (!p.encarregado) f.push('encarregado');
  if (!p.hospital || !p.hospital.nome) f.push('hospital de referência');
  return f;
}
function dadosPDF(p, numero, agora) {
  const dt = `${agora.getFullYear()}.${pad(agora.getMonth() + 1)}.${pad(agora.getDate())} ${pad(agora.getHours())}:${pad(agora.getMinutes())}:${pad(agora.getSeconds())} -03'00'`;
  if (ehFOR(p)) return {
    regional: 'FOR', tipo: p.tipo, numero: '', nivel: p.tipo === 'DESL_BT' || p.tipo === 'TET_BT' ? 'BT' : 'MT',
    ot: p.ot, os: p.os, dataValid: p.dataValid || p.dataIni, sgd: p.tipo === 'OT' ? '' : p.sgd,
    descricao: p.descricao, preApr: p.preApr != null ? p.preApr : (p.os || ''), local: p.local,
    interferente: false, dataIni: p.dataIni, horaIni: p.horaIni, dataFim: p.dataFim, horaFim: p.horaFim, apoio: p.apoio || APOIO_FOR,
    hospital: p.hospital, supervisor: p.supervisor, supSuplente: p.supSuplente, encarregado: p.encarregado, encSuplente: p.encSuplente,
    servico: p.servico, croqui: p.croqui ? { bytes: deB64(p.croqui.b64), tipo: p.croqui.tipo } : null,
    assinatura: Object.assign(elaborador(p), { data: dt, imagem: ehLV(p.tipo) ? 'CLEILTON' : 'VAGNER' }),
  };
  return {
    tipo: p.tipo, numero, nivel: p.tipo === 'DESL_BT' || p.tipo === 'TET_BT' ? 'BT' : 'MT',
    ot: p.ot, os: p.os, dataValid: p.dataValid || p.dataIni, sgd: p.tipo === 'ESC' ? '' : p.sgd,
    descricao: p.descricao, preApr: p.tipo === 'OT' || p.tipo === 'ESC' ? 'OT ' + p.ot : p.ot, local: p.local,
    interferente: false, dataIni: traco(p.dataIni), horaIni: p.horaIni, dataFim: traco(p.dataFim), horaFim: p.horaFim, apoio: p.apoio || 'NÃO SE APLICA',
    hospital: p.hospital, supervisor: p.supervisor, supSuplente: p.supSuplente, encarregado: p.encarregado, encSuplente: p.encSuplente,
    servico: p.servico, croqui: p.croqui ? { bytes: deB64(p.croqui.b64), tipo: p.croqui.tipo } : null,
    assinatura: { nome: elaborador(p).nome, data: dt },
  };
}
function nomeArquivo(numero, p) {
  if (ehFOR(p)) {
    const [d, m, a] = String(p.dataIni || hojeBR()).split('/');
    return p.tipo === 'OT' ? `PI OT ${p.ot} - ${d}-${m}.pdf` : `PI ${p.ot} ${p.tipo.replace('_', ' ')}_${d}${m}${a}.pdf`;
  }
  return `PI 8411 PROE ${numero} ${p.ot}.pdf`;
}
async function gerar() {
  const p = atual, f = faltando(p);
  if (f.length) return abrirModal(el('div', {}, el('h3', {}, 'Falta preencher'), el('p', {}, f.join(', ')), el('div', { class: 'bts' }, el('button', { class: 'primario', onclick: fecharModal }, 'OK'))));
  const bt = document.querySelector('#telaRevisao .acoes-fixas button'); bt.disabled = true; const txt0 = bt.textContent;
  try {
    const info = { tipo: p.tipo.replace('_', ' '), ot: p.ot, os: p.os, sgd: p.sgd, data: p.dataIni, municipio: p.municipio, inspetor: p.inspetor.nome, elaborador: elaborador(p).nome };
    if (!p.numero) { bt.textContent = ehFOR(p) ? 'Registrando…' : 'Reservando número…'; const rs = await chamar('reservar', { info, contrato: p.contrato || 'CN' }); p.numero = rs.numero; if (rs.reaproveitado) toast('Usando o número ' + rs.numero + ', que estava livre (PI apagado).', 4500); }
    bt.textContent = 'Gerando PDF…';
    const bytes = await PIPDF.gerar(PDFLib, fontkit, await assetsPara(p), dadosPDF(p, p.numero, new Date()));
    const nome = nomeArquivo(p.numero, p);
    const agoraGer = new Date();
    let docx = null;
    if (ehFOR(p)) { bt.textContent = 'Gerando o Word…'; docx = await docxDoPI(p, agoraGer); }
    await DB.set('pdf', p.numero, { nome, bytes, ot: p.ot, data: p.dataIni, inspetor: p.inspetor, quando: Date.now(), docx, nomeDocx: docx ? nomeDocx(p) : '' });
    bt.textContent = 'Salvando no Drive…';
    const dados = Object.assign({}, p); delete dados.croqui; delete dados.sgdImgs; delete dados.sgdBytes; delete dados.lido;
    let link = '';
    try {
      const r = await chamar('salvar', { numero: p.numero, nome, pdf: b64(bytes), croqui: p.croqui ? p.croqui.b64 : '', croquiTipo: p.croqui ? p.croqui.tipo : '', info, dados });
      link = r.url;
    } catch (e) { toast('PDF gerado, mas não consegui salvar no Drive: ' + e.message, 6000); }
    // aprende: hospital, inspetor, nomes
    if (p.hospital.nome && (p.salvarHospital || !hospitalDe(p.municipio).salvo || p.hospitalAlterado) && p.municipio)
      chamar('hospital', { municipio: p.municipio, hospital: p.hospital.nome, endereco: p.hospital.endereco }).then(() => tabelas(true)).catch(() => {});
    // só cadastra inspetor que ainda não tem e-mail: a troca feita em um PI nunca muda o cadastro (isso mandou obras do Gugu para o Wagner)
    if (p.inspetor.email && p.inspetor.chave && !(inspetorCadastrado(p.inspetor.chave) || {}).EMAIL)
      chamar('inspetor', { chave: p.inspetor.chave, nome: p.inspetor.nome, email: p.inspetor.email, nomeSGD: p.lido && p.lido.inspetorSGD }).then(() => tabelas(true)).catch(() => {});
    chamar('pessoas', { nomes: [].concat(String(p.encarregado || '').split('\n'), String(p.encSuplente || '').split('\n')) }).catch(() => {});
    renderPronto(p, nome, bytes, link, docx);
  } catch (e) { toast('Erro: ' + e.message, 6000); console.error(e); }
  finally { bt.disabled = false; bt.textContent = txt0; }
}
function baixar(nome, bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = el('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function renderPronto(p, nome, bytes, link, docx) {
  mostrar('pronto');
  const t = $('#telaPronto'); t.innerHTML = '';
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  t.append(el('div', { class: 'card' }, el('h2', {}, ehFOR(p) ? 'PI da OT ' + p.ot + ' gerado' : 'PI ' + p.numero + ' gerado'), el('div', { class: 'corpo' },
    el('p', {}, el('b', {}, nome)), link ? el('p', { class: 'mini' }, '✔ Salvo no Drive e registrado na planilha Controle PI.') : el('p', { class: 'aviso' }, 'Não foi salvo no Drive (sem conexão). Baixe o PDF.'),
    el('div', { class: 'dois' }, el('button', { class: 'primario', onclick: () => window.open(url, '_blank') }, 'Ver PDF'), el('button', { class: 'secundario', onclick: () => baixar(nome, bytes) }, 'Baixar PDF')),
    docx ? el('div', { style: 'margin-top:10px' }, el('button', { class: 'secundario', style: 'width:100%', onclick: () => baixarBlob(nomeDocx(p), new Blob([docx], { type: MIME_DOCX })) }, '⬇ Baixar o Word (.docx) – é o arquivo que vai para validação')) : null,
    el('div', { class: 'dois', style: 'margin-top:10px' }, el('button', { class: 'secundario', onclick: () => renderRevisao() }, 'Corrigir este PI'),
      el('button', { class: 'secundario', onclick: () => renderEmail(p.dataIni) }, '✉ E-mail de validação')),
    el('div', { class: 'dois', style: 'margin-top:10px' }, el('button', { class: 'primario', onclick: () => novoSGD() }, '+ Próximo PI (SGD)'), el('button', { class: 'primario escuro', onclick: () => abrirOT(null, p.tipo === 'ESC' ? 'ESC' : 'OT') }, p.tipo === 'ESC' ? '+ PI para escavação' : '+ PI de OT')))));
  t.append(el('iframe', { src: url, style: 'width:100%;height:70vh;border:1px solid var(--borda);border-radius:8px;background:#fff' }));
}
function apagarPI(numero) {
  if (/^FOR-/.test(String(numero))) return confirmar('Apagar este PI? O PDF vai para a lixeira do Drive. Não apague PI que já foi enviado ou validado.', async () => {
    try { await chamar('apagar', { numero }); await DB.del('pdf', numero).catch(() => {}); if (atual && atual.numero === numero) atual = null; toast('PI apagado.'); irLista(); }
    catch (e) { toast('Não consegui apagar: ' + e.message, 6000); }
  });
  confirmar('Apagar o PI ' + numero + '? O PDF vai para a lixeira do Drive e o número ' + numero + ' fica livre: o próximo PI gerado vai usar esse número. Não apague PI que já foi enviado ou validado pela Enel.', async () => {
    try {
      await chamar('apagar', { numero });
      await DB.del('pdf', numero).catch(() => {});
      if (atual && atual.numero === numero) atual = null;
      toast('PI ' + numero + ' apagado. O número ' + numero + ' será usado no próximo PI.', 4500);
      irLista();
    } catch (e) {
      toast(/desconhecida/.test(e.message) ? 'O servidor ainda não tem a opção de apagar: atualize o código do Apps Script.' : 'Não consegui apagar: ' + e.message, 6000);
    }
  });
}
async function corrigir(numero) {
  try {
    toast('Abrindo PI ' + numero + '…');
    const r = await chamar('abrir', { numero });
    if (!r.dados) return toast('Esse PI não tem dados salvos para correção.');
    atual = Object.assign(r.dados, { numero: r.numero, conferir: {} });
    if (r.croqui) atual.croqui = { b64: r.croqui, tipo: r.croquiTipo };
    await tabelas();
    // PI de obra salvo com inspetor da manutenção por engano: volta para o inspetor da obra
    if (!ehFOR(atual) && cecoDe(atual) === '8411' && ehManut(atual.inspetor)) {
      atual.inspetor = inspetorCN(atual, ''); atual.conferir.inspetor = true;
      toast((atual.inspetor.nome ? 'Inspetor trocado para ' + atual.inspetor.nome : 'Preencha o inspetor') + ': esta obra não é da manutenção (CECO 8410).', 6000);
    }
    renderRevisao();
  } catch (e) { toast(e.message, 5000); }
}

// ================================================================= E-MAIL DE VALIDAÇÃO
// PDF de um PI: usa a cópia deste aparelho; se não tiver, remonta a partir dos dados salvos na planilha
function dataDoTexto(t) { const m = String(t || '').match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/); return m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5]) : new Date(); }
async function pdfDoPI(i) {
  const loc = await DB.get('pdf', i.numero);
  if (loc && loc.bytes) return loc;
  const r = await chamar('abrir', { numero: i.numero });
  if (!r.dados) throw new Error('PI ' + i.numero + ' sem dados salvos');
  const p = Object.assign(r.dados, { numero: r.numero });
  if (r.croqui) p.croqui = { b64: r.croqui, tipo: r.croquiTipo };
  await tabelas();
  const bytes = await PIPDF.gerar(PDFLib, fontkit, await assetsPara(p), dadosPDF(p, r.numero, dataDoTexto(i.gerado)));
  const item = { nome: i.arquivo || nomeArquivo(r.numero, p), bytes, ot: p.ot, data: p.dataIni, quando: Date.now() };
  await DB.set('pdf', i.numero, item);
  return item;
}
// e-mail do inspetor de um PI: o gravado no próprio PI; senão, o do cadastro
async function emailDoPI(i) {
  const loc = await DB.get('pdf', i.numero).catch(() => null);
  if (loc && loc.inspetor && loc.inspetor.email && loc.inspetor.nome === i.inspetor) return loc.inspetor.email;
  const cad = inspetorDe(i.inspetor, '').email || ((TAB.inspetores || []).find(x => norm(x.NOME) === norm(i.inspetor)) || {}).EMAIL || '';
  if (cad || !i.inspetor) return cad;
  try { const r = await chamar('abrir', { numero: i.numero }); return (r.dados && r.dados.inspetor && r.dados.inspetor.email) || ''; } catch (e) { return ''; }
}
async function docxDoItem(i) {
  const loc = await DB.get('pdf', i.numero);
  if (loc && loc.docx) return { nome: loc.nomeDocx, bytes: loc.docx, tipo: MIME_DOCX };
  const r = await chamar('abrir', { numero: i.numero });
  if (!r.dados) throw new Error('PI da OT ' + i.ot + ' sem dados salvos');
  const p = Object.assign(r.dados, { numero: r.numero });
  if (r.croqui) p.croqui = { b64: r.croqui, tipo: r.croquiTipo };
  await tabelas();
  const bytes = await docxDoPI(p, dataDoTexto(i.gerado));
  await DB.set('pdf', i.numero, Object.assign(loc || {}, { docx: bytes, nomeDocx: nomeDocx(p) }));
  return { nome: nomeDocx(p), bytes, tipo: MIME_DOCX };
}
// e-mail pronto (.eml) com os PDFs anexados: o Outlook abre como rascunho novo (X-Unsent)
function b64Linhas(bytes) { return b64(bytes).replace(/.{76}/g, '$&\r\n'); }
const cabUTF8 = s => '=?UTF-8?B?' + btoa(unescape(encodeURIComponent(s))) + '?=';
const nomeAnexo = n => /^[\x20-\x7e]*$/.test(n) ? n : cabUTF8(n);
function montarEML({ para, cc, assunto, html, anexos }) {
  const fr = '----=_PI_' + Date.now().toString(36);
  const L = [];
  L.push('X-Unsent: 1', 'MIME-Version: 1.0', 'To: ' + para, 'Cc: ' + cc, 'Subject: ' + cabUTF8(assunto),
    'Content-Type: multipart/mixed; boundary="' + fr + '"', '', 'This is a multi-part message in MIME format.', '');
  L.push('--' + fr, 'Content-Type: text/html; charset="utf-8"', 'Content-Transfer-Encoding: base64', '',
    b64Linhas(new TextEncoder().encode(html)), '');
  for (const a of anexos) {
    L.push('--' + fr, 'Content-Type: ' + (a.tipo || 'application/pdf') + '; name="' + nomeAnexo(a.nome) + '"', 'Content-Transfer-Encoding: base64',
      'Content-Disposition: attachment; filename="' + nomeAnexo(a.nome) + '"', '', b64Linhas(a.bytes), '');
  }
  L.push('--' + fr + '--', '');
  return L.join('\r\n');
}
function baixarBlob(nome, blob) {
  const url = URL.createObjectURL(blob), a = el('a', { href: url, download: nome });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function renderEmail(dataSel) {
  mostrar('email');
  const t = $('#telaEmail'); t.innerHTML = '';
  t.append(el('div', { class: 'vazio' }, 'Carregando…'));
  let itens = [];
  try { itens = (await chamar('lista', { limite: 200 })).itens.filter(i => i.status !== 'RESERVADO'); } catch (e) { t.innerHTML = ''; t.append(el('div', { class: 'aviso' }, e.message)); return; }
  await tabelas().catch(() => {});
  const datas = [...new Set(itens.map(i => i.data).filter(Boolean))].sort((a, b) => brParaISO(b).localeCompare(brParaISO(a)));
  dataSel = dataSel || datas.find(d => brParaISO(d) >= brParaISO(hojeBR())) || datas[0];
  t.innerHTML = '';
  t.append(el('div', { class: 'card' }, el('h2', {}, 'E-mail de validação'), el('div', { class: 'corpo' },
    campo('Data de execução dos PIs', el('select', { onchange: e => renderEmail(e.target.value) }, datas.map(d => el('option', { value: d, selected: d === dataSel }, d)))),
    el('p', { class: 'ajuda' }, 'Um e-mail por inspetor. Toque em "E-mail pronto com os PDFs": baixa um arquivo de e-mail; abra esse arquivo (clique duas vezes) que o Outlook mostra o e-mail já com destinatário, cópias, assunto e os PDFs anexados. É só conferir e Enviar.'))));
  const doDia = itens.filter(i => i.data === dataSel);
  if (CONTRATO === 'FOR') return emailFortaleza(t, dataSel, doDia);
  const porNum = new Map(); doDia.forEach(i => { if (!porNum.has(i.numero)) porNum.set(i.numero, i); });
  const grupos = {};
  for (const i of porNum.values()) {
    const email = await emailDoPI(i);
    const k = email || i.inspetor || 'SEM INSPETOR';          // mesmo e-mail = um e-mail só
    (grupos[k] = grupos[k] || { email, nomes: new Set(), lst: [] }).lst.push(i); grupos[k].nomes.add(i.inspetor || '');
  }
  const [d, m] = (dataSel || '').split('/');
  const forE = CONTRATO === 'FOR';
  for (const g of Object.values(grupos)) {
    const lst = forE ? g.lst.sort((a, b) => String(a.ot).localeCompare(String(b.ot))) : g.lst.sort((a, b) => a.numero - b.numero), email = g.email;
    const ots = [...new Set(lst.map(i => i.ot))];
    const assunto = forE ? `PI ${ots.join('/ ')} - ${dataSel}` : `VALIDAR PI ${d}/${m}`;
    const corpo = forE ? 'Bom dia! Segue PI\'s para assinatura e devolução.' : 'Prezado, segue PI\'S para validação.';
    const cc = forE ? [C('EMAIL_CC_FOR')].concat(lst.some(i => /TET MT/.test(i.tipo)) ? [C('EMAIL_CC_LV_FOR')] : []).filter(Boolean).join('; ') : C('EMAIL_CC');
    const st = el('div', { class: 'mini' });
    const pegarPDFs = async () => {
      const out = [];
      for (const i of lst) { st.textContent = 'Preparando PI ' + i.numero + '…'; out.push(await pdfDoPI(i)); }
      st.textContent = ''; return out;
    };
    const bts = el('div', { class: 'bts' },
      el('button', { class: 'primario', onclick: async e => {
        const b = e.currentTarget; b.disabled = true;
        try {
          const pdfs = await pegarPDFs();
          const eml = montarEML({ para: email, cc: cc.replace(/\s*;\s*/g, '; '), assunto,
            html: '<p>' + corpo + '</p>', anexos: pdfs.map(x => ({ nome: x.nome, bytes: x.bytes })) });
          baixarBlob(`${forE ? 'PI ' + ots.join(' ') + ' ' + d + '-' + m : 'VALIDAR PI ' + d + '-' + m} ${[...g.nomes].join(' ')}.eml`.replace(/[^\w .\-À-ú]/g, ''), new Blob([eml], { type: 'message/rfc822' }));
          st.textContent = '✔ E-mail baixado: abra o arquivo .eml (ele aparece nos downloads) para abrir no Outlook com os anexos.';
        } catch (x) { st.textContent = '✖ ' + x.message; } finally { b.disabled = false; }
      } }, '✉ E-mail pronto com os PDFs'),
      el('button', { class: 'secundario', onclick: async () => {
        try { for (const x of await pegarPDFs()) { baixar(x.nome, x.bytes); await espera(400); } } catch (x) { st.textContent = '✖ ' + x.message; }
      } }, lst.length > 1 ? '⬇ Só os ' + lst.length + ' PDFs' : '⬇ Só o PDF'));
    if (navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(1)], 'a.pdf', { type: 'application/pdf' })] }))
      bts.append(el('button', { class: 'secundario', onclick: async () => {
        try {
          const pdfs = await pegarPDFs();
          await navigator.share({ title: assunto, text: corpo, files: pdfs.map(x => new File([x.bytes], x.nome, { type: 'application/pdf' })) });
        } catch (x) { if (x.name !== 'AbortError') st.textContent = '✖ ' + x.message; }
      } }, '↗ Compartilhar (celular)'));
    t.append(el('div', { class: 'grupo-email' }, el('h4', {}, [...g.nomes].join(' / ') + (email ? ' · ' + email : ' · (sem e-mail cadastrado)')),
      el('div', { class: 'mini' }, 'Assunto: ' + assunto + ' · Cc: ' + cc),
      el('ul', {}, lst.map(i => el('li', {}, i.arquivo || ('PI ' + (forE ? 'OT ' + i.ot : i.numero)), ' · ', i.tipo, ' · ', i.municipio))),
      bts, st,
      el('a', { class: 'mini', href: `mailto:${email}?cc=${encodeURIComponent(cc.replace(/\s/g, ''))}&subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}` }, 'abrir e-mail sem anexos (webmail)')));
  }
  if (!Object.keys(grupos).length) t.append(el('div', { class: 'vazio' }, 'Nenhum PI para essa data.'));
}

// Fortaleza: um e-mail só por dia, com todos os PIs (em Word) e os inspetores daquele dia em cópia
async function emailFortaleza(t, dataSel, doDia) {
  t.querySelector('.ajuda').textContent = 'Um e-mail só com todos os PIs do dia, em Word (.docx), para a validação; os inspetores que têm PI nesse dia vão em cópia. Toque em "E-mail pronto com os arquivos Word": baixa um arquivo de e-mail; abra esse arquivo que o Outlook mostra o e-mail já com destinatário, cópias, assunto e os anexos. É só conferir e Enviar.';
  const porNum = new Map(); doDia.forEach(i => { if (!porNum.has(i.numero)) porNum.set(i.numero, i); });
  const lst = [...porNum.values()].sort((a, b) => String(a.ot).localeCompare(String(b.ot)));
  if (!lst.length) return t.append(el('div', { class: 'vazio' }, 'Nenhum PI para essa data.'));
  const inspetores = new Map(), semEmail = new Set();
  for (const i of lst) {
    const email = await emailDoPI(i);
    if (email) inspetores.set(email.toLowerCase(), i.inspetor); else if (i.inspetor) semEmail.add(i.inspetor);
  }
  const para = C('EMAIL_PARA_FOR');
  const cc = [...inspetores.keys()].concat(String(C('EMAIL_CC_FOR') || '').split(/\s*;\s*/), lst.some(i => /TET MT/.test(i.tipo)) ? [C('EMAIL_CC_LV_FOR')] : [])
    .filter(Boolean).filter((v, k, a) => a.indexOf(v) === k).join('; ');
  const ots = [...new Set(lst.map(i => i.ot))];
  const assunto = `PI ${ots.join('/ ')} - ${dataSel}`, corpo = 'Bom dia! Segue PI\'s para assinatura e devolução.';
  const [d, m] = dataSel.split('/');
  const st = el('div', { class: 'mini' });
  const pegar = async () => { const out = []; for (const i of lst) { st.textContent = 'Preparando o Word da OT ' + i.ot + '…'; out.push(await docxDoItem(i)); } st.textContent = ''; return out; };
  const bts = el('div', { class: 'bts' },
    el('button', { class: 'primario', onclick: async e => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const arqs = await pegar();
        const eml = montarEML({ para, cc, assunto, html: '<p>' + corpo + '</p>', anexos: arqs });
        baixarBlob(`PI ${ots.join(' ')} ${d}-${m}.eml`.replace(/[^\w .\-À-ú]/g, ''), new Blob([eml], { type: 'message/rfc822' }));
        st.textContent = '✔ E-mail baixado: abra o arquivo .eml (ele aparece nos downloads) para abrir no Outlook com os anexos.';
      } catch (x) { st.textContent = '✖ ' + x.message; } finally { b.disabled = false; }
    } }, '✉ E-mail pronto com os arquivos Word'),
    el('button', { class: 'secundario', onclick: async () => {
      try { for (const x of await pegar()) { baixarBlob(x.nome, new Blob([x.bytes], { type: MIME_DOCX })); await espera(400); } } catch (x) { st.textContent = '✖ ' + x.message; }
    } }, lst.length > 1 ? '⬇ Só os ' + lst.length + ' arquivos Word' : '⬇ Só o arquivo Word'));
  if (navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(1)], 'a.docx', { type: MIME_DOCX })] }))
    bts.append(el('button', { class: 'secundario', onclick: async () => {
      try { const arqs = await pegar(); await navigator.share({ title: assunto, text: corpo, files: arqs.map(x => new File([x.bytes], x.nome, { type: MIME_DOCX })) }); }
      catch (x) { if (x.name !== 'AbortError') st.textContent = '✖ ' + x.message; }
    } }, '↗ Compartilhar (celular)'));
  t.append(el('div', { class: 'grupo-email' }, el('h4', {}, 'Para: ' + para),
    el('div', { class: 'mini' }, 'Assunto: ' + assunto), el('div', { class: 'mini' }, 'Cc: ' + cc),
    semEmail.size ? el('div', { class: 'aviso' }, 'Inspetor sem e-mail cadastrado: ' + [...semEmail].join(', ') + ' (fica fora da cópia).') : null,
    el('ul', {}, lst.map(i => el('li', {}, (i.arquivo || '').replace(/\.pdf$/i, '.docx') || ('PI OT ' + i.ot), ' · ', i.tipo, ' · ', i.municipio, ' · ', i.inspetor || ''))),
    bts, st,
    el('a', { class: 'mini', href: `mailto:${para}?cc=${encodeURIComponent(cc.replace(/\s/g, ''))}&subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}` }, 'abrir e-mail sem anexos (webmail)')));
}

// ================================================================= CONFIGURAÇÕES
async function renderConfig() {
  mostrar('config');
  const t = $('#telaConfig'); t.innerHTML = '';
  const ses = (await cfg.get('sessao')) || {};
  const url = (await cfg.get('servidorPI')) || SERVIDOR_PI_PADRAO;
  const inp = el('input', { type: 'text', style: 'text-transform:none', value: url, placeholder: 'https://script.google.com/macros/s/…/exec' });
  const st = el('p', { class: 'ajuda' });
  t.append(el('div', { class: 'card' }, el('h2', {}, 'Este computador'), el('div', { class: 'corpo' },
    el('div', { class: 'usuario' }, el('div', {}, el('b', {}, ses.nome || '—'), el('div', { class: 'mini' }, 'Usuário: ' + (ses.usuario || ''))),
      el('button', { class: 'secundario', onclick: async () => { await cfg.del('sessao'); mostrarLogin(''); } }, 'Sair')),
    campo('Endereço do servidor do PI (App da Web da planilha Controle PI)', inp),
    el('button', { class: 'primario', onclick: async () => {
      const v = inp.value.trim(); if (v) await cfg.set('servidorPI', v); else await cfg.del('servidorPI');
      st.textContent = 'Testando…';
      try { await chamar('ping'); await tabelas(true); st.textContent = '✔ Conectado.'; } catch (e) { st.textContent = '✖ ' + e.message; }
    } }, 'Salvar e testar'), st,
    el('p', { class: 'mini' }, 'Contratos liberados: ' + ((TAB && TAB.contratos) || ['CN']).map(c => NOME_CTR[c]).join(', ') + ' · usando agora: ' + NOME_CTR[CONTRATO]),
    el('p', { class: 'mini' }, 'Versão ' + VERSAO + ' · aparelho ' + await aparelho()))));
  t.append(el('footer', { class: 'credito' }, 'DESENVOLVIDO PELO SUPERVISOR MAURICIO CASTRO'));
}

// ================================================================= início
(async () => {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
    // versão nova chegou: recarrega sozinho fora da tela de edição do PI
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha && (tela === 'lista' || tela === 'login')) location.reload(); });
  }
  const ses = await cfg.get('sessao');
  if (!ses) return mostrarLogin('');
  irLista();
})();
