/* PRÉ APR – Proenergy · preenchimento do Anexo 1 Enel e geração do PDF no layout original */
'use strict';
const VERSAO = '1.5.3-web';
const TOKEN = 'tp8MPncpsYXsDEGTNcsDjGQ7';      // igual ao do script da planilha Controle PRÉ APR
const SERVIDOR_PADRAO = 'https://script.google.com/macros/s/AKfycbz1u2vr9KnoYabnb6GIZBokXFh9lrL-5tYW1-QF0-Rr-25ktVz91CIjYKYtYm4rGNw-gw/exec';                    // URL do App da Web (pode ser colada na engrenagem)

// ---------------------------------------------------------------- cadastros
const NOMES_VIAB = ['PAULO ROBERTO','FRANCINEUDO SILVA','ROBSON LEITE','DANIEL SALDANHA','LUCIVAN FELIX',
  'FRANCISCO WAGNER','RODRIGO CASTRO','NATANAEL SANTIAGO','JOSÉ CLEILTON','MAURICIO CASTRO'];
const CONTRATOS = ['JA10180334','JA10166010'];
// BR0 de cada responsável (no PDF vai sem o prefixo "BR0", que já está impresso no formulário)
const BR0S = { 'MAURICIO CASTRO':'604561183', 'PAULO ROBERTO':'802741373', 'FRANCINEUDO SILVA':'895027283', 'ROBSON LEITE':'021900673',
  'DANIEL SALDANHA':'010685133', 'LUCIVAN FELIX':'939003093', 'FRANCISCO WAGNER':'712499663', 'RODRIGO CASTRO':'014523793',
  'NATANAEL SANTIAGO':'028124023', 'JOSÉ CLEILTON':'798316213' };
function aplicarBR0(){
  const v = BR0S[atual && atual.resp_viab]; if (!v) return;
  atual.br0 = v; const i = document.querySelector('[data-req="br0"]'); if (i) i.value = v;
}
const APROVADORES = ['FRANCINEUDO SILVA','PAULO ROBERTO','FRANCISCO WAGNER','JOSÉ CLEILTON','MAURICIO CASTRO','ROBSON LEITE','LUCIVAN FELIX'];
const APROV_ANTIGOS = { 'FRANCINEUDO':'FRANCINEUDO SILVA','PAULO':'PAULO ROBERTO','WAGNER':'FRANCISCO WAGNER','CLEILTON':'JOSÉ CLEILTON','MAURICIO':'MAURICIO CASTRO','ROBSON':'ROBSON LEITE','LUCIVAN':'LUCIVAN FELIX' };
const FIXOS = { empresa:'PROENERGY', gestor:'CARLOS GLEUBERTTON', cui:'135958' };
function respProcesso(f){
  if (f.diretoria === 'UTF') return 'VICTOR SANTIAGO';
  if (f.diretoria === 'UTN' && f.gerencia === 'P&M') return 'WAGNER BUTTARELLI';
  if (f.diretoria === 'UTN' && f.gerencia === 'O&M') return 'DAVID COLAÇO';
  return '';
}
const slug = s => s.normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

// ---------------------------------------------------------------- estrutura do formulário (mesma ordem do Anexo 1)
const SN = (label, sim, nao, obs) => ({ t:'sn', label, sim, nao, obs });
const SCHEMA = [
  { sec:'Cabeçalho', itens:[
    { t:'idinfo' },
    { t:'seg', k:'diretoria', label:'Diretoria', opts:['UTN','UTF'] },
    { t:'seg', k:'gerencia', label:'Gerência', opts:['P&M','O&M'] },
    { t:'select', k:'processo', label:'Processo', opts:['OBRAS','MANUTENÇÃO','PODA EMERGÊNCIA'] },
    { t:'auto', k:'resp_processo', label:'Resp. Processo', calc:respProcesso, vazio:'Escolha a Diretoria e a Gerência' },
    { t:'select', k:'resp_viab', label:'Resp. Viabilidade', opts:NOMES_VIAB, vazio:'Selecione…' },
    { t:'text', k:'br0', label:'BR0', mode:'numeric' },
    { t:'fixo', k:'empresa', label:'Empresa' },
    { t:'dois', itens:[ { t:'date', k:'data', label:'Data' }, { t:'time', k:'hora', label:'Hora Viab.' } ] },
    { t:'seg', k:'contrato', label:'Nº Contrato', opts:CONTRATOS },
    { t:'dois', itens:[ { t:'fixo', k:'gestor', label:'Gestor Contrato' }, { t:'fixo', k:'cui', label:'CUI' } ] },
  ]},
  { sec:'Projeto', itens:[
    { t:'dois', itens:[ { t:'text', k:'projeto', label:'Número PROJETO', mode:'numeric' },
                        { t:'select', k:'tipo', label:'Tipo', opts:['AÉREA','SUBTERRÂNEA','MISTA'], vazio:'—' } ] },
    { t:'text', k:'endereco', label:'Endereço' },
    { t:'area', k:'descricao', label:'Descrição da Atividade' },
    { t:'text', k:'equipamento', label:'Equipamento' },
    { t:'dois', itens:[ { t:'text', k:'ci', label:'CI', mode:'numeric' }, { t:'text', k:'chi', label:'CHI', mode:'numeric' } ] },
    { t:'seg', k:'tipo_inst', label:'Tipo de Inst.', opts:['AT','MT','BT'] },
  ]},
  { sec:'Assinaturas', itens:[
    { t:'sigauto', k:'ass_viab', label:'Ass. Viabilizador (preenchida pelo Resp. Viabilidade)' },
    { t:'sig', k:'ass_aprov', label:'Ass. Aprovador (validador)', opts:APROVADORES },
    { t:'text', k:'ass_preaprov', label:'Ass. Pré-Aprovador' },
  ]},
  { sec:'Projeto x Rede', itens:[
    SN('Projeto aderente à rede de distribuição do local', 'aderente_sim','aderente_nao','obs_aderente'),
    SN('Projeto necessita de alterações p/ execução', 'alteracao_sim','alteracao_nao','obs_alteracao'),
  ]},
  { sec:'Execução da Atividade', itens:[
    { t:'multi', label:'Marque o(s) tipo(s) de execução', opts:[['exec_5ro','Rede Desenergizada (5RO)'],['exec_lv','Linha Viva'],['exec_bt','BT Energizada'],['exec_livre','Obra Livre']] },
  ]},
  { sec:'Linha Morta (5RO) – Dados Interrupção', quando:'exec_5ro', itens:[
    { t:'lm', n:1 }, { t:'lm', n:2 }, { t:'lm', n:3 },
    SN('Possível utilização de Gerador?', 'gerador_sim','gerador_nao'),
    SN('A inclinação da via conforme o Método?', 'inclinacao_sim','inclinacao_nao'),
    SN('Possível utilização de Big Jumper?', 'bj_sim','bj_nao'),
    SN('Estrutura compatível para aplicação do Big Jumper?', 'bjest_sim','bjest_nao'),
    { t:'text', k:'bj_estrutura', label:'Se não é compatível, para qual tipo de estrutura deve ser transformada?' },
    { t:'text', k:'bj_tamanho', label:'Tamanho do Big Jumper (metros)', mode:'decimal' },
    SN('Possível utilização de CF Provisória?', 'cfp_sim','cfp_nao'),
    { t:'area', k:'lm_obs', label:'OBS' },
  ]},
  { sec:'Linha Viva (Bloqueio)', quando:'exec_lv', itens:[
    { t:'eqrow', label:'Bloqueio 1', ks:['lv1_eq','lv1_num','lv1_circ'] },
    { t:'eqrow', label:'Bloqueio 2', ks:['lv2_eq','lv2_num','lv2_circ'] },
    { t:'area', k:'lv_obs', label:'OBS' },
  ]},
  { sec:'BT Energizada', quando:'exec_bt', itens:[
    { t:'dois', itens:[ { t:'text', k:'et1', label:'ET1' }, { t:'text', k:'et2', label:'ET2' } ] },
    { t:'area', k:'bt_obs', label:'OBS' },
  ]},
  { sec:'Área de Construção Livre', quando:'exec_livre', itens:[
    { t:'text', k:'livre_end', label:'Endereço' },
    { t:'text', k:'livre_obs', label:'OBS' },
  ]},
  { sec:'QTD Recursos Necessários', itens:[
    { t:'dois', itens:[ { t:'text', k:'qtd_lv', label:'Equipe Linha Viva (Energizada)', mode:'numeric' },
                        { t:'text', k:'qtd_lm', label:'Equipe Linha Morta (Desenergizada)', mode:'numeric' } ] },
    { t:'tres', itens:[ { t:'text', k:'qtd_recolha', label:'Recolha', mode:'numeric' },
                        { t:'text', k:'qtd_guindauto', label:'LM Guindauto', mode:'numeric' },
                        { t:'text', k:'qtd_veiculo', label:'Veículo Leve', mode:'numeric' } ] },
    { t:'text', k:'rec_obs', label:'OBS' },
  ]},
  { sec:'Check List – Riscos Elétricos', itens:[
    SN('Riscos Elétricos', 're_sim','re_nao'),
    { t:'one', label:'LV – Condições Conjunto Elevação', opts:[['lv_vao_menor','Vão(s) <= 30m'],['lv_vao_maior','Vão(s) > 30m'],['lv_na','NA']] },
    { t:'multi', label:'LM – Aterramentos', opts:[['at_prim','Primário'],['at_sec','Secundário'],['at_ip','I.P.']] },
    { t:'area', k:'re_obs', label:'OBS' },
  ]},
  { sec:'Check List – EPI / EPC', itens:[
    SN('Necessidade de Equipamento(s) de Proteção EPI/EPC?', 'epi_sim','epi_nao'),
    { t:'multi', label:'Tipo de proteção', opts:[['epi_mec','Proteção Mecânica'],['epi_ele','Proteção para Risco Elétrico']] },
    { t:'area', k:'epi_obs', label:'OBS' },
  ]},
  { sec:'Check List – Riscos', itens:[
    { t:'multi', label:'Marque os riscos presentes', opts:[['r_choque','Choque Elétrico'],['r_explosao','Explosão'],['r_queda_altura','Queda de Altura'],
      ['r_queda_obj','Queda de Objetos'],['r_aprisionamento','Aprisionamento'],['r_corte','Corte / Abrasão'],['r_ataque','Ataque de Animais'],
      ['r_picada','Picada de Animais Peçonhentos / Insetos'],['r_torcao','Torção de Membros'],['r_colapso','Colapso de Estrutura'],
      ['r_atropelamento','Atropelamento'],['r_transito','Acidente de Trânsito / Colisão']] },
    { t:'area', k:'riscos_obs', label:'OBS' },
  ]},
  { sec:'Check List – Ambiental e Local', itens:[
    { t:'one', label:'Tipo de Região', opts:[['reg_urbano','Urbano'],['reg_rural','Rural']] },
    SN('Área protegida (Ambiental)?', 'amb_sim','amb_nao'),
    { t:'text', k:'amb_riscos', label:'Riscos Ambientais Presentes' },
    SN('Movimentação de Carga', 'carga_sim','carga_nao','carga_obs'),
    SN('Local Difícil Acesso', 'acesso_sim','acesso_nao','acesso_obs'),
    SN('Necessário Apoio Trânsito', 'transito_sim','transito_nao','transito_obs'),
    SN('Condições Técnicas p/ instalação estruturas e equipamentos', 'cond_sim','cond_nao','cond_obs'),
  ]},
  { sec:'Finalização', itens:[
    { t:'area', k:'obs_gerais', label:'Observações gerais importantes para execução da Obra' },
    { t:'text', k:'metodo', label:'Método de Trabalho' },
  ]},
  { sec:'Fotos do local', itens:[ { t:'fotos', k:'fotos_local' } ]},
  { sec:'Fotos do croqui', itens:[ { t:'fotos', k:'fotos_croqui' } ]},
];

