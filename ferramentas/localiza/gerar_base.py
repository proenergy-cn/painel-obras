# -*- coding: utf-8 -*-
"""Gera a base do Localiza Obras (dados.enc + linhas.enc) a partir da base técnica Enel e dos KMZ da Enel.

  OBRAS  (toda semana): da base técnica "Tecnica proenergy DD-MM-AAAA.xlsx" (inteira, do SharePoint), só as obras
         da Proenergy (EMPREITEIRA_EXECUCAO) dos contratos Centro Norte (CECO 8411) e Fortaleza (CECO 8350/8431)
         em 02-Vistoria, 03-Programado ou 04-Em execução e SEM DATA_ENERGIZACAO. Energizou, sai da base na atualização seguinte.
  EQUIPAMENTOS E LINHAS (quando chegam KMZ novos): cada KMZ é de uma subestação (o <name> do documento, ex. CMB).
         Os KMZ da pasta substituem só as subestações deles; as outras continuam como estavam na base atual.
         Se houver dois KMZ da mesma subestação, vale o mais novo (data do arquivo no Drive).
         KMZ de região nova (vizinha) simplesmente entra.

Uso:
  python3 -I gerar_base.py --chave <acesso_painel.json> --atual <pasta localiza do repositório>
         --base <Tecnica proenergy DD-MM-AAAA.xlsx> [--kmz <pasta com .kmz> [--manifesto <kmz.json>]] --saida <pasta>
  manifesto (opcional): {"arquivo.kmz": {"id": "...", "modificado": "2026-12-01T10:00:00Z"}, ...}
  Sem --kmz: só as obras mudam.
Imprime um resumo em JSON na última linha (para o relatório).
"""
import sys, os, re, json, math, zipfile, argparse, datetime, statistics, collections, unicodedata, struct
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import cifrar_localiza as cl   # noqa: E402

CONTRATOS = {8411: "Centro Norte", 8350: "Fortaleza", 8431: "Fortaleza"}
EMPREITEIRA = "PROENERGY ELETRIFICACOES LTDA"
ESTADOS = ("02-Vistoria", "03-Programado", "04-Em execução")
CE_LAT, CE_LON, LIM = (-8.2, -2.5), (-42.2, -37.0), 0.5
ZONA = 24; LON0 = 6 * ZONA - 183
A_ = 6378137.0; F_ = 1 / 298.257223563; E2 = F_ * (2 - F_); K0 = 0.9996


# ------------------------------------------------------------------------------------------------ obras
def utm2ll(E, N):
    x = E - 500000.0; y = N - 10000000.0          # hemisfério sul
    e1 = (1 - math.sqrt(1 - E2)) / (1 + math.sqrt(1 - E2)); ep2 = E2 / (1 - E2)
    mu = (y / K0) / (A_ * (1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256))
    p = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
         + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu))
    sp, cp, tp = math.sin(p), math.cos(p), math.tan(p)
    N1 = A_ / math.sqrt(1 - E2 * sp * sp); T1 = tp * tp; C1 = ep2 * cp * cp
    R1 = A_ * (1 - E2) / (1 - E2 * sp * sp) ** 1.5; D = x / (N1 * K0)
    lat = p - (N1 * tp / R1) * (D ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * D ** 4 / 24
                                + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * D ** 6 / 720)
    lon = (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * D ** 5 / 120) / cp
    return math.degrees(lat), LON0 + math.degrees(lon)


def num(v):
    if v is None: return None
    if isinstance(v, (int, float)): return float(v)
    s = str(v).strip().replace(" ", "")
    s = s.replace(".", "").replace(",", ".") if ("," in s and "." in s) else s.replace(",", ".")
    try: return float(s)
    except ValueError: return None


def txt(v):
    if v is None: return ""
    if isinstance(v, float) and v.is_integer(): v = int(v)
    return str(v).strip()


