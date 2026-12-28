// Testes automáticos dos apps (rodam no GitHub Actions a cada publicação e podem rodar no computador).
// Abrem cada app num Chrome sem tela, com os servidores de login SIMULADOS (nenhuma chamada real ao Google),
// e conferem que as telas aparecem sem erro. O Localiza é testado com uma base de teste criptografada com uma
// chave de teste (a chave real nunca fica no GitHub).
//
// Uso: node testes/smoke.js            (precisa do pacote playwright com o Chromium)
//      LOCALIZA_REAL=<acesso_painel.json> node testes/smoke.js   -> testa o Localiza com a base real (só no computador)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), zlib = require('zlib');

const RAIZ = path.resolve(__dirname, '..');
const API_LOCALIZA = /script\.google\.com\/macros\/s\/AKfycbzGxae/;
const API_PAINEIS = /script\.google\.com\/macros\/s\/AKfycbyUhbs/;
const API_APPS = /script\.google\.com\/macros\/s\/AKfycbz1u2/;
let falhas = 0;
const ok = (cond, txt) => { console.log((cond ? '  ok   ' : '  FALHA ') + txt); if (!cond) falhas++; };

// ---------------------------------------------------------------- site temporário
function copia(de, para) {
  for (const n of fs.readdirSync(de)) {
    if (n === '.git' || n === 'node_modules') continue;
    const a = path.join(de, n), b = path.join(para, n);
    if (fs.statSync(a).isDirectory()) { fs.mkdirSync(b, { recursive: true }); copia(a, b); } else fs.copyFileSync(a, b);
  }
}
const cifra = (chave, bruto) => {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', chave, iv);
  const ct = Buffer.concat([c.update(zlib.gzipSync(bruto)), c.final()]);
  return Buffer.concat([iv, ct, c.getAuthTag()]);
};
function baseDeTeste(dir) {
  const chave = crypto.randomBytes(32);
  const dados = { tab: ['', 'ALIM01', 'Religador', 'SUB'], gerado: '01/12/2026 08:00', base: 'teste', kmz: [],
    obras: [['1234567', -3.73, -38.52, 'FORTALEZA', 'Obra de teste']],
    equip: [['EQ0001', -3.731, -38.521, 1, 2, 0, '', 2, '', 3, '', '10', '']] };
  // linhas.bin mínimo: 1 nome de alimentador e 1 trecho de 2 pontos
  const nome = Buffer.from('ALIM01'), cab = Buffer.alloc(4); cab.writeUInt32LE(1);
  const tr = Buffer.alloc(16); tr.writeUInt16LE(0, 0); tr.writeUInt16LE(2, 2); tr.writeInt32LE(-38520000, 4); tr.writeInt32LE(-3730000, 8);
  tr.writeInt16LE(100, 12); tr.writeInt16LE(100, 14);
  fs.writeFileSync(path.join(dir, 'localiza', 'dados.enc'), cifra(chave, Buffer.from(JSON.stringify(dados))));
  fs.writeFileSync(path.join(dir, 'localiza', 'linhas.enc'), cifra(chave, Buffer.concat([cab, Buffer.from([nome.length]), nome, tr])));
  return { chave: chave.toString('base64'), obras: 1 };
}
function chaveReal(acessoJson) {
  const k = Buffer.from(JSON.parse(fs.readFileSync(acessoJson, 'utf8')).chave, 'base64');
  return crypto.createHmac('sha256', k).update('localiza-dados').digest('base64');
}
function servidor(dir) {
  const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
    '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf', '.wasm': 'application/wasm' };
  const s = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]).replace(/^\/painel-obras/, '');
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => s.listen(0, '127.0.0.1', () => r(s)));
}

// ---------------------------------------------------------------- testes
async function nova(browser, base, rotas) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push(m.text()); });
  await page.route(/^https:\/\/(?!127\.0\.0\.1).*/, r => {      // nada sai para a internet de verdade
    for (const [re, f] of rotas || []) if (re.test(r.request().url())) return f(r);
    return r.fulfill({ status: 200, body: '' });
  });
  return { ctx, page, erros };
}
const json = (r, o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });

async function testaLocaliza(browser, base, chave, nObras) {
  console.log('Localiza Obras');
  const pedidos = [];
  const rotas = [
    [API_LOCALIZA, r => { const c = JSON.parse(r.request().postData() || '{}'); return json(r, c.acao === 'login' ? { ok: true, nome: 'Teste' } : { ok: true, nome: 'Teste' }); }],
    [API_PAINEIS, r => { const c = JSON.parse(r.request().postData() || '{}'); pedidos.push(c);
      return json(r, c.acao === 'chave_app' && c.app === 'localiza' && (c.senha === 'certa' || c.aparelho === 'AP-TESTE-12345') ? { ok: true, chave } : { ok: false, msg: 'negado' }); }],
  ];
  // 1) primeiro acesso: tela de login, entra, recebe a chave e abre a base
  let { ctx, page, erros } = await nova(browser, base, rotas);
  await page.goto(base + '/localiza/');
  await page.waitForSelector('#login', { state: 'visible' });
  ok(true, 'sem login: aparece a tela de login');
  await page.fill('#lgU', 'teste'); await page.fill('#lgS', 'certa');
  await page.click('#lgB');
  await page.waitForFunction(n => window.DADOS && window.DADOS.obras.length === n, nObras, { timeout: 60000 });
  ok(await page.isHidden('#login'), 'depois do login a base abre (' + nObras + ' obras)');
  ok(pedidos.some(p => p.acao === 'chave_app' && p.senha === 'certa'), 'pediu a chave com a senha do login');
  await page.click('nav button[data-a=mapa]');
  await page.waitForTimeout(3000);
  ok(await page.evaluate(() => new Set(['02-Vistoria', '03-Programado', '04-Em execução', ''].map(e => corObra([0, 0, 0, 0, 0, e]))).size === 4), 'obra com uma cor para cada estado');
  ok(erros.length === 0, 'mapa e linhas sem erro' + (erros.length ? ': ' + erros.join(' | ') : ''));
  // 2) abrir de novo (como offline): usa a chave guardada, sem pedir nada
  pedidos.length = 0;
  await page.reload();
  await page.waitForFunction(n => window.DADOS && window.DADOS.obras.length === n, nObras, { timeout: 60000 });
  ok(pedidos.length === 0, 'reabrir usa a chave guardada no aparelho (sem chamar o servidor)');
  await ctx.close();
  // 3) quem já estava logado antes da atualização: pega a chave pelo aparelho, sem digitar a senha
  ({ ctx, page, erros } = await nova(browser, base, rotas));
  await page.addInitScript(() => { if (!localStorage.getItem('sessao')) {
    localStorage.setItem('sessao', JSON.stringify({ u: 'teste', nome: 'Teste', ate: Date.now() + 864e5 }));
    localStorage.setItem('aparelho', JSON.stringify('AP-TESTE-12345')); } });
  await page.goto(base + '/localiza/');
  await page.waitForFunction(n => window.DADOS && window.DADOS.obras.length === n, nObras, { timeout: 60000 });
  ok(await page.isHidden('#login'), 'sessão antiga: base liberada pelo aparelho, sem pedir senha');
  ok(erros.length === 0, 'sem erros' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
  // 4) servidor nega: mostra aviso e não abre a base
  ({ ctx, page, erros } = await nova(browser, base, rotas));
  await page.addInitScript(() => { localStorage.setItem('sessao', JSON.stringify({ u: 'outro', nome: 'X', ate: Date.now() + 864e5 }));
    localStorage.setItem('aparelho', JSON.stringify('AP-DESCONHECIDO-1')); });
  await page.goto(base + '/localiza/');
  await page.waitForSelector('#lzBase', { state: 'visible' });
  await page.waitForFunction(() => /negado/.test(document.getElementById('lzMsg').textContent));
  ok(true, 'aparelho desconhecido: aviso na tela, base continua fechada');
  await ctx.close();
}

// PRÉ APR: entra, preenche o formulário e gera o PDF de verdade; confere o texto do PDF (python pypdf)
async function testaPreApr(browser, base) {
  console.log('PRÉ APR (gera o PDF)');
  const rotas = [[/script\.google\.com/, r => { const u = r.request().url(), d = r.request().postData() ||
      decodeURIComponent((u.match(/[?&]d=([^&]*)/) || [])[1] || '{}'); let c = {}; try { c = JSON.parse(d); } catch (e) {}
    const cb = (u.match(/[?&]cb=([^&]*)/) || [])[1];
    const o = c.acao === 'login' ? { ok: true, usuario: 'teste', nome: 'Teste', funcao: 'TESTE', sessao: 'S1', livre: true } : { ok: true, ids: [], lista: [] };
    return cb ? r.fulfill({ status: 200, contentType: 'text/javascript', body: cb + '(' + JSON.stringify(o) + ')' }) : json(r, o); }]];
  const { ctx, page, erros } = await nova(browser, base, rotas);
  await page.goto(base + '/pre-apr/');
  await page.waitForSelector('#telaLogin', { state: 'visible' });
  await page.fill('#loginUsuario', 'teste'); await page.fill('#loginSenha', 'x'); await page.click('#btnEntrar');
  await page.waitForSelector('#telaLista', { state: 'visible' });
  await page.click('#btnNova'); await page.waitForSelector('#telaForm', { state: 'visible' });
  ok(await page.$$eval('.indice button', b => b.length) > 5, 'formulário com índice das seções');
  ok(/Faltam \d+ obrigat/.test(await page.textContent('#btnFaltam')), 'contador de obrigatórios aparece');
  await page.evaluate(async () => {
    for (const o of obrigatorios(atual)) atual[o.k] = { projeto: '7654321', endereco: 'RUA DO TESTE 100', tipo_inst: 'MT' }[o.k] || true;
    await DB.cfgSet('ids', [99001]); renderForm();
  });
  ok(/ok/.test(await page.textContent('#btnFaltam')), 'contador mostra obrigatórios ok depois de preencher');
  // BT Energizada: alimentador obrigatório, sai no fim da Descrição da Atividade (o formulário Enel não tem o campo)
  ok(await page.isHidden('[data-req="alimentador"]'), 'sem BT Energizada o campo Alimentador não aparece');
  await page.click('.chips button:text-is("BT Energizada")');
  await page.waitForFunction(() => /Faltam 1 obrigat/.test(document.querySelector('#btnFaltam').textContent));
  ok(await page.isVisible('[data-req="alimentador"]'), 'BT Energizada marcada: pede o Alimentador');
  await page.fill('[data-req="alimentador"]', 'n/a');
  ok(await page.evaluate(() => obrigatorios(atual).some(o => o.k === 'alimentador')), 'Alimentador sem número não é aceito');
  await page.evaluate(() => { atual.descricao = 'TROCAR CRUZETA'; });
  // o Rodrigo pode ser validador (28/12/2026) e nunca o próprio responsável
  ok(await page.evaluate(() => { const v = r => { atual.resp_viab = r; const s = document.querySelector('[data-req="ass_aprov"]'); s._opcoes(); return [...s.options].some(o => o.value === 'RODRIGO CASTRO'); };
    return v('NATANAEL SANTIAGO') && !v('RODRIGO CASTRO') && v('NATANAEL SANTIAGO'); }), 'validador: Rodrigo na lista, menos quando ele é o responsável');
  await page.selectOption('[data-req="ass_aprov"]', 'RODRIGO CASTRO');
  await page.fill('[data-req="alimentador"]', 'cat01c6');
  await page.waitForFunction(() => /ok/.test(document.querySelector('#btnFaltam').textContent));
  // o PDF não baixa sozinho (desde a 1.5.0): só pelo botão "Baixar PDF" da tela de PDF pronto
  let baixouSozinho = false; const sentinela = () => { baixouSozinho = true; }; page.on('download', sentinela);
  await page.evaluate(() => acaoGerar(true));
  await page.waitForSelector('#modalConteudo button:has-text("Baixar PDF")', { timeout: 60000 });
  await page.waitForTimeout(800); page.off('download', sentinela);
  ok(!baixouSozinho, 'gerar o PDF não baixa nada sozinho');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#modalConteudo button:has-text("Baixar PDF")')]);
  const arq = path.join(os.tmpdir(), 'teste-preapr.pdf'); await dl.saveAs(arq);
  let txt = '';
  try { txt = require('child_process').execFileSync('python3', ['-c', 'import sys,pypdf;print("\\n".join(p.extract_text() or "" for p in pypdf.PdfReader(sys.argv[1]).pages))', arq]).toString(); }
  catch (e) { ok(false, 'ler o PDF (precisa do python pypdf): ' + e.message); }
  ok(/7654321/.test(txt) && /RUA DO TESTE 100/.test(txt) && /99001/.test(txt), 'PDF gerado com projeto, endereço e ID nos lugares (' + Math.round(fs.statSync(arq).size / 1024) + ' KB)');
  ok(/TROCAR CRUZETA\s+ALIMENTADOR: CAT01C6/.test(txt), 'alimentador sai depois da descrição');
  ok(erros.length === 0, 'sem erros' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// Sem internet: com o service worker ligado, abre o app, corta a internet e abre de novo
async function testaOffline(browser, base, url, seletor, nome, prepara) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage(); const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  await ctx.route(/^https:\/\/(?!127\.0\.0\.1).*/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false}' }));
  await page.goto(base + url);
  await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => new Promise(r => setTimeout(r, 1500))), new Promise(r => setTimeout(r, 20000))]));
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) { await page.reload(); await page.waitForTimeout(1000); }
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector(seletor, { state: 'visible', timeout: 30000 });
  if (prepara) await prepara(page);
  ok(erros.length === 0, nome + ': abre sem internet' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

async function testaTelaLogin(browser, base, url, seletor, nome, rotas) {
  const { ctx, page, erros } = await nova(browser, base, rotas);
  await page.goto(base + url);
  await page.waitForSelector(seletor, { state: 'visible', timeout: 30000 });
  await page.waitForTimeout(800);
  ok(erros.length === 0, nome + ': tela de entrada abre sem erro' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'painel-obras-'));
  copia(RAIZ, dir);
  let chave, nObras;
  if (process.env.LOCALIZA_REAL) { chave = chaveReal(process.env.LOCALIZA_REAL); nObras = null; }
  else ({ chave, obras: nObras } = baseDeTeste(dir));
  const srv = await servidor(dir), base = 'http://127.0.0.1:' + srv.address().port + '/painel-obras';
  const browser = await chromium.launch();
  try {
    if (nObras === null) {   // base real: descobre quantas obras tem abrindo o arquivo aqui
      const b = fs.readFileSync(path.join(dir, 'localiza', 'dados.enc')), k = Buffer.from(chave, 'base64');
      const d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(b.length - 16));
      nObras = JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]))).obras.length;
    }
    await testaLocaliza(browser, base, chave, nObras);
    await testaPreApr(browser, base);
    console.log('Sem internet');
    await testaOffline(browser, base, '/pre-apr/', '#telaLogin', 'PRÉ APR', async p => ok(await p.evaluate(() => !!window.PDFLib && !!window.fontkit), 'PRÉ APR: biblioteca de PDF disponível sem internet'));
    // (o App PI só liga o modo sem internet em https: o site publicado; aqui o teste roda em http local)
    await testaOffline(browser, base, '/localiza/', '#login', 'Localiza');
    console.log('Outros apps e painéis');
    const nega = [[/script\.google\.com/, r => json(r, { ok: false, msg: 'teste' })]];
    await testaTelaLogin(browser, base, '/pre-apr/', '#telaLogin', 'PRÉ APR', nega);
    await testaTelaLogin(browser, base, '/pi/', '#telaLogin', 'App PI', nega);
    await testaTelaLogin(browser, base, '/geral.html', '#pxForm', 'Painel geral', nega);
    await testaTelaLogin(browser, base, '/fechamento.html', '#pxForm', 'Painel de fechamento', nega);
  } catch (e) { ok(false, 'erro inesperado: ' + e.message); }
  await browser.close(); srv.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(falhas ? falhas + ' falha(s)' : 'Tudo certo');
  process.exit(falhas ? 1 : 0);
})();