// ---------------------------------------------------------------- armazenamento (IndexedDB)
const DB = (() => {
  let dbp;
  function open(){
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open('preapr', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('aprs', { keyPath:'uid' }); d.createObjectStore('cfg'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn){
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode); const s = t.objectStore(store);
      const out = fn(s); t.oncomplete = () => res(out instanceof IDBRequest ? out.result : out); t.onerror = () => rej(t.error);
    });
  }
  return {
    put: v => tx('aprs','readwrite', s => s.put(v)),
    del: k => tx('aprs','readwrite', s => s.delete(k)),
    get: k => tx('aprs','readonly', s => s.get(k)),
    all: () => tx('aprs','readonly', s => s.getAll()),
    cfgGet: k => tx('cfg','readonly', s => s.get(k)),
    cfgSet: (k,v) => tx('cfg','readwrite', s => s.put(v,k)),
    cfgDel: k => tx('cfg','readwrite', s => s.delete(k)),
  };
})();

// ---------------------------------------------------------------- utilidades
const $ = s => document.querySelector(s);
const el = (tag, attrs={}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const hojeISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); };
const agoraHM = () => { const d = new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); };
const dataBR = iso => iso ? iso.split('-').reverse().join('/') : '';
function toast(msg, ms=2600){ const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, ms); }
const Android = window.AndroidBridge || null;
const EH_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
try { if (!Android && navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

// ---------------------------------------------------------------- estado
let LIVRE = false, DONO = '';      // LIVRE: usuário sem restrições (ex.: supervisor); DONO: responsável do login
async function carregarPerfil(){ const ses = (await DB.cfgGet('sessao')) || {}; LIVRE = !!ses.livre; DONO = (await DB.cfgGet('dono')) || ''; }
let atual = null;       // formulário aberto
let tela = 'lista';
let salvarT = null;
function agendarSalvar(){ clearTimeout(agendarSalvar._c); agendarSalvar._c = setTimeout(() => { if (typeof contarObrigatorios === 'function') contarObrigatorios(); }, 250); if (atual && atual.pdfNome) atual.alteradoAposPDF = true; clearTimeout(salvarT); salvarT = setTimeout(salvarAgora, 500); }
async function salvarAgora(){ if (!atual) return; clearTimeout(salvarT); atual.atualizado = Date.now(); await DB.put(atual); }

const CAMPOS_OBRA = ['diretoria','gerencia','processo','contrato','projeto','tipo','endereco','descricao','equipamento','ci','chi','tipo_inst'];
async function novoForm(base){
  const ult = (await DB.cfgGet('ultimos')) || {};
  const dono = await DB.cfgGet('dono');
  const f = { uid: 'apr-' + Date.now(), criado: Date.now(), atualizado: Date.now(),
    diretoria: ult.diretoria || 'UTN', gerencia: ult.gerencia || 'P&M', processo: ult.processo || 'OBRAS',
    resp_viab: dono || ult.resp_viab || '', contrato: ult.contrato || 'JA10166010', ass_viab: dono || ult.resp_viab || '', lv_na: true, _lvAuto: true,
    ass_preaprov: 'N/A', data: hojeISO(), hora: agoraHM(), fotos_local: [], fotos_croqui: [] };
  if (base) {   // outra PRÉ na mesma obra: traz só o cabeçalho e os dados do projeto; o resto começa em branco
    for (const k of CAMPOS_OBRA) if (base[k] !== undefined && base[k] !== '') f[k] = base[k];
  }
  Object.assign(f, FIXOS);
  return f;
}

// ---------------------------------------------------------------- navegação
function mostrar(t){
  tela = t;
  for (const id of ['telaLista','telaForm','telaConfig','telaLogin']) $('#'+id).hidden = true;
  $('#tela' + t[0].toUpperCase() + t.slice(1)).hidden = false;
  $('#btnVoltar').hidden = t === 'lista';
  $('#btnConfig').hidden = t !== 'lista';
  if (t === 'login') $('#btnVoltar').hidden = true;
  $('#subtitulo').textContent = t === 'form' ? (atual && atual.id ? 'ID ' + atual.id + ' · ' : '') + (atual && atual.projeto ? 'Projeto ' + atual.projeto : 'Novo formulário') : t === 'config' ? 'Configurações' : t === 'login' ? 'Acesso' : 'Enel CE';
  if (t === 'lista') DB.cfgGet('sessao').then(s => { if (s && tela === 'lista') $('#subtitulo').textContent = 'Enel CE · ' + s.nome; });
  window.scrollTo(0,0);
}
async function voltar(){
  if (!$('#modal').hidden) { fecharModal(); return true; }
  if (tela === 'form') { await salvarAgora(); atual = null; await renderLista(); mostrar('lista'); return true; }
  if (tela === 'config') { mostrar('lista'); return true; }
  return false;
}
window.onAndroidBack = () => { voltar().then(h => { if (!h && Android) Android.sair(); }); return true; };

// ---------------------------------------------------------------- lista
async function renderLista(){
  const itens = (await DB.all()).sort((a,b) => b.atualizado - a.atualizado);
  const box = $('#lista'); box.innerHTML = '';
  pintarStatusSync();
  if (!itens.length) { box.append(el('div',{class:'vazio'},'Nenhum formulário ainda. Toque em “Nova PRÉ APR”.')); return; }
  for (const f of itens) {
    const nf = (f.fotos_local||[]).length + (f.fotos_croqui||[]).length;
    box.append(el('div',{class:'item'},
      el('div',{class:'t'}, (f.id ? 'ID ' + f.id + ' · ' : '') + (f.projeto ? 'Projeto ' + f.projeto : 'Sem nº de projeto') + (f.endereco ? ' · ' + f.endereco : '')),
      el('div',{class:'badge ' + (f.alteradoAposPDF ? 'pend' : f.enviado ? 'ok' : f.pdfPendente ? 'pend' : 'rasc')},
        f.alteradoAposPDF ? '✎ Alterado depois do PDF: gere o PDF de novo' : f.enviado ? '☁ Enviado ao Drive' + (f.correcoes ? ' · corrigido ' + f.correcoes + 'x' : '') : f.pdfPendente ? '⏳ PDF aguardando internet para enviar' : 'Rascunho'),
      el('div',{class:'s'}, dataBR(f.data) + ' ' + (f.hora||'') + ' · ' + (f.resp_viab || 'sem responsável') + ' · ' + nf + ' anexo(s)'),
      el('div',{class:'bts'},
        el('button',{onclick: () => abrir(f.uid)}, 'Abrir'),
        el('button',{class:'mesma-obra', onclick: async () => { atual = await novoForm(f); await salvarAgora(); renderForm(); mostrar('form');
          toast('Nova PRÉ APR' + (f.projeto ? ' do projeto ' + f.projeto : '') + ': dados do projeto já preenchidos. Preencha o restante.', 4000); }}, '+ Outra PRÉ na mesma obra'),
        el('button',{class:'del', onclick: () => confirmar('Excluir este formulário do celular?', async () => { await DB.del(f.uid); renderLista(); })}, 'Excluir'),
      )));
  }
}
async function abrir(uid){ atual = await DB.get(uid); renderForm(); mostrar('form'); }

// ---------------------------------------------------------------- formulário
function setv(k, v){ atual[k] = v; agendarSalvar(); }
function renderForm(){
  const box = $('#form'); box.innerHTML = ''; SIGS_UI.length = 0;
  if (!LIVRE && atual.resp_viab !== DONO) { atual.resp_viab = DONO; atual.ass_viab = DONO; if (atual.ass_aprov === DONO) atual.ass_aprov = ''; atual.br0 = BR0S[DONO] || atual.br0; }
  if (!atual.br0 && BR0S[atual.resp_viab]) atual.br0 = BR0S[atual.resp_viab];
  if (!atual.exec_lv && !atual.lv_vao_menor && !atual.lv_vao_maior && !atual.lv_na && !atual.pdfPendente && !atual.enviado) { atual.lv_na = true; atual._lvAuto = true; }
  for (const s of SCHEMA) {
    const card = el('section',{class:'card', 'data-quando': s.quando || null}, el('h2',{}, s.sec));
    const corpo = el('div',{class:'corpo'});
    for (const it of s.itens) corpo.append(renderItem(it));
    card.append(corpo); box.append(card);
  }
  // índice das seções: atalhos no topo do formulário
  const idx = el('nav',{class:'indice', 'aria-label':'Seções do formulário'});
  box.querySelectorAll('section.card').forEach((c, i) => { c.id = 'sec' + i;
    idx.append(el('button',{type:'button', 'data-sec': c.id, onclick: () => c.scrollIntoView({ behavior:'smooth', block:'start' })},
      c.querySelector('h2').textContent.replace(/^CHECK LIST\s*[–-]\s*/i,'')));
  });
  // no computador: a rodinha do mouse em cima dos atalhos rola para o lado
  idx.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && idx.scrollWidth > idx.clientWidth) { idx.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive:false });
  box.prepend(idx);
  atualizarCondicionais(); atualizarAuto(); contarObrigatorios();
}
// contador de obrigatórios ao lado do Gerar PDF (atualiza enquanto preenche)
function contarObrigatorios(){
  const b = $('#btnFaltam'); if (!b || !atual) return;
  const n = obrigatorios(atual).length;
  b.textContent = n ? 'Faltam ' + n + ' obrigatório' + (n > 1 ? 's' : '') : '✓ Obrigatórios ok';
  b.classList.toggle('ok', !n);
  document.querySelectorAll('.indice button').forEach(x => { const c = document.getElementById(x.dataset.sec); x.hidden = !!(c && c.hidden); });
}
function atualizarCondicionais(){
  document.querySelectorAll('[data-quando]').forEach(c => c.hidden = !atual[c.dataset.quando]);
}
function atualizarAuto(){
  document.querySelectorAll('[data-auto]').forEach(d => {
    const it = AUTO[d.dataset.auto]; const v = it.calc(atual); atual[it.k] = v;
    d.textContent = v || it.vazio; d.style.color = v ? '' : '#999';
  });
}
const AUTO = {};
const OBRIG_KEYS = new Set(['projeto','endereco','tipo_inst']);
function campo(label, input){
  const k = input && input.getAttribute && input.getAttribute('data-req');
  const obr = k && (OBRIG_KEYS.has(k) || (input.classList.contains('seg') && /_sim$/.test(k)));
  return el('div',{class:'campo'}, label ? el('label',{}, label, obr ? el('span',{class:'obr'}, ' *') : null) : null, input);
}
function renderItem(it){
  switch (it.t) {
    case 'text': {
      const i = el('input',{type:'text', value: atual[it.k] || '', inputmode: it.mode || null, autocomplete:'off', 'data-req': it.k,
        oninput: e => { setv(it.k, e.target.value.toUpperCase()); limparFalta(e.target); } });
      return campo(it.label, i);
    }
    case 'area': {
      const a = el('textarea',{ oninput: e => setv(it.k, e.target.value.toUpperCase()) }); a.value = atual[it.k] || '';
      return campo(it.label, a);
    }
    case 'date': return campo(it.label, el('input',{type:'date', value: atual[it.k] || '', onchange: e => setv(it.k, e.target.value)}));
    case 'time': return campo(it.label, el('input',{type:'time', value: atual[it.k] || '', onchange: e => setv(it.k, e.target.value)}));
    case 'fixo': return campo(it.label, el('div',{class:'fixo'}, FIXOS[it.k]));
    case 'auto': { AUTO[it.k] = it; return campo(it.label, el('div',{class:'fixo','data-auto':it.k})); }
    case 'select': {
      if (it.k === 'resp_viab' && !LIVRE) {
        return campo(it.label + ' (usuário do login)', el('div',{class:'fixo', style: DONO ? '' : 'color:#c0392b'},
          DONO || 'Seu usuário não está na lista de responsáveis. Fale com o supervisor.'));
      }
      const s = el('select',{ onchange: e => { setv(it.k, e.target.value); onMudou(it.k); } },
        el('option',{value:''}, it.vazio || '—'), it.opts.map(o => el('option',{value:o, selected: atual[it.k] === o}, o)));
      return campo(it.label, s);
    }
    case 'seg': {
      const wrap = el('div',{class:'seg', 'data-req': it.k});
      for (const o of it.opts) wrap.append(el('button',{type:'button', class: atual[it.k] === o ? 'on' : '', onclick: e => { limparFalta(wrap);
        const novo = atual[it.k] === o ? '' : o; setv(it.k, novo);
        wrap.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.textContent === novo)); onMudou(it.k);
      }}, o));
      return campo(it.label, wrap);
    }
    case 'sn': {
      const wrap = el('div',{class:'seg', 'data-req': it.sim});
      const bS = el('button',{type:'button'}, 'Sim'), bN = el('button',{type:'button'}, 'Não');
      const pintar = () => { bS.classList.toggle('on', !!atual[it.sim]); bN.classList.toggle('on', !!atual[it.nao]); if (atual[it.sim] || atual[it.nao]) limparFalta(wrap); };
      bS.onclick = () => { const v = !atual[it.sim]; atual[it.sim] = v; if (v) atual[it.nao] = false; pintar(); agendarSalvar(); };
      bN.onclick = () => { const v = !atual[it.nao]; atual[it.nao] = v; if (v) atual[it.sim] = false; pintar(); agendarSalvar(); };
      pintar(); wrap.append(bS, bN);
      const out = campo(it.label, wrap);
      if (it.obs) { const a = el('input',{type:'text', placeholder:'OBS', value: atual[it.obs] || '', oninput: e => setv(it.obs, e.target.value.toUpperCase())});
        a.style.marginTop = '6px'; out.append(a); }
      return out;
    }
    case 'multi': case 'one': {
      const wrap = el('div',{class:'chips'});
      for (const [k, lab] of it.opts) {
        const b = el('button',{type:'button', class: atual[k] ? 'on' : ''}, lab);
        b.onclick = () => {
          const v = !atual[k];
          if (it.t === 'one' && v) for (const [k2] of it.opts) atual[k2] = false;
          atual[k] = v;
          if (it.t === 'one' && it.opts.some(o => o[0] === 'lv_na')) atual._lvAuto = false;
          if (k === 'exec_lv') { ajustarLV(); const y = window.scrollY; renderForm(); window.scrollTo(0, y); agendarSalvar(); return; }
          wrap.querySelectorAll('button').forEach((bb, i) => bb.classList.toggle('on', !!atual[it.opts[i][0]]));
          agendarSalvar(); atualizarCondicionais(); limparFalta(wrap);
        };
        wrap.append(b);
      }
      return campo(it.label, wrap);
    }
    case 'dois': case 'tres': return el('div',{class:'dois', style: it.t === 'tres' ? 'grid-template-columns:1fr 1fr 1fr' : null}, it.itens.map(renderItem));
    case 'lm': {
      const n = it.n, inp = (k, ph) => el('input',{type:'text', placeholder:ph, value: atual[k] || '', oninput: e => setv(k, e.target.value.toUpperCase())});
      return el('div',{class:'campo'},
        el('div',{class:'rotulo'}, 'Trecho ' + n),
        el('div',{class:'sublinha'}, 'De'),
        el('div',{class:'grade'}, inp(`lm${n}_eq`,'Eqpt'), inp(`lm${n}_num`,'Número'), inp(`lm${n}_circ`,'Circuito')),
        el('div',{class:'sublinha'}, 'Até'),
        el('div',{class:'grade'}, inp(`lm${n}_ate_eq`,'Eqpt'), inp(`lm${n}_ate_num`,'Número'), inp(`lm${n}_ate_circ`,'Circuito')));
    }
    case 'eqrow': {
      const ph = ['Eqpt','Número','Circuito'];
      return el('div',{class:'campo'}, el('div',{class:'rotulo'}, it.label),
        el('div',{class:'grade'}, it.ks.map((k,i) => el('input',{type:'text', placeholder:ph[i], value: atual[k] || '', oninput: e => setv(k, e.target.value.toUpperCase())}))));
    }
    case 'sig': {
      const prev = el('div',{class:'sigprev'});
      const s = el('select',{ 'data-req': it.k, onchange: async e => { setv(it.k, e.target.value); await pintarAss(prev, e.target.value); } });
      const opcoes = () => {   // o validador não pode ser o próprio responsável
        s.innerHTML = ''; s.append(el('option',{value:''}, 'Selecione o validador…'));
        for (const o of it.opts) if (o !== atual.resp_viab) s.append(el('option',{value:o, selected: atual[it.k] === o}, o));
      };
      opcoes(); s._opcoes = opcoes;
      pintarAss(prev, atual[it.k]);
      SIGS_UI.push({ sel:s, prev, k: it.k });
      return campo(it.label, el('div',{}, s, prev));
    }
    case 'sigauto': {
      const prev = el('div',{class:'sigprev'});
      atual[it.k] = atual.resp_viab || ''; pintarAss(prev, atual[it.k]);
      SIGS_UI.push({ prev, k: it.k, auto: true });
      return campo(it.label, prev);
    }
    case 'fotos': return renderFotos(it.k);
    case 'idinfo': return campo('ID', el('div',{class:'fixo', style: atual.id ? '' : 'color:#888;font-weight:500'},
      atual.id ? String(atual.id) : 'Atribuído automaticamente ao gerar o PDF'));
  }
  return el('div');
}
const SIGS_UI = [];
// sem Linha Viva marcada, as marcações de LV vão para NA automaticamente
function ajustarLV(){
  if (!atual.exec_lv) {
    if (!atual.lv_vao_menor && !atual.lv_vao_maior) { atual.lv_na = true; atual._lvAuto = true; }
    else if (atual._lvAuto !== false) { atual.lv_vao_menor = atual.lv_vao_maior = false; atual.lv_na = true; atual._lvAuto = true; }
  } else if (atual._lvAuto && atual.lv_na) { atual.lv_na = false; atual._lvAuto = false; }
}
async function pintarAss(prev, nome){
  prev.innerHTML = '';
  if (!nome) { prev.append(el('span',{}, 'A assinatura aparece aqui ao escolher o nome')); return; }
  const src = await assinaturaURL(nome);
  prev.append(src ? el('img',{src}) : el('span',{}, 'Sem assinatura cadastrada para ' + nome));
}
function onMudou(k){
  if (k === 'diretoria' || k === 'gerencia') atualizarAuto();
  if (k === 'resp_viab') {   // a assinatura do viabilizador é sempre a do responsável; o BR0 vem junto
    atual.ass_viab = atual.resp_viab;
    aplicarBR0();
    if (atual.ass_aprov && atual.ass_aprov === atual.resp_viab) atual.ass_aprov = '';
    for (const u of SIGS_UI) {
      if (u.auto) pintarAss(u.prev, atual.ass_viab);
      else { u.sel._opcoes(); pintarAss(u.prev, atual[u.k]); }
    }
    agendarSalvar();
  }
  if (['diretoria','gerencia','processo','resp_viab','contrato'].includes(k)) lembrarUltimos();
}
async function lembrarUltimos(){
  await DB.cfgSet('ultimos', { diretoria: atual.diretoria, gerencia: atual.gerencia, processo: atual.processo, resp_viab: atual.resp_viab, contrato: atual.contrato, ass_viab: atual.ass_viab });
}

