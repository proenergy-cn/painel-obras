/* PRÉ APR – Proenergy · preenchimento do Anexo 1 Enel e geração do PDF no layout original */
'use strict';
const VERSAO = '1.7.1-web';
const TOKEN = 'tp8MPncpsYXsDEGTNcsDjGQ7';      // igual ao do script da planilha Controle PRÉ APR
const SERVIDOR_PADRAO = 'https://script.google.com/macros/s/AKfycbz1u2vr9KnoYabnb6GIZBokXFh9lrL-5tYW1-QF0-Rr-25ktVz91CIjYKYtYm4rGNw-gw/exec';                    // URL do App da Web (pode ser colada na engrenagem)

// ---------------------------------------------------------------- cadastros
const NOMES_VIAB = ['PAULO ROBERTO','FRANCINEUDO SILVA','ROBSON LEITE','DANIEL SALDANHA','LUCIVAN FELIX',
  'FRANCISCO VAGNER','RODRIGO CASTRO','NATANAEL SANTIAGO','JOSÉ CLEILTON','MAURICIO CASTRO'];
const CONTRATOS = ['JA10180334','JA10166010'];
// BR0 de cada responsável (no PDF vai sem o prefixo "BR0", que já está impresso no formulário)
const BR0S = { 'MAURICIO CASTRO':'604561183', 'PAULO ROBERTO':'802741373', 'FRANCINEUDO SILVA':'895027283', 'ROBSON LEITE':'021900673',
  'DANIEL SALDANHA':'010685133', 'LUCIVAN FELIX':'939003093', 'FRANCISCO VAGNER':'712499663', 'RODRIGO CASTRO':'014523793',
  'NATANAEL SANTIAGO':'028124023', 'JOSÉ CLEILTON':'798316213' };
function aplicarBR0(){
  const v = BR0S[atual && atual.resp_viab]; if (!v) return;
  atual.br0 = v; const i = document.querySelector('[data-req="br0"]'); if (i) i.value = v;
}
const APROVADORES = ['FRANCINEUDO SILVA','PAULO ROBERTO','FRANCISCO VAGNER','JOSÉ CLEILTON','MAURICIO CASTRO','ROBSON LEITE','LUCIVAN FELIX','RODRIGO CASTRO'];
const APROV_ANTIGOS = { 'FRANCINEUDO':'FRANCINEUDO SILVA','PAULO':'PAULO ROBERTO','WAGNER':'FRANCISCO VAGNER','FRANCISCO WAGNER':'FRANCISCO VAGNER','CLEILTON':'JOSÉ CLEILTON','MAURICIO':'MAURICIO CASTRO','ROBSON':'ROBSON LEITE','LUCIVAN':'LUCIVAN FELIX' };
// nomes corrigidos no cadastro: o antigo (celular já configurado, rascunho, planilha) vale como o novo
const RENOMEADOS = { 'ROBSON FLORENCIO': 'ROBSON LEITE', 'FRANCISCO WAGNER': 'FRANCISCO VAGNER' };
function nomesAtuais(f){
  for (const k of ['resp_viab','ass_viab']) if (RENOMEADOS[f[k]]) f[k] = RENOMEADOS[f[k]];
  if (APROV_ANTIGOS[f.ass_aprov]) f.ass_aprov = APROV_ANTIGOS[f.ass_aprov];
}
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
    { t:'select', k:'processo', label:'Processo', opts:['OBRAS','MANUTENÇÃO','PODA','PODA EMERGÊNCIA'] },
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
    { t:'seg', k:'tipo_inst', label:'Tipo de Inst. (pode marcar mais de um)', opts:['AT','MT','BT'], multi:true },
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
    { t:'text', k:'alimentador', label:'Alimentador', ph:'Ex.: CAT01C6', max:25, dica:'A Enel exige. No PDF ele sai no fim da Descrição da Atividade, depois do que você escreveu.' },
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
let LIVRE = false, DONO = '', EU = '';      // LIVRE: usuário sem restrições (ex.: supervisor); DONO: responsável do login
async function carregarPerfil(){ const ses = (await DB.cfgGet('sessao')) || {}; LIVRE = !!ses.livre; DONO = (await DB.cfgGet('dono')) || ''; EU = pessoaDe(ses.nome); }
let atual = null;       // formulário aberto
let tela = 'lista';
let salvarT = null;
function agendarSalvar(){ clearTimeout(agendarSalvar._c); agendarSalvar._c = setTimeout(() => { if (typeof contarObrigatorios === 'function') contarObrigatorios(); }, 250); if (atual && atual.pdfNome) atual.alteradoAposPDF = true; clearTimeout(salvarT); salvarT = setTimeout(salvarAgora, 500); }
async function salvarAgora(){ if (!atual) return; clearTimeout(salvarT); atual.atualizado = Date.now(); await DB.put(atual); }

const CAMPOS_OBRA = ['diretoria','gerencia','processo','contrato','projeto','tipo','endereco','descricao','alimentador','equipamento','ci','chi','tipo_inst'];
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
  if (EU) f.pessoa = EU;
  return f;
}

// ---------------------------------------------------------------- navegação
function mostrar(t){
  tela = t;
  for (const id of ['telaLista','telaForm','telaConfig','telaLogin','telaTodas']) $('#'+id).hidden = true;
  $('#tela' + t[0].toUpperCase() + t.slice(1)).hidden = false;
  $('#btnVoltar').hidden = t === 'lista';
  $('#btnConfig').hidden = t !== 'lista';
  if (t === 'login') $('#btnVoltar').hidden = true;
  $('#subtitulo').textContent = t === 'form' ? (atual && atual.id ? 'ID ' + atual.id + ' · ' : '') + (atual && atual.projeto ? 'Projeto ' + atual.projeto : 'Novo formulário') : t === 'config' ? 'Configurações' : t === 'todas' ? 'Todas as PRÉ APR' : t === 'login' ? 'Acesso' : 'Enel CE';
  if (t === 'lista') DB.cfgGet('sessao').then(s => { if (s && tela === 'lista') $('#subtitulo').textContent = 'Enel CE · ' + s.nome; });
  window.scrollTo(0,0);
}
async function voltar(){
  if (!$('#modal').hidden) { fecharModal(); return true; }
  if (tela === 'form') { await salvarAgora(); atual = null; await renderLista(); mostrar('lista'); sincronizar(true); return true; }
  if (tela === 'config' || tela === 'todas') { mostrar('lista'); return true; }
  return false;
}
window.onAndroidBack = () => { voltar().then(h => { if (!h && Android) Android.sair(); }); return true; };

