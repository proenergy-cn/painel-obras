# -*- coding: utf-8 -*-
"""Trava de segurança: confere o que vai para o site público ANTES de publicar.

Roda sozinha no GitHub (workflow "Verificar e publicar") a cada envio para o main. Se achar algo aberto que deveria
estar protegido, o site NÃO é atualizado (continua no ar a última versão boa) e o GitHub avisa por e-mail.

Também dá para rodar no computador:  python3 -I ferramentas/verificar_publicacao.py <pasta do repositório>
"""
import os, re, sys, subprocess

PROIBIDAS = (".csv", ".xlsx", ".xlsm", ".xls", ".kml", ".kmz", ".zip", ".db", ".sqlite", ".docx", ".pptx")
NUNCA = {"localiza/dados.js": "base do Localiza ABERTA (publique só o dados.enc: ferramentas/cifrar_localiza.py)",
         "localiza/linhas.bin": "linhas do Localiza ABERTAS (publique só o linhas.enc: ferramentas/cifrar_localiza.py)",
         "fechamento_base.csv": "base do fechamento ABERTA (publique só o fechamento_base.enc)",
         "acesso_painel.json": "arquivo com a CHAVE dos painéis"}
PAINEIS = ("geral.html", "fechamento.html", "acessos.html", "emergencial.html")
REDIRECIONA = ("index.html", "fortaleza.html")
CHAVE = re.compile(rb'"chave"\s*:\s*"[A-Za-z0-9+/]{43}="')


def arquivos(raiz):
    try:
        out = subprocess.run(["git", "-C", raiz, "ls-files", "-z"], capture_output=True, check=True).stdout
        return [f for f in out.decode("utf-8").split("\0") if f]
    except Exception:
        lista = []
        for d, ds, fs in os.walk(raiz):
            ds[:] = [x for x in ds if x != ".git"]
            lista += [os.path.relpath(os.path.join(d, f), raiz).replace(os.sep, "/") for f in fs]
        return lista


def verificar(raiz):
    erros = []
    fs = arquivos(raiz)
    ler = lambda f: open(os.path.join(raiz, f), "rb").read()
    for f in fs:
        nome = f.split("/")[-1]
        if f in NUNCA or nome in NUNCA:
            erros.append("%s: %s" % (f, NUNCA.get(f) or NUNCA[nome]))
        elif f.lower().endswith(PROIBIDAS):
            erros.append("%s: planilha/base aberta não pode ir para o site público" % f)
    for f in PAINEIS:
        if f not in fs:
            continue
        t = ler(f).decode("utf-8", "ignore")
        if 'id="pxDados"' not in t or 'id="pxForm"' not in t:
            erros.append("%s: painel publicado SEM o login (conteúdo aberto). Rode a proteção (proteger.py) antes de publicar." % f)
        elif len(re.sub(r'<script id="pxDados"[^>]*>[^<]*</script>', "", t)) > 60000:
            erros.append("%s: tem conteúdo demais fora do bloco criptografado" % f)
    for f in REDIRECIONA:
        if f in fs and os.path.getsize(os.path.join(raiz, f)) > 20000:
            erros.append("%s: deveria só redirecionar para geral.html, mas tem %d KB (painel aberto?)" % (f, os.path.getsize(os.path.join(raiz, f)) // 1024))
    if "fechamento_base.enc" in fs and not ler("fechamento_base.enc").startswith(b"v1."):
        erros.append("fechamento_base.enc: não está no formato criptografado (v1.)")
    for f in ("localiza/dados.enc", "localiza/linhas.enc"):
        if f in fs:
            b = ler(f)[:16]
            if b.startswith((b"window", b"{", b"[", b"\x1f\x8b")) or len(ler(f)) < 1000:
                erros.append("%s: não parece criptografado" % f)
        elif "localiza/index.html" in fs:
            erros.append("%s: faltando (o Localiza não abre sem ele)" % f)
    for f in fs:
        if f.lower().endswith((".html", ".js", ".json", ".txt", ".md", ".gs", ".py", ".yml", ".yaml")):
            if CHAVE.search(ler(f)):
                erros.append("%s: parece conter uma CHAVE de acesso" % f)
    return erros


if __name__ == "__main__":
    raiz = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ".")
    e = verificar(raiz)
    if e:
        print("PUBLICAÇÃO BLOQUEADA — o site continua com a última versão boa. Problemas:")
        for x in e:
            print(" - " + x)
        sys.exit(1)
    print("OK: nada aberto que deveria estar protegido.")