// ---------------------------------------------------------------- fotos e PDFs anexados
// Cada anexo fica guardado como data URL: foto = "data:image/jpeg;base64,…";
// PDF = "data:application/pdf;name=<nome>;paginas=<n>;base64,…" (entra no PDF final com qualidade original).
const MAX_PDF_MB = 15;
const ehPDF = src => typeof src === 'string' && src.startsWith('data:application/pdf');
function infoPDF(src){
  const cab = src.slice(0, src.indexOf(','));
  const nome = (cab.match(/;name=([^;]*)/) || [])[1], pg = (cab.match(/;paginas=(\d+)/) || [])[1];
  return { nome: nome ? decodeURIComponent(nome) : 'arquivo.pdf', paginas: pg ? +pg : 0 };
}
function renderFotos(k){
  const grade = el('div',{class:'fotos'});
  const pintar = () => {
    grade.innerHTML = '';
    (atual[k] || []).forEach((src, i) => {
      const pdf = ehPDF(src), inf = pdf ? infoPDF(src) : null;
      grade.append(el('div',{class:'ft' + (pdf ? ' pdf' : '')},
        pdf ? el('div',{class:'pdf-ic'}, el('b',{}, 'PDF'), el('span',{}, inf.nome), el('small',{}, inf.paginas ? inf.paginas + (inf.paginas > 1 ? ' páginas' : ' página') : ''))
            : el('img',{src}),
        el('button',{type:'button', onclick: () => confirmar(pdf ? 'Remover este PDF?' : 'Remover esta foto?', () => { atual[k].splice(i,1); if (atual.pdfNome) atual.alteradoAposPDF = true; agendarSalvar(); pintar(); })}, '×')));
    });
  };
  const entrada = (tipo) => {
    const inp = el('input',{type:'file', accept: tipo === 'pdf' ? 'application/pdf,.pdf' : 'image/*',
      multiple: tipo === 'cam' ? null : true, capture: tipo === 'cam' ? 'environment' : null, style:'display:none'});
    inp.onchange = async () => {
      const files = [...inp.files]; inp.value = '';
      if (!files.length) return;
      toast('Processando ' + files.length + ' arquivo(s)…');
      for (const f of files) {
        try {
          if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) atual[k].push(await lerPDF(f));
          else atual[k].push(await reduzirFoto(f));
        } catch(e){ toast(e && e.message && e.message.startsWith('!') ? e.message.slice(1) : 'Não consegui ler o arquivo ' + (f.name || ''), 6000); }
      }
      if (atual.pdfNome) atual.alteradoAposPDF = true;
      await salvarAgora(); pintar();
    };
    return inp;
  };
  const cam = entrada('cam'), gal = entrada('gal'), pdf = entrada('pdf');
  pintar();
  return el('div',{},
    el('div',{class:'botoes-foto'},
      el('button',{type:'button', class:'secundario', onclick: () => cam.click()}, '📷 Tirar foto'),
      el('button',{type:'button', class:'secundario', onclick: () => gal.click()}, '🖼 Galeria'),
      el('button',{type:'button', class:'secundario', onclick: () => pdf.click()}, '📄 PDF')),
    cam, gal, pdf, grade);
}
async function lerPDF(file){
  if (file.size > MAX_PDF_MB * 1024 * 1024) throw new Error('!O PDF "' + file.name + '" tem ' + (file.size / 1048576).toFixed(1) + ' MB. O limite é ' + MAX_PDF_MB + ' MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let doc;
  try { doc = await PDFLib.PDFDocument.load(bytes); }
  catch(e){
    if (/encrypt/i.test(String(e && e.message))) throw new Error('!O PDF "' + file.name + '" é protegido (criptografado) e não pode ser anexado. Tire um print ou salve como imagem e anexe pela Galeria.');
    throw new Error('!Não consegui abrir o PDF "' + file.name + '". Ele pode estar corrompido.');
  }
  const n = doc.getPageCount();
  if (!n) throw new Error('!O PDF "' + file.name + '" não tem páginas.');
  return 'data:application/pdf;name=' + encodeURIComponent(file.name || 'arquivo.pdf').replace(/[;,]/g, '_') + ';paginas=' + n + ';base64,' + b64(bytes);
}
async function reduzirFoto(file, max = 1600){
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

// ---------------------------------------------------------------- assinaturas
let LISTA_ASS = null;
async function listaAss(){ if (!LISTA_ASS) LISTA_ASS = await (await fetch('assinaturas/lista.json')).json(); return LISTA_ASS; }
async function assinaturaURL(nome){
  const l = await listaAss(); const it = l.find(x => x.nome === nome);
  // assinatura a punho (escaneada do papel, exigência da Enel) vale sempre, na frente da desenhada no celular
  const custom = it && it.punho ? null : await DB.cfgGet('ass:' + nome);
  if (custom) return custom;
  return it ? ((window.EMB && EMB['assinaturas/' + it.arquivo]) || 'assinaturas/' + it.arquivo) : null;
}
async function renderConfig(){
  const box = $('#listaAss'); box.innerHTML = '';
  for (const { nome, punho } of await listaAss()) {
    const custom = punho ? null : await DB.cfgGet('ass:' + nome);
    const src = await assinaturaURL(nome);
    box.append(el('div',{class:'item'},
      el('div',{class:'ass-item'}, el('div',{class:'n'}, nome, el('div',{class:'tag'}, punho ? 'Assinatura a punho (escaneada)' : custom ? 'Assinatura própria' : 'Modelo de teste')), src ? el('img',{src}) : null),
      punho ? null : el('div',{class:'bts'},
        el('button',{onclick: () => desenharAss(nome)}, 'Desenhar'),
        custom ? el('button',{class:'del', onclick: async () => { await DB.cfgDel('ass:' + nome); renderConfig(); }}, 'Voltar ao modelo') : null)));
  }
}
function desenharAss(nome){
  const cv = el('canvas',{class:'desenho'});
  abrirModal(el('div',{}, el('h3',{}, 'Assinatura – ' + nome), el('p',{class:'ajuda'}, 'Assine com o dedo dentro do quadro.'), cv,
    el('div',{class:'bts'},
      el('button',{class:'secundario', onclick: () => limpar()}, 'Limpar'),
      el('button',{class:'secundario', onclick: fecharModal}, 'Cancelar'),
      el('button',{class:'primario', onclick: salvar}, 'Salvar'))));
  const r = cv.getBoundingClientRect(), dpr = 2;
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const g = cv.getContext('2d'); g.lineWidth = 3.2 * dpr; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#142878';
  let des = false, usado = false, ult = null;
  const pos = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * dpr, (e.clientY - b.top) * dpr]; };
  cv.onpointerdown = e => { des = true; usado = true; ult = pos(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!des) return; const p = pos(e); g.beginPath(); g.moveTo(...ult); g.lineTo(...p); g.stroke(); ult = p; };
  cv.onpointerup = cv.onpointercancel = () => des = false;
  function limpar(){ g.clearRect(0,0,cv.width,cv.height); usado = false; }
  async function salvar(){
    if (!usado) { toast('Assine antes de salvar'); return; }
    await DB.cfgSet('ass:' + nome, await comNome(recortar(cv), nome)); fecharModal(); renderConfig(); toast('Assinatura salva');
  }
}
function comNome(src, nome){
  // devolve uma promessa com a imagem: assinatura em cima e o nome impresso embaixo
  return new Promise(res => { const i = new Image(); i.onload = () => {
    const fs = Math.max(22, Math.round(i.height * 0.22)), W = Math.max(i.width, fs * nome.length * 0.62), H = i.height + fs + 6;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.drawImage(i, (W - i.width) / 2, 0);
    g.fillStyle = '#000'; g.font = 'bold ' + fs + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
    g.fillText(nome, W / 2, H - 2); res(c.toDataURL('image/png')); }; i.src = src; });
}
function recortar(cv){
  const g = cv.getContext('2d'), d = g.getImageData(0,0,cv.width,cv.height).data;
  let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y*cv.width + x)*4 + 3] > 10) { if (x<x0)x0=x; if (x>x1)x1=x; if (y<y0)y0=y; if (y>y1)y1=y; }
  const m = 8; x0 = Math.max(0,x0-m); y0 = Math.max(0,y0-m); x1 = Math.min(cv.width,x1+m); y1 = Math.min(cv.height,y1+m);
  const o = document.createElement('canvas'); o.width = x1-x0; o.height = y1-y0;
  o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}