def ler_obras(base):
    import openpyxl
    it = openpyxl.load_workbook(base, read_only=True).active.iter_rows(values_only=True)
    h = [txt(c) for c in next(it)]
    H = {n: i for i, n in enumerate(h) if n}
    for c in ("TRABALHO", "CECO", "EMPREITEIRA_EXECUCAO", "ESTADO_TRABALHO", "DATA_ENERGIZACAO", "LATITUDE", "LONGITUDE",
              "MUNICIPIO", "ENDERECO", "INSPETOR", "PROJETO_INVESTIMENTO", "NUM_SOB"):
        if c not in H: raise SystemExit("ERRO: a base técnica não tem a coluna " + c)
    g = lambda r, c: r[H[c]] if H[c] < len(r) else None
    obras, cont = [], collections.Counter()
    for r in it:
        if not r: continue
        try: ceco = int(num(g(r, "CECO")) or 0)
        except (TypeError, ValueError): continue
        if ceco not in CONTRATOS or txt(g(r, "EMPREITEIRA_EXECUCAO")) != EMPREITEIRA: continue
        est = txt(g(r, "ESTADO_TRABALHO"))
        cont[est] += 1
        if est not in ESTADOS: continue
        if txt(g(r, "DATA_ENERGIZACAO")):
            cont["energizada (fica de fora)"] += 1; continue
        ot = txt(g(r, "TRABALHO")).split(".")[0]
        if not ot: continue
        E = N = None
        for v in (num(g(r, "LATITUDE")), num(g(r, "LONGITUDE"))):   # a Enel às vezes troca Este e Norte de lugar
            if v is None: continue
            if 100000 <= abs(v) < 1000000: E = abs(v)
            elif 1000000 <= abs(v) < 10000000: N = abs(v)
        la = lo = None
        if E and N: la, lo = utm2ll(E, N)
        obras.append([ot, la, lo, txt(g(r, "MUNICIPIO")), txt(g(r, "ENDERECO")), est, "", txt(g(r, "INSPETOR")),
                      txt(g(r, "PROJETO_INVESTIMENTO"))[:60], CONTRATOS[ceco], txt(g(r, "NUM_SOB")).split(".")[0] if isinstance(g(r, "NUM_SOB"), float) else txt(g(r, "NUM_SOB"))])
    # coordenada fora do Ceará ou longe das outras obras do mesmo município: fica sem coordenada (o app oferece o endereço)
    pm = collections.defaultdict(list)
    for o in obras:
        if o[1] is not None: pm[o[3]].append((o[1], o[2]))
    med = {m: (statistics.median(x[0] for x in v), statistics.median(x[1] for x in v)) for m, v in pm.items()}
    susp = 0
    for o in obras:
        if o[1] is None: continue
        c = med.get(o[3])
        if not (CE_LAT[0] <= o[1] <= CE_LAT[1] and CE_LON[0] <= o[2] <= CE_LON[1]) or (c and max(abs(o[1] - c[0]), abs(o[2] - c[1])) > LIM):
            o[1] = o[2] = None; susp += 1
        else:
            o[1], o[2] = round(o[1], 6), round(o[2], 6)
    obras.sort(key=lambda o: o[0])
    return obras, {"estados_proenergy": dict(cont), "obras": len(obras), "sem_coordenada": sum(1 for o in obras if o[1] is None),
                   "coordenada_suspeita": susp, "por_estado": dict(collections.Counter(o[5] for o in obras)),
                   "por_contrato": dict(collections.Counter(o[9] for o in obras))}


# ------------------------------------------------------------------------------------------------ KMZ
def _limpa(s):
    return unicodedata.normalize("NFKC", s or "").strip()


def _campos(desc):
    d = {}
    for linha in _limpa(desc).split("\n"):
        if ":" in linha:
            k, v = linha.split(":", 1)
            d[k.strip().upper()] = v.strip()
    return d


def _elem(v):   # "Chave Fusivel - FFZ1634 - N.Cliente: 2" -> (código, tipo); "SEM INFO" ou incompleto -> vazio
    p = [x.strip() for x in (v or "").split(" - ")]
    if len(p) < 2 or not p[0] or not p[1] or "SEM INFO" in (p[0], p[1]) or p[0].startswith("-"): return "", ""
    return p[1], p[0]


def _local(tag):
    return tag.rsplit("}", 1)[-1]


