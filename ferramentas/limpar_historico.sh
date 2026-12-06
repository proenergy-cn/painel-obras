#!/usr/bin/env bash
# Apaga o HISTÓRICO do repositório no GitHub, mantendo só a versão atual dos arquivos.
#
# Por quê: o repositório é público e versões antigas (até 30/11/2026) guardam os painéis e a base do fechamento
# SEM criptografia, além da base aberta do Localiza (até 06/12/2026). Qualquer pessoa consegue abrir esses
# commits antigos no GitHub. Depois deste script, o main passa a ter um único commit com o conteúdo de hoje.
#
# ATENÇÃO
#  - Irreversível no GitHub (guarde uma cópia: o script faz um "git bundle" de segurança antes).
#  - Rode FORA do horário da atualização automática dos painéis, para não apagar uma atualização no meio.
#  - O site continua igual: só some o histórico.
#  - Depois, peça ao suporte do GitHub para limpar as cópias em cache dos commits antigos:
#    https://support.github.com/contact  ("Remove cached views / sensitive data", repositório proenergy-cn/painel-obras).
#  - Se algum computador tiver um clone antigo deste repositório, apague e clone de novo (um "git pull" de um clone
#    antigo traria o histórico de volta). A atualização da nuvem já usa clone novo a cada execução.
#
# Uso (num clone com permissão de envio):  bash ferramentas/limpar_historico.sh
set -euo pipefail

git fetch origin main
ANTES=$(git rev-parse origin/main)
BACKUP="painel-obras-historico-$(date +%Y%m%d-%H%M).bundle"
git bundle create "$BACKUP" origin/main
echo "Cópia de segurança do histórico: $BACKUP (guarde em lugar privado, NÃO no GitHub)"

git checkout -q --orphan historico-limpo "$ANTES"
git commit -q -m "Painéis e apps Proenergy (histórico antigo removido em $(date +%d/%m/%Y))"
echo "Novo commit: $(git rev-parse --short HEAD) (mesmos arquivos de ${ANTES:0:7})"
test -z "$(git diff "$ANTES" HEAD --stat)" || { echo "ERRO: conteúdo diferente do main"; exit 1; }

read -r -p "Enviar e SUBSTITUIR o histórico do main no GitHub? Digite SIM: " ok
[ "$ok" = "SIM" ] || { echo "Cancelado. Nada foi enviado."; exit 0; }
git push --force-with-lease=main:"$ANTES" origin historico-limpo:main
echo "Pronto. Confira em https://github.com/proenergy-cn/painel-obras/commits/main"
OUTROS=$(git ls-remote --heads origin | awk '{print $2}' | sed 's#refs/heads/##' | grep -vx main || true)
if [ -n "$OUTROS" ]; then
  echo "ATENÇÃO: estes branches ainda guardam o histórico antigo. Apague-os no GitHub (aba Branches) depois de conferir:"
  echo "$OUTROS" | sed 's/^/  - /'
fi