// ---------------------------------------------------------------- modal
function abrirModal(conteudo){ const c = $('#modalConteudo'); c.innerHTML = ''; c.append(conteudo); $('#modal').hidden = false; }
function fecharModal(){ $('#modal').hidden = true; }
function confirmar(msg, sim){
  abrirModal(el('div',{}, el('h3',{}, msg), el('div',{class:'bts'},
    el('button',{class:'secundario', onclick: fecharModal}, 'Cancelar'),
    el('button',{class:'primario', onclick: () => { fecharModal(); sim(); }}, 'Confirmar'))));
}

// ---------------------------------------------------------------- geração do PDF
let LAYOUT = null;
const bytesDe = async url => new Uint8Array(await (await fetch(url)).arrayBuffer());
async function bytesDeURL(src){ if (src.startsWith('data:')) { const b = atob(src.split(',')[1]); const u = new Uint8Array(b.length); for (let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; } return bytesDe(src); }

function valorPDF(f, k){
  let v = f[k];
  if (k === 'data') return dataBR(v);
  if (k === 'br0' && v) return String(v).toUpperCase().replace(/^\s*BR0\s*/,'').trim();
  if (v === undefined || v === null) return '';
  return String(v).toUpperCase().replace(/\r/g,'');
}
function quebrar(txt, font, size, larg){
  const linhas = [];
  for (const par of txt.split('\n')) {
    let atualL = '';
    for (const pal of par.split(/\s+/).filter(Boolean)) {
      const t = atualL ? atualL + ' ' + pal : pal;
      if (font.widthOfTextAtSize(t, size) <= larg || !atualL) atualL = t; else { linhas.push(atualL); atualL = pal; }
    }
    linhas.push(atualL);
  }
  return linhas;
}
function desenharTexto(page, d, txt, fontes){
  const font = d.bold ? fontes.b : fontes.r;
  const pad = 1.5, larg = d.xr - d.xl - 2*pad;
  let size = d.size, linhas, lh;
  const altura = d.top - d.bot;
  if (d.rows > 1) {
    for (;;) {
      lh = size * 1.18; linhas = quebrar(txt, font, size, larg);
      const cabe = Math.max(1, Math.floor((altura - 1) / lh));
      if (linhas.length <= cabe || size <= 5.5) { linhas = linhas.slice(0, cabe); break; }
      size -= 0.5;
    }
  } else {
    txt = txt.replace(/\s*\n\s*/g,' ');
    while (font.widthOfTextAtSize(txt, size) > larg && size > 6.5) size -= 0.25;
    linhas = [txt]; lh = size * 1.18;
    if (font.widthOfTextAtSize(txt, size) > larg) {       // não coube: usa 2 linhas pequenas dentro da mesma célula
      size = Math.min(d.size, (altura - 0.5) / 2.2);
      for (;;) { linhas = quebrar(txt, font, size, larg); if (linhas.length <= 2 || size <= 4.5) break; size -= 0.25; }
      lh = size * 1.1;
      if (linhas.length > 2) { linhas = linhas.slice(0, 2); let u = linhas[1];
        while (u && font.widthOfTextAtSize(u + '…', size) > larg) u = u.slice(0, -1); linhas[1] = u + '…'; }
      const n2 = linhas.length, cy = (d.top + d.bot) / 2, desc = size * 0.3;
      const cor2 = PDFLib.rgb(0, 0, 0)   /* preenchimento sempre preto */;
      linhas.forEach((ln, i) => {
        const w = font.widthOfTextAtSize(ln, size);
        const x = d.h === 'center' ? (d.xl + d.xr) / 2 - w / 2 : d.x0;
        page.drawText(ln, { x, y: cy + (n2 / 2 - i - 1) * lh + desc, size, font, color: cor2 });
      });
      return;
    }
  }
  const n = linhas.length;
  let y0 = d.base;                                     // linha de base de referência (posição real do Excel)
  if (d.v === 'center') y0 = d.base + (n - 1) * lh / 2;
  else if (d.v === 'bottom') y0 = d.base + (n - 1) * lh;
  const ajuste = (d.size - size) * 0.35;               // fonte reduzida: mantém o texto centralizado na linha
  const cor = PDFLib.rgb(0, 0, 0)   /* preenchimento sempre preto */;
  linhas.forEach((ln, i) => {
    const w = font.widthOfTextAtSize(ln, size);
    const x = d.h === 'center' ? (d.xl + d.xr) / 2 - w / 2 : d.x0;
    page.drawText(ln, { x, y: y0 - i * lh + ajuste, size, font, color: cor });
  });
  return { x: d.h === 'center' ? (d.xl + d.xr)/2 : d.x0, size };
}
async function gerarPDF(f){
  if (!LAYOUT) LAYOUT = await (await fetch('layout.json')).json();
  const { PDFDocument, rgb } = PDFLib;
  const doc = await PDFDocument.load(await bytesDe('template.pdf'));
  doc.registerFontkit(fontkit);
  const fontes = { r: await doc.embedFont(await bytesDe('fonts/Carlito-Regular.ttf'), { subset:false }),
                   b: await doc.embedFont(await bytesDe('fonts/Carlito-Bold.ttf'), { subset:false }) };
  const pags = doc.getPages();
  f.resp_processo = respProcesso(f); Object.assign(f, FIXOS); f.ass_viab = f.resp_viab || f.ass_viab || '';
  for (const [k, d] of Object.entries(LAYOUT.text)) {
    if (k === 'ass_viab' || k === 'ass_aprov') continue;
    const v = valorPDF(f, k); if (!v) continue;
    desenharTexto(pags[d.p], d, v, fontes);
  }
  for (const [k, d] of Object.entries(LAYOUT.check)) {
    if (!f[k]) continue;
    const w = fontes.r.widthOfTextAtSize('X', d.size);
    pags[d.p].drawText('X', { x: d.cx - w/2, y: d.base, size: d.size, font: fontes.r, color: rgb(0,0,0) });
  }
  // assinaturas (viabilizador e aprovador): a imagem ocupa o espaço do campo
  for (const k of ['ass_viab', 'ass_aprov']) {
    if (!f[k]) continue;
    const src = await assinaturaURL(f[k]);
    const d = LAYOUT.text[k];
    if (src) {
      const b = await bytesDeURL(src);
      const img = src.startsWith('data:image/jpeg') ? await doc.embedJpg(b) : await doc.embedPng(b);
      // assinatura a punho: maior e um pouco abaixo do centro, passando por cima das linhas do campo como no papel
      const punho = !!((await listaAss()).find(x => x.nome === f[k] && x.punho));
      const recuo = punho ? 6 : 0;   // a punho pode começar um pouco antes, no espaço livre depois do rótulo
      const maxH = punho ? 30 : 17.5, maxW = d.xr - d.xl - 2 + recuo;
      const esc = Math.min(maxH / img.height, maxW / img.width);
      const w = img.width * esc, h = img.height * esc, cy = (d.top + d.bot) / 2 - (punho ? 2 : 0);
      pags[d.p].drawImage(img, { x: d.xl + 1 - recuo, y: cy - h / 2, width: w, height: h });
    } else desenharTexto(pags[d.p], d, valorPDF(f, k), fontes);
  }
  await paginasFotos(doc, fontes, f, 'fotos_local', 'FOTOS DO LOCAL', 2);
  await paginasFotos(doc, fontes, f, 'fotos_croqui', 'CROQUI', 1);
  doc.setTitle('PRÉ APR ' + (f.projeto || '')); doc.setAuthor('Proenergy'); doc.setCreator('App PRÉ APR Proenergy ' + VERSAO);
  return doc.save();
}
async function paginasFotos(doc, fontes, f, k, titulo, porPag){
  const fotos = f[k] || []; if (!fotos.length) return;
  const { rgb, degrees } = PDFLib;
  // cada foto vira 1 item; cada página de um PDF anexado vira 1 item (vetorial, sem perder qualidade)
  const itens = [];
  for (const src of fotos) {
    const b = await bytesDeURL(src);
    if (ehPDF(src)) {
      const orig = await PDFLib.PDFDocument.load(b, { ignoreEncryption: true });
      const idx = orig.getPageIndices(), emb = await doc.embedPdf(orig, idx);
      idx.forEach((ix, j) => {
        const rot = ((orig.getPage(ix).getRotation().angle % 360) + 360) % 360;
        const ep = emb[j], deitado = rot === 90 || rot === 270;
        itens.push({ ep, rot, w: deitado ? ep.height : ep.width, h: deitado ? ep.width : ep.height });
      });
    } else {
      const img = src.startsWith('data:image/png') ? await doc.embedPng(b) : await doc.embedJpg(b);
      itens.push({ img, w: img.width, h: img.height });
    }
  }
  const total = itens.length;
  for (let i = 0; i < total; i += porPag) {
    const grupo = itens.slice(i, i + porPag);
    // página do croqui vinda de PDF em formato paisagem: a folha do anexo também fica deitada
    const paisagem = porPag === 1 && grupo[0].ep && grupo[0].w > grupo[0].h;
    const W = paisagem ? 841.89 : 595.28, H = paisagem ? 595.28 : 841.89, M = 36;
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: M, y: H - M - 34, width: W - 2*M, height: 34, borderColor: rgb(0,0,0), borderWidth: 0.8 });
    p.drawText('ANEXO 1 - PRÉ APR · ' + titulo, { x: M + 8, y: H - M - 15, size: 11, font: fontes.b });
    const info = ['PROJETO: ' + (f.projeto || '-'), 'ENDEREÇO: ' + (f.endereco || '-'), 'DATA: ' + dataBR(f.data)].join('    ');
    let sz = 8.5; while (fontes.r.widthOfTextAtSize(info, sz) > W - 2*M - 16 && sz > 6) sz -= 0.25;
    p.drawText(info, { x: M + 8, y: H - M - 28, size: sz, font: fontes.r, color: rgb(.25,.25,.25) });
    const topo = H - M - 44, base = M + 14, alturaTot = topo - base, gap = 12;
    const hCel = (alturaTot - gap * (porPag - 1)) / porPag, wCel = W - 2*M;
    grupo.forEach((it, j) => {
      const yCel = topo - (j + 1) * hCel - j * gap;
      const esc = Math.min((wCel - 8) / it.w, (hCel - 22) / it.h);
      const w = it.w * esc, h = it.h * esc;
      const bx = M + (wCel - w)/2, by = yCel + 16 + (hCel - 22 - h)/2;
      if (it.img) p.drawImage(it.img, { x: bx, y: by, width: w, height: h });
      else {
        // tamanho sem a rotação; a rotação da página original (/Rotate) é reaplicada no desenho
        const ew = it.ep.width * esc, eh = it.ep.height * esc;
        const pos = { 0: [bx, by], 90: [bx, by + ew], 180: [bx + ew, by + eh], 270: [bx + eh, by] }[it.rot] || [bx, by];
        p.drawPage(it.ep, { x: pos[0], y: pos[1], width: ew, height: eh, rotate: degrees(-it.rot) });
      }
      p.drawRectangle({ x: M, y: yCel, width: wCel, height: hCel, borderColor: rgb(.6,.6,.6), borderWidth: 0.5 });
      p.drawText((titulo === 'CROQUI' ? 'Croqui ' : 'Foto ') + (i + j + 1) + ' de ' + total, { x: M + 6, y: yCel + 5, size: 8, font: fontes.r, color: rgb(.3,.3,.3) });
    });
  }
}
function b64(bytes){ let s = ''; const c = 0x8000; for (let i = 0; i < bytes.length; i += c) s += String.fromCharCode.apply(null, bytes.subarray(i, i + c)); return btoa(s); }