def ler_kmz(caminho):
    z = zipfile.ZipFile(caminho)
    kml = next(n for n in z.namelist() if n.lower().endswith(".kml"))
    raiz = ET.fromstring(z.read(kml))
    doc = next(e for e in raiz.iter() if _local(e.tag) == "Document")
    nome_doc = _limpa(next((c.text for c in doc if _local(c.tag) == "name"), "")) or os.path.basename(caminho)[:3]
    equip, linhas = [], collections.defaultdict(list)

    def anda(no, pastas):
        for c in no:
            t = _local(c.tag)
            if t == "Folder":
                nm = _limpa(next((x.text for x in c if _local(x.tag) == "name"), ""))
                anda(c, pastas + [nm])
            elif t == "Placemark":
                nm = _limpa(next((x.text for x in c if _local(x.tag) == "name"), ""))
                desc = next((x.text for x in c if _local(x.tag) == "description"), "") or ""
                pts = [e for e in c.iter() if _local(e.tag) == "Point"]
                lss = [e for e in c.iter() if _local(e.tag) == "LineString"]
                if lss:
                    alim = nm or (pastas[0] if pastas else "")
                    for ls in lss:
                        co = next((e.text for e in ls.iter() if _local(e.tag) == "coordinates"), "") or ""
                        p = []
                        for tr in co.split():
                            xy = tr.split(",")
                            if len(xy) >= 2:
                                p.append((round(float(xy[0]) * 1e5), round(float(xy[1]) * 1e5)))
                        if len(p) >= 2: linhas[alim].append(p)
                elif pts:
                    co = next((e.text for e in pts[0].iter() if _local(e.tag) == "coordinates"), "") or ""
                    xy = co.strip().split(",")
                    if len(xy) < 2: continue
                    lo, la = float(xy[0]), float(xy[1])
                    f = _campos(desc)
                    if not pastas:                     # a própria subestação
                        equip.append([nm, round(la, 6), round(lo, 6), "", "", "", "", "", "", ""]); continue
                    alim = f.get("INGR_ALIM") or f.get("CTMT") or pastas[0]
                    cat = pastas[-1] if len(pastas) > 1 else ""
                    pc, pt = _elem(f.get("ELEM. PROT")); cc, ct = _elem(f.get("ELEM. CORTE"))
                    e = [nm, round(la, 6), round(lo, 6), alim, cat, f.get("DESCRICAO_TIPO", ""), pc, pt, cc, ct]
                    if any(k in f for k in ("TOTAL_POTENCIA", "TOTAL_CLIENTES", "TLCD")):
                        e += [f.get("TOTAL_POTENCIA", ""), f.get("TOTAL_CLIENTES", ""), f.get("TLCD", "")]
                    equip.append(e)
    anda(doc, [])
    return nome_doc, equip, linhas


def _simplifica(p, tol=4):
    """Douglas-Peucker com tolerância em 1e-5 grau (4 = ~4 m; tira o "tremido" do traçado) e sem pontos repetidos"""
    q = [p[0]]
    for x in p[1:]:
        if x != q[-1]: q.append(x)
    if len(q) < 3: return q
    manter = [False] * len(q); manter[0] = manter[-1] = True
    pilha = [(0, len(q) - 1)]
    while pilha:
        a, b = pilha.pop()
        (x1, y1), (x2, y2) = q[a], q[b]
        dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy)
        im, dm = -1, 0.0
        for i in range(a + 1, b):
            x, y = q[i]
            d = abs(dy * (x - x1) - dx * (y - y1)) / L if L else math.hypot(x - x1, y - y1)
            if d > dm: im, dm = i, d
        if dm > tol:
            manter[im] = True; pilha += [(a, im), (im, b)]
    return [x for x, m in zip(q, manter) if m]