// ---------------------------------------------------------------- lista
async function renderLista(){
  const itens = (await DB.all()).filter(f => !f.trocadaPor && (LIVRE || !f.pessoa || !EU || f.pessoa === EU)).sort((a,b) => b.atualizado - a.atualizado);
  const box = $('#lista'); box.innerHTML = '';
  pintarStatusSync();
  const bt = $('#btnTodas'); if (bt) { bt.hidden = false; bt.textContent = LIVRE ? '📋 Todas as PRÉ APR' : '📋 PRÉ APR dos outros: ver e copiar'; }
  if (!itens.length) { $('#buscaBox').hidden = true; box.append(el('div',{class:'vazio'},'Nenhum formulário ainda. Toque em “Nova PRÉ APR”.')); return; }
  $('#buscaBox').hidden = !itens.length;
  for (const f of itens) {
    const nf = (f.fotos_local||[]).length + (f.fotos_croqui||[]).length;
    const busca = slug(['id ' + (f.id || ''), f.projeto, f.endereco, f.descricao, f.equipamento, dataBR(f.data), f.resp_viab, f.copiaDe ? 'copia' : '',
      f.alteradoAposPDF ? 'alterado' : f.enviado ? 'enviado' + (f.correcoes ? ' corrigido' : '') : f.pdfPendente ? 'aguardando' : 'rascunho'].join(' '));
    box.append(el('div',{class:'item', 'data-busca': busca},
      el('div',{class:'t'}, (f.id ? 'ID ' + f.id + ' · ' : '') + (f.projeto ? 'Projeto ' + f.projeto : 'Sem nº de projeto') + (f.endereco ? ' · ' + f.endereco : '')),
      el('div',{class:'badge ' + (f.alteradoAposPDF ? 'pend' : f.enviado ? 'ok' : f.pdfPendente ? 'pend' : 'rasc')},
        (f.copiaDe ? '⚠ Cópia: alterada em dois aparelhos' + (f.copiaDe === true ? '' : ' (ID ' + f.copiaDe + ')') + ' · ' : '') + (f.alteradoAposPDF ? '✎ Alterado depois do PDF: gere o PDF de novo' : f.enviado ? '☁ Enviado ao Drive' + (f.correcoes ? ' · corrigido ' + f.correcoes + 'x' : '') : f.pdfPendente ? '⏳ PDF aguardando internet para enviar' : 'Rascunho')),
      el('div',{class:'s'}, dataBR(f.data) + ' ' + (f.hora||'') + ' · ' + (f.resp_viab || 'sem responsável') + ' · ' + nf + ' anexo(s)' + (f.baseDe ? ' · feita a partir da ID ' + f.baseDe.id + (f.baseDe.resp ? ' (' + f.baseDe.resp + ')' : '') : '')),
      el('div',{class:'bts'},
        el('button',{onclick: () => abrir(f.uid)}, 'Abrir'),
        el('button',{class:'mesma-obra', onclick: async () => { atual = await novoForm(f); await salvarAgora(); renderForm(); mostrar('form');
          toast('Nova PRÉ APR' + (f.projeto ? ' do projeto ' + f.projeto : '') + ': dados do projeto já preenchidos. Preencha o restante.', 4000); }}, '+ Outra PRÉ na mesma obra'),
        el('button',{class:'del', onclick: () => confirmar(f.syncRev && f.pessoa === EU ? 'Excluir esta PRÉ APR de todos os seus aparelhos? O PDF já enviado continua no Drive.' : 'Excluir este formulário deste aparelho?', async () => { await excluirForm(f); renderLista(); })}, 'Excluir'),
      )));
  }
  filtrarLista();
}
// busca nas PRÉs da pessoa: todas as palavras digitadas têm que aparecer (sem ligar para acento ou maiúscula)
function filtrarLista(){
  const qs = slug($('#buscaMinhas').value || '').split('-').filter(Boolean), itens = [...document.querySelectorAll('#lista .item')];
  let n = 0;
  for (const i of itens) { const ok = qs.every(q => i.dataset.busca.indexOf(q) >= 0); i.hidden = !ok; if (ok) n++; }
  $('#statusBusca').textContent = !qs.length ? '' : n ? n + ' de ' + itens.length + ' PRÉ APR' + (itens.length === 1 ? '' : 's') : 'Nenhuma PRÉ APR encontrada com essa busca.';
}
// ---------------------------------------------------------------- todas as PRÉ APR (todos consultam e copiam; abrir e corrigir, só usuários livres)
let TODAS = [], FILTRO_RESP = '';
async function abrirTodas(){
  mostrar('todas'); $('#listaTodas').innerHTML = ''; $('#filtroTodas').innerHTML = '';
  $('#statusTodas').textContent = '⏳ Buscando no servidor…';
  try {
    let r, forms = [];
    try { r = await chamar('copiar_listar'); forms = r.forms || []; }
    catch (e) {      // servidor ainda sem a cópia (Sincronia antiga): o usuário livre segue como antes
      if (!/ação desconhecida/.test(String(e && e.message))) throw e;
      if (!LIVRE) throw new Error('O servidor ainda não foi atualizado para esta função. Avise o Mauricio');
      r = await chamar('listar_todas');
      try { forms = (await chamar('sync_todas')).itens || []; } catch (e2) { if (!/ação desconhecida/.test(String(e2 && e2.message))) throw e2; }
    }
    TODAS = r.itens || [];
    const porId = {}; for (const x of forms) if (x.id && (!porId[x.id] || porId[x.id].atualizado < x.atualizado)) porId[x.id] = x;
    for (const t of TODAS) t.form = porId[t.id]; FILTRO_RESP = '';
    $('#statusTodas').textContent = '';
    pintarTodas();
  } catch (e) { $('#statusTodas').textContent = '⚠ ' + (e.message || e) + (/servidor ainda/.test(String(e && e.message)) ? '.' : '. Precisa de internet.'); }
}
function pintarTodas(){
  const q = slug($('#buscaTodas').value || '');
  const resps = [...new Set(TODAS.map(f => f.resp).filter(String))].sort();
  const fb = $('#filtroTodas'); fb.innerHTML = '';
  for (const r of [''].concat(resps)) {
    const n = r ? TODAS.filter(f => f.resp === r).length : TODAS.length;
    fb.append(el('button',{class: 'chip' + (FILTRO_RESP === r ? ' ativo' : ''), onclick: () => { FILTRO_RESP = r; pintarTodas(); }},
      (r ? r.split(' ')[0] : 'Todos') + ' (' + n + ')'));
  }
  const itens = TODAS.filter(f => (!FILTRO_RESP || f.resp === FILTRO_RESP) &&
    (!q || slug([f.id, f.projeto, f.endereco, f.resp].join(' ')).indexOf(q) >= 0));
  const box = $('#listaTodas'); box.innerHTML = '';
  $('#statusTodas').textContent = itens.length + ' PRÉ APR' + (itens.length === 1 ? '' : 's');
  if (!itens.length) { box.append(el('div',{class:'vazio'}, 'Nenhuma PRÉ APR encontrada.')); return; }
  for (const f of itens.slice(0, 300)) {
    box.append(el('div',{class:'item'},
      el('div',{class:'t'}, 'ID ' + f.id + ' · ' + (f.projeto ? 'Projeto ' + f.projeto : 'Sem nº de projeto') + (f.endereco ? ' · ' + f.endereco : '')),
      el('div',{class:'badge ' + (f.status === 'CORRIGIDO' ? 'pend' : 'ok')}, f.status === 'CORRIGIDO' ? '✎ Corrigido' + (f.correcoes ? ' ' + f.correcoes + 'x' : '') : '☁ Enviado'),
      el('div',{class:'s'}, (f.resp || 'sem responsável') + ' · APR ' + (f.data || '-') + ' · enviado ' + (f.enviado || '-')),
      el('div',{class:'bts'},
        LIVRE ? el('button',{class:'primario', onclick: () => f.form ? abrirDeTodas(f.form) : abrirDoPDF(f)}, f.form ? 'Abrir e corrigir' : 'Corrigir a partir do PDF') : null,
        f.url ? el('button',{onclick: () => verPDF(f)}, 'Ver PDF') : null,
        el('button',{class:'mesma-obra', onclick: () => confirmarCopia(f)}, '⧉ Fazer uma nova a partir desta'))));
  }
  if (itens.length > 300) box.append(el('div',{class:'vazio'}, 'Mostrando as 300 mais recentes. Use a busca para achar as outras.'));
}

// ---------------------------------------------------------------- nova PRÉ APR a partir da de outra pessoa
// Só lê a original (servidor: ações "copiar_"). A nova é outro formulário, com outro ID, no nome de quem copiou.
const NAO_COPIA = ['uid','id','criado','atualizado','data','hora','resp_viab','ass_viab','br0','ass_aprov','pdfNome','pdfB64','pdfPendente','enviado','linkDrive','correcoes','corrPDF',
  'alteradoAposPDF','syncRev','syncHash','syncEm','pessoa','deOutro','trocadaPor','copiaDe','baseDe'];
const erroModal = (tit, e) => abrirModal(el('div',{}, el('h3',{}, tit), el('p',{}, String(e && e.message || e)), el('div',{class:'bts'}, el('button',{class:'primario', onclick: fecharModal}, 'OK'))));
async function baixarPDF(t, msg, acao){
  let dado = '', n = 1;
  for (let i = 0; i < n; i++) { const r = await chamar(acao, { id: t.id, parte: i }); n = r.partes; dado += r.dado; if (n > 1) msg.textContent = 'Baixando o PDF… ' + Math.round((i + 1) / n * 100) + '%'; }
  return dado;
}
async function verPDF(t){
  if (!Android) { window.open(t.url, '_blank'); return; }
  const msg = el('span',{}, 'Baixando o PDF…'); abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), msg));
  try {
    const uri = Android.pdfTemporario(await baixarPDF(t, msg, 'copiar_pdf'), t.pdf || 'PRE_APR_ID' + t.id + '.pdf'); if (!uri) throw new Error('Não consegui preparar o PDF.');
    fecharModal(); Android.abrir(uri);
  } catch (e) { erroModal('Não consegui abrir o PDF', e); }
}
function confirmarCopia(t){
  if (!LIVRE && !DONO) { erroModal('Usuário sem permissão', 'Seu usuário não está na lista de responsáveis da PRÉ APR. Fale com o supervisor.'); return; }
  abrirModal(el('div',{}, el('h3',{}, 'Nova PRÉ APR a partir da ID ' + t.id), el('p',{}, 'Vou criar outra, no seu nome e com ID novo, com tudo o que foi preenchido, as fotos e o croqui. A de ' + (t.resp || 'origem') + ' não muda.'),
    el('div',{class:'bts'}, el('button',{class:'secundario', onclick: fecharModal}, 'Cancelar'), el('button',{class:'primario', onclick: () => copiarDeOutro(t)}, 'Criar a minha'))));
}
async function copiarDeOutro(t){
  const msg = el('span',{}, 'Copiando a PRÉ APR…'); abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), msg));
  let nova, avisos = [];
  try {
    let o;
    if (t.form) {
      const quem = { uid: t.form.uid, pessoa: t.form.pessoa };
      o = JSON.parse((await chamar('copiar_ler', quem)).form);
      const refs = [...new Set(refsDe(o))], tem = {}; let feitas = 0;
      await emParalelo(refs, async ref => {
        let dado = '', n = 1;
        for (let i = 0; i < n; i++) { const r = await chamar('copiar_anexo', Object.assign({ hash: ref.slice(4), parte: i }, quem)); n = r.partes; dado += r.dado; }
        if ('anx:' + codigo(dado) !== ref) throw new Error('Uma das fotos chegou incompleta. Tente de novo.');
        tem[ref] = dado; msg.textContent = 'Copiando fotos e croqui… ' + (++feitas) + ' de ' + refs.length;
      });
      for (const k of ANEXOS) o[k] = (o[k] || []).map(s => tem[s] || s);
    } else {
      const dado = await baixarPDF(t, msg, 'copiar_pdf'); msg.textContent = 'Lendo os campos e as fotos…';
      const l = await lerPrePDF(await bytesDeURL('data:application/pdf;base64,' + dado)); o = l.f; avisos = l.avisos.filter(a => !/aprovador/.test(a));
      if (String(o.id) !== String(t.id)) throw new Error('Este PDF não parece ser o da PRÉ APR ' + t.id + '.');
      o._lvAuto = false;
    }
    nova = await novoForm();
    for (const k of Object.keys(nova)) if (NAO_COPIA.indexOf(k) < 0) delete nova[k];
    for (const k of Object.keys(o)) if (NAO_COPIA.indexOf(k) < 0) nova[k] = o[k];
    for (const k of ANEXOS) nova[k] = nova[k] || [];
    nova.resp_viab = nova.ass_viab = (LIVRE ? nomeDaLista(EU) : DONO) || nova.resp_viab;
    nova.br0 = BR0S[nova.resp_viab] || '';
    Object.assign(nova, FIXOS, { ass_aprov: '', baseDe: { id: String(t.id), resp: t.resp || '' } });
    await DB.put(nova); await evento('copiou PRÉ', 'da ID ' + t.id + (t.resp ? ' de ' + t.resp : '') + (t.projeto ? ' · projeto ' + t.projeto : ''));
  } catch (e) { erroModal('Não consegui copiar', e); return; }
  atual = nova; renderForm(); mostrar('form');
  abrirModal(el('div',{}, el('h3',{}, 'Sua PRÉ APR foi criada'), el('p',{}, 'Veio da ID ' + t.id + (t.resp ? ', de ' + t.resp : '') + '. Confira no local as respostas de Sim e Não, os riscos, as fotos e o croqui: eles são da PRÉ anterior. Escolha também o aprovador.'),
    avisos.length ? el('ul',{}, avisos.map(a => el('li',{}, a))) : null, el('div',{class:'bts'}, el('button',{class:'primario', onclick: fecharModal}, 'Conferir'))));
}