// obrigatórios: sem eles o PDF não é gerado
function obrigatorios(f){
  const out = [];
  for (const [k, l] of [['projeto','Número PROJETO'],['endereco','Endereço'],['tipo_inst','Tipo de Inst.']]) if (!f[k]) out.push({ k, l });
  for (const s of SCHEMA) {
    if (s.quando && !f[s.quando]) continue;
    for (const it of s.itens) if (it.t === 'sn' && !f[it.sim] && !f[it.nao]) out.push({ k: it.sim, l: it.label });
  }
  return out;
}
// recomendados: avisa, mas deixa gerar
function faltando(f){
  const req = [['descricao','Descrição da Atividade'],['resp_viab','Resp. Viabilidade'],['ass_aprov','Ass. Aprovador'],['diretoria','Diretoria'],['gerencia','Gerência'],['contrato','Nº Contrato']];
  const out = req.filter(([k]) => !f[k]).map(([,l]) => l);
  if (!f.exec_5ro && !f.exec_lv && !f.exec_bt && !f.exec_livre) out.push('Execução da Atividade');
  return out;
}
function limparFalta(no){ const c = no && no.closest('.campo'); if (c) c.classList.remove('falta'); }
function marcarFaltas(lista){
  document.querySelectorAll('.campo.falta').forEach(c => c.classList.remove('falta'));
  let primeiro = null;
  for (const { k } of lista) {
    const n = document.querySelector('[data-req="' + k + '"]'); if (!n) continue;
    const c = n.closest('.campo'); c.classList.add('falta'); if (!primeiro) primeiro = c;
  }
  if (primeiro) primeiro.scrollIntoView({ behavior:'smooth', block:'center' });
}
async function acaoGerar(forcar){
  if (!LIVRE) {
    if (!DONO) { abrirModal(el('div',{}, el('h3',{}, 'Usuário sem permissão'), el('p',{class:'ajuda'}, 'Seu usuário não está na lista de responsáveis da PRÉ APR. Fale com o supervisor.'),
      el('div',{class:'bts'}, el('button',{class:'primario', onclick: fecharModal}, 'OK')))); return; }
    atual.resp_viab = atual.ass_viab = DONO;
  }
  if (!atual.br0 && BR0S[atual.resp_viab]) atual.br0 = BR0S[atual.resp_viab];
  await salvarAgora();
  const obrig = obrigatorios(atual);
  if (obrig.length) {
    abrirModal(el('div',{}, el('h3',{}, 'Preencha os campos obrigatórios'),
      el('div',{class:'aviso'}, obrig.map(o => o.l).join(' · ')),
      el('div',{class:'bts'}, el('button',{class:'primario', onclick: () => { fecharModal(); marcarFaltas(obrig); }}, 'Ir para os campos'))));
    return;
  }
  const falta = faltando(atual);
  if (falta.length && !forcar) {
    abrirModal(el('div',{}, el('h3',{}, 'Campos sem preencher'), el('div',{class:'aviso'}, falta.join(' · ')),
      el('div',{class:'bts'}, el('button',{class:'secundario', onclick: fecharModal}, 'Voltar e preencher'),
        el('button',{class:'primario', onclick: () => { fecharModal(); acaoGerar(true); }}, 'Gerar assim mesmo'))));
    return;
  }
  if (!atual.id) {                                   // pega o próximo ID reservado deste celular
    let pool = (await DB.cfgGet('ids')) || [];
    if (!pool.length) { abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), 'Buscando ID…')); await sincronizar(true); pool = (await DB.cfgGet('ids')) || []; }
    if (!pool.length) {
      const sv = await servidor();
      abrirModal(el('div',{}, el('h3',{}, 'Sem ID disponível'),
        el('p',{class:'ajuda'}, !(await DB.cfgGet('dono')) ? 'Escolha o responsável deste celular na engrenagem (⚙) para liberar os IDs.' : sv ? 'Este celular usou todos os IDs reservados. Conecte à internet (dados ou Wi-Fi) e toque em Tentar de novo.'
                                   : 'O servidor ainda não foi configurado neste celular. Toque na engrenagem (⚙) e cole o endereço do servidor.'),
        el('div',{class:'bts'}, el('button',{class:'secundario', onclick: fecharModal}, 'Fechar'),
          sv ? el('button',{class:'primario', onclick: () => { fecharModal(); acaoGerar(true); }}, 'Tentar de novo') : null)));
      return;
    }
    atual.id = String(pool.shift()); await DB.cfgSet('ids', pool); await salvarAgora();
    renderForm();
  }
  // correção: PDF já gerado e formulário alterado → nova data/hora e contagem de correções
  const correcao = !!(atual.pdfNome && atual.alteradoAposPDF);
  if (correcao) { atual.data = hojeISO(); atual.hora = agoraHM(); atual.correcoes = (atual.correcoes || 0) + 1; }
  abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), correcao ? 'Gerando o PDF corrigido…' : 'Gerando o PDF…'));
  try {
    const bytes = await gerarPDF(atual);
    atual.alteradoAposPDF = false;
    atual.pdfB64 = b64(bytes); atual.pdfPendente = true; atual.enviado = false;
    await evento(correcao ? 'corrigiu PDF' : 'gerou PDF', 'ID ' + atual.id + (atual.projeto ? ' · projeto ' + atual.projeto : '') + (correcao ? ' · correção ' + atual.correcoes + ' · nova data ' + dataBR(atual.data) + ' ' + atual.hora : ''));
    if (correcao) renderForm();
    const nome = 'PRE_APR_ID' + atual.id + '_' + (atual.projeto || 'SEM_PROJETO') + '_' + (atual.data || '').split('-').reverse().join('-') + '_' + (atual.hora || '').replace(':','h') + '.pdf';
    if (Android) {
      // o PDF não vai mais para Downloads sozinho: só se a pessoa tocar em "Baixar PDF"
      const pdf64 = atual.pdfB64;
      atual.pdfNome = nome; await salvarAgora();
      let uriTemp = '';
      const temp = () => { if (!uriTemp) uriTemp = (typeof Android.pdfTemporario === 'function' ? Android.pdfTemporario(pdf64, nome) : Android.salvarPdf(pdf64, nome)) || ''; if (!uriTemp) toast('Não consegui preparar o PDF'); return uriTemp; };
      const onde = el('p',{class:'ajuda'}, nome);
      const st = el('p',{class:'ajuda'}, '⏳ Enviando para o Drive…');
      const bBaixar = el('button',{class:'secundario', onclick: () => {
        const uri = Android.salvarPdf(pdf64, nome);
        if (!uri) { toast('Não consegui salvar em Downloads'); return; }
        onde.textContent = 'Salvo em Downloads › PRE APR › ' + nome; bBaixar.textContent = '✔ Baixado'; bBaixar.disabled = true; toast('PDF salvo em Downloads › PRE APR', 3500);
      }}, '⬇ Baixar PDF');
      abrirModal(el('div',{}, el('h3',{}, 'PDF pronto ✔ · ID ' + atual.id), onde, st,
        el('div',{class:'bts'},
          el('button',{class:'secundario', onclick: () => { const u = temp(); if (u) Android.abrir(u); }}, 'Abrir'),
          el('button',{class:'primario', onclick: () => { const u = temp(); if (u) Android.compartilhar(u); }}, 'Compartilhar'),
          bBaixar,
          el('button',{class:'secundario', onclick: fecharModal}, 'Fechar'))));
      sincronizar().then(() => DB.get(atual.uid)).then(f => { st.textContent = f && f.enviado ? '☁ Enviado para a pasta do Drive' : '⏳ Sem internet agora: o envio para o Drive será feito automaticamente depois.'; });
    } else {
      atual.pdfNome = nome; await salvarAgora();
      const blob = new Blob([bytes], { type:'application/pdf' }), url = URL.createObjectURL(blob);
      let arq = null; try { arq = new File([blob], nome, { type:'application/pdf' }); } catch (e) {}
      const podeShare = !!(arq && navigator.canShare && navigator.canShare({ files:[arq] }));
      const baixar = () => { const a = el('a',{href:url, download:nome}); document.body.append(a); a.click(); a.remove(); };
      // não baixa sozinho: a pessoa escolhe "Baixar PDF" (no iPhone, "Salvar / Compartilhar")
      const st = el('p',{class:'ajuda'}, '⏳ Enviando para o Drive…');
      abrirModal(el('div',{}, el('h3',{}, 'PDF pronto ✔ · ID ' + atual.id), el('p',{class:'ajuda'}, nome), st,
        el('div',{class:'bts'},
          podeShare ? el('button',{class:'primario', onclick: () => navigator.share({ files:[arq], title: nome }).catch(() => {})}, EH_IOS ? 'Salvar / Compartilhar' : 'Compartilhar') : null,
          el('button',{class:'secundario', onclick: () => window.open(url)}, 'Abrir'),
          !EH_IOS ? el('button',{class:'secundario', onclick: baixar}, '⬇ Baixar PDF') : null,
          el('button',{class:'secundario', onclick: fecharModal}, 'Fechar'))));
      sincronizar().then(() => DB.get(atual.uid)).then(f => { st.textContent = f && f.enviado ? '☁ Enviado para a pasta do Drive' : '⏳ Sem internet agora: o envio para o Drive acontece quando o app for aberto com sinal.'; });
    }
  } catch (e) {
    console.error(e);
    abrirModal(el('div',{}, el('h3',{}, 'Erro ao gerar o PDF'), el('p',{}, String(e && e.message || e)), el('div',{class:'bts'}, el('button',{class:'primario', onclick: fecharModal}, 'OK'))));
  }
}
window.__gerarPDFbase64 = async f => b64(await gerarPDF(f));   // usado nos testes


