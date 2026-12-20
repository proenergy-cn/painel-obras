# Ferramentas internas (não vão para o site)

O workflow `.github/workflows/publicar.yml` publica o site sem esta pasta e sem `testes/`.

| Arquivo | Para quê |
|---|---|
| `verificar_publicacao.py` | Trava de segurança. Roda sozinha no GitHub a cada envio: se um painel sair sem login, ou se uma base aberta (`.csv`, `.xlsx`, `dados.js`, `linhas.bin`) ou uma chave for enviada, o site **não** é atualizado e o GitHub avisa por e-mail. |
| `cifrar_localiza.py` | Criptografa a base do Localiza Obras (`dados.js` + `linhas.bin` → `dados.enc` + `linhas.enc`). A chave sai do `acesso_painel.json` do pacote nuvem. |
| `Login_Paineis.gs.modelo` | Código do Apps Script "Login Painéis Proenergy" v1.3 (v1.2, 10/12/2026: ação `acessos` do painel de acessos; v1.3, 16/12/2026: ação `emergencial` do painel de manutenção emergencial e cópia da aba BASE MANUTENÇÃO) (com `__CHAVE__` no lugar da chave). A versão pronta para colar, com a chave, está no Drive em *03 NUVEM*. |
| `icones_paineis.py` | Na publicação, troca o ícone dos painéis (geral.html e fechamento.html), que vêm do modelo de login apontando para o ícone do Localiza, pelos ícones próprios em `icones/geral/` e `icones/fechamento/`. |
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

### Desde 17/12/2026: equipamentos e linhas vêm da Rede MT

A base publicada junta a Rede MT da Enel (posição, alimentador, clientes, kVA, linhas e cabo) com os KMZ de 07/12/2026
(tipo, corte e proteção). A rotina semanal só troca as **obras** e conserva o resto, inclusive o cabo (`cabo`, `rede`, `corte`
em dados.enc). KMZ colocado na pasta 04 do Drive não é aplicado: aparece no relatório em `kmz_com_erro`. Para Rede MT nova,
usar `combinar_rede_mt.py` (no código-fonte do app) e publicar com `cifrar_localiza.py`.

## Como o Localiza recebe a chave

- Depois do login no app, ele pede a chave ao Apps Script dos painéis (ação `chave_app`), usando a mesma senha.
- Quem já estava logado antes da atualização recebe a chave pelo código do aparelho, sem digitar a senha de novo.
- A chave fica guardada no celular, e o app continua abrindo sem internet como antes. Quando o usuário sai do app ou é bloqueado, a chave é apagada do celular.

## Testes

`node testes/smoke.js` abre os apps num Chrome sem tela, com servidores simulados.
`LOCALIZA_REAL=<acesso_painel.json> node testes/smoke.js` testa o Localiza com a base real (só no computador).

## Ajustes de leitura dos painéis (comum/)

`comum/paineis.css` e `comum/paineis.js` são carregados pelos painéis (geral e fechamento) depois do login:
selo do usuário no topo, abas que rolam de lado no celular, primeira coluna fixa e aviso "arraste" nas tabelas largas,
textos de explicação longos com "ler mais" e rótulos de gráfico inclinados quando se encavalam. Não mudam números.
O modelo do login dos painéis que chama esses arquivos fica no pacote da nuvem (`scripts/acesso/login.html` do nuvem.zip).

`comum/lib/` guarda as bibliotecas de PDF usadas pela PRÉ APR e pelo App PI (uma cópia só).

## Versão dos apps

Na publicação, `ferramentas/carimbar_versoes.py` troca a versão do service worker de cada app por um resumo dos arquivos
do app. Só quando o app muda os celulares baixam de novo. Não precisa mais trocar versão à mão.

## Erros no campo

Localiza, PRÉ APR e App PI anotam os erros que acontecem no celular (no máximo 10 por abertura) e mandam como evento
"erro" para a planilha de acessos, junto com os outros eventos.

## Ícones dos apps (07/12/2026)

Todos na mesma família do Localiza (disco azul, peça branca com o emblema Proenergy, traços cinza/azul em volta, sem fundo quadrado):
Localiza = globo com pino; PRÉ APR = escudo com selo verde; PI = documento com caneta; Painel geral = velocímetro; Fechamento = moeda com seta subindo.
Gerados por `icones_familia.py` (guardado com o código-fonte dos apps, pasta CHAVES DOS APKs no Drive).

## Painel de acessos (acessos.html, 10/12/2026)

`acessos.html` mostra quem usa os 5 sistemas (painel geral, fechamento, Localiza, PRÉ APR e App PI), quando e o que faz.
A página vai criptografada como os outros painéis (mesmo login), mas não leva dados: depois do login ela pede os
registros ao Apps Script "Login Painéis Proenergy" (ação `acessos`, v1.2), que só responde para os usuários da lista
`ADMINS` e deixa o Maurício fora da contagem. Fontes: aba ACESSOS da planilha de usuários (Localiza e painéis), aba
ACESSOS da Controle PRÉ APR (PRÉ APR e logins do PI) e aba REGISTRO da Controle PI (PIs gerados).
O modelo e o gerador ficam no pacote da nuvem (`scripts/acessos/`). Só precisa gerar de novo se o modelo mudar ou a chave
dos painéis for trocada: `python3 -I scripts/acessos/gerar_acessos.py aberta.html acessos.html`.

## Projeto em PDF no Localiza (web, 20/12/2026)

A ficha da obra tem o botão "Projeto (PDF)", como no APK 1.9.3. O PDF vem do Apps Script "Localiza - PDF das obras", que só entrega
para usuário ativo e aparelho liberado (confirma a senha uma vez e vale 30 dias). Nenhum PDF nem link do Drive fica neste repositório.
Notebook: abre com o leitor do navegador. iPhone: desenha com `comum/lib/pdf.min.js` e tem "Salvar / Enviar". Precisa de internet.
