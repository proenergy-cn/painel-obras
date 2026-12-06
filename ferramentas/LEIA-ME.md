# Ferramentas internas (não vão para o site)

O workflow `.github/workflows/publicar.yml` publica o site sem esta pasta e sem `testes/`.

| Arquivo | Para quê |
|---|---|
| `verificar_publicacao.py` | Trava de segurança. Roda sozinha no GitHub a cada envio: se um painel sair sem login, ou se uma base aberta (`.csv`, `.xlsx`, `dados.js`, `linhas.bin`) ou uma chave for enviada, o site **não** é atualizado e o GitHub avisa por e-mail. |
| `cifrar_localiza.py` | Criptografa a base do Localiza Obras (`dados.js` + `linhas.bin` → `dados.enc` + `linhas.enc`). A chave sai do `acesso_painel.json` do pacote nuvem. |
| `Login_Paineis.gs.modelo` | Código do Apps Script "Login Painéis Proenergy" v1.1 (com `__CHAVE__` no lugar da chave). A versão pronta para colar, com a chave, está no Drive em *03 NUVEM*. |
| `limpar_historico.sh` | Apaga o histórico antigo do GitHub, onde ainda há versões abertas dos painéis. Rodar uma vez só. |

## Atualizar a base do Localiza Obras (automático, toda semana)

Fontes:
- **Obras**: base técnica `Tecnica proenergy DD-MM-AAAA.xlsx` (SharePoint). Ficam só as obras da Proenergy, contratos
  Centro Norte (CECO 8411) e Fortaleza (CECO 8350/8431), em **02-Vistoria**, **03-Programado** ou **04-Em execução** e **sem DATA_ENERGIZACAO**.
  Energizou, sai na atualização seguinte.
- **Equipamentos e linhas**: KMZ da Enel. Coloque os KMZ novos (ou de regiões vizinhas) na pasta do Drive
  "Proenergy Automação / 04 LOCALIZA - colocar aqui os KMZ da Enel". Cada KMZ é uma subestação e substitui só ela;
  as outras continuam como estão. Dois arquivos da mesma subestação: vale o mais novo.

A tarefa agendada semanal roda `ferramentas/localiza/atualizar_semanal.py`, que chama `gerar_base.py`, confere o resultado
(não publica se as obras ou equipamentos caírem demais), troca a `VERSAO` do `localiza/sw.js` e roda a trava de publicação.

Manual (num computador com a chave): 
`python3 -I ferramentas/localiza/atualizar_semanal.py <acesso_painel.json> "<Tecnica proenergy ....xlsx>" [<pasta com kmz> <manifesto.json>]`
(o manifesto pode ser `{}`). Depois publique `localiza/dados.enc`, `localiza/linhas.enc` e `localiza/sw.js`.

## Como o Localiza recebe a chave

- Depois do login no app, ele pede a chave ao Apps Script dos painéis (ação `chave_app`), usando a mesma senha.
- Quem já estava logado antes da atualização recebe a chave pelo código do aparelho, sem digitar a senha de novo.
- A chave fica guardada no celular, e o app continua abrindo sem internet como antes. Quando o usuário sai do app ou é bloqueado, a chave é apagada do celular.

## Testes

`node testes/smoke.js` abre os apps num Chrome sem tela, com servidores simulados.
`LOCALIZA_REAL=<acesso_painel.json> node testes/smoke.js` testa o Localiza com a base real (só no computador).