// ---------------------------------------------------------------- servidor (planilha Controle PRÉ APR) e sincronização
const HTTP_PEND = {};
window.__httpResp = (id, status, texto) => { const p = HTTP_PEND[id]; if (!p) return; delete HTTP_PEND[id];
  if (status >= 200 && status < 300) { try { p.res(JSON.parse(texto)); } catch (e) { p.rej(new Error('resposta inválida do servidor')); } }
  else p.rej(new Error(status ? 'HTTP ' + status : 'sem conexão com o servidor')); };
// O iPhone às vezes bloqueia o POST para o Google ("Load failed"). Nesse caso o app passa a usar:
//  - script (GET com callback) para login, IDs e eventos   - formulário escondido para o PDF, conferido depois
let MODO_ALT = false;
const espera = ms => new Promise(r => setTimeout(r, ms));
function jsonp(url, obj, ms = 30000){
  return new Promise((res, rej) => {
    const cb = '__jp' + Date.now() + Math.floor(Math.random() * 1e6), sc = document.createElement('script');
    const limpar = () => { clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } sc.remove(); };
    const t = setTimeout(() => { limpar(); rej(new Error('sem conexão com o servidor (tempo esgotado)')); }, ms);
    window[cb] = r => { limpar(); res(r); };
    sc.onerror = () => { limpar(); rej(new Error('sem conexão com o servidor (script)')); };
    sc.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'cb=' + cb + '&d=' + encodeURIComponent(JSON.stringify(obj));
    document.head.append(sc);
  });
}
function postFormulario(url, obj){
  return new Promise(res => {
    const nm = '__fp' + Date.now(), ifr = document.createElement('iframe'), f = document.createElement('form'), i = document.createElement('input');
    ifr.name = nm; ifr.style.display = 'none'; f.method = 'POST'; f.action = url; f.target = nm; f.style.display = 'none';
    i.type = 'hidden'; i.name = 'd'; i.value = JSON.stringify(obj); f.append(i); document.body.append(ifr, f);
    let fim = false; const acabou = () => { if (fim) return; fim = true; setTimeout(() => { f.remove(); ifr.remove(); }, 2000); res(); };
    ifr.onload = acabou; setTimeout(acabou, 180000); f.submit();
  });
}
async function viaAlternativa(url, obj){
  if (obj.acao === 'enviar') {
    await postFormulario(url, obj);
    const conf = Object.assign({}, obj, { acao: 'conferir_envio' }); delete conf.pdf;
    for (let i = 0; i < 10; i++) {
      const r = await jsonp(url, conf);
      if (!r || !r.ok) return r;
      if (r.chegou) return { ok: true, url: r.url };
      await espera(3000);
    }
    throw new Error('sem conexão com o servidor (PDF não confirmado)');
  }
  if (obj.eventos && obj.eventos.length) {      // a URL tem limite: manda os eventos em partes
    const fila = obj.eventos.slice(); obj = Object.assign({}, obj, { eventos: [] });
    while (fila.length) {
      const parte = fila.splice(0, 12);
      if (!fila.length && obj.acao === 'eventos') { obj.eventos = parte; break; }
      const r = await jsonp(url, Object.assign({}, obj, { acao: 'eventos', eventos: parte }));
      if (!r || !r.ok) return r;
    }
  }
  return jsonp(url, obj);
}
async function httpPost(url, obj){
  const corpo = JSON.stringify(obj);
  if (Android && Android.http) return new Promise((res, rej) => {
    const id = 'r' + Date.now() + Math.random().toString(36).slice(2);
    HTTP_PEND[id] = { res, rej }; Android.http(id, url, corpo);
  });
  if (MODO_ALT) return viaAlternativa(url, obj);
  let r;
  try { r = await fetch(url, { method:'POST', body: corpo, headers:{ 'Content-Type':'text/plain;charset=utf-8' } }); }
  catch (e) {
    try { MODO_ALT = true; return await viaAlternativa(url, obj); }
    catch (e2) { MODO_ALT = false; throw new Error('sem conexão com o servidor (' + (e && e.message || e) + ' / ' + (e2 && e2.message || e2) + ')'); }
  }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function servidor(){ return (await DB.cfgGet('servidor')) || SERVIDOR_PADRAO; }
async function aparelho(){
  let a = await DB.cfgGet('aparelho');
  if (!a) { a = (Android ? 'CEL-' : EH_IOS ? 'IOS-' : 'WEB-') + Math.random().toString(36).slice(2, 6).toUpperCase(); await DB.cfgSet('aparelho', a); }
  return a;
}
function modeloAparelho(){
  const m = (navigator.userAgent.match(/\(([^)]+)\)/) || [,''])[1];
  return m.replace(/^Linux;\s*/,'').replace(/;\s*wv$/,'');
}
async function chamar(acao, extra){
  const url = await servidor(); if (!url) throw new Error('servidor não configurado');
  const ses = (await DB.cfgGet('sessao')) || {};
  const r = await httpPost(url, Object.assign({ token: TOKEN, acao, usuario: ses.usuario || '', sessao: ses.sessao || '',
    responsavel: (await DB.cfgGet('dono')) || '', aparelho: await aparelho(), modelo: modeloAparelho(), versao: VERSAO }, extra || {}));
  if (r && r.sair) { await encerrarSessao(r.erro || 'Seu acesso foi encerrado. Entre de novo.'); throw new Error('acesso negado'); }
  if (!r || !r.ok) throw new Error((r && r.erro) || 'falha no servidor');
  return r;
}