// ---------------------------------------------------------------- formulário a partir do PDF (PRÉs antigas, só usuário livre)
// O PDF saiu deste app: cada campo está numa posição fixa do layout.json. Tudo que também está no modelo em branco é descartado.
async function lerPrePDF(bytes){
  if (!LAYOUT) LAYOUT = await (await fetch('layout.json')).json();
  const lib = await carregarPDFJS(), avisos = [];
  const textos = async b => {
    const d = await lib.getDocument({ data: b, isEvalSupported: false }).promise, out = [];
    for (let i = 1; i <= d.numPages; i++) {
      const pg = await d.getPage(i), t = await pg.getTextContent({ disableCombineTextItems: true });
      out.push(t.items.filter(x => x.str && x.str.trim()).map(x => ({ t: x.str, x: x.transform[4], y: x.transform[5], w: x.width, h: Math.hypot(x.transform[2], x.transform[3]) }))); pg.cleanup();
    }
    await d.destroy(); return out;
  };
  const pgs = await textos(bytes.slice()), mod = await textos(await bytesDe('template.pdf')), f = {};
  const chave = i => i.t + '|' + i.x.toFixed(1) + '|' + i.y.toFixed(1);
  mod.forEach((m, p) => { const n = {}; for (const i of m) n[chave(i)] = (n[chave(i)] || 0) + 1; pgs[p] = (pgs[p] || []).filter(i => { const k = chave(i); if (n[k]) { n[k]--; return false; } return true; }); });
  for (let p = 0; p < mod.length; p++) {
    let sobra = pgs[p];
    for (const [k, d] of Object.entries(LAYOUT.check)) if (d.p === p) {
      const i = sobra.findIndex(x => x.t.trim() === 'X' && Math.abs(x.x + x.w / 2 - d.cx) < 2 && Math.abs(x.y - d.base) < 1.5);
      if (i >= 0) { f[k] = true; sobra = sobra.filter((_, j) => j !== i); }
    }
    for (const [k, d] of Object.entries(LAYOUT.text)) if (d.p === p) {
      const meus = sobra.filter(x => x.y > d.bot - 1 && x.y < d.top && x.x > d.xl - 2 && x.x < d.xr && x.x + x.w < d.xr + 4);
      if (!meus.length) continue;
      sobra = sobra.filter(x => meus.indexOf(x) < 0);
      meus.sort((a, b) => Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x);
      f[k] = meus.map((x, j) => (j && (Math.abs(meus[j-1].y - x.y) > 2 || x.x - meus[j-1].x - meus[j-1].w > x.h * .15) ? ' ' : '') + x.t).join('').replace(/\s+/g, ' ').trim();
      if (/…$/.test(f[k])) avisos.push('texto cortado no PDF: ' + f[k].slice(0, 40));
    }
    if (sobra.length) avisos.push('texto que não encaixou: ' + sobra.map(x => x.t).join(' ').slice(0, 60));
  }
  if (f.data) f.data = f.data.split('/').reverse().join('-');
  separarAlimentador(f);
  const doc = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }), pags = doc.getPages();
  // aprovador: a assinatura é uma imagem; reconhece pelo tamanho da arte
  if (!f.ass_aprov) {
    const d = LAYOUT.text.ass_aprov, im = desenhos(doc, pags[d.p]).find(x => x.tipo === 'Image' && x.x0 < d.xr && x.x1 > d.xl && (x.y0 + x.y1) / 2 > d.bot - 4 && (x.y0 + x.y1) / 2 < d.top + 4);
    if (im) {
      const tam = [im.dic('Width'), im.dic('Height')].join('x'), ok = [];
      for (const a of await listaAss()) { const i = await carregarImg(a.src || 'assinaturas/' + a.arquivo); if (i.naturalWidth + 'x' + i.naturalHeight === tam || (a.antigas || []).includes(tam)) ok.push(a.nome); }      // antigas: arte usada antes da 1.6.7
      if (ok.length === 1) f.ass_aprov = ok[0]; else avisos.push('escolha o aprovador de novo');
    }
  }
  f.fotos_local = []; f.fotos_croqui = [];
  for (let p = mod.length; p < pags.length; p++) {
    const k = (pgs[p] || []).some(i => /FOTOS DO LOCAL/.test(i.t)) ? 'fotos_local' : 'fotos_croqui';
    for (const x of desenhos(doc, pags[p])) { const an = await x.anexo(k === 'fotos_croqui' ? 'croqui' : 'foto', f[k].length + 1); f[k].push(k === 'fotos_croqui' && !ehPDF(an) ? comGiros(an, [0]) : an); }   // croqui fica na posição em que está no PDF
  }
  return { f, avisos };
}
// imagens e páginas desenhadas numa página, na ordem, com a posição de cada uma
function desenhos(doc, pag){
  const { PDFName, PDFArray, PDFRawStream, PDFStream, decodePDFRawStream } = PDFLib, ctx = doc.context;
  const ct = ctx.lookup(pag.node.get(PDFName.of('Contents'))), partes = ct instanceof PDFArray ? ct.asArray().map(x => ctx.lookup(x)) : [ct];
  let txt = ''; for (const c of partes) { const b = c instanceof PDFRawStream ? decodePDFRawStream(c).decode() : c.getContents(); for (let i = 0; i < b.length; i += 8192) txt += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); txt += '\n'; }
  const res = pag.node.Resources(), xo = res && res.lookup(PDFName.of('XObject')), out = [];
  const mul = (m, n) => [m[0]*n[0]+m[1]*n[2], m[0]*n[1]+m[1]*n[3], m[2]*n[0]+m[3]*n[2], m[2]*n[1]+m[3]*n[3], m[4]*n[0]+m[5]*n[2]+n[4], m[4]*n[1]+m[5]*n[3]+n[5]];
  let m = [1,0,0,1,0,0], pilha = [], args = [];
  for (const [tk] of txt.matchAll(/\((?:\\[\s\S]|[^\\()])*\)|<<|>>|<[0-9A-Fa-f\s]*>|\/[^\s\/\[\]()<>]+|[\[\]]|[^\s\/\[\]()<>]+/g)) {
    if (tk === 'q') pilha.push(m); else if (tk === 'Q') m = pilha.pop() || [1,0,0,1,0,0];
    else if (tk === 'cm') m = mul(args.slice(-6).map(Number), m);
    else if (tk === 'Do' && xo) {
      const ref = xo.get(PDFName.of(args[args.length-1].slice(1))), st = ctx.lookup(ref); if (!st || !st.dict) { args = []; continue; }
      const dic = n => { const v = st.dict.lookup(PDFName.of(n)); return v && v.asNumber ? v.asNumber() : v; }, tipo = String(dic('Subtype')).slice(1), mat = m;
      let cx = [0,0,1,1];
      if (tipo === 'Form') { const bb = dic('BBox').asArray().map(v => v.asNumber()), fm = dic('Matrix') ? dic('Matrix').asArray().map(v => v.asNumber()) : [1,0,0,1,0,0], q = mul(fm, m); cx = cantos(bb, q); } else cx = cantos(cx, m);
      out.push({ tipo, dic, x0: cx[0], y0: cx[1], x1: cx[2], y1: cx[3], anexo: async (nome, n) => {
        if (tipo === 'Image' && /DCTDecode/.test(String(dic('Filter'))) && !/Flate/.test(String(dic('Filter'))) && mat[1] === 0 && mat[2] === 0) return 'data:image/jpeg;base64,' + b64(st.getContents());
        // página de PDF (ou imagem PNG): vira um PDF de 1 página, no tamanho original, sem perder qualidade
        const esc = tipo === 'Form' ? Math.hypot(mat[0], mat[1]) || 1 : (cx[2] - cx[0]) / 800 || 1, nv = await PDFLib.PDFDocument.create(), W = (cx[2]-cx[0])/esc, H = (cx[3]-cx[1])/esc, pg = nv.addPage([W, H]);
        const copia = PDFLib.PDFObjectCopier.for(ctx, nv.context).copy(ref), nm = PDFName.of('Desenho'); pg.node.setXObject(nm, copia);
        pg.pushOperators(PDFLib.pushGraphicsState(), PDFLib.concatTransformationMatrix(mat[0]/esc, mat[1]/esc, mat[2]/esc, mat[3]/esc, (mat[4]-cx[0])/esc, (mat[5]-cx[1])/esc), PDFLib.drawObject(nm), PDFLib.popGraphicsState());
        return 'data:application/pdf;name=' + nome + '-' + n + '.pdf;paginas=1;giro=0;base64,' + b64(await nv.save());
      } });
    }
    if (/^[A-Za-z'"*]+\d?\*?$/.test(tk)) args = []; else args.push(tk);
  }
  return out;
}
function cantos(b, m){ const xs = [], ys = []; for (const x of [b[0], b[2]]) for (const y of [b[1], b[3]]) { xs.push(x*m[0]+y*m[2]+m[4]); ys.push(x*m[1]+y*m[3]+m[5]); } return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
const ID_PDF = 'apr-pdf-';       // formulário refeito do PDF: um por ID, para nunca duplicar
const intocada = f => String(f.uid).startsWith(ID_PDF) && !f.syncRev && !f.alteradoAposPDF && !f.pdfPendente && (f.correcoes || 0) === f.corrPDF;
async function abrirDoPDF(t){
  const uid = ID_PDF + t.id, msg = el('span',{}, 'Baixando o PDF…');
  abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), msg));
  let f, avisos = [];
  try {
    ABRINDO = uid; f = await DB.get(uid);
    if (!f) {
      let dado = '', n = 1, r;
      for (let i = 0; i < n; i++) { r = await chamar('sync_pdf', { id: t.id, parte: i }); n = r.partes; dado += r.dado; if (n > 1) msg.textContent = 'Baixando o PDF… ' + Math.round((i + 1) / n * 100) + '%'; }
      msg.textContent = 'Lendo os campos e as fotos…';
      const l = await lerPrePDF(await bytesDeURL('data:application/pdf;base64,' + dado)); avisos = l.avisos;
      if (String(l.f.id) !== String(t.id)) throw new Error('Este PDF não parece ser o da PRÉ APR ' + t.id + '.');
      const resp = RENOMEADOS[t.resp] || t.resp || l.f.resp_viab, dono = pessoaDe(resp);
      f = Object.assign({ criado: Date.now(), atualizado: Date.now(), fotos_local: [], fotos_croqui: [] }, l.f, FIXOS, { uid, id: String(t.id), resp_viab: nomeDaLista(resp) || l.f.resp_viab, _lvAuto: false,
        pdfNome: r.nome, enviado: true, linkDrive: t.url || '', correcoes: t.correcoes || 0, corrPDF: t.correcoes || 0, alteradoAposPDF: false, pessoa: dono, deOutro: dono !== EU || undefined });
      f.ass_viab = f.resp_viab; await DB.put(f);
    }
    fecharModal();
  } catch (e) {
    ABRINDO = ''; const m = String(e && e.message || e);
    abrirModal(el('div',{}, el('h3',{}, 'Não consegui ler o PDF'), el('p',{}, /ação desconhecida/.test(m) ? 'O servidor ainda não tem essa função. Atualize o código Sincronia no Apps Script.' : m), el('div',{class:'bts'}, el('button',{class:'primario', onclick: fecharModal}, 'OK')))); return;
  }
  atual = f; ABRINDO = ''; renderForm(); mostrar('form');
  abrirModal(el('div',{}, el('h3',{}, 'PRÉ APR ' + t.id + ' refeita a partir do PDF'), el('p',{}, 'Confira os campos, corrija e gere o PDF de novo. Ele substitui o atual, com o mesmo ID.'),
    avisos.length ? el('ul',{}, avisos.map(a => el('li',{}, a))) : null, el('div',{class:'bts'}, el('button',{class:'primario', onclick: fecharModal}, 'Conferir'))));
}
// usuário livre abre a PRÉ de qualquer pessoa para ver e corrigir; ao salvar, ela volta para o dono
async function abrirDeTodas(x){
  abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), 'Abrindo a PRÉ APR…'));
  let f;
  try {
    ABRINDO = x.uid;
    const aqui = await DB.get(x.uid);
    if (x.pessoa === EU) { if (!aqui) await DB.put(await lerForm(x.uid)); }
    else if (aqui && !aqui.deOutro) throw new Error('Ela já está em “Formulários salvos” deste aparelho, que é do dono dela. Abra por outro aparelho.');
    else if (!aqui || (aqui.atualizado === aqui.syncEm && !aqui.pdfPendente)) await DB.put(await lerForm(x.uid, { pessoa: x.pessoa }));
    await baixarAnexos(x.uid); f = await DB.get(x.uid); fecharModal();
  } catch (e) {
    ABRINDO = '';
    abrirModal(el('div',{}, el('h3',{}, 'Não consegui abrir'), el('p',{}, String(e && e.message || e)), el('div',{class:'bts'}, el('button',{class:'primario', onclick: fecharModal}, 'OK')))); return;
  }
  atual = f; ABRINDO = ''; renderForm(); mostrar('form');
  if (ehDeOutro(f)) toast('PRÉ APR de ' + f.pessoa + '. O que você corrigir vai para ele também.', 4500);
}
async function abrir(uid){
  // pega a versão mais nova antes de abrir (no máximo 6 s; sem sinal abre a que está aqui)
  if (navigator.onLine && SYNC_OK) {
    abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), 'Abrindo…'));
    await Promise.race([sincronizar(true), espera(6000)]).catch(() => {});
    fecharModal();
  }
  let f = await DB.get(uid);
  if (!f) { toast('Esta PRÉ APR foi excluída em outro aparelho.', 4000); renderLista(); return; }
  if (refsDe(f).length) {
    abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), 'Baixando as fotos…'));
    try { f = await baixarAnexos(uid); fecharModal(); }
    catch (e) { fecharModal(); toast('As fotos desta PRÉ APR ainda não chegaram neste aparelho. Conecte à internet e tente de novo.', 5000); return; }
  }
  atual = f; renderForm(); mostrar('form');
}

