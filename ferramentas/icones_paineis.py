# -*- coding: utf-8 -*-
"""Põe o ícone próprio de cada painel (atalho no celular/iPhone e aba do navegador), na hora de publicar.

Os painéis são gerados todo dia na nuvem a partir do modelo de login (que aponta para o ícone do Localiza).
Este passo, rodado pelo workflow "Verificar e publicar" na cópia que vai para o site, troca para:
  geral.html       -> icones/geral/       (produtividade e acompanhamento: velocímetro)
  fechamento.html  -> icones/fechamento/  (faturamento e financeiro: moeda e seta subindo)
  acessos.html     -> icones/acessos/     (controle de acessos: emblema com selo de usuário)
  emergencial.html -> icones/emergencial/ (manutenção emergencial: placa de atenção com raio)
Também põe o manifest (icones/<painel>/manifest.webmanifest), para o painel poder ser instalado como app
no Android e no computador (Chrome/Edge), como o atalho do iPhone.
Se o painel já estiver com o ícone certo, não muda nada.

Uso: python3 -I ferramentas/icones_paineis.py <pasta do site>
"""
import os, re, sys

PAINEIS = {"geral.html": "geral", "fechamento.html": "fechamento", "acessos.html": "acessos", "emergencial.html": "emergencial"}


def trocar(raiz):
    for arq, pasta in PAINEIS.items():
        p = os.path.join(raiz, arq)
        if not os.path.exists(p):
            continue
        t = open(p, encoding="utf-8").read()
        novo = re.sub(r'(<link rel="apple-touch-icon" href=")[^"]*(")', r"\g<1>/painel-obras/icones/%s/apple-touch-icon.png\g<2>" % pasta, t, count=1)
        novo = re.sub(r'(<link rel="icon" type="image/png" sizes="192x192" href=")[^"]*(")', r"\g<1>/painel-obras/icones/%s/icon-192-v3.png\g<2>" % pasta, novo, count=1)
        if 'rel="manifest"' not in novo:   # deixa o painel "instalável" no Android/PC (Chrome/Edge: Instalar app)
            novo = novo.replace('<link rel="icon"', '<link rel="manifest" href="/painel-obras/icones/%s/manifest.webmanifest">\n'
                                '<meta name="theme-color" content="#1f2933">\n<link rel="icon"' % pasta, 1)
        if novo != t:
            open(p, "w", encoding="utf-8").write(novo)
            print("%s: ícone -> icones/%s/" % (arq, pasta))
        for f in ("apple-touch-icon.png", "icon-192-v3.png", "icon-512-v3.png", "maskable-512.png", "manifest.webmanifest"):
            if not os.path.exists(os.path.join(raiz, "icones", pasta, f)):
                raise SystemExit("ERRO: faltando icones/%s/%s" % (pasta, f))


if __name__ == "__main__":
    trocar(os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "."))
