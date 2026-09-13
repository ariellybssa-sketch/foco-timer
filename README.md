# Foco

Duas ferramentas para começar e continuar, pensadas para cérebro com TDAH.

## `agenda.html` — Agenda Estrelinha

Agenda visual de missões e passos, com recompensa imediata a cada passo concluído.
Abre no navegador (arquivo local ou publicada como artifact).

**Como está estruturada e por quê**

| Travamento típico | O que a agenda faz |
| --- | --- |
| Paralisia de escolha | Painel **Agora** mostra um único passo, já escolhido |
| "É grande demais" | Missão → passos de 2 / 5 / 15 / 25 min |
| Recompensa distante | ⭐ + confete + som + XP no mesmo clique |
| "Não fiz nada hoje" | **Colheita do dia** lista o que foi concluído |
| Dia de pouca energia | Filtro de **pique**: pouco pique → só passos curtos |
| Lista longa demais | Só 3 missões em "Hoje"; o resto na gaveta "Depois" |
| Pensamento invasivo | **Captura rápida** para despejar e voltar ao passo |

**Recursos**

- Missões com passos, progresso, cor e ícone
- Modo foco em tela cheia com cronômetro (blocos de 25 min, como o `timer.py`)
- Estrelas, XP, níveis e série de dias — sem punição por dia perdido
- Desmarcar um passo devolve o estado anterior (clique errado não custa nada)
- Salva sozinho: usa o banco do artifact quando disponível e `localStorage` como
  reserva, então o arquivo aberto direto do disco também funciona
- Tema claro e escuro, e layout de uma coluna no celular

## `timer.py` — Pomodoro no terminal

Blocos de 25 min de foco com pausas de 5 e 15 min.

```
python timer.py
```

Teclas: `P` pausar/retomar · `S` pular bloco · `Q` sair