// ---------------------------------------------------------------- formulário
function setv(k, v){ atual[k] = v; agendarSalvar(); }
function renderForm(){
  const box = $('#form'); box.innerHTML = ''; SIGS_UI.length = 0; nomesAtuais(atual);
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
const OBRIG_KEYS = new Set(['projeto','endereco','tipo_inst','alimentador']);
function campo(label, input){
  const k = input && input.getAttribute && input.getAttribute('data-req');
  const obr = k && (OBRIG_KEYS.has(k) || (input.classList.contains('seg') && /_sim$/.test(k)));
  return el('div',{class:'campo'}, label ? el('label',{}, label, obr ? el('span',{class:'obr'}, ' *') : null) : null, input);
}
function renderItem(it){
  switch (it.t) {
    case 'text': {
      const i = el('input',{type:'text', value: atual[it.k] || '', inputmode: it.mode || null, autocomplete:'off', 'data-req': it.k, placeholder: it.ph || null, maxlength: it.max || null,
        oninput: e => { setv(it.k, e.target.value.toUpperCase()); limparFalta(e.target); } });
      const c = campo(it.label, i);
      if (it.dica) c.append(el('p',{class:'ajuda dica-campo'}, it.dica));
      return c;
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
    case 'seg': if (it.multi) {
      const wrap = el('div',{class:'seg', 'data-req': it.k});
      const marcados = () => String(atual[it.k] || '').split('/').map(x => x.trim()).filter(Boolean);
      for (const o of it.opts) wrap.append(el('button',{type:'button', class: marcados().includes(o) ? 'on' : '', onclick: e => { limparFalta(wrap);
        const m = new Set(marcados()); if (m.has(o)) m.delete(o); else m.add(o);
        const novo = it.opts.filter(x => m.has(x)).join(' / '); setv(it.k, novo);
        wrap.querySelectorAll('button').forEach(b => b.classList.toggle('on', m.has(b.textContent))); onMudou(it.k);
      }}, o));
      return campo(it.label, wrap);
    } else {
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
  const grade = el('div',{class:'fotos' + (k === 'fotos_croqui' ? ' croqui' : '')});
  const pintar = () => {
    grade.innerHTML = '';
    (atual[k] || []).forEach((src, i) => {
      const pdf = ehPDF(src), inf = pdf ? infoPDF(src) : null;
      grade.append(el('div',{class:'ft' + (pdf ? ' pdf' : '')},
        pdf ? el('div',{class:'pdf-ic'}, el('b',{}, 'PDF'), el('span',{}, inf.nome), el('small',{}, inf.paginas ? inf.paginas + (inf.paginas > 1 ? ' páginas' : ' página') : ''))
            : el('img',{src, style: giros(src) ? 'transform:rotate(' + giros(src)[0] + 'deg)' : null}),
        el('button',{type:'button', class:'virar', title:'Girar para qualquer posição', onclick: () => telaGirar(src, k, novo => {
          atual[k][i] = novo; if (atual.pdfNome) atual.alteradoAposPDF = true; agendarSalvar(); pintar(); })}, '↻ Girar'),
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
          else { const ft = await reduzirFoto(f); atual[k].push(k === 'fotos_croqui' ? await deitarCroqui(ft) : ft); }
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
// ---- girar: a posição escolhida fica no cabeçalho do anexo (";giro=90" ou, em PDF, um valor por página: ";giro=0-90").
// São graus no sentido horário; o arquivo original não é refeito, então girar várias vezes não perde qualidade.
function giros(src){ const m = src.slice(0, src.indexOf(',')).match(/;giro=([\d-]+)/); return m ? m[1].split('-').map(Number) : null; }
function comGiros(src, lista){ const v = src.indexOf(','); return src.slice(0, v).replace(/;giro=[\d-]+/, '').replace(/;base64$/, ';giro=' + lista.join('-') + ';base64') + src.slice(v); }
let PDFJS = null;
function carregarPDFJS(){      // só carrega quando alguém abre a prévia de um PDF
  return PDFJS || (PDFJS = new Promise((res, rej) => {
    const base = document.querySelector('script[src*="pdf-lib"]').src.replace(/[^/]*$/, ''), sc = document.createElement('script');
    sc.src = base + 'pdf.min.js'; sc.onerror = () => { PDFJS = null; rej(new Error('prévia indisponível')); };
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js'; res(window.pdfjsLib); };
    document.head.append(sc);
  }));
}
async function telaGirar(src, k, salvar){
  const pdf = ehPDF(src), croqui = k === 'fotos_croqui', box = el('div',{class:'girar-lista'});
  let vals = [], aberto = true, docPDF = null;
  const fim = () => { aberto = false; if (docPDF) docPDF.destroy(); fecharModal(); };
  const bOk = el('button',{class:'primario', disabled:true, onclick: () => { fim(); salvar(comGiros(src, vals)); }}, 'Usar assim');
  abrirModal(el('div',{}, el('h3',{}, 'Girar'), el('p',{class:'ajuda'}, 'Deixe como deve sair na folha: deitado ou em pé.'), box,
    el('div',{class:'bts'}, el('button',{class:'secundario', onclick: fim}, 'Cancelar'), bOk)));
  const item = (i, rotulo, vis) => {
    const quadro = el('div',{class:'girar-quadro'}, vis), pos = () => { vis.style.transform = 'rotate(' + vals[i] + 'deg)'; };
    const gira = g => { vals[i] = (vals[i] + g + 360) % 360; pos(); }; pos();
    return el('div',{class:'girar-item'}, rotulo ? el('b',{}, rotulo) : null, quadro, el('div',{class:'bts'},
      el('button',{type:'button', class:'secundario', onclick: () => gira(-90)}, '↺ Esquerda'), el('button',{type:'button', class:'secundario', onclick: () => gira(90)}, '↻ Direita')));
  };
  const jaTem = giros(src);
  if (!pdf) {
    const img = await carregarImg(src); if (!aberto) return;
    vals = jaTem || [croqui && img.naturalHeight > img.naturalWidth ? 270 : 0];
    box.append(item(0, '', img)); bOk.disabled = false; return;
  }
  // a posição inicial sai do próprio PDF (mesma conta do documento final); a prévia é só o desenho
  const bytes = await bytesDeURL(src), pgs = (await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true })).getPages(); if (!aberto) return;
  vals = pgs.map((p, i) => jaTem ? jaTem[i] || 0 : croqui && emPePDF(p) ? 270 : 0);
  const telas = pgs.map(() => el('div',{class:'girar-espera'}, 'Carregando…'));
  pgs.forEach((p, i) => box.append(item(i, pgs.length > 1 ? 'Página ' + (i + 1) + ' de ' + pgs.length : '', telas[i]))); bOk.disabled = false;
  try {
    const lib = await carregarPDFJS(); docPDF = await lib.getDocument({ data: bytes, isEvalSupported: false }).promise;
    for (let i = 0; i < pgs.length && aberto; i++) {
      const pg = await docPDF.getPage(i + 1), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 900 / Math.max(v1.width, v1.height) });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      telas[i].textContent = ''; telas[i].className = 'girar-folha'; telas[i].append(c); pg.cleanup();
    }
  } catch (e) { if (aberto) telas.forEach(t => { if (t.className === 'girar-espera') t.textContent = '⬆ topo da página (sem prévia)'; }); }
}
function emPePDF(pg){ const { width, height } = pg.getSize(), l = pg.getRotation().angle % 180 !== 0; return l ? width > height : height > width; }
// croqui entra deitado (paisagem), padrão pedido pela programação: foto em pé gira 90° para a esquerda.
// Quem escolhe a posição em "Girar" manda: aí vale o que a pessoa escolheu, inclusive em pé.
async function deitarCroqui(src){
  const img = await carregarImg(src);
  return img.naturalHeight > img.naturalWidth ? girarImagem(src, -90, img) : src;
}
function carregarImg(src){ return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function girarImagem(src, graus, img){
  img = img || await carregarImg(src);
  const w = img.naturalWidth, h = img.naturalHeight, lado = Math.abs(graus) % 180 === 90;
  const c = document.createElement('canvas'); c.width = lado ? h : w; c.height = lado ? w : h;
  const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(graus * Math.PI / 180); g.drawImage(img, -w / 2, -h / 2);
  return c.toDataURL('image/jpeg', 0.9);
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
async function listaAss(){
  if (LISTA_ASS) return LISTA_ASS;
  const base = await (await fetch('assinaturas/lista.json')).json(), srv = ((await DB.cfgGet('assSrv')) || {}).itens || [];
  return LISTA_ASS = base.map(b => { const x = srv.find(i => i.nome === b.nome); return x ? Object.assign({}, b, x, { antigas: [...new Set((b.antigas || []).concat(x.antigas || []))] }) : b; });
}
// As assinaturas de verdade ficam num arquivo privado no Drive e chegam pelo servidor só para quem está logado ("src").
// Ficam guardadas no aparelho e funcionam sem internet. Sem elas, vale a imagem que vem com o app: nunca impede de gerar o PDF.
let ASS_OK = false;      // já conferiu com o servidor nesta abertura
async function buscarAssinaturas(){
  const g = await DB.cfgGet('assSrv'), r = await chamar('assinaturas', { tem: (g && g.v) || '' });
  ASS_OK = true;
  if (!Array.isArray(r.itens) || !(await DB.cfgGet('sessao'))) return;
  await DB.cfgSet('assSrv', { v: r.v, itens: r.itens }); LISTA_ASS = null;
  if (tela === 'form') for (const u of SIGS_UI) pintarAss(u.prev, atual && atual[u.k]); else if (tela === 'config') renderConfig();
}
async function garantirAssinaturas(f){      // aparelho que ainda não recebeu: tenta por até 6 s antes de gerar o PDF
  if (ASS_OK || (await DB.cfgGet('assSrv'))) return;
  const l = await listaAss(); if ([f.ass_viab, f.ass_aprov].filter(Boolean).every(n => l.some(x => x.nome === n && (x.punho || x.propria)))) return;
  await Promise.race([buscarAssinaturas().catch(() => {}), new Promise(r => setTimeout(r, 6000))]);
}
// Ordem: a punho escaneada do papel; a feita no aparelho pela própria pessoa ("mao:"); a desenhada antes da 1.6.6 ("ass:", com o nome embaixo); o modelo.
async function assinaturaURL(nome){
  const l = await listaAss(); const it = l.find(x => x.nome === nome);
  const custom = it && it.punho ? null : (await DB.cfgGet('mao:' + nome)) || (await DB.cfgGet('ass:' + nome));
  if (custom) return custom;
  return it ? it.src || (window.EMB && EMB['assinaturas/' + it.arquivo]) || 'assinaturas/' + it.arquivo : null;
}
// a punho (papel ou celular) sai grande no PDF, por cima das linhas do campo
async function assAPunho(nome){ return !!((await listaAss()).find(x => x.nome === nome && x.punho)) || !!(await DB.cfgGet('mao:' + nome)); }
async function renderConfig(){
  const box = $('#listaAss'); box.innerHTML = '';
  const eu = LIVRE ? nomeDaLista(EU) || DONO : DONO;
  const lista = (await listaAss()).slice().sort((a, b) => (b.nome === eu) - (a.nome === eu));      // a da própria pessoa primeiro
  for (const { nome, punho, propria } of lista) {
    const mao = punho ? null : await DB.cfgGet('mao:' + nome), antiga = punho || mao ? null : await DB.cfgGet('ass:' + nome), minha = nome === eu;
    const src = await assinaturaURL(nome);
    box.append(el('div',{class: minha ? 'item minha-ass' : 'item'},
      minha ? el('div',{class:'minha-tit'}, 'SUA ASSINATURA') : null,
      el('div',{class:'ass-item'}, el('div',{class:'n'}, nome, el('div',{class: punho || mao ? 'tag' : 'tag' + (antiga || propria ? '' : ' falta-ass')},
        punho ? 'Assinatura a punho (escaneada)' : mao ? 'Assinada neste aparelho' : antiga || propria ? 'Assinatura própria' : 'Assinatura modelo')), src ? el('img',{src}) : null),
      punho ? null : el('div',{class:'bts'},
        el('button',{class: minha ? 'primario' : '', onclick: () => desenharAss(nome)}, mao || antiga ? 'Refazer' : minha ? 'Fazer minha assinatura' : 'Assinar'),
        mao || antiga ? el('button',{class:'del', onclick: async () => { await DB.cfgDel('mao:' + nome); await DB.cfgDel('ass:' + nome); renderConfig(); }}, 'Apagar') : null)));
  }
}
function desenharAss(nome){
  const cv = el('canvas',{class:'desenho'});
  abrirModal(el('div',{}, el('h3',{}, 'Assinatura – ' + nome), el('p',{class:'ajuda'}, 'Assine só o primeiro nome, grande, ocupando o quadro todo. Só ' + nome + ' pode assinar aqui.'), cv,
    el('div',{class:'bts'},
      el('button',{class:'secundario', onclick: () => limpar()}, 'Limpar'),
      el('button',{class:'secundario', onclick: fecharModal}, 'Cancelar'),
      el('button',{class:'primario', onclick: salvar}, 'Salvar'))));
  const r = cv.getBoundingClientRect(), dpr = 2;
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const g = cv.getContext('2d'); g.lineWidth = 2.6 * dpr; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#142878';
  let des = false, usado = false, ult = null, meio = null;
  const pos = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * dpr, (e.clientY - b.top) * dpr]; };
  cv.onpointerdown = e => { des = true; usado = true; ult = meio = pos(e); cv.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...ult); g.lineTo(ult[0] + .1, ult[1]); g.stroke(); };
  cv.onpointermove = e => { if (!des) return; const p = pos(e), m = [(ult[0] + p[0]) / 2, (ult[1] + p[1]) / 2];      // curva suave entre os pontos
    g.beginPath(); g.moveTo(...meio); g.quadraticCurveTo(...ult, ...m); g.stroke(); ult = p; meio = m; };
  cv.onpointerup = cv.onpointercancel = () => des = false;
  function limpar(){ g.clearRect(0,0,cv.width,cv.height); usado = false; }
  async function salvar(){
    if (!usado) { toast('Assine antes de salvar'); return; }
    await DB.cfgSet('mao:' + nome, recortar(cv)); await DB.cfgDel('ass:' + nome); fecharModal(); renderConfig(); toast('Assinatura salva');
  }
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

// O formulário Enel não tem campo de alimentador para BT Energizada: ele sai no fim da Descrição da Atividade.
const alimentadorDe = f => String(f.alimentador || '').toUpperCase().replace(/\s+/g, ' ').trim();
const alimentadorOk = f => /\d/.test(alimentadorDe(f));      // todo alimentador tem número (ex.: CAT01C6); "-" ou "NA" não valem
function linhaAlimentador(f){
  const a = alimentadorDe(f); if (!f.exec_bt || !a) return '';
  const ja = new RegExp('ALIM[A-Z]*\\.?[\\s:–-]*' + a.replace(/[^A-Z0-9 ]/g, '\\$&') + '(?![A-Z0-9])');
  return ja.test(String(f.descricao || '').toUpperCase()) ? '' : 'ALIMENTADOR: ' + a;      // já escreveu na descrição: não repete
}
// PRÉ refeita a partir do PDF: devolve o alimentador para a caixinha dele
function separarAlimentador(f){
  const m = f.exec_bt && !f.alimentador && /^([\s\S]*?)\s*ALIMENTADOR: ([A-Z0-9][^:]{0,24})$/.exec(f.descricao || '');
  if (m && /\d/.test(m[2])) { f.descricao = m[1]; f.alimentador = m[2].trim(); }
}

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
function desenharTexto(page, d, txt, fontes, fim){      // fim: última linha que nunca pode ser cortada
  if (fim) txt = txt.trim() ? txt.replace(/\s+$/, '') + '\n' + fim : fim;
  const font = d.bold ? fontes.b : fontes.r;
  const pad = 1.5, larg = d.xr - d.xl - 2*pad;
  let size = d.size, linhas, lh;
  const altura = d.top - d.bot;
  if (d.rows > 1) {
    for (;;) {
      lh = size * 1.18; linhas = quebrar(txt, font, size, larg);
      const cabe = Math.max(1, Math.floor((altura - 1) / lh));
      if (linhas.length <= cabe || size <= 5.5) { if (linhas.length > cabe) linhas = fim ? linhas.slice(0, cabe - 1).concat(fim) : linhas.slice(0, cabe); break; }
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
  nomesAtuais(f); f.resp_processo = respProcesso(f); Object.assign(f, FIXOS); f.ass_viab = f.resp_viab || f.ass_viab || '';
  for (const [k, d] of Object.entries(LAYOUT.text)) {
    if (k === 'ass_viab' || k === 'ass_aprov') continue;
    const v = valorPDF(f, k), fim = k === 'descricao' ? linhaAlimentador(f) : ''; if (!v && !fim) continue;
    desenharTexto(pags[d.p], d, v, fontes, fim);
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
      const punho = await assAPunho(f[k]);
      const recuo = punho ? 6 : 0;   // a punho pode começar um pouco antes, no espaço livre depois do rótulo
      const maxH = punho ? 30 : 17.5, maxW = d.xr - d.xl - 2 + recuo;
      const esc = Math.min(maxH / img.height, maxW / img.width);
      const w = img.width * esc, h = img.height * esc, cy = (d.top + d.bot) / 2 - (punho ? 2 : 0) + (((await listaAss()).find(x => x.nome === f[k] && x.punho) || {}).sobe || 0);      // sobe: ajuste fino por assinatura, em pontos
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
        const ep = emb[j];
        let r = rot, deitado = r === 90 || r === 270;
        // posição escolhida pela pessoa; sem escolha, croqui em pé gira 90° para a esquerda (mesma regra da foto)
        const esc = giros(src);
        if (esc) { r = (r + (esc[ix] || 0)) % 360; deitado = r === 90 || r === 270; }
        else if (k === 'fotos_croqui' && (deitado ? ep.width > ep.height : ep.width < ep.height)) { r = (r + 270) % 360; deitado = !deitado; }
        itens.push({ ep, rot: r, w: deitado ? ep.height : ep.width, h: deitado ? ep.width : ep.height });
      });
    } else {
      let sb = src, bb = b;
      const esc = giros(src);
      if (esc) { if (esc[0]) sb = await girarImagem(src, esc[0]); } else if (k === 'fotos_croqui') sb = await deitarCroqui(src);
      if (sb !== src) bb = await bytesDeURL(sb);
      const img = sb.startsWith('data:image/png') ? await doc.embedPng(bb) : await doc.embedJpg(bb);
      itens.push({ img, w: img.width, h: img.height });
    }
  }
  const total = itens.length;
  for (let i = 0; i < total; i += porPag) {
    const grupo = itens.slice(i, i + porPag);
    // página do croqui vinda de PDF em formato paisagem: a folha do anexo também fica deitada
    const paisagem = porPag === 1 && grupo[0].w > grupo[0].h;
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
  if (f.exec_bt && !alimentadorOk(f)) out.push({ k: 'alimentador', l: 'Alimentador (BT Energizada)' });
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
  // correção: PDF já gerado e formulário alterado → conta a correção; o PDF usa a Data/Hora que a pessoa preencheu
  // (a data e hora reais da correção ficam só nos controles: planilha e aba ACESSOS)
  const correcao = !!(atual.pdfNome && atual.alteradoAposPDF);
  if (correcao) { if (!atual.data) atual.data = hojeISO(); if (!atual.hora) atual.hora = agoraHM(); atual.correcoes = (atual.correcoes || 0) + 1; }
  abrirModal(el('div',{class:'progresso'}, el('div',{class:'spinner'}), correcao ? 'Gerando o PDF corrigido…' : 'Gerando o PDF…'));
  try {
    await garantirAssinaturas(atual);
    const bytes = await gerarPDF(atual);
    atual.alteradoAposPDF = false;
    atual.pdfB64 = b64(bytes); atual.pdfPendente = true; atual.enviado = false;
    await evento(correcao ? 'corrigiu PDF' : 'gerou PDF', 'ID ' + atual.id + (atual.projeto ? ' · projeto ' + atual.projeto : '') + (atual.baseDe ? ' · a partir da ID ' + atual.baseDe.id : '') + (correcao ? ' · correção ' + atual.correcoes + ' · data no PDF ' + dataBR(atual.data) + ' ' + atual.hora : ''));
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
    const nm = '__fp' + Date.now() + Math.floor(Math.random() * 1e6), ifr = document.createElement('iframe'), f = document.createElement('form'), i = document.createElement('input');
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
  if (obj.acao === 'sync_anexo' || obj.acao === 'sync_salvar') {   // grande demais para a URL: formulário + busca da resposta
    const marca = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await postFormulario(url, Object.assign({}, obj, { marca }));
    const perg = { token: obj.token, acao: 'sync_resultado', usuario: obj.usuario, sessao: obj.sessao, aparelho: obj.aparelho, modelo: obj.modelo, versao: obj.versao, marca };
    for (let i = 0; i < 10; i++) {
      const r = await jsonp(url, perg);
      if (!r || !r.ok) return r;
      if (r.chegou) return r.resultado;
      await espera(2000);
    }
    throw new Error('sem conexão com o servidor (envio não confirmado)');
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
function nomeDaLista(nome){ const v = RENOMEADOS[norm(nome)] || nome; return NOMES_VIAB.find(n => norm(n) === norm(v)) || ''; }
async function encerrarSessao(msg){
  await DB.cfgDel('assSrv'); LISTA_ASS = null; ASS_OK = false;      // saiu ou foi bloqueado: as assinaturas saem do aparelho
  EU = '';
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
    const n = nomeDaLista(ses.nome); if (n && !ses.livre) await DB.cfgSet('dono', n);      // cadastro corrigido na planilha vale sem sair e entrar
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
  if (sincronizando) {      // pedido direto (PDF novo, botão): interrompe a troca de fotos e roda de novo em seguida
    if (silencioso) return sincronizando;
    PAUSA = true; return sincronizando.then(() => sincronizar());
  }
  PAUSA = false;
  sincronizando = (async () => {
    const url = await servidor(); if (!url) return { ok:false, erro:'sem servidor' };
    if (!(await DB.cfgGet('sessao'))) return { ok:false, erro:'sem login' };
    let erro = null;
    if (!ASS_OK) { try { await buscarAssinaturas(); } catch (e) { if (!(await DB.cfgGet('sessao'))) return { ok:false, erro:'acesso negado' }; } }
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
    if (!erro) {   // 3) as mesmas PRÉs em todos os aparelhos da pessoa
      try { await sincronizarForms(); } catch (e) { if (e !== PAUSADO) erro = e; }
      if (!(await DB.cfgGet('sessao'))) return { ok:false, erro:'acesso negado' };
    }
    await DB.cfgSet('ultimaSync', { quando: Date.now(), erro: erro ? String(erro.message || erro) : '' });
    if (tela === 'lista') renderLista(); else pintarStatusSync();
    return { ok: !erro, erro };
  })().finally(() => { sincronizando = null; });
  return sincronizando;
}
// ---------------------------------------------------------------- as PRÉs da pessoa em todos os aparelhos dela (servidor: Sincronia)
// Anexo ainda não baixado fica como "anx:<código>". Nada é sobrescrito: mudou nos dois lados, ficam as duas.
let VARIAS = false;      // servidor v2 aguenta várias fotos ao mesmo tempo; no antigo, uma por vez
let PAUSA = false; const PAUSADO = new Error('pausado');
let SYNC_OK = false;      // vira true quando o servidor já tem a sincronia
const pessoaDe = nome => { const p = norm(String(nome || '').replace(/\([^)]*\)/g, ' ')).replace(/\s+/g, ' '); return RENOMEADOS[p] || p; };
const NAO_VAI = ['pdfB64','pdfPendente','syncRev','syncHash','syncEm','atualizado','pessoa','deOutro','trocadaPor'];
const ANEXOS = ['fotos_local','fotos_croqui'];
function codigo(s){       // resumo do conteúdo (106 bits + tamanho), para saber se mudou sem reenviar
  const h = semente => { let a = 0xdeadbeef ^ semente, b = 0x41c6ce57 ^ semente;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0'); };
  return h(1) + h(2) + s.length.toString(36);
}
const ehRef = s => typeof s === 'string' && s.startsWith('anx:');
const refsDe = f => ANEXOS.flatMap(k => f[k] || []).filter(ehRef);
// formulário de outra pessoa (aparelho emprestado) nunca sobe. Antigos, sem dono marcado: vale o responsável.
// deOutro: PRÉ de outra pessoa que o usuário livre abriu em "Todas" para corrigir; volta para o dono dela.
function ehMinha(f){ return !!EU && (f.pessoa ? f.pessoa === EU || ehDeOutro(f) : pessoaDe(f.resp_viab) === EU); }
const ehDeOutro = f => !!(LIVRE && f.deOutro && f.pessoa && f.pessoa !== EU);
const donoDe = f => ehDeOutro(f) ? { pessoa: f.pessoa } : {};      // o servidor só aceita "pessoa" de usuário livre
let ABRINDO = '';
function pacote(f){
  const o = {}, dados = {};
  for (const k of Object.keys(f).sort()) if (NAO_VAI.indexOf(k) < 0 && f[k] !== undefined) o[k] = f[k];
  for (const k of ANEXOS) o[k] = (f[k] || []).map(s => { if (ehRef(s)) return s; const c = codigo(s); dados[c] = s; return 'anx:' + c; });
  const form = JSON.stringify(o);
  return { form, hash: codigo(form), dados, anexos: [...new Set(ANEXOS.flatMap(k => o[k]).map(s => s.slice(4)))] };
}
// grava campos de controle sem perder o que a pessoa digitou enquanto a internet respondia
async function marcar(uid, upd){
  if (atual && atual.uid === uid) { Object.assign(atual, upd); await DB.put(atual); return; }
  const f = await DB.get(uid); if (f) { Object.assign(f, upd); await DB.put(f); }
}
const aberta = uid => ABRINDO === uid || !!(atual && atual.uid === uid);
async function excluirForm(f){
  if (f.syncRev && f.pessoa === EU) { const fila = (await DB.cfgGet('apagar')) || []; fila.push({ uid: f.uid, pessoa: EU }); await DB.cfgSet('apagar', fila); }
  await DB.del(f.uid); sincronizar(true);
}
async function lerForm(uid, dono){
  const r = await chamar('sync_ler', Object.assign({ uid }, dono)), f = JSON.parse(r.form);
  // fotos que já estão neste aparelho não são baixadas de novo
  const aqui = await DB.get(uid), tem = {};
  if (aqui) for (const k of ANEXOS) for (const s of aqui[k] || []) if (!ehRef(s)) tem['anx:' + codigo(s)] = s;
  const hash = pacote(f).hash;
  for (const k of ANEXOS) f[k] = (f[k] || []).map(s => tem[s] || s);
  return Object.assign(f, { atualizado: r.atualizado, pessoa: (dono && dono.pessoa) || EU, deOutro: !!(dono && dono.pessoa) || undefined, syncRev: r.rev, syncHash: hash, syncEm: r.atualizado });
}
const BAIXANDO = {};
function baixarAnexos(uid){
  return BAIXANDO[uid] || (BAIXANDO[uid] = (async () => {
    let f = await DB.get(uid); const dono = donoDe(f);
    let gravar = Promise.resolve();      // baixa em paralelo, grava uma de cada vez
    await emParalelo([...new Set(refsDe(f))], async ref => {
      let dado = '', n = 1;
      for (let i = 0; i < n; i++) { if (PAUSA) throw PAUSADO; const r = await chamar('sync_ler_anexo', Object.assign({ uid, hash: ref.slice(4), parte: i }, dono)); n = r.partes; dado += r.dado; }
      if ('anx:' + codigo(dado) !== ref) throw new Error('anexo incompleto');
      await (gravar = gravar.then(async () => {
        f = await DB.get(uid); if (!f) throw new Error('formulário excluído');
        for (const k of ANEXOS) f[k] = (f[k] || []).map(s => s === ref ? dado : s);
        await DB.put(f);
      }));
    });
    return f;
  })().finally(() => { delete BAIXANDO[uid]; }));
}
function comoCopia(f){   // a versão que perdeu vira rascunho separado, sem o ID, para não trocar o PDF da outra
  const c = Object.assign({}, f, { uid: 'apr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), copiaDe: f.id || true, pessoa: ehDeOutro(f) ? f.pessoa : EU, atualizado: Date.now() });
  for (const k of ['id','pdfNome','pdfB64','pdfPendente','enviado','linkDrive','correcoes','alteradoAposPDF','syncRev','syncHash','syncEm','corrPDF','trocadaPor']) delete c[k];
  return c;
}
// várias fotos ao mesmo tempo (4; no modo alternativo do iPhone, 1). Para na primeira falha.
async function emParalelo(lista, fn){
  const fila = lista.slice(); let erro = null;
  const um = async () => { while (fila.length && !erro) { const x = fila.shift(); try { await fn(x); } catch (e) { erro = erro || e; } } };
  await Promise.all(Array.from({ length: MODO_ALT || !VARIAS ? 1 : 4 }, um));
  if (erro) throw erro;
}
async function subirForm(f, base, mudouConta){
  const p = pacote(f), em = f.atualizado, dono = donoDe(f);
  let faltam = p.anexos;
  if (base.anexos) faltam = faltam.filter(h => base.anexos.indexOf(h) < 0);
  for (let volta = 0; volta < 2; volta++) {
    await emParalelo(faltam, async h => { if (!p.dados[h]) throw new Error('foto ainda não baixada'); mudouConta(); await chamar('sync_anexo', Object.assign({ uid: f.uid, hash: h, dado: p.dados[h] }, dono)); });
    mudouConta();
    const r = await chamar('sync_salvar', Object.assign({ uid: f.uid, base: base.rev || 0, form: p.form, anexos: p.anexos, id: f.id || '', projeto: f.projeto || '', atualizado: em }, dono));
    if (r.faltam) { faltam = r.faltam; continue; }
    if (r.rev && !r.conflito) await marcar(f.uid, { pessoa: dono.pessoa || EU, syncRev: r.rev, syncHash: p.hash, syncEm: em });
    return r;                       // conflito ou apagado: resolve na próxima volta, já com a lista nova
  }
}
async function sincronizarForms(segunda){
  if (!EU) return;
  const eu = EU; let lista;
  const outros = LIVRE ? (await DB.all()).filter(ehDeOutro).map(f => f.uid) : [];
  try { const rl = await chamar('sync_listar', outros.length ? { outros } : {}); lista = rl.itens || []; VARIAS = rl.v >= 2; SYNC_OK = true; }
  catch (e) { if (/ação desconhecida/.test(String(e && e.message))) { SYNC_OK = false; return; } throw e; }
  const mudouConta = () => { if (EU !== eu) throw new Error('outro usuário entrou'); if (PAUSA) throw PAUSADO; };
  let fila = (await DB.cfgGet('apagar')) || [];
  for (const a of fila.filter(x => x.pessoa === eu)) {
    await chamar('sync_apagar', { uid: a.uid }); mudouConta();
    fila = ((await DB.cfgGet('apagar')) || []).filter(x => x.uid !== a.uid); await DB.cfgSet('apagar', fila);
    lista = lista.filter(x => x.uid !== a.uid);
  }
  const srv = {}; for (const x of lista) if (!srv[x.uid] || x.rev > srv[x.uid].rev) srv[x.uid] = x;      // linha repetida no servidor: vale a versão maior
  // PRÉ antiga deste aparelho que o supervisor já corrigiu a partir do PDF: some da lista e não sobe (não é apagada)
  for (const f of await DB.all()) if (f.id && !String(f.uid).startsWith(ID_PDF) && !ehDeOutro(f) && ehMinha(f)) {
    const x = srv[ID_PDF + f.id], troca = x && x.rev && !x.apagado && (f.trocadaPor || (!f.syncRev && f.atualizado <= x.atualizado)) ? x.uid : undefined;
    if (troca !== f.trocadaPor) await marcar(f.uid, { trocadaPor: troca });
  }
  let falha = null, copiou = false;
  for (const uid of new Set(lista.map(x => x.uid).concat((await DB.all()).filter(ehMinha).map(f => f.uid)))) {
    mudouConta();
    const s = srv[uid] || { rev: 0, anexos: [] }, f = await DB.get(uid);
    if (((await DB.cfgGet('apagar')) || []).some(x => x.uid === uid)) continue;
    try {
      if (!f) { if (s.rev && !s.apagado && outros.indexOf(uid) < 0) { const n = await lerForm(uid); mudouConta(); if (!(await DB.get(uid))) await DB.put(n); } continue; }
      if (!ehMinha(f) || f.pdfPendente || f.trocadaPor || intocada(f)) continue;               // PDF ainda por enviar: espera ele ir primeiro
      let mudou = f.atualizado !== f.syncEm;
      if (mudou && f.syncHash && pacote(f).hash === f.syncHash) { mudou = false; await marcar(uid, { syncEm: f.atualizado }); }
      const novaLa = s.rev !== (f.syncRev || 0);
      if (s.apagado) {
        if (aberta(uid)) continue;
        if (mudou && !refsDe(f).length) { await DB.put(comoCopia(f)); copiou = true; }
        await DB.del(uid);
      } else if (novaLa) {
        if (aberta(uid)) continue;                              // está com ela aberta: resolve quando fechar
        const n = await lerForm(uid, donoDe(f)); mudouConta();
        const agora = await DB.get(uid); if (aberta(uid) || !agora || agora.atualizado !== f.atualizado) continue;
        if (!mudou || n.syncHash === pacote(f).hash) { await DB.put(n); continue; }
        if (f.atualizado > n.atualizado) {                      // a daqui é a mais nova: fica com o ID; a outra vira cópia
          const reserva = comoCopia(f); await DB.put(reserva); copiou = true;  // garantia: se a internet cair no meio, nada se perde
          await DB.put(n); const antiga = await baixarAnexos(uid); mudouConta();
          if (aberta(uid)) continue;
          await DB.put(comoCopia(antiga)); await DB.put(Object.assign(f, { pessoa: donoDe(f).pessoa || eu, syncRev: n.syncRev })); await DB.del(reserva.uid);
          await subirForm(f, Object.assign({}, s, { rev: n.syncRev }), mudouConta);
        } else { await DB.put(comoCopia(f)); await DB.put(n); copiou = true; }
      } else if (mudou) await subirForm(f, s, mudouConta);
    } catch (e) { if (e === PAUSADO || !(await DB.cfgGet('sessao'))) throw e; mudouConta(); falha = e; if (/conex/.test(String(e.message))) break; }
  }
  // PRÉ de outra pessoa já corrigida e entregue: sai deste aparelho (continua com o dono e em "Todas")
  for (const f of await DB.all()) if (intocada(f) && !aberta(f.uid)) await DB.del(f.uid);      // abriu pelo PDF e não mudou nada
  if (!falha) for (const f of await DB.all()) if (ehDeOutro(f) && f.syncRev && f.atualizado === f.syncEm && !f.pdfPendente && !f.alteradoAposPDF && !aberta(f.uid)) await DB.del(f.uid);
  if (copiou && !falha && !segunda) return sincronizarForms(true);      // a cópia já sobe nesta mesma vez
  // fotos das que vieram de outro aparelho: baixa em segundo plano, para abrir sem sinal depois
  if (!falha) for (const f of await DB.all()) { mudouConta(); if (ehMinha(f) && refsDe(f).length && !aberta(f.uid)) await baixarAnexos(f.uid); }
  if (falha) throw falha;
}
async function pintarStatusSync(){
  const box = $('#statusSync'); if (!box) return;
  const url = await servidor(), pool = (await DB.cfgGet('ids')) || [], us = await DB.cfgGet('ultimaSync');
  const todos = await DB.all(), pend = todos.filter(f => f.pdfPendente).length, nSync = todos.filter(f => ehMinha(f) && !f.trocadaPor && !intocada(f) && f.atualizado !== f.syncEm).length;
  box.innerHTML = '';
  if (!url) { box.append(el('div',{class:'aviso'}, 'Servidor não configurado: toque na engrenagem (⚙) para configurar este celular.')); return; }
  if (!(await DB.cfgGet('dono'))) { box.append(el('div',{class:'aviso'}, LIVRE ? 'Escolha o responsável padrão na engrenagem (⚙).' : 'Seu usuário não está na lista de responsáveis da PRÉ APR. Fale com o supervisor.')); }
  box.append(el('div',{class:'sync'},
    el('div',{}, el('b',{}, 'IDs reservados: '), pool.length ? pool.join(', ') : 'nenhum', el('br'),
      el('b',{}, 'PDFs a enviar: '), String(pend), el('br'),
      SYNC_OK ? el('span',{}, el('b',{}, 'Seus aparelhos: '), nSync ? nSync + ' PRÉ(s) a sincronizar' : 'PRÉs iguais em todos', el('br')) : null,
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
async function migrarNomes(){
  for (const [velho, novo] of Object.entries(RENOMEADOS)) {
    if ((await DB.cfgGet('dono')) === velho) await DB.cfgSet('dono', novo);
    const ult = await DB.cfgGet('ultimos');
    if (ult) { let m = false; for (const k of ['resp_viab','ass_viab']) if (ult[k] === velho) { ult[k] = novo; m = true; } if (m) await DB.cfgSet('ultimos', ult); }
    const ass = await DB.cfgGet('ass:' + velho);
    if (ass) { await DB.cfgSet('ass:' + novo, ass); await DB.cfgDel('ass:' + velho); }
    for (const f of await DB.all()) {
      if (f.pessoa === velho) { f.pessoa = novo; await DB.put(f); }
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
$('#btnTodas').onclick = abrirTodas;
$('#buscaTodas').oninput = () => pintarTodas();
$('#buscaMinhas').oninput = filtrarLista;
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
