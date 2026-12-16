/* PI de Fortaleza em Word (.docx) – Proenergy / App PI
   Preenche o modelo Word da Enel (tpl/modelo_FOR_LM.docx ou modelo_FOR_LV.docx, com marcadores {{...}})
   com os mesmos dados usados no PDF. Funciona no navegador (window.PIDOCX) e no node (module.exports). */
(function (root) {
'use strict';

const EMU = 12700;   // 1 pt
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const BOX = b => (b ? '☒' : '☐');

function tamanhoImagem(u8) {
  if (u8[0] === 0x89 && u8[1] === 0x50) {                 // PNG
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    return { w: dv.getUint32(16), h: dv.getUint32(20), tipo: 'png' };
  }
  let i = 2;                                              // JPEG: procura o SOF
  while (i < u8.length) {
    if (u8[i] !== 0xFF) { i++; continue; }
    const m = u8[i + 1], len = (u8[i + 2] << 8) | u8[i + 3];
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC)
      return { h: (u8[i + 5] << 8) | u8[i + 6], w: (u8[i + 7] << 8) | u8[i + 8], tipo: 'jpeg' };
    i += 2 + len;
  }
  return { w: 100, h: 100, tipo: 'jpeg' };
}

function desenho(rid, id, wPt, hPt) {
  const cx = Math.round(wPt * EMU), cy = Math.round(hPt * EMU);
  return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
    '<wp:docPr id="' + id + '" name="Imagem ' + id + '"/><wp:cNvGraphicFramePr/>' +
    '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + id + '" name="img' + id + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
    '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
    '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
    '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
}

// posição da última abertura <tag> ou <tag ...> antes de i (sem confundir w:p com w:pPr)
function abre(s, tag, i) { return Math.max(s.lastIndexOf('<' + tag + '>', i), s.lastIndexOf('<' + tag + ' ', i)); }
// troca o <w:r> que contém o marcador por outro conteúdo
function trocarRun(xml, token, novo) {
  const i = xml.indexOf(token); if (i < 0) return xml;
  const a = abre(xml, 'w:r', i), b = xml.indexOf('</w:r>', i) + 6;
  return xml.slice(0, a) + novo + xml.slice(b);
}
// texto com quebras de linha dentro de um <w:t>
const valorXml = v => esc(v).replace(/\r?\n/g, '</w:t><w:br/><w:t xml:space="preserve">');
function preencher(xml, mapa) {
  return xml.replace(/\{\{([A-Z_0-9]+)\}\}/g, (m, k) => (k in mapa ? valorXml(mapa[k]) : m));
}

function gerar(fflate, assets, d, atividades) {
  const lv = d.tipo === 'TET_MT';
  const z = fflate.unzipSync(lv ? assets.docxLV : assets.docxLM);
  const S = k => fflate.strFromU8(z[k]), P = (k, s) => { z[k] = fflate.strToU8(s); };
  const nivel = d.nivel || (d.tipo === 'DESL_BT' || d.tipo === 'TET_BT' ? 'BT' : 'MT');
  const desl = d.tipo === 'DESL_MT' || d.tipo === 'DESL_BT', tet = d.tipo === 'TET_BT' || d.tipo === 'TET_MT';
  const areaP = d.areaProe || (desl ? ['UT MT', 'CE'] : d.tipo === 'TET_BT' ? ['UT MT'] : ['UT MT', 'PM']);
  const areaE = d.areaEnel || ['UT MT'];
  const nomes = ['UT AT', 'UT MT', 'OM', 'PM', 'CE', 'EC'];
  const ass = d.assinatura || {};
  const m = /(\d{4})\.(\d{2})\.(\d{2}) (\d{2}):(\d{2})/.exec(ass.data || '');
  const hosp = d.hospital || {};
  const mapa = {
    CODE: 'PI-CE-' + nivel + ' – 8350 - PROE', NOTA: d.ot || '', DATAVAL: d.dataValid || '',
    ENEL_NOME: d.enelNome || 'Vitor Santiago Barreto', ENEL_FONE: d.enelFone || '88 9 9905-5426', ENEL_EMAIL: d.enelEmail || 'vitor.barreto@enel.com',
    DESCRICAO: d.descricao || '',
    PLANO: d.sgdPlano != null ? d.sgdPlano : (desl ? d.sgd : ''), AUTORIZ: d.sgdAutoriz != null ? d.sgdAutoriz : (tet ? d.sgd : ''),
    PREAPR: d.preApr || '', LOCAL: d.local || '',
    DATAINI: d.dataIni || '', HORAINI: d.horaIni || '', DATAFIM: d.dataFim || '', HORAFIM: d.horaFim || '',
    APOIO: d.apoio || '',
    EMERG: ['EMERGÊNCIA PROENERGY: (85) 9 9602-0598', 'PG 10', 'COORDENADOR – 085 997081616', 'ENG. DE SEGURANÇA - 085 999014481',
      'TECNICO DE SEGURANÇA – 85 98223-4511', 'RESPONSAVEL MEIO AMBIENTE – 85 99786-0051', 'SAMU – 192', 'CORPO DE BOMBEIROS – 193', 'POLICIA MILITAR - 190'].join('\n'),
    HOSP_NOME: hosp.nome || '', HOSP_END: hosp.endereco || '',
    SUPERVISOR: d.supervisor || '', ENCARREGADO: d.encarregado || '', SUP_SUPL: d.supSuplente || '', ENC_SUPL: d.encSuplente || '',
    ASS_NOME: ass.imagem === 'CLEILTON' ? '' : (ass.nome || ''), ASS_MAT: ass.imagem === 'CLEILTON' ? '' : 'MATRICULA: ' + (ass.matricula || ''),
    ASS_DATA: m ? m[3] + '/' + m[2] + '/' + m[1] : '', ASS_HORA: m ? m[4] + ':' + m[5] : '',
  };
  nomes.forEach((n, i) => { mapa['CB_P' + i] = BOX(areaP.includes(n)); mapa['CB_E' + i] = BOX(areaE.includes(n)); });
  ['AT', 'MT', 'BT'].forEach((n, i) => { mapa['CB_N' + i] = BOX(n === nivel); });

  // ---------------- documento
  let doc = S('word/document.xml');
  // linhas do plano de execução: copia a linha-modelo para cada atividade
  {
    const i = doc.indexOf('{{A_N}}'), a = abre(doc, 'w:tr', i);
    const b = doc.indexOf('</w:tr>', i) + 7, modelo = doc.slice(a, b);
    const j = modelo.indexOf('{{A_L}}'), pa = abre(modelo, 'w:p', j);
    const pb = modelo.indexOf('</w:p>', j) + 6, pModelo = modelo.slice(pa, pb);
    const linhas = atividades.map((at, k) => {
      const ps = at.l.map(t => pModelo.replace('{{A_L}}', valorXml(t))).join('');
      return (modelo.slice(0, pa) + ps + modelo.slice(pb)).replace('{{A_N}}', String(k + 1)).replace('{{A_Z}}', valorXml(at.z)).replace('{{A_E}}', valorXml(at.e));
    });
    doc = doc.slice(0, a) + linhas.join('') + doc.slice(b);
  }
  // imagens (croqui e assinatura)
  let rels = S('word/_rels/document.xml.rels'), id = 9000;
  const imagem = (token, bytes, maxW, maxH, nome) => {
    if (!bytes) { doc = trocarRun(doc, token, ''); return; }
    const t = tamanhoImagem(bytes), k = Math.min(maxW / t.w, maxH / t.h);
    const rid = 'rIdPI' + (++id), arq = 'media/' + nome + '.' + t.tipo;
    z['word/' + arq] = bytes;
    rels = rels.replace('</Relationships>', '<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="' + arq + '"/></Relationships>');
    doc = trocarRun(doc, token, desenho(rid, id, t.w * k, t.h * k));
  };
  imagem('{{CROQUI}}', d.croqui && d.croqui.bytes, 480, 440, 'pi_croqui');
  const sig = ass.imagem && assets.sigFOR && assets.sigFOR[ass.imagem];
  imagem('{{ASS_IMG}}', sig || null, ass.imagem === 'CLEILTON' ? 196 : 132.6, 40, 'pi_assinatura');
  if (!sig && ass.nome) mapa.ASS_NOME = 'Assinado eletronicamente por ' + ass.nome + '\n' + mapa.ASS_NOME;
  P('word/document.xml', preencher(doc, mapa));
  P('word/_rels/document.xml.rels', rels);
  for (const h of ['word/header1.xml', 'word/header2.xml', 'word/header3.xml']) if (z[h]) P(h, preencher(S(h), mapa));
  // [Content_Types].xml primeiro no zip
  const ordem = {}; ordem['[Content_Types].xml'] = z['[Content_Types].xml'];
  for (const k of Object.keys(z)) if (k !== '[Content_Types].xml') ordem[k] = z[k];
  return fflate.zipSync(ordem, { level: 6 });
}

const api = { gerar, tamanhoImagem };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PIDOCX = api;
})(typeof window !== 'undefined' ? window : globalThis);
