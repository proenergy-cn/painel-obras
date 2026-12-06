# -*- coding: utf-8 -*-
"""Carimba a versão de cada app no service worker, na hora de publicar (workflow "Verificar e publicar").

A versão passa a ser um resumo (hash) dos arquivos do próprio app. Então:
  - mudou qualquer arquivo do app (inclusive a base do Localiza)  -> versão nova -> os celulares baixam a atualização;
  - não mudou nada (ex.: só os painéis foram atualizados)         -> mesma versão -> ninguém baixa nada à toa.
Ninguém precisa mais lembrar de trocar a versão à mão.

Também confere que todo arquivo que o service worker manda guardar existe (senão o app não instalaria offline).

Uso: python3 -I ferramentas/carimbar_versoes.py <pasta do site>      (ex.: _site, a cópia que vai ser publicada)
"""
import os, re, sys, json, hashlib

# app: (pasta, padrão da linha da versão no sw.js, prefixo, nome da lista de arquivos no sw.js)
APPS = {
    "localiza": (r"const VERSAO = '[^']*';", "const VERSAO = 'localiza-{h}';", "ARQUIVOS"),
    "pre-apr": (r"const CACHE='[^']*';", "const CACHE='preapr-{h}';", "ARQS"),
    "pi": (r"const CACHE='[^']*';", "const CACHE='pi-{h}';", "ARQS"),
}
COMUM = "comum"


def resumo(raiz, pastas):
    h = hashlib.sha256()
    for pasta in pastas:
        base = os.path.join(raiz, pasta)
        for d, ds, fs in os.walk(base):
            ds.sort()
            for f in sorted(fs):
                if pasta != COMUM and d == base and f == "sw.js":
                    continue
                c = os.path.join(d, f)
                h.update(os.path.relpath(c, raiz).replace(os.sep, "/").encode())
                h.update(open(c, "rb").read())
    return h.hexdigest()[:12]


def lista_do_sw(t, nome):
    m = re.search(r"const %s\s*=\s*(\[[^\]]*\])" % nome, t)
    if not m:
        return []
    return json.loads(m.group(1).replace("'", '"'))


def main(raiz):
    erros = []
    for app, (padrao, novo, lista) in APPS.items():
        sw = os.path.join(raiz, app, "sw.js")
        if not os.path.exists(sw):
            continue
        t = open(sw, encoding="utf-8").read()
        h = resumo(raiz, [app, COMUM])
        t2, n = re.subn(padrao, novo.format(h=h), t, count=1)
        if n != 1:
            erros.append("%s/sw.js: não achei a linha da versão" % app)
            continue
        for a in lista_do_sw(t, lista):
            a = a[2:] if a.startswith("./") else a
            if a in ("", "/"):
                continue
            if not os.path.exists(os.path.normpath(os.path.join(raiz, app, a))):
                erros.append("%s/sw.js manda guardar '%s', que não existe" % (app, a))
        open(sw, "w", encoding="utf-8").write(t2)
        print("%s: versão %s" % (app, novo.format(h=h)))
    if erros:
        print("ERRO:\n - " + "\n - ".join(erros))
        sys.exit(1)


if __name__ == "__main__":
    main(os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "."))
