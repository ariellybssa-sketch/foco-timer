# Foco Timer

Timer Pomodoro interativo que roda direto no terminal, com barra de progresso, sons e mensagens motivacionais.

## Como usar

```bash
python timer.py
```

**Teclas durante o timer:**

| Tecla | Ação |
|-------|------|
| `P` | Pausar / retomar |
| `S` | Pular o bloco atual |
| `Q` | Sair e ver resumo |

## Configuração padrão

| Bloco | Duração |
|-------|---------|
| Foco | 25 min |
| Pausa curta | 5 min |
| Pausa longa (a cada 4 pomodoros) | 15 min |

## Requisitos

- Python 3.7+
- Windows (usa `msvcrt` para leitura de teclas e `winsound` para sons)

## Resumo ao sair

Ao pressionar `Q` ou ao final da sessão, o timer exibe:

- Quantidade de pomodoros completos
- Tempo total em foco
- Duração total da sessão