// ---------------------------------------------------------------- acesso (mesmo cadastro do app Localiza Obras)
const VALIDADE_OFFLINE = 7 * 24 * 3600 * 1000;   // dias que o app funciona sem revalidar o acesso
// erros do app: vão para a mesma fila de eventos (aba de acessos), no máximo 10 por abertura e sem repetir
(function(){
  let n = 0; const vistos = {};
  const anota = m => { m = String(m || 'erro').slice(0, 110); if (n >= 10 || vistos[m]) return; vistos[m] = 1; n++; try { evento('erro', m); } catch (e) {} };
  window.addEventListener('error', e => anota((e.message || 'erro') + (e.lineno ? ' @' + e.lineno : '')));
  window.addEventListener('unhandledrejection', e => anota('promessa: ' + ((e.reason && e.reason.message) || e.reason)));
})();
async function evento(nome, detalhe){
  const fila = (await DB.cfgGet('eventos')) || [];
  fila.push({ quando: Date.now(), evento: nome, detalhe: detalhe || '' });
  await DB.cfgSet('eventos', fila.slice(-300));
}
async function enviarEventos(){
  const fila = (await DB.cfgGet('eventos')) || [];
  if (!fila.length) return;
  await chamar('eventos', { eventos: fila });
  const resto = ((await DB.cfgGet('eventos')) || []).slice(fila.length);
  await DB.cfgSet('eventos', resto);
}
const norm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
function nomeDaLista(nome){ return NOMES_VIAB.find(n => norm(n) === norm(nome)) || ''; }
async function encerrarSessao(msg){
  await DB.cfgDel('sessao');
  atual = null; fecharModal();
  mostrarLogin(msg);
}
function mostrarLogin(msg){
  mostrar('login');
  const u = $('#loginUsuario'); $('#loginMsg').textContent = msg || ''; $('#loginMsg').hidden = !msg;
  DB.cfgGet('ultimoUsuario').then(v => { if (v && !u.value) u.value = v; });
}
async function fazerLogin(){
  const usuario = $('#loginUsuario').value.trim().toLowerCase(), senha = $('#loginSenha').value.trim();
  const msg = $('#loginMsg'), bt = $('#btnEntrar');
  if (!usuario || !senha) { msg.textContent = 'Informe usuário e senha.'; msg.hidden = false; return; }
  bt.disabled = true; bt.textContent = 'Entrando…'; msg.hidden = true;
  try {
    const url = await servidor();
    const r = await httpPost(url, { token: TOKEN, acao:'login', usuario, senha, aparelho: await aparelho(), modelo: modeloAparelho(), versao: VERSAO });
    if (!r || !r.ok) throw new Error((r && r.erro) || 'falha no servidor');
    await DB.cfgSet('sessao', { usuario: r.usuario, nome: r.nome, funcao: r.funcao, sessao: r.sessao, livre: !!r.livre, validado: Date.now() });
    await DB.cfgSet('ultimoUsuario', r.usuario);
    const n = nomeDaLista(r.nome); if (n) await DB.cfgSet('dono', n); else await DB.cfgDel('dono');
    await carregarPerfil();
    $('#loginSenha').value = '';
    await renderLista(); mostrar('lista'); toast('Bem-vindo, ' + r.nome);
    sincronizar(true);
  } catch (e) {
    msg.textContent = /conex/.test(e.message) ? 'Não consegui falar com o servidor. Confira a internet e tente de novo. Detalhe: ' + e.message.replace(/^sem conexão com o servidor\s*/,'') : e.message; msg.hidden = false;
  } finally { bt.disabled = false; bt.textContent = 'Entrar'; }
}
async function sair(){
  const pend = (await DB.all()).filter(f => f.pdfPendente).length;
  confirmar((pend ? pend + ' PDF(s) ainda não foram enviados ao Drive e ficam guardados neste celular. ' : '') + 'Sair do aplicativo neste celular?', async () => {
    await evento('logout', '');
    try { await enviarEventos(); } catch (e) {}
    await encerrarSessao('');
  });
}
// na abertura: precisa de sessão; revalida no servidor quando há internet
async function verificarAcesso(){
  await carregarPerfil();
  const ses = await DB.cfgGet('sessao');
  if (!ses) { mostrarLogin(''); return false; }
  await evento('abriu app', '');
  try {
    const r = await chamar('validar', { eventos: (await DB.cfgGet('eventos')) || [] });
    await DB.cfgSet('eventos', []);
    ses.validado = Date.now(); ses.nome = r.nome || ses.nome; ses.funcao = r.funcao || ses.funcao; ses.livre = !!r.livre; await DB.cfgSet('sessao', ses);
    await carregarPerfil();
  } catch (e) {
    if (!(await DB.cfgGet('sessao'))) return false;                       // acesso negado: já foi para o login
    if (Date.now() - (ses.validado || 0) > VALIDADE_OFFLINE) {
      await encerrarSessao('Faz mais de 7 dias que o acesso não é confirmado. Conecte à internet e entre de novo.');
      return false;
    }
  }
  return true;
}
let sincronizando = null;
function sincronizar(silencioso){
  if (sincronizando) return sincronizando;
  sincronizando = (async () => {
    const url = await servidor(); if (!url) return { ok:false, erro:'sem servidor' };
    if (!(await DB.cfgGet('sessao'))) return { ok:false, erro:'sem login' };
    let erro = null;
    try { await enviarEventos(); } catch (e) { if (!(await DB.cfgGet('sessao'))) return { ok:false, erro:'acesso negado' }; }
    try {   // 1) completa a reserva de IDs
      const pool = (await DB.cfgGet('ids')) || [];
      const usadosLocais = async () => (await DB.all()).filter(f => f.id && !f.enviado).map(f => Number(f.id));
      const r = await chamar('reservar', { tem: pool.length, v2: true, usados: await usadosLocais() });
      if (Array.isArray(r.ids) && !('novos' in r)) {      // servidor antigo: só manda os novos
        if (r.ids.length) await DB.cfgSet('ids', pool.concat(r.ids));
      } else if (Array.isArray(r.ids)) {          // o servidor manda a lista completa deste aparelho
        const usados = await usadosLocais();
        await DB.cfgSet('ids', r.ids.map(Number).filter(i => usados.indexOf(i) < 0));
      }
    } catch (e) { erro = e; }
    if (!erro) {   // 2) envia os PDFs pendentes
      for (const f of await DB.all()) {
        if (!f.pdfPendente || !f.pdfB64 || !f.id) continue;
        try {
          const r = await chamar('enviar', { id: f.id, pdf: f.pdfB64, nome: f.pdfNome || ('PRE_APR_ID' + f.id + '.pdf'),
            projeto: f.projeto || '', endereco: f.endereco || '', data: f.data || '', responsavel: f.resp_viab || '', correcao: f.correcoes || 0 });
          const upd = { pdfPendente: false, enviado: true, linkDrive: r.url || '', pdfB64: null };
          Object.assign(f, upd); await DB.put(f);
          if (atual && atual.uid === f.uid) Object.assign(atual, upd);
        } catch (e) { erro = e; break; }
      }
    }
    await DB.cfgSet('ultimaSync', { quando: Date.now(), erro: erro ? String(erro.message || erro) : '' });
    if (tela === 'lista') renderLista(); else pintarStatusSync();
    return { ok: !erro, erro };
  })().finally(() => { sincronizando = null; });
  return sincronizando;
}
async function pintarStatusSync(){
  const box = $('#statusSync'); if (!box) return;
  const url = await servidor(), pool = (await DB.cfgGet('ids')) || [], us = await DB.cfgGet('ultimaSync');
  const pend = (await DB.all()).filter(f => f.pdfPendente).length;
  box.innerHTML = '';
  if (!url) { box.append(el('div',{class:'aviso'}, 'Servidor não configurado: toque na engrenagem (⚙) para configurar este celular.')); return; }
  if (!(await DB.cfgGet('dono'))) { box.append(el('div',{class:'aviso'}, LIVRE ? 'Escolha o responsável padrão na engrenagem (⚙).' : 'Seu usuário não está na lista de responsáveis da PRÉ APR. Fale com o supervisor.')); }
  box.append(el('div',{class:'sync'},
    el('div',{}, el('b',{}, 'IDs reservados: '), pool.length ? pool.join(', ') : 'nenhum', el('br'),
      el('b',{}, 'PDFs a enviar: '), String(pend), el('br'),
      el('span',{class:'mini'}, us ? 'Última sincronização: ' + new Date(us.quando).toLocaleString('pt-BR') + (us.erro ? ' · sem conexão' : ' · ok') : 'Ainda não sincronizou')),
    el('button',{class:'secundario', onclick: async e => { e.target.disabled = true; e.target.textContent = '…';
      const r = await sincronizar(); toast(r.ok ? 'Sincronizado' : 'Sem conexão com o servidor'); }}, 'Sincronizar')));
}
async function renderCelular(){
  const box = $('#configCelular'); box.innerHTML = '';
  const dono = (await DB.cfgGet('dono')) || '', url = (await DB.cfgGet('servidor')) || SERVIDOR_PADRAO;
  const sel = el('select',{ onchange: async e => { await DB.cfgSet('dono', e.target.value); await carregarPerfil(); toast('Responsável salvo'); if (e.target.value) sincronizar(true); } },
    el('option',{value:''}, 'Selecione…'), NOMES_VIAB.map(n => el('option',{value:n, selected: n === dono}, n)));
  const inp = el('input',{type:'text', value:url, placeholder: SERVIDOR_PADRAO || 'https://script.google.com/macros/s/…/exec', style:'text-transform:none'});
  const st = el('p',{class:'ajuda'});
  const ses = (await DB.cfgGet('sessao')) || {};
  const doLogin = !LIVRE;
  if (doLogin) sel.disabled = true;
  box.append(el('div',{class:'item'},
    el('div',{class:'usuario'}, el('div',{}, el('b',{}, ses.nome || '—'), el('div',{class:'mini'}, 'Usuário: ' + (ses.usuario || '') + (ses.funcao ? ' · ' + ses.funcao : ''))),
      el('button',{class:'secundario', onclick: sair}, 'Sair')),
    campo(LIVRE ? 'Responsável padrão (acesso livre: pode trocar em cada PRÉ APR)' : 'Responsável deste celular (vem do login)', sel),
    campo('Endereço do servidor (planilha Controle PRÉ APR)', inp),
    el('div',{class:'bts'}, el('button',{class:'primario', onclick: async () => {
      const v = inp.value.trim(); if (v) await DB.cfgSet('servidor', v); else await DB.cfgDel('servidor');
      st.textContent = 'Testando…';
      try { await chamar('ping'); st.textContent = '✔ Conectado. Reservando IDs…'; const r = await sincronizar(); st.textContent = r.ok ? '✔ Conectado e sincronizado.' : '✖ ' + r.erro; }
      catch (e) { st.textContent = '✖ ' + (e.message || e); }
    }}, 'Salvar e testar')),
    st, el('p',{class:'mini'}, 'Identificação deste aparelho: ' + await aparelho())));
}