def _junta(trechos):
    """emenda trechos que se tocam pelas pontas (em qualquer sentido), para desenhar menos pedaços"""
    ts = [list(t) for t in trechos]
    vivo = [True] * len(ts)
    pontas = collections.defaultdict(set)
    for i, t in enumerate(ts):
        pontas[t[0]].add(i); pontas[t[-1]].add(i)
    out = []
    for i in range(len(ts)):
        if not vivo[i]: continue
        vivo[i] = False; cur = ts[i]
        pontas[cur[0]].discard(i); pontas[cur[-1]].discard(i)
        for lado in (1, 0):
            while True:
                fim = cur[-1] if lado else cur[0]
                j = next(iter(pontas[fim]), None)
                if j is None: break
                vivo[j] = False; t = ts[j]
                pontas[t[0]].discard(j); pontas[t[-1]].discard(j)
                if t[-1] == fim: t = t[::-1]
                cur = cur + t[1:] if lado else t[::-1][:-1] + cur
        out.append(cur)
    return out


# ------------------------------------------------------------------------------------------------ linhas.bin
def ler_linhas(b):
    o = 0; nn, = struct.unpack_from("<I", b, o); o += 4; nomes = []
    for _ in range(nn):
        l = b[o]; o += 1; nomes.append(b[o:o + l].decode("utf-8")); o += l
    seg = collections.defaultdict(list)
    while o < len(b):
        a, n = struct.unpack_from("<HH", b, o); x, y = struct.unpack_from("<ii", b, o + 4)
        ds = struct.unpack_from("<%dh" % (2 * (n - 1)), b, o + 12); o += 12 + 4 * (n - 1)
        p = [(x, y)]
        for k in range(n - 1):
            x += ds[2 * k]; y += ds[2 * k + 1]; p.append((x, y))
        seg[nomes[a]].append(p)
    return seg


def grava_linhas(seg):
    nomes = sorted(n for n in seg if seg[n])
    out = bytearray(struct.pack("<I", len(nomes)))
    for n in nomes:
        bn = n.encode("utf-8")[:255]; out += bytes([len(bn)]) + bn
    for i, n in enumerate(nomes):
        for p in seg[n]:
            j = 0
            while j < len(p) - 1:                          # corta onde o salto não cabe em 16 bits ou passa de 65535 pontos
                k = j + 1
                while k < len(p) and k - j < 65535 and abs(p[k][0] - p[k - 1][0]) < 32767 and abs(p[k][1] - p[k - 1][1]) < 32767:
                    k += 1
                parte = p[j:k]
                if len(parte) >= 2:
                    out += struct.pack("<HHii", i, len(parte), parte[0][0], parte[0][1])
                    for a, b in zip(parte, parte[1:]):
                        out += struct.pack("<hh", b[0] - a[0], b[1] - a[1])
                j = k - 1 if k - 1 > j else k
    return bytes(out)


