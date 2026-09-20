# Foco

Duas ferramentas para começar e continuar, pensadas para cérebro com TDAH —
e, na v2, também para o trabalho real de uma advogada autônoma (Lima
Requena) que também atua como calculista trabalhista (cliente atual: LB —
Leme Bevandick).

## `agenda.html` — Agenda Estrelinha

Agenda visual de missões e passos, com recompensa imediata a cada passo
concluído, radar de prazos e receitas prontas para o trabalho jurídico.
Abre no navegador (arquivo local ou publicada como artifact) — **testada de
verdade** nos dois ambientes, não só olhada (veja "Como isto é verificado"
abaixo).

### Por que cada peça existe

| Travamento típico | O que a agenda faz |
| --- | --- |
| Paralisia de escolha | Painel **Agora** mostra um único passo, já escolhido — e prioriza sozinho o que está com prazo vencendo |
| "É grande demais" | Missão → passos de 2 / 5 / 15 / 25 min. **Receitas prontas** já entregam a missão quebrada |
| Recompensa distante | ⭐ + confete + som + XP no mesmo clique |
| "Não fiz nada hoje" | **Colheita do dia** lista o que foi concluído |
| Dia de pouca energia | Filtro de **pique**: pouco pique → só passos curtos (prazo vencendo aparece mesmo assim) |
| Lista longa demais | Aviso gentil acima de 3 missões abertas — nada é escondido à força |
| Pensamento invasivo | **Captura rápida** para despejar e voltar ao passo |
| **Prazo chega em cima** | **Radar de prazos** mostra a data de *largada* (quando começar), não só o vencimento — e a **Largada do dia** avisa isso logo de manhã |
| Trabalho entregue e não cobrado | Missão marcada "registra entrega" cai sozinha no **Fechamento do mês** |

### A camada jurídica

Duas frentes de trabalho, que a agenda mantém **separadas** (campo `frente`
em cada missão):

- **Escritório** (advocacia própria, Lima Requena): petição inicial,
  réplica e outras peças.
- **Calculista** (trabalho particular, cliente atual LB — Leme Bevandick):
  parametrização de cálculo, cálculo e entrega, impugnação de cálculos.

Seis receitas prontas (botão **"Usar uma receita pronta"**), cada uma já
quebrada em passos pequenos e apontando o comando certo do Claude Code na
hora certa:

| Receita | Frente | Comando sugerido no passo certo |
| --- | --- | --- |
| Petição inicial trabalhista | Escritório | `/peticao-inicial-trabalhista` |
| Réplica ou outra peça | Escritório | `/padrao-peticoes-lima-requena` |
| Parametrização de cálculo | Calculista | `/parametrizacao-calculo-trabalhista` |
| Cálculo e entrega | Calculista | `/email-entrega-calculos` |
| Impugnação de cálculos (resposta) | Calculista | `/impugnacao-reclamante` |
| Fechamento do mês — LB | Calculista | — (revisão do que já foi entregue) |

**Prazo é espelho, nunca fonte.** A agenda não calcula nada (sem dias
úteis, feriado forense, suspensão ou recesso) — ela só guarda a data que
você já conferiu no PJe e ajuda a decidir *quando começar*:

- `largada = prazo − "dias antes"` (editável por missão). Passado esse
  ponto, a missão vira prioridade no painel Agora mesmo se não for "a
  missão de hoje" e mesmo acima do teto de pique escolhido.
- Quatro estados, do calmo ao urgente: 🔵 **no radar** → 🟣 **hora de
  largar** → 🟠 **apertado** → 🔴 **vence hoje/amanhã** (ou já passou).
- O **Radar de prazos**, no topo, lista todo prazo cadastrado — mesmo o de
  uma missão guardada em "Depois". Nada com data fica fora de vista.
- Todo cartão com prazo tem uma marca **"conferido no PJe"** e um aviso de
  que a fonte oficial é o seu controle, não a agenda.

Concluir uma missão marcada **"registra entrega"** grava sozinha em um
histórico (título, cliente, data); o painel **Fechamento do mês** agrupa
isso por cliente — pensado para a cobrança mensal da LB, mas funciona para
qualquer cliente que você cadastrar.

### Recursos gerais

- Missões com passos, progresso, cor e ícone; detalhes (prazo/cliente)
  ficam num painel que se abre sozinho quando há algo jurídico ali
- Modo foco em tela cheia com cronômetro (blocos de 2/5/15/25 min, como o
  `timer.py`)
- Estrelas, XP, níveis e série de dias — sem punição por dia perdido
- Desmarcar um passo ou apagar uma missão nunca é definitivo na hora: uma
  barra de **Desfazer** de 8s cobre as duas ações (nada usa `confirm()` do
  navegador, que não funciona dentro do artifact)
- **Indicador de salvamento** sempre visível no cabeçalho — "Salvo na
  conta", "Só este navegador" ou um aviso claro se nada estiver salvando
- **Backup e restauração**: copia o estado inteiro como texto e cola de
  volta depois — funciona mesmo sem nuvem
- Tema claro e escuro (com contraste verificado, inclusive no banner de
  prazo crítico), e layout de uma coluna no celular

### Como isto é verificado

A v1 foi publicada só depois de uma captura de tela — que não aperta botão
nenhum, e por isso não pegou um defeito que deixava a tela inteira
travada fora do artifact. A v2 tem uma suíte que dirige a interface de
verdade:

```
npm install      # baixa o Playwright (uma vez)
npm test         # roda testes.mjs
```

`testes.mjs` abre a agenda em 5 cenários — arquivo aberto direto do disco,
dentro de um wrapper que imita o artifact (com sincronização simulada),
com o armazenamento local quebrado de propósito, e com um backup salvo
pela v1 antiga (pra provar que os dados de ninguém se perdem na
atualização) — e confere 44 pontos: cada correção de bug, prazo, receita,
entrega, migração de dados antigos e zero erros de console.

## `timer.py` — Pomodoro no terminal

Blocos de 25 min de foco com pausas de 5 e 15 min.

```
python timer.py
```

Teclas: `P` pausar/retomar · `S` pular bloco · `Q` sair
