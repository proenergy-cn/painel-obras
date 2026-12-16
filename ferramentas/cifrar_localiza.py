# -*- coding: utf-8 -*-
"""Criptografa a base do Localiza Obras antes de ir para o GitHub (repositório público).

Gera localiza/dados.enc e localiza/linhas.enc a partir do dados.js e do linhas.bin que o gerador da base produz.
Formato de cada .enc: 12 bytes de IV + AES-256-GCM( gzip(conteúdo) ).
  - dados.enc  = JSON puro (o "window.DADOS=" do dados.js é retirado)
  - linhas.enc = os bytes do linhas.bin

A chave NÃO fica no app nem no GitHub: o app recebe a chave do Apps Script "Login Painéis Proenergy" (ação
chave_app) depois do login. Ela é derivada da chave dos painéis (acesso_painel.json do pacote nuvem):
    chave_localiza = HMAC-SHA256(chave_paineis, "localiza-dados")
Assim, quem só tem acesso ao Localiza não recebe a chave dos painéis.

Uso:
  python3 -I ferramentas/cifrar_localiza.py <acesso_painel.json> <dados.js> <linhas.bin> <pasta de saída (localiza)>
  python3 -I ferramentas/cifrar_localiza.py testar <acesso_painel.json> <pasta localiza>   (abre de volta, para conferência)

Depois de gerar: NÃO publique o dados.js nem o linhas.bin (a trava do GitHub recusa a publicação se eles aparecerem).
"""
import sys, os, json, gzip, hmac, hashlib, base64


def chave_localiza(acesso_json):
    c = json.load(open(acesso_json, encoding="utf-8"))
    k = base64.b64decode(c.get("chave") or "")
    if len(k) != 32:
        raise SystemExit("ERRO: acesso_painel.json sem chave válida")
    return hmac.new(k, b"localiza-dados", hashlib.sha256).digest()


def _aes():
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except ImportError:
        import subprocess
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "cryptography"], check=True)
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    return AESGCM


def cifrar(chave, bruto):
    iv = os.urandom(12)
    return iv + _aes()(chave).encrypt(iv, gzip.compress(bruto, 9, mtime=0), None)


def abrir(chave, b):
    return gzip.decompress(_aes()(chave).decrypt(b[:12], b[12:], None))


def json_de_dados_js(caminho):
    t = open(caminho, encoding="utf-8").read().strip()
    if t.startswith("window.DADOS"):
        t = t[t.index("=") + 1:].strip()
    if t.endswith(";"):
        t = t[:-1]
    d = json.loads(t)   # confere que é JSON válido
    for k in ("obras", "equip", "gerado"):
        if k not in d:
            raise SystemExit("ERRO: dados.js sem o campo '%s'" % k)
    return json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), d


def main(a):
    if len(a) == 3 and a[0] == "testar":
        ch = chave_localiza(a[1])
        d = json.loads(abrir(ch, open(os.path.join(a[2], "dados.enc"), "rb").read()))
        lb = abrir(ch, open(os.path.join(a[2], "linhas.enc"), "rb").read())
        print("OK: base de %s, %d obras, %d equipamentos; linhas %.1f MB" % (d["gerado"], len(d["obras"]), len(d["equip"]), len(lb) / 1e6))
        return
    if len(a) != 4:
        print(__doc__); sys.exit(1)
    ch = chave_localiza(a[0])
    js, d = json_de_dados_js(a[1])
    lin = open(a[2], "rb").read()
    os.makedirs(a[3], exist_ok=True)
    for nome, bruto in (("dados.enc", js), ("linhas.enc", lin)):
        open(os.path.join(a[3], nome), "wb").write(cifrar(ch, bruto))
    print("OK: dados.enc (%.1f MB, base de %s, %d obras, %d equipamentos) e linhas.enc (%.1f MB) gravados em %s" % (
        os.path.getsize(os.path.join(a[3], "dados.enc")) / 1e6, d["gerado"], len(d["obras"]), len(d["equip"]),
        os.path.getsize(os.path.join(a[3], "linhas.enc")) / 1e6, a[3]))
    print("Lembrete: não publique dados.js nem linhas.bin; troque a versão do localiza/sw.js para os celulares baixarem a base nova.")


if __name__ == "__main__":
    main(sys.argv[1:])
