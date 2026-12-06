# -*- coding: utf-8 -*-
"""Atualização semanal do Localiza, dentro do clone do repositório (usado pela tarefa agendada).

  python3 -I ferramentas/localiza/atualizar_semanal.py <acesso_painel.json> <Tecnica proenergy ....xlsx> [<pasta kmz> <manifesto.json>]

1. gera dados.enc/linhas.enc novos numa pasta temporária (gerar_base.py), partindo da base atual de localiza/;
2. confere que abrem com a chave e que a quantidade de obras/equipamentos é plausível;
3. copia para localiza/ e troca a VERSAO do sw.js (para os celulares baixarem a base nova);
4. roda a trava de publicação.
Não faz commit: quem chama decide. Sai com erro (e não mexe em nada) se algo estiver estranho.
"""
import sys, os, re, json, shutil, subprocess, tempfile, datetime

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, os.path.dirname(AQUI))
import cifrar_localiza as cl   # noqa: E402


def main():
    if len(sys.argv) not in (3, 5):
        raise SystemExit(__doc__)
    acesso, base = sys.argv[1], sys.argv[2]
    loc = os.path.join(RAIZ, "localiza")
    tmp = tempfile.mkdtemp()
    cmd = [sys.executable, "-I", os.path.join(AQUI, "gerar_base.py"), "--chave", acesso, "--atual", loc, "--base", base, "--saida", tmp]
    if len(sys.argv) == 5:
        cmd += ["--kmz", sys.argv[3], "--manifesto", sys.argv[4]]
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        raise SystemExit("ERRO no gerador:\n" + p.stdout[-2000:] + p.stderr[-3000:])
    res = json.loads(p.stdout.strip().splitlines()[-1])

    ch = cl.chave_localiza(acesso)
    novo = json.loads(cl.abrir(ch, open(os.path.join(tmp, "dados.enc"), "rb").read()))
    velho = json.loads(cl.abrir(ch, open(os.path.join(loc, "dados.enc"), "rb").read()))
    cl.abrir(ch, open(os.path.join(tmp, "linhas.enc"), "rb").read())
    no, vo = len(novo["obras"]), len(velho["obras"])
    ne, ve = len(novo["equip"]), len(velho["equip"])
    if no < 50 or (vo and no < vo * 0.4):
        raise SystemExit("ERRO: obras caíram de %d para %d — base técnica incompleta? Nada foi alterado." % (vo, no))
    if ne < ve * 0.9:
        raise SystemExit("ERRO: equipamentos caíram de %d para %d. Nada foi alterado." % (ve, ne))

    for f in ("dados.enc", "linhas.enc"):
        shutil.copyfile(os.path.join(tmp, f), os.path.join(loc, f))
    sw = os.path.join(loc, "sw.js")
    t = open(sw, encoding="utf-8").read()
    carimbo = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d-%H%M")
    t2, n = re.subn(r"const VERSAO = 'localiza-web-[^']*';", "const VERSAO = 'localiza-web-2.0-base-%s';" % carimbo, t)
    if n != 1:
        raise SystemExit("ERRO: não achei a linha VERSAO no localiza/sw.js")
    open(sw, "w", encoding="utf-8").write(t2)

    g = subprocess.run([sys.executable, "-I", os.path.join(RAIZ, "ferramentas", "verificar_publicacao.py"), RAIZ], capture_output=True, text=True)
    if g.returncode != 0:
        raise SystemExit("ERRO na trava de publicação:\n" + g.stdout)
    res["obras_antes"] = vo
    res["equipamentos_antes"] = ve
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
