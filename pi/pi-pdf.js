/* Gerador do PDF do Plano de Intervenção (PI) – Proenergy / Enel CE
   Funciona no navegador (window.PIPDF) e no node (module.exports). */
(function (root) {
'use strict';

const NAVY = [0, 0.125, 0.376], AZUL_CLARO = [0.871, 0.918, 0.965], AMARELO = [1, 1, 0],
      VERDE = [0.773, 0.878, 0.702], LINK = [0.02, 0.39, 0.76];
const PORTRAIT = [595.32, 841.92], LANDSCAPE = [841.92, 595.32];

// ---------------------------------------------------------------- atividades por tipo
const CK = '(____) ', CK2 = '(____) / (____) ', CK3 = '(____)/(____)/(____) ';
const A = {
  despacho: ['DESPACHO DO TRABALHO, DOCUMENTO E ORIENTAÇÃO DO SERVIÇO'],
  conferencia: ['CONFERÊNCIA DOS DOCUMENTOS, PRE-APR, OT E SGD'],
  material: ['RECEBIMENTO E CONFERÊNCIA DO MATERIAL'],
  checklist: ['CHECK LIST DOS EPI, EPC, LAUDOS, FERRAMENTAS E EQUIPAMENTOS'],
  saida: ['TRÂNSITO - SAÍDA DA BASE', CK + 'CONDUTOR ESTÁ EM BOAS CONDIÇÕES FISICAS E PSICOLÓGICAS',
    CK + 'FOI VERIFICADO SE OS EQUIPAMENTOS ESTÃO AMARRADOS PARA O SEU DESLOCAMENTO',
    CK + 'VERIFICAR SE A CÂMERA ESTA POSICIONADA PARA REGISTRAR O DESLOCAMENTO',
    CK + 'VERIFICAR SE TODOS OS MEMBROS ESTÃO UTILIZANDO CINTOS DE SEGURANÇA'],
  estacionamento: ['TRÂNSITO - AUXÍLIO PARA ESTACIONAMENTO', CK + 'DETERMINAR APOIO DO PARCEIRO AMIGO NO ESTACIONAMENTO OU MANOBRA'],
  local: ['TRÂNSITO - NO LOCAL DA ATIVIDADE', CK + 'VEÍCULO ESTACIONADO DE FORMA ADEQUADA E COM FREIO DE MÃO ACIONADO',
    CK + 'CALÇOS POSICIONADOS NOS PNEUS', CK + 'POSICIONOU OS PNEUS PARA O ACOSTAMENTO',
    CK + 'AREA SINALIZADA E DIMENSIONADOS OS CONES CORRETAMENTE DE ACORDO COM A VELOCIDADE DA VIA',
    CK + 'DEFINIDAS AS ROTAS FUGAS E PONTO DE ENCONTRO', CK + 'UTILIZADO O SUPERCONE', CK + 'CEPOS DE POSICIONAMENTO DAS PATOLAS'],
  cameras: ['CÂMERAS - POSICIONAMENTO', CK + 'VERIFICADO QUE A CÂMERA ESTÁ POSICIONADA DE FORMA A FILMAR AS ATIVIDADES',
    CK + 'VERIFICADO QUE A CÂMERA ESTÁ FUNCIONANDO'],
  apr: ['REALIZAR APR E DISTRIBUIR AS ATIVIDADES'],
  escada: ['ESCADA', CK3 + 'SINALIZAÇÃO (ÁREA DE TRABALHO DEFINIDA)', CK3 + 'POSICIONAMENTO (SOLO, AMARRAÇÃO INFERIOR E SUPERIOR)',
    CK3 + 'INSTALAÇÃO DA LINHA DE VIDA (DESCENSOR, TRAVA QUEDAS)',
    CK3 + 'EPI (VERIFICAR SE COLABORADOR E PARCEIRO UTILIZAM TODOS DE FORMA CORRETA - CINTO E TALABARTE)',
    CK3 + 'TRAVA QUEDAS (FIXAÇÃO NA LINHA DE VIDA E UTILIZAÇÃO)'],
  espora: ['ESPORA', CK3 + 'SINALIZAÇÃO (ÁREA DE TRABALHO DEFINIDA)', CK3 + 'PONTO DE ANCORAGEM (ICC OU AGULHÃO)',
    CK3 + 'INSTALAÇÃO DA LINHA DE VIDA (DESCENSOR, TRAVA QUEDAS)',
    CK3 + 'EPI (VERIFICAR SE COLABORADOR E PARCEIRO UTILIZAM TODOS DE FORMA CORRETA - CINTO E TALABARTE)'],
  movCarga: ['MOVIMENTAÇÃO DE CARGA', CK + 'ÁREA DELIMITADA E ISOLADA PARA MOVIMENTAR A CARGA',
    CK + 'INSPECIONOU CINTAS COMPATÍVEIS COM O PESO DA CARGA A SER ELEVADA', CK + 'INSPECIONOU TRAVA DE SEGURANÇA DO GANCHO',
    CK + 'A EQUIPE ESTÁ CIENTE DA MOVIMENTAÇÃO DA CARGA E POSICIONADOS DE FORMA SEGURA (FORA DO RAIO DE ALCANCE DA CARGA)',
    CK + 'CABO GUIA DEVIDAMENTE POSICIONADO', CK + 'CAMINHÃO ESTABILIZADO', CK + 'CENTRO DE GRAVIDADE ESTABILIZADO'],
  cargaSusp: ['CARGA SUSPENSA', CK3 + 'SUB CANTEIRO ESTÁ ISOLADO.', CK3 + 'INSPECIONOU KIT DE ELEVAÇÃO (BALDE DE LONA E CORDAS).',
    CK3 + 'INSPECIONOU TRAVA DE SEGURANÇA DO MOSQUETÃO', CK3 + 'A EQUIPE ESTÁ CIENTE DA CARGA SUSPENSA.',
    CK + 'COLABORADORES POSICIONADOS DE FORMA SEGURA (FORA DO RAIO DE ALCANCE DA CARGA).'],
  desenergizado: ['ELÉTRICO - DESENERGIZADO', CK + 'VERIFICAR DOCUMENTAÇÃO DA REDE DESENERGIZADA', CK + 'RECOLHER (CARTÃO VIDA / HAR)',
    CK + 'VERIFICAR A DISPONIBILIDADE DO APP 5RO', CK + 'USO DOS EPIS ISOLANTE PARA INTERVENÇÃO (VISEIRA, BALACLAVA, LUVAS ISOLANTES etc.)',
    CK + "USO DOS EPC'S (VARA DE MANOBRA / DAC)", CK + 'APLICAÇÃO 5RO (DESLIGAR/IMPEDIR/CONSTATAR/ATERRAR/SINALIZAR)',
    CK + 'UTILIZAR SEGUNDO RECURSO (ATERRAR SKY DURANTE ABERTURA DE CHAVE)'],
  energizado: ['ELÉTRICO – ENERGIZADO', CK + 'VERIFICAR DOCUMENTAÇÃO DA REDE ENERGIZADA',
    CK + 'USO DOS EPIS ISOLANTE PARA INTERVENÇÃO (VISEIRA, BALACLAVA, LUVAS ISOLANTES, ETC)'],
  recolher: [CK + 'RECOLHER E GUARDAR MATERIAL'],
  camGuardar: ['CÂMERAS - GUARDAR', CK + 'VERIFICADO QUE A CÂMERA FOI RECOLHIDA DE FORMA ADEQUADA'],
  retorno: ['TRÂNSITO - RETORNO PARA A BASE', CK + 'CONDUTOR ESTÁ EM BOAS CONDIÇÕES FISICAS E PSICOLÓGICAS',
    CK + 'FOI VERIFICADO SE OS EQUIPAMENTOS ESTÃO AMARRADOS PARA O SEU DESLOCAMENTO', CK + 'VERIFICADA A RETIRADA DOS CALÇOS E CEPOS',
    CK + 'VERIFICAR SE A CÂMERA ESTA POSICIONADA PARA REGISTRAR O DESLOCAMENTO',
    CK + 'VERIFICAR SE TODOS OS MEMBROS ESTÃO UTILIZANDO CINTOS DE SEGURANÇA'],
  // PI para escavação (só locação e escavação, sem intervenção na rede)
  conferenciaEsc: ['CONFERÊNCIA DOS DOCUMENTOS, PRE-APR, OT E PROJETO DA OBRA'],
  checklistEsc: ['CHECK LIST DOS EPI, EPC, FERRAMENTAS E EQUIPAMENTOS DE ESCAVAÇÃO (PERFURATRIZ / CAVADEIRA)'],
  sinalizacaoEsc: ['SINALIZAÇÃO DA ÁREA DE TRABALHO', CK + 'ÁREA SINALIZADA E ISOLADA (CONES, FITA ZEBRADA) DE ACORDO COM A VELOCIDADE DA VIA',
    CK + 'PASSAGEM SEGURA PARA PEDESTRES E VEÍCULOS', CK + 'DEFINIDAS AS ROTAS DE FUGA E PONTO DE ENCONTRO'],
  locacao: ['LOCAÇÃO DOS POSTES', CK + 'LOCAÇÃO CONFERIDA COM O PROJETO (PIQUETE / MARCAÇÃO NO SOLO)',
    CK + 'VERIFICADAS INTERFERÊNCIAS NO SOLO (ÁGUA, ESGOTO, GÁS, TELEFONIA, CABOS SUBTERRÂNEOS)',
    CK + 'MANTIDA DISTÂNCIA SEGURA DA REDE ELÉTRICA EXISTENTE (SEM CONTATO COM A REDE)'],
  escavacao: ['ESCAVAÇÃO', CK + 'POSICIONAMENTO DA PERFURATRIZ / EQUIPAMENTO EM SOLO FIRME E ESTABILIZADO',
    CK + 'EQUIPAMENTO E LANÇA FORA DA PROJEÇÃO DA REDE ELÉTRICA',
    CK + 'COLABORADORES POSICIONADOS FORA DO RAIO DE ALCANCE DO EQUIPAMENTO',
    CK + 'EPI EM USO (CAPACETE, ÓCULOS, LUVAS, BOTINA E PROTETOR AURICULAR)',
    CK + 'ESCAVAÇÃO MANUAL COM CAVADEIRA / ALAVANCA EM POSTURA ADEQUADA',
    CK + 'CAVA SINALIZADA E PROTEGIDA (TAMPADA) PARA EVITAR QUEDA DE PESSOAS E ANIMAIS'],
  // Linha Viva
  cesto: ['CESTO AÉREO', CK2 + 'SINALIZAÇÃO (ÁREA DE TRABALHO DEFINIDA)', CK2 + 'POSICIONAMENTO DO VEÍCULO (PROXIMIDADE DA ESTRUTURA)',
    CK2 + 'ESTABILIZAÇÃO DO VEÍCULO (SOLO, CALÇO DE RODA, CALÇO DE PATOLA)',
    CK2 + 'POSICIONAMENTO DO CESTO AÉREO (PROXIMIDADE EM RELAÇÃO A ESTRUTURA)', CK2 + 'LINHA DE VIDA (KIT DE RESGATE INSTALADO)',
    CK2 + 'ACESSO AO CESTO AEREO (ESCADA/AUTO SEGURO)',
    CK2 + 'EPI (VERIFICAR SE COLABORADOR E PARCEIRO UTILIZAM TODOS DE FORMA CORRETA - CINTO E TALABARTE)'],
  movCargaLV: ['MOVIMENTAÇÃO DE CARGA', CK2 + 'ÁREA DELIMITADA E ISOLADA PARA MOVIMENTAR A CARGA',
    CK2 + 'INSPECIONOU CINTAS COMPATÍVEIS COM O PESO DA CARGA A SER ELEVADA', CK2 + 'INSPECIONOU TRAVA DE SEGURANÇA DO GANCHO',
    CK2 + 'A EQUIPE ESTÁ CIENTE DA MOVIMENTAÇÃO DA CARGA E POSICIONADOS DE FORMA SEGURA (FORA DO RAIO DE ALCANCE DA CARGA)',
    CK2 + 'CABO GUIA DEVIDAMENTE POSICIONADO', CK2 + 'CAMINHÃO ESTABILIZADO', CK2 + 'CENTRO DE GRAVIDADE ESTABILIZADO'],
  cargaSuspLV: ['CARGA SUSPENSA', CK2 + 'SUB CANTEIRO ESTÁ ISOLADO', CK2 + 'INSPECIONOU KIT DE ELEVAÇÃO (BALDE DE LONA E CORDAS).',
    CK2 + 'INSPECIONOU TRAVA DE SEGURANÇA DO MOSQUETÃO', CK2 + 'A EQUIPE ESTÁ CIENTE DA CARGA SUSPENSA',
    CK2 + 'COLABORADORES POSICIONADOS DE FORMA SEGURA (FORA DO RAIO DE ALCANCE DA CARGA)'],
  linhaViva: ['ELÉTRICO - LINHA VIVA', CK2 + 'VERIFICAÇÃO DA DOCUMENTAÇÃO DA REDE ENERGIZADA', CK2 + 'ATERRAR CAMINHÃO - TRADO 1,20M',
    CK2 + 'UTILIZAÇÃO DE EPI´S PARA REDE ENERGIZADA', CK2 + 'CONTATO COM CENTRO DE OPERAÇÕES',
    CK2 + 'REALIZADA ATIVIDADE EM ALTURA (REGISTRAR EM ATIVIDADE EM ALTURA)',
    CK2 + 'INSTALAR DETECTOR DE AUSÊNCIA DE TENSÃO (13,8KV) FASE LADO RUA',
    CK2 + 'REALIZADO IÇAMENTO DE MATERIAIS (REGISTRAR EM IÇAMENTO DE MATERIAIS)',
    CK2 + 'INSTALAR COBERTURAS ISOLANTES E PREGADORES NA REDE (Bolsa de serviços).',
    CK2 + 'INSTALAR DUPLA PROTEÇÃO, ISOLANTE NA REDE PRIMARIA'],
};

const DESENERG = 'REDE DESENERGIZADA', ENERG = 'REDE ENERGIZADA';
function atividades(d) {
  const S = ['SERVIÇO: ' + (d.servico || '').trim()];
  const L = (z, l) => ({ z, e: 'LM', l });
  if (d.tipo === 'TET_MT') {
    const V = (z, l) => ({ z, e: 'LV', l });
    return [V('N.A.', A.despacho), V('N.A.', A.conferencia), V('N.A.', A.material), V('N.A.', A.checklist), V('N.A.', A.saida),
      V('N.A.', A.estacionamento), V('N.A.', A.local), V('N.A.', A.apr), V('N.A.', A.cesto), V('N.A.', A.movCargaLV),
      V('N.A.', A.cargaSuspLV), V('EM TENSÃO', A.linhaViva), V('EM TENSÃO', S),
      V('EM TENSÃO', ['AO TÉRMINO DO SERVIÇO, ENTREGAR O BLOQUEIO AO CO']), V('N.A.', A.recolher), V('N.A.', A.retorno)];
  }
  if (d.tipo === 'ESC') {
    return [L('N/A', A.despacho), L('N/A', A.conferenciaEsc), L('N/A', A.checklistEsc), L('N/A', A.saida), L('N/A', A.estacionamento),
      L('N/A', A.sinalizacaoEsc), L('N/A', A.cameras), L('N/A', A.apr), L('N/A', A.locacao), L('N/A', A.escavacao), L('N/A', S),
      L('N/A', A.recolher), L('N/A', A.camGuardar), L('N/A', A.retorno)];
  }
  if (d.tipo === 'TET_BT') {
    return [L('N.A.', A.despacho), L('N.A.', A.conferencia), L('N.A.', A.material), L('N.A.', A.checklist), L('N.A.', A.saida),
      L('N.A.', A.estacionamento), L('N.A.', A.local), L('N.A.', A.cameras), L('N.A.', A.apr), L('N.A.', A.energizado),
      L('N.A.', A.escada.concat([''], A.espora)), L('N.A.', A.movCarga), L('N.A.', A.cargaSusp),
      L('N.A.', ['ENTRAR EM CONTATO COM CO PARA INICIAR TET (' + d.sgd + ')']), L(ENERG, S),
      L('N.A.', ['AO TÉRMINO DO SERVIÇO, ENTREGAR TET AO CO (' + d.sgd + ')']), L('N.A.', A.recolher),
      L('N.A.', A.camGuardar), L('N.A.', A.retorno)];
  }
  const base = [L('N/A', A.despacho), L('N/A', A.conferencia), L('N/A', A.material), L('N/A', A.checklist), L('N/A', A.saida),
    L('N/A', A.estacionamento), L('N/A', A.local), L('N/A', A.cameras), L('N/A', A.apr), L('N/A', A.escada), L('N/A', A.espora),
    L('N/A', A.movCarga), L('N/A', A.cargaSusp)];
  if (d.tipo === 'OT') {
    return base.concat([L('N/A', S), L('N/A', A.recolher), L('N/A', A.camGuardar), L('N/A', A.retorno)]);
  }
  // DESL_MT / DESL_BT
  return base.concat([L('N/A', A.desenergizado), L(DESENERG, ['SOLICITAR INTERVENÇÃO AO CO E INICIAR 5RO']),
    L(DESENERG, ['INÍCIO DAS ATIVIDADES']), L(DESENERG, S), L(DESENERG, ['AO TÉRMINO DO SERVIÇO, ENTREGAR A INTERVENÇÃO AO CO']),
    L('N/A', A.recolher), L('N/A', A.camGuardar), L('N/A', A.retorno)]);
}

// ---------------------------------------------------------------- texto
function winAnsiSafe(s) {
  return String(s == null ? '' : s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/\t/g, ' ').replace(/[^\n\x20-\x7E -ÿ–—•€´]/g, '');
}

async function gerar(PDFLib, fontkit, assets, d) {
  const { PDFDocument, rgb } = PDFLib;
  const C = a => rgb(a[0], a[1], a[2]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const F = {
    R: await doc.embedFont(assets.fonts.R, { subset: false }), B: await doc.embedFont(assets.fonts.B, { subset: false }),
    I: await doc.embedFont(assets.fonts.I, { subset: false }), BI: await doc.embedFont(assets.fonts.BI, { subset: false }),
    A: await doc.embedFont(assets.fonts.A, { subset: false }), AB: await doc.embedFont(assets.fonts.AB, { subset: false }),
  };
  const logo = await doc.embedJpg(assets.logoPI);
  const logoSig = assets.logoPng ? await doc.embedPng(assets.logoPng) : logo;
  let croqui = null;
  if (d.croqui && d.croqui.bytes) croqui = d.croqui.tipo === 'png' ? await doc.embedPng(d.croqui.bytes) : await doc.embedJpg(d.croqui.bytes);

  const nivel = d.nivel || (d.tipo === 'DESL_BT' || d.tipo === 'TET_BT' ? 'BT' : 'MT');
  const FOR = d.regional === 'FOR';
  const code = FOR ? `PI-CE-${nivel} – 8350 - PROE${d.numero ? ' - ' + d.numero : ''}` : `PI-CE-${nivel} - 8410 - PROE - ${d.numero}`;
  const notaTxt = FOR ? 'Projeto | Nota: ' + (d.ot || '') : 'Projeto | Nota: OT: ' + (d.ot || '');
  const headers = [];            // {page, land, dataVal}
  let page, W, H, y, land, X0, X1, BOTTOM;

  const tw = (t, f, s) => F[f].widthOfTextAtSize(winAnsiSafe(t), s);
  function text(t, x, yTop, f, s, color, opts) {   // yTop: topo da linha (coordenada de cima para baixo)
    t = winAnsiSafe(t); if (!t) return;
    const asc = s * 0.952;  // Calibri ascent
    page.drawText(t, { x, y: H - yTop - asc, size: s, font: F[f], color: color ? C(color) : rgb(0, 0, 0), ...(opts || {}) });
  }
  function hline(x1, x2, yy, w) { page.drawLine({ start: { x: x1, y: H - yy }, end: { x: x2, y: H - yy }, thickness: w || 0.5, color: rgb(0, 0, 0) }); }
  function vline(xx, y1, y2, w) { page.drawLine({ start: { x: xx, y: H - y1 }, end: { x: xx, y: H - y2 }, thickness: w || 0.5, color: rgb(0, 0, 0) }); }
  function fill(x, yTop, w, h, col) { page.drawRectangle({ x, y: H - yTop - h, width: w, height: h, color: C(col) }); }
  function caixa(x, yTop, s, marcado) {   // ☐ / ☒
    const b = s * 0.62, bx = x + 0.6, by = H - yTop - s * 0.88;
    page.drawRectangle({ x: bx, y: by, width: b, height: b, borderColor: rgb(0, 0, 0), borderWidth: 0.55 });
    if (marcado) {
      page.drawLine({ start: { x: bx + 1, y: by + 1 }, end: { x: bx + b - 1, y: by + b - 1 }, thickness: 0.6, color: rgb(0, 0, 0) });
      page.drawLine({ start: { x: bx + 1, y: by + b - 1 }, end: { x: bx + b - 1, y: by + 1 }, thickness: 0.6, color: rgb(0, 0, 0) });
    }
    return b + 2;
  }

  // ---------- runs: [{t, f, s, c, u, box, chk, br}] -> linhas
  function quebrar(runs, largura) {
    const linhas = []; let linha = [], lw = 0;
    const push = () => { linhas.push(linha); linha = []; lw = 0; };
    for (const r of runs) {
      if (r.br) { push(); continue; }
      if (r.box) { const w = r.s * 0.62 + 2; if (lw + w > largura && linha.length) push(); linha.push({ ...r, w }); lw += w; continue; }
      const partes = winAnsiSafe(r.t).split('\n');
      partes.forEach((parte, pi) => {
        if (pi > 0) push();
        const palavras = parte.split(/( +)/);
        for (const p of palavras) {
          if (!p) continue;
          const w = tw(p, r.f, r.s);
          if (/^ +$/.test(p)) { if (linha.length) { linha.push({ ...r, t: p, w }); lw += w; } continue; }
          if (lw + w > largura && linha.length) {
            while (linha.length && /^ +$/.test(linha[linha.length - 1].t || '')) { lw -= linha.pop().w; }
            push();
          }
          if (w > largura) {      // palavra maior que a largura: quebra por caractere
            let buf = '';
            for (const ch of p) { if (tw(buf + ch, r.f, r.s) > largura - lw && buf) { linha.push({ ...r, t: buf, w: tw(buf, r.f, r.s) }); push(); buf = ''; } buf += ch; }
            if (buf) { const bw = tw(buf, r.f, r.s); linha.push({ ...r, t: buf, w: bw }); lw += bw; }
            continue;
          }
          linha.push({ ...r, t: p, w }); lw += w;
        }
      });
    }
    if (linha.length || !linhas.length) push();
    return linhas.map(l => { while (l.length && /^ +$/.test(l[l.length - 1].t || '')) l.pop(); return l; });
  }
  function altLinhas(linhas, lh) { return linhas.reduce((a, l) => a + (lh || Math.max(...l.map(r => r.s), 8) * 1.22), 0); }
  function desenharLinhas(linhas, x, yTop, largura, align, lh) {
    let yy = yTop;
    for (const l of linhas) {
      const s = Math.max(...l.map(r => r.s), 8), h = lh || s * 1.22;
      const w = l.reduce((a, r) => a + r.w, 0);
      let xx = align === 'center' ? x + (largura - w) / 2 : align === 'right' ? x + largura - w : x;
      for (const r of l) {
        if (r.box) { caixa(xx, yy + (h - s * 1.22) / 2, r.s, r.chk); xx += r.w; continue; }
        text(r.t, xx, yy + (h - s * 1.22) / 2 + s * 0.12, r.f, r.s, r.c);
        if (r.u) page.drawLine({ start: { x: xx, y: H - yy - s * 1.1 }, end: { x: xx + r.w, y: H - yy - s * 1.1 }, thickness: 0.5, color: C(r.c || [0, 0, 0]) });
        xx += r.w;
      }
      yy += h;
    }
    return yy;
  }
  const T = (t, f, s, extra) => Object.assign({ t, f: f || 'R', s: s || 11 }, extra || {});
  const BX = (chk, s) => ({ box: true, chk: !!chk, s: s || 10 });

  // ---------- páginas
  function novaPagina(paisagem) {
    land = !!paisagem; [W, H] = land ? LANDSCAPE : PORTRAIT;
    page = doc.addPage([W, H]);
    if (land) { X0 = 56.85; X1 = 784.8; BOTTOM = 548; } else { X0 = 51.35; X1 = 544.05; BOTTOM = 792; }
    cabecalho();
  }
  function cabecalho() {
    const p = page;
    text('INTERNAL', land ? 401.2 : 278, 13.4, 'A', 8);
    text('GRI-EDBR-WKI-GRI-0016 / WKI-HSEQ-HeS-21-0320-EDBR', land ? 25.2 : 9.5, land ? 11.3 : 20.6, 'AB', 8, NAVY);
    text('Versão nº. 09 data: 14/09/2026', land ? 25.2 : 9.5, land ? 21.2 : 30.5, 'A', 6, NAVY);
    text('FOR-HeS-0002-INBR', land ? 707.9 : 461.3, land ? 550.9 : 797.6, 'A', 8);
    const bx0 = 56.85, bx1 = land ? 786.6 : 538.45, cL = land ? 160.5 : 141.75, cR = land ? 601 : 340.25;
    const rows = FOR ? (land ? [35.65, 49.55, 63.5, 77.45] : [35.65, 49.55, 63.25, 76.95, 90.95])
                     : (land ? [35.65, 49.55, 76.95, 91.0] : [35.65, 49.55, 76.95, 90.95, 104.9]);
    const yb = rows[rows.length - 1];
    hline(bx0, bx1, rows[0]); hline(bx0, bx1, yb);
    for (let i = 1; i < rows.length - 1; i++) hline(cR, bx1, rows[i]);
    [bx0, cL, cR, bx1].forEach(xx => vline(xx, rows[0], yb));
    const lw = land ? 92.5 : 83, lh = lw * logo.height / logo.width;
    p.drawImage(logo, { x: land ? 60 : 57.5, y: H - (rows[0] + yb) / 2 - lh / 2, width: lw, height: lh });
    const tc = (cL + cR) / 2;
    const t1 = 'PLANO DE INTERVENÇÃO (PI)';
    const dy = FOR ? (land ? -6.5 : -6) : 0;
    text(t1, tc - tw(t1, 'B', 14) / 2, (land ? 51.6 : 52.4) + dy, 'B', 14);
    if (land) { const t2 = 'Planejamento da execução de trabalhos Enel Grids Brasil'; text(t2, tc - tw(t2, 'I', 10) / 2, 68 + dy, 'I', 10); }
    else {
      const t2 = 'Planejamento da execução de trabalhos', t3 = 'Enel Grids Brasil';
      text(t2, tc - tw(t2, 'I', 10) / 2, 68.7 + dy, 'I', 10); text(t3, tc - tw(t3, 'I', 10) / 2, 81 + dy, 'I', 10);
    }
    const hx = cR + 5.6;
    text(code, hx, 37.3, 'R', 11);
    text(notaTxt, hx, FOR ? 51.4 : 52.1, 'R', 11);
    if (FOR) {
      if (!land) text('Data Validação (PI): ' + (d.dataValid || ''), hx, 65.1, 'R', 11);
      headers.push({ page: p, land, x: hx, y: land ? 65.3 : 78.8, H });
    } else {
      text('OS: ' + (d.os || ''), hx, 65.4, 'R', 11);
      if (!land) text('Data Validação (PI): ' + (d.dataValid || ''), hx, 79.5, 'R', 11);
      headers.push({ page: p, land, x: hx, y: land ? 79.5 : 93.4, H });
    }
    y = yb + 1.6;
  }

  // ---------- linha de tabela: cels = [{x0,x1, runs, align, fill, padT, padB, lh, h(min), valign}]
  function linha(cels, opts) {
    opts = opts || {};
    const pad = 5.45;
    const prep = cels.map(c => {
      const larg = c.x1 - c.x0 - 2 * pad;
      const ls = c.runs ? quebrar(c.runs, larg) : [];
      const h = (c.padT == null ? 1.2 : c.padT) + altLinhas(ls, c.lh) + (c.padB == null ? 1.2 : c.padB);
      return { ...c, ls, h, larg };
    });
    let h = Math.max(opts.h || 0, ...prep.map(c => Math.max(c.h, c.minH || 0)));
    if (y + h > BOTTOM && !opts.semQuebra) novaPagina(land);
    for (const c of prep) {
      if (c.fill) fill(c.x0, y, c.x1 - c.x0, h, c.fill);
      const conteudoH = c.h - (c.padT == null ? 1.2 : c.padT) - (c.padB == null ? 1.2 : c.padB);
      let yy = y + (c.padT == null ? 1.2 : c.padT);
      if (c.valign === 'middle') yy = y + (h - conteudoH) / 2;
      if (c.desenho) c.desenho(c.x0, y, c.x1 - c.x0, h);
      desenharLinhas(c.ls, c.x0 + pad, yy, c.larg, c.align, c.lh);
    }
    if (!opts.semBorda) {
      hline(cels[0].x0, cels[cels.length - 1].x1, y); hline(cels[0].x0, cels[cels.length - 1].x1, y + h);
      vline(cels[0].x0, y, y + h); for (const c of cels) vline(c.x1, y, y + h);
    }
    y += h;
    return h;
  }
  const full = (runs, extra) => linha([Object.assign({ x0: X0, x1: X1, runs }, extra || {})]);
  const navy = (t, sub) => full([T(t, 'B', 11, { c: [1, 1, 1] })].concat(sub ? [{ br: true }, T(sub, 'I', 9, { c: [1, 1, 1] })] : []),
    { align: 'center', fill: NAVY, padT: 2, padB: 2 });

  // ================================================================ PÁGINA 1
  novaPagina(false);
  // faixa azul clara
  {
    const t = [T('Os campos relativos à primeira parte do documento serão preenchidos na FASE DE PREPARAÇÃO da atividade', 'B', 12)];
    linha([{ x0: 56.85, x1: 538.45, runs: t, align: 'center', fill: AZUL_CLARO, padT: 2.4, padB: 2.4 }]);
    y += 1.6;
  }
  const meio = 284.55;
  navy('Identificação do Responsável Executante (Enel Grids Brasil / Contratada)');
  linha([{ x0: X0, x1: meio, runs: [T('Nome Gestor', 'B', 10), T(': ', 'R', 10), T('Carlos Gleubertton')] },
         { x0: meio, x1: X1, runs: [T('Empresa', 'B', 10), T(': ', 'R', 10), T('PROENERGY ELETRIFICAÇÕES LTDA')] }]);
  linha([{ x0: X0, x1: meio, runs: [T('Nº Contrato', 'B', 10), T(': ', 'R', 10), T(d.contrato || 'JA10180334')] },
         { x0: meio, x1: X1, runs: [T('Telefone Corporativo', 'B', 10), T(': ', 'R', 10), T('(85) 997081616')] }]);
  full([T('E-mail', 'B', 10), T(': ', 'R', 10), T('coordenacao@grupoproenergy.com.br', 'R', 11, { c: LINK, u: true })]);
  const areaCols = [X0, 148.85, 211.0, 269.2, 332.95, 395.1, 457.75, X1];
  function areaAtuacao(sel) {
    const nomes = ['UT AT', 'UT MT', 'OM', 'PM', 'CE', 'EC'];
    linha([{ x0: areaCols[0], x1: areaCols[1], runs: [T('Área de Atuação', 'B', 10), T(':', 'R', 10)] }]
      .concat(nomes.map((n, i) => ({ x0: areaCols[i + 1], x1: areaCols[i + 2], align: 'center', runs: [T(n + ' ', 'R', 10), BX(sel.includes(n))] }))));
  }
  const areaProeFOR = d.tipo === 'DESL_MT' || d.tipo === 'DESL_BT' ? ['UT MT', 'CE'] : d.tipo === 'TET_BT' ? ['UT MT'] : ['UT MT', 'PM'];
  areaAtuacao(d.areaProe || (FOR ? areaProeFOR : ['PM']));
  navy('Contato Enel Grids – Representante da Unidade de Gestão da Atividade');
  const enelPad = FOR ? ['Vitor Santiago Barreto', '88 9 9905-5426', 'vitor.barreto@enel.com'] : ['WAGNER BUTTARELLI', '+55 88 9903-1666', 'wagner.buttarelli@enel.com'];
  linha([{ x0: X0, x1: meio, runs: [T('Nome: ' + (d.enelNome || enelPad[0]))] },
         { x0: meio, x1: X1, runs: [T('Telefone Corporativo: ' + (d.enelFone || enelPad[1]))] }]);
  full([T('E-mail: '), T(d.enelEmail || enelPad[2], 'R', 11, { c: LINK, u: true })]);
  areaAtuacao(d.areaEnel || (FOR ? ['UT MT'] : ['PM']));
  navy('Informações gerais da atividade a ser executada');
  full([T('Descrição da atividade', 'B', 10)].concat(FOR ? [T(' (Referência: lista de Baremos/VOZ de atividades):', 'I', 7)] : []));
  full([T(d.descricao || '')], { lh: 15.45 });
  navy('N°. Documento de Autorização Enel Grids Brasil (Programado)');
  {
    const desl = d.tipo === 'DESL_MT' || d.tipo === 'DESL_BT';
    const tet = d.tipo === 'TET_BT' || d.tipo === 'TET_MT';
    const esq = [T(d.tipo === 'TET_MT' && !FOR ? 'Plano de Trabalho (Rede Energizada ):' : 'Plano de Trabalho (Rede Desenergizada ):', 'B', 10)];
    const dir = [T('Autorização de Trabalho (Em Tensão):', 'B', 10)];
    if (FOR) {
      const pl = d.sgdPlano != null ? d.sgdPlano : (desl ? d.sgd : ''), au = d.sgdAutoriz != null ? d.sgdAutoriz : (tet ? d.sgd : '');
      if (pl) esq.push(T(' ' + pl, 'R', 10));
      if (au) dir.push(T(' ' + au, 'R', 10));
    } else {
      if (desl) esq.push(T(' ' + d.sgd, 'B', 10), { br: true }, T('DESL ' + nivel, 'B', 10));
      if (tet) dir.push(T(' ' + d.sgd + ' TET ' + nivel, 'B', 10));
    }
    linha([{ x0: X0, x1: meio, runs: esq }, { x0: meio, x1: X1, runs: dir }]);
  }
  full([T('Identificação PRÉ-APR:', 'B', 10), T(' ' + (d.preApr || ''), 'R', 11)]);
  navy('N°. Documento de Autorização Enel Grids Brasil (Emergencial AT)');
  full([T('N°. Autorização:', 'B', 10), T(d.tipo === 'OT' || d.tipo === 'ESC' || FOR ? '' : ' ' + d.sgd, 'B', 10)]);
  navy('Local de execução dos trabalhos:');
  const nivCols = [X0, 291.0, 386.4, 437.6, 497.0, X1];
  function linhaNivel(primeira) {
    linha([{ x0: nivCols[0], x1: nivCols[1], runs: primeira }, { x0: nivCols[1], x1: nivCols[2], runs: [T('Nível de Tensão', 'B', 10), T(':', 'R', 10)] }]
      .concat(['AT', 'MT', 'BT'].map((n, i) => ({ x0: nivCols[i + 2], x1: nivCols[i + 3], align: 'center', runs: [T(n + ' ', 'R', 10), BX(n === nivel)] }))));
  }
  linhaNivel([T('(Descrever Instalação solicitada / Endereço / Coordenadas Geográficas):', 'I', 7)]);
  full([T(d.local || '')], { lh: 15.45, padB: 4 });
  navy('Delimitação exata da Zona de Trabalho | Área de Trabalho:');
  full([T('(Descrever elementos de corte e aterramentos | equipamento de proteção – Conforme documento autorizativo):', 'I', 7)]);

  // ================================================================ PÁGINA 2 – croqui
  novaPagina(false);
  {
    const resto = 18 + 22 + 20 + 44;
    const hCroqui = Math.max(200, BOTTOM - 8 - y - resto);
    linha([{ x0: X0, x1: X1, runs: [], desenho: (x, yy, w, h) => {
      if (!croqui) { text('(CROQUI NÃO ANEXADO)', x + w / 2 - tw('(CROQUI NÃO ANEXADO)', 'I', 10) / 2, yy + h / 2, 'I', 10, [0.5, 0.5, 0.5]); return; }
      const m = 6, aw = w - 2 * m, ah = h - 2 * m, k = Math.min(aw / croqui.width, ah / croqui.height);
      const iw = croqui.width * k, ih = croqui.height * k;
      page.drawImage(croqui, { x: x + m + (aw - iw) / 2, y: H - (yy + m + (ah - ih) / 2) - ih, width: iw, height: ih });
    } }], { h: hCroqui });
  }
  linhaNivel([T('Instalação elétrica interferente', 'B', 10), T(':   Sim ', 'R', 10), BX(d.interferente), T('   Não ', 'R', 10), BX(!d.interferente)]);
  full([T('(Descrever a instalação em proximidade):', 'I', 7), { br: true }, T(d.interferenteDesc || '', 'R', 10)], { h: 22 });
  linha([{ x0: X0, x1: meio, align: 'center', valign: 'middle', runs: [T(`Data: ${d.dataIni || '___/___/_____'}      Hora Início: ${d.horaIni || '__:__'}`, 'I', 10)] },
         { x0: meio, x1: X1, align: 'center', valign: 'middle', runs: [T(`Data: ${d.dataFim || '___/___/_____'}      Hora Término: ${d.horaFim || '__:__'}`, 'I', 10)] }], { h: 20 });
  navy('Atividades de Apoio:', 'Informar necessidade de acionamento de empresas que fazem uso compartilhado da instalação ou outros recursos especiais para a atividade (Quem? Quando?)');

  // ================================================================ PÁGINA 3 – emergência
  novaPagina(false);
  if (FOR) full([T(d.apoio || 'Não aplicável na execução desta atividade\nNECESSITA APOIO NO TRÂNSITO?\nREMOÇÃO/DESLOC DE REDES COMPARTILHADAS?', 'R', 11)], { h: 24 });
  else full([T(d.apoio || 'NÃO SE APLICA', 'I', 7)], { h: 24 });
  y += 0;
  navy('Plano de Emergência em Caso de Acidentes', '(Detalhar o Plano de Emergência para a atividade – Protocolo de resposta em caso de acidente no transcurso da atividade):');
  if (FOR) {
    const hosp = d.hospital || {};
    const L = ['EMERGÊNCIA PROENERGY: (85) 9 9602-0598', 'PG 10', 'COORDENADOR – 085 997081616', 'ENG. DE SEGURANÇA - 085 999014481',
      'TECNICO DE SEGURANÇA – 85 98223-4511', 'RESPONSAVEL MEIO AMBIENTE – 85 99786-0051', 'SAMU – 192', 'CORPO DE BOMBEIROS – 193', 'POLICIA MILITAR - 190'];
    full([T(L.join('\n')), { br: true }, T('Hospital: '), T(hosp.nome || '', 'R', 11, { c: LINK, u: true }), { br: true }, T('Endereço: ' + (hosp.endereco || ''))],
      { lh: 15.45, padT: 4, padB: 12 });
    linha([{ x0: X0, x1: X1, fill: VERDE, runs: [T('Importante:', 'BI', 9), T(' Para trabalhos em ', 'I', 9), T('Rede Desenergizada', 'BI', 9),
      T(', o aterramento e curto-circuito no local de trabalho, e a realização da condição de equipotencialidade constituem os fatores fundamentais de segurança contra o risco de choque elétrico!', 'I', 9)] }]);
  } else {
    const y0 = y, tx = 63.9;
    const par = (t, yy) => text(t, tx, yy, 'R', 12);
    par('Em caso de emergência, seguir o PG-10 - Preparação e resposta a emergência - tratado em', y0 + 30);
    par('treinamento e disponibilizado nas plataformas Engage e Júpiter.', y0 + 44.6);
    par('Comunicar ao SESMT e seguir orientações do PG 12- Investigação de', y0 + 74);
    par('incidentes. Segue contatos de emergência:', y0 + 102.8);
    // tabela de contatos
    const cx = [63.1, 180.25, 297.4, 414.65, 531.8];
    let ty = y0 + 130;
    const hosp = d.hospital || {};
    const linhasT = [
      { c: [[T('CONTATO', 'R', 10)], [T('TELEFONE', 'R', 12)], [T('CONTATO', 'R', 12)], [T('TELEFONE', 'R', 12)]], amarelo: true },
      { c: [[T('SESMT LOCAL', 'R', 10)], [T('085 982233471', 'R', 12)], [T('P.R.F', 'R', 12)], [T('191', 'R', 12)]] },
      { c: [[T('CONTATO DE EMERGENCIA', 'R', 10)], [T('085 996020598', 'R', 12)], [T('P.R.E', 'R', 12)], [T('190', 'R', 12)]] },
      { c: [[T('SUPERVISOR', 'R', 10)], [T(d.foneSupervisor || '085 999740740', 'R', 12)], [T('CORPO DE BOMBEIROS', 'R', 12)], [T('193', 'R', 12)]] },
      { c: [[T('GESTOR PROENERGY', 'R', 10)], [T('085 997081616', 'R', 12)], [T('P.M', 'R', 12)], [T('190', 'R', 12)]] },
      { c: [[T('HOSPITAL REFERENCIA:', 'R', 10)], [T(hosp.nome || '', 'R', 12)], [T('SAMU', 'R', 12)], [T('192', 'R', 12)]] },
      { c: [[T('-VERIFICAR NO PG10 SE HÁ OUTRA UNIDADE MAIS PRÓXIMA-', 'R', 10)], [T(hosp.endereco || '', 'R', 12)], null, []], span: true },
    ];
    for (const L of linhasT) {
      const cols = L.span ? [[cx[0], cx[1]], [cx[1], cx[3]], [cx[3], cx[4]]] : [[cx[0], cx[1]], [cx[1], cx[2]], [cx[2], cx[3]], [cx[3], cx[4]]];
      const conteudos = L.c.filter(c => c !== null);
      const ls = cols.map((cc, i) => quebrar(conteudos[i] || [], cc[1] - cc[0] - 6));
      const h = L.h || Math.max(...ls.map(l => altLinhas(l))) + 1.5;
      if (L.amarelo) fill(cx[0], ty, cx[4] - cx[0], h, AMARELO);
      cols.forEach((cc, i) => desenharLinhas(ls[i], cc[0] + 3.5, ty + 0.5, cc[1] - cc[0] - 6));
      hline(cx[0], cx[4], ty); hline(cx[0], cx[4], ty + h);
      vline(cx[0], ty, ty + h); cols.forEach(cc => vline(cc[1], ty, ty + h));
      ty += h;
    }
    const yEnd = ty + 12;
    hline(X0, X1, y0); hline(X0, X1, yEnd); vline(X0, y0, yEnd); vline(X1, y0, yEnd);
    y = yEnd;
    linha([{ x0: X0, x1: X1, fill: VERDE, runs: [T('Importante:', 'BI', 9), T(' Para trabalhos em ', 'I', 9), T('Rede Desenergizada', 'BI', 9),
      T(', o aterramento e curto-circuito no local de trabalho, e a realização da condição de equipotencialidade constituem os fatores fundamentais de segurança contra o risco de choque elétrico!', 'I', 9)] }]);
  }

  // ================================================================ PÁGINA 4+ – plano de execução (paisagem)
  novaPagina(true);
  y = FOR ? 79.5 : 92.8;
  const mid = 438.8;
  linha([{ x0: X0, x1: mid, runs: [T('Responsável pela Intervenção', 'B', 10), T(' (Supervisor):', 'R', 10)] },
         { x0: mid, x1: X1, runs: [T('Encarregado de Trabalhos', 'B', 10), T(' (Local de trabalho objeto da intervenção):', 'R', 10)] }]);
  linha([{ x0: X0, x1: mid, runs: [T(d.supervisor || '', 'R', 10)] }, { x0: mid, x1: X1, runs: [T(d.encarregado || '', 'R', 10)] }]);
  linha([{ x0: X0, x1: mid, runs: [T('Suplente:', 'B', 10), T(' ' + (d.supSuplente || ''), 'R', 10)] },
         { x0: mid, x1: X1, runs: [T('Suplente:', 'B', 10), T(' ' + (d.encSuplente || ''), 'R', 10)] }]);
  linha([{ x0: X0, x1: X1, runs: [T('Plano de Execução sequencial (etapas) da(s) atividade(s) autorizada(s)', 'B', 11, { c: [1, 1, 1] })], align: 'center', fill: NAVY, padT: 2.5, padB: 2.5 }]);
  const ac = [X0, 91.8, 226.6, 311.6, X1];
  linha([{ x0: ac[0], x1: ac[1], align: 'center', valign: 'middle', runs: [T('Ativ.', 'B', 10)] },
         { x0: ac[1], x1: ac[2], align: 'center', runs: [T('Zona Trabalho\n(Rede Desenergizada) ou\nArea de Trabalho (Em\nTensão)', 'B', 10)], lh: 14 },
         { x0: ac[2], x1: ac[3], align: 'center', valign: 'middle', runs: [T('Equipe', 'B', 10)] },
         { x0: ac[3], x1: ac[4], align: 'center', valign: 'middle', runs: [T('Atividades previstas no Plano de Execução', 'B', 10)] }]);
  const ativs = d.atividades || atividades(d);
  ativs.forEach((a, i) => {
    linha([{ x0: ac[0], x1: ac[1], runs: [T(String(i + 1))] }, { x0: ac[1], x1: ac[2], runs: [T(a.z)] },
           { x0: ac[2], x1: ac[3], runs: [T(a.e)] }, { x0: ac[3], x1: ac[4], runs: [T(a.l.join('\n'))], lh: 13.4 }]);
  });
  // bloco de assinaturas (não pode quebrar)
  {
    const sc = [X0, 354.2, 573.9, X1];
    if (y + 29.6 + (FOR ? 100 : 64) > BOTTOM + 10) novaPagina(true);
    linha([{ x0: sc[0], x1: sc[1], fill: NAVY, align: 'center', valign: 'middle', runs: [T('Observações', 'B', 10, { c: [1, 1, 1] })] },
           { x0: sc[1], x1: sc[2], fill: NAVY, align: 'center', runs: [T('Responsável Técnico Elaborador PI', 'B', 10, { c: [1, 1, 1] }), { br: true }, T('(Unidade Executante)', 'R', 9, { c: [1, 1, 1] })] },
           { x0: sc[2], x1: sc[3], fill: NAVY, align: 'center', runs: [T('Validador / Aprovador', 'B', 10, { c: [1, 1, 1] }), { br: true }, T('(Enel – Unid. Resp. Gestão da Atividade)', 'R', 9, { c: [1, 1, 1] })] }],
      { h: 29.6, semQuebra: true });
    const ass = d.assinatura;
    const obsRuns = [T('Zona de Trabalho (Rede Desenergizada):', 'B', 9), T(' Local de Trabalho onde serão executadas as atividades entre pontos de aterramentos.', 'R', 9), { br: true },
      T('Area de trabalho (Em Tensão):', 'B', 9), T(' Local de Trabalho onde serão executados trabalhos sem implementação de aterramentos (apenas com isolamento da rede ou mesmo com a rede com tensão).', 'R', 9)];
    if (FOR) {
      // Fortaleza: "Atesto..." + assinatura + nome + matrícula, e linha de Data/Hora (Observações ocupa as duas linhas)
      const h1 = 84, h2 = 16;
      const yA = y, ls = quebrar(obsRuns, sc[1] - sc[0] - 10.9);
      desenharLinhas(ls, sc[0] + 5.45, yA + (h1 + h2 - altLinhas(ls)) / 2, sc[1] - sc[0] - 10.9);
      const x = sc[1], w = sc[2] - sc[1];
      text('Atesto que todos os profissionais relacionados estão aptos', x + 4, yA + 2, 'R', 9);
      text('para os trabalhos autorizados:', x + 4, yA + 13, 'R', 9);
      const m = /(\d{4})\.(\d{2})\.(\d{2}) (\d{2}):(\d{2})/.exec((ass && ass.data) || '');
      const sigBytes = ass && ass.imagem && assets.sigFOR && assets.sigFOR[ass.imagem];
      if (sigBytes) {      // assinatura própria de Fortaleza (imagem), como nos PIs deles
        const img = await doc.embedJpg(sigBytes);
        if (ass.imagem === 'CLEILTON') {      // carimbo com nome e matrícula já na imagem
          const iw = Math.min(196, w - 8), ih = iw * img.height / img.width;
          page.drawImage(img, { x: x + 4, y: H - (yA + 38) - ih, width: iw, height: ih });
        } else {
          const iw = 132.6, ih = iw * img.height / img.width;
          page.drawImage(img, { x: x + 4, y: H - (yA + 24) - ih, width: iw, height: ih });
          text(ass.nome, x + 4, yA + 60, 'R', 9);
          text('MATRICULA: ' + (ass.matricula || ''), x + 4, yA + 71, 'R', 9);
        }
      } else if (ass) {
        const lw2 = 70, lh2 = lw2 * logoSig.height / logoSig.width, ys = yA + 26;
        page.drawImage(logoSig, { x: x + 4, y: H - ys - 30 / 2 - lh2 / 2, width: lw2, height: lh2, opacity: 0.85 });
        const tx = x + 4 + lw2 + 5, larg = x + w - tx - 3;
        const l2 = quebrar([T('Assinado eletronicamente por ', 'R', 7), T(ass.nome, 'R', 7), { br: true }, T('Data: ' + ass.data, 'R', 7)], larg);
        desenharLinhas(l2, tx, ys + (30 - altLinhas(l2, 8.5)) / 2, larg, 'left', 8.5);
        text(ass.nome, x + 4, yA + 58, 'R', 9);
        text('MATRICULA: ' + (ass.matricula || ''), x + 4, yA + 70, 'R', 9);
      }
      const ym = yA + h1, xs = [sc[1], (sc[1] + sc[2]) / 2, sc[2], (sc[2] + sc[3]) / 2, sc[3]];
      const dd = m ? `${m[3]}/${m[2]}/${m[1]}` : '', hh = m ? `${m[4]}:${m[5]}` : '';
      [['Data: ' + dd, 'Hora: ' + hh, 'Data:', 'Hora:']].forEach(v => v.forEach((t, i) => {
        text(t, (xs[i] + xs[i + 1]) / 2 - tw(t, 'R', 9) / 2, ym + 3, 'R', 9);
      }));
      hline(sc[0], sc[3], yA); hline(sc[1], sc[3], ym); hline(sc[0], sc[3], ym + h2);
      [sc[0], sc[1], sc[2], sc[3]].forEach(xx => vline(xx, yA, ym + h2));
      vline(xs[1], ym, ym + h2); vline(xs[3], ym, ym + h2);
      y = ym + h2;
    } else
    linha([{ x0: sc[0], x1: sc[1], runs: [T('Zona de Trabalho (Rede Desenergizada):', 'B', 9), T(' Local de Trabalho onde serão executadas as atividades entre pontos de aterramentos.', 'R', 9), { br: true },
              T('Area de trabalho (Em Tensão):', 'B', 9), T(' Local de Trabalho onde serão executados trabalhos sem implementação de aterramentos (apenas com isolamento da rede ou mesmo com a rede com tensão).', 'R', 9)] },
           { x0: sc[1], x1: sc[2], runs: [], desenho: (x, yy, w, h) => {
             if (!ass) return;
             const lw2 = 92, lh2 = lw2 * logoSig.height / logoSig.width;
             page.drawImage(logoSig, { x: x + 6, y: H - yy - h / 2 - lh2 / 2, width: lw2, height: lh2, opacity: 0.85 });
             const tx = x + 6 + lw2 + 6, larg = x + w - tx - 3;
             const ls = quebrar([T('Assinado eletronicamente por ', 'R', 7.5), T(ass.nome, 'R', 7.5), { br: true }, T('Data: ' + ass.data, 'R', 7.5)], larg);
             const hh = altLinhas(ls, 9);
             desenharLinhas(ls, tx, yy + (h - hh) / 2, larg, 'left', 9);
           } },
           { x0: sc[2], x1: sc[3], runs: [] }], { h: 63.7, semQuebra: true });
  }

  // ================================================================ cauda (páginas fixas do modelo)
  const lv = d.tipo === 'TET_MT';
  const cauda = await PDFDocument.load(lv ? assets.caudaLV : assets.caudaLM);
  const meta = assets.caudaJson[lv ? 'LV' : 'LM'];
  const copiadas = await doc.copyPages(cauda, cauda.getPageIndices());
  copiadas.forEach((p, i) => {
    doc.addPage(p);
    page = p; [W, H] = [p.getWidth(), p.getHeight()];
    const m = meta[i];
    for (const it of m.hdr) {
      const yTop = it.y - 11 * 0.952;   // baseline -> topo
      if (it.k === 'code') text(code, it.x, yTop, 'R', 11);
      if (it.k === 'ot') text(notaTxt, it.x, yTop, 'R', 11);
      if (it.k === 'os' && !FOR) text('OS: ' + (d.os || ''), it.x, yTop, 'R', 11);
      if (it.k === 'folha') headers.push({ page: p, x: it.x, y: yTop, H });
    }
  });
  // numeração das folhas
  const total = doc.getPageCount();
  headers.forEach((h, i) => { page = h.page; H = h.H; text(`Folha: ${i + 1} de ${total}`, h.x, h.y, 'R', 11); });

  doc.setTitle(FOR ? `PI ${d.ot} ${String(d.tipo || '').replace('_', ' ')}` : `PI ${d.numero} – OT ${d.ot}`);
  doc.setAuthor('Proenergy – App PI'); doc.setCreator('App PI Proenergy'); doc.setProducer('App PI Proenergy');
  return await doc.save();
}

const api = { gerar, atividades };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PIPDF = api;
})(typeof window !== 'undefined' ? window : globalThis);