# ------------------------------------------------------------------------------------------------ principal
def sub_de(e):
    return (e[3] or e[0])[:3]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chave", required=True); ap.add_argument("--atual", required=True)
    ap.add_argument("--base", required=True); ap.add_argument("--kmz"); ap.add_argument("--manifesto")
    ap.add_argument("--saida", required=True)
    a = ap.parse_args()
    ch = cl.chave_localiza(a.chave)
    atual = json.loads(cl.abrir(ch, open(os.path.join(a.atual, "dados.enc"), "rb").read()))
    T = atual["tab"]
    equip = [[e[0], e[1], e[2]] + [(T[e[i]] if i in (3, 4, 5, 7, 9) else e[i]) for i in range(3, len(e))] for e in atual["equip"]]
    seg = ler_linhas(cl.abrir(ch, open(os.path.join(a.atual, "linhas.enc"), "rb").read()))
    kmz_mod = dict(atual.get("kmz_mod") or {})       # subestação -> [arquivo, data]
    res = {"base": os.path.basename(a.base)}

    obras, res["obras"] = ler_obras(a.base)
    antes = {o[0] for o in atual["obras"]}; agora = {o[0] for o in obras}
    res["obras"]["entraram"] = len(agora - antes); res["obras"]["sairam"] = len(antes - agora)

    # Base da Rede MT (17/12/2026): linhas com o cabo de cada trecho e avisos "confirmar em campo". Um KMZ antigo por cima
    # apagaria o cabo e traria o traçado velho: não é aplicado, só avisado no relatório.
    rede_mt = bool(atual.get("cabo"))
    if rede_mt and a.kmz and os.path.isdir(a.kmz):
        for f in sorted(os.listdir(a.kmz)):
            if f.lower().endswith(".kmz"):
                res.setdefault("kmz_com_erro", []).append("%s: NÃO aplicado, a base agora vem da Rede MT (%s). Pedir ao Claude para juntar as duas fontes (combinar_rede_mt.py)" % (f, atual.get("rede", "")))

    novas = {}
    if a.kmz and os.path.isdir(a.kmz) and not rede_mt:
        man = json.load(open(a.manifesto, encoding="utf-8")) if a.manifesto else {}
        lidos = []
        for f in sorted(os.listdir(a.kmz)):
            if not f.lower().endswith(".kmz"): continue
            p = os.path.join(a.kmz, f)
            mod = (man.get(f) or {}).get("modificado") or datetime.datetime.fromtimestamp(os.path.getmtime(p), datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            try:
                sub, eq, li = ler_kmz(p)
            except Exception as e:
                res.setdefault("kmz_com_erro", []).append("%s: %s" % (f, e)); continue
            lidos.append((mod, f, sub, eq, li))
        for mod, f, sub, eq, li in sorted(lidos):       # o mais novo de cada subestação fica por último e vence
            novas[sub] = (mod, f, eq, li)
        trocadas = []
        for sub, (mod, f, eq, li) in sorted(novas.items()):
            ant = kmz_mod.get(sub)
            if ant and ant[1] >= mod and ant[0] == f:
                continue                                  # o mesmo KMZ já está na base
            equip = [e for e in equip if sub_de(e) != sub]
            for n in [n for n in seg if n[:3] == sub]: del seg[n]
            cods = {e[0] for e in eq}
            equip = [e for e in equip if e[0] not in cods] + eq
            for alim, ts in li.items():
                seg[alim] = [_simplifica(t) for t in _junta(ts)]
            kmz_mod[sub] = [f, mod]
            trocadas.append("%s (%s, %d equipamentos)" % (sub, f, len(eq)))
        res["kmz_atualizados"] = trocadas
        res["kmz_iguais"] = len(novas) - len(trocadas)

    # tabela de textos repetidos (igual ao formato que o app já lê)
    tab, idx = [""], {"": 0}
    def t(v):
        if v not in idx: idx[v] = len(tab); tab.append(v)
        return idx[v]
    saida = []
    for e in sorted(equip, key=lambda e: (e[3] or e[0], e[0])):
        r = list(e)
        for i in (3, 4, 5, 7, 9):
            if i < len(r): r[i] = t(r[i])
        saida.append(r)
    agora_br = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3)).strftime("%d/%m/%Y %H:%M")
    dados = {"tab": tab, "gerado": agora_br, "base": os.path.basename(a.base),
             "kmz": sorted(v[0] for v in kmz_mod.values()) or atual.get("kmz", []), "kmz_mod": kmz_mod,
             "obras": obras, "equip": saida}
    if not kmz_mod: dados["kmz"] = atual.get("kmz", [])
    for k in ("rede", "corte", "cabo"):            # datas das fontes e cabo de cada polilinha (mesma ordem de linhas.enc)
        if k in atual: dados[k] = atual[k]
    os.makedirs(a.saida, exist_ok=True)
    js = json.dumps(dados, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    open(os.path.join(a.saida, "dados.enc"), "wb").write(cl.cifrar(ch, js))
    lb = grava_linhas(seg)
    if rede_mt and lb != cl.abrir(ch, open(os.path.join(a.atual, "linhas.enc"), "rb").read()):
        raise SystemExit("ERRO: as linhas mudaram de ordem e o cabo ficaria trocado. Nada foi alterado.")
    open(os.path.join(a.saida, "linhas.enc"), "wb").write(cl.cifrar(ch, lb))
    res.update({"gerado": agora_br, "equipamentos": len(saida), "alimentadores_com_linha": len([n for n in seg if seg[n]]),
                "subestacoes_kmz": len({sub_de(e) for e in equip})})
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