// nomes renomeados: atualiza celulares já configurados e rascunhos
const RENOMEADOS = { 'ROBSON FLORENCIO': 'ROBSON LEITE' };
async function migrarNomes(){
  for (const [velho, novo] of Object.entries(RENOMEADOS)) {
    if ((await DB.cfgGet('dono')) === velho) await DB.cfgSet('dono', novo);
    const ult = await DB.cfgGet('ultimos');
    if (ult) { let m = false; for (const k of ['resp_viab','ass_viab']) if (ult[k] === velho) { ult[k] = novo; m = true; } if (m) await DB.cfgSet('ultimos', ult); }
    const ass = await DB.cfgGet('ass:' + velho);
    if (ass) { await DB.cfgSet('ass:' + novo, ass); await DB.cfgDel('ass:' + velho); }
    for (const f of await DB.all()) {
      if (f.enviado || f.pdfPendente) continue;          // PDF já gerado fica como está
      if (APROV_ANTIGOS[f.ass_aprov]) { f.ass_aprov = APROV_ANTIGOS[f.ass_aprov]; await DB.put(f); }
      let m = false; for (const k of ['resp_viab','ass_viab']) if (f[k] === velho) { f[k] = novo; m = true; }
      if (m) await DB.put(f);
    }
  }
}

// ---------------------------------------------------------------- início
$('#btnNova').onclick = async () => { atual = await novoForm(); await salvarAgora(); renderForm(); mostrar('form'); };
$('#btnVoltar').onclick = voltar;
$('#btnConfig').onclick = async () => { await renderCelular(); await renderConfig(); mostrar('config'); };
$('#btnGerar').onclick = () => acaoGerar(false);
$('#btnFaltam').onclick = () => { const o = obrigatorios(atual); if (o.length) marcarFaltas(o); };
$('#versaoApp').textContent = VERSAO;
document.addEventListener('visibilitychange', () => { if (document.hidden) salvarAgora(); else if (tela !== 'login') sincronizar(true); });
$('#btnEntrar').onclick = fazerLogin;
$('#loginSenha').addEventListener('keydown', e => { if (e.key === 'Enter') fazerLogin(); });
$('#verSenha').onclick = () => { const i = $('#loginSenha'); i.type = i.type === 'password' ? 'text' : 'password'; };
migrarNomes().then(verificarAcesso).then(async ok => { if (ok) { await renderLista(); mostrar('lista'); sincronizar(true); } });
window.addEventListener('online', () => sincronizar(true));
setInterval(() => { if (navigator.onLine) sincronizar(true); }, 5 * 60 * 1000);
