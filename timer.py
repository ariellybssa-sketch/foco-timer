# -*- coding: utf-8 -*-
"""
Foco Timer -- Pomodoro interativo no terminal
Teclas: [P] pausar/retomar  [S] pular bloco  [Q] sair
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

import time
import threading
import os
import random
from datetime import datetime

try:
    import msvcrt
    WINDOWS = True
except ImportError:
    WINDOWS = False

try:
    import winsound
    HAS_SOUND = True
except ImportError:
    HAS_SOUND = False

# -- Cores ANSI --------------------------------------------------------------
R      = "\033[0m"
BOLD   = "\033[1m"
RED    = "\033[91m"
GREEN  = "\033[92m"
YELLOW = "\033[93m"
CYAN   = "\033[96m"
MAG    = "\033[95m"
BLUE   = "\033[94m"
DIM    = "\033[2m"

# -- Configuracoes -----------------------------------------------------------
WORK_MIN              = 25
SHORT_BREAK_MIN       = 5
LONG_BREAK_MIN        = 15
POMODOROS_UNTIL_LONG  = 4

# -- Mensagens motivacionais -------------------------------------------------
WORK_DONE = [
    "Incrivel! Voce merece uma pausa.",
    "Foco total! Hora de respirar.",
    "Mais um bloco concluido. Orgulho!",
    "Produtividade no maximo. Descanse.",
    "Voce arrasou! Pausa merecida.",
    "Missao cumprida. Agora respira.",
]

BREAK_DONE = [
    "Pronta pra mais um round?",
    "Renovada e de volta ao foco!",
    "Vamos nessa! O proximo bloco te espera.",
    "Energia recarregada. Bora!",
    "Descansou? Entao vamos dominar o proximo!",
]

# -- Estado compartilhado ----------------------------------------------------
state = {
    "paused":              False,
    "skip":                False,
    "quit":                False,
    "completed_pomodoros": 0,
    "total_focus_min":     0,
    "session_start":       datetime.now(),
}
lock = threading.Lock()


def beep(kind="work"):
    if not HAS_SOUND:
        print("\a", end="", flush=True)
        return
    if kind == "work":
        winsound.Beep(880, 200); time.sleep(0.1); winsound.Beep(1100, 300)
    elif kind == "break":
        winsound.Beep(660, 200); time.sleep(0.1); winsound.Beep(440, 400)


def clear_line():
    print("\r\033[K", end="", flush=True)


def progress_bar(elapsed, total, width=30, color=CYAN):
    filled = int(width * elapsed / total)
    bar = "#" * filled + "-" * (width - filled)
    pct = int(100 * elapsed / total)
    return f"{color}[{bar}]{R} {DIM}{pct:3d}%{R}"


def fmt_time(seconds):
    m, s = divmod(int(seconds), 60)
    return f"{m:02d}:{s:02d}"


def read_key():
    if WINDOWS and msvcrt.kbhit():
        return msvcrt.getwch().lower()
    return None


def input_thread_fn():
    while not state["quit"]:
        key = read_key()
        if key == "p":
            with lock:
                state["paused"] = not state["paused"]
        elif key == "s":
            with lock:
                state["skip"] = True
        elif key == "q":
            with lock:
                state["quit"] = True
        time.sleep(0.05)


def countdown(label, minutes, color):
    """Contagem regressiva de um bloco. Retorna False se o usuario saiu."""
    total   = minutes * 60
    elapsed = 0

    print()
    print(f"  {color}{BOLD}{label}{R}")
    print()

    while elapsed <= total:
        with lock:
            is_paused   = state["paused"]
            should_skip = state["skip"]
            should_quit = state["quit"]

        if should_quit:
            return False

        if should_skip:
            with lock:
                state["skip"] = False
            return True

        if is_paused:
            clear_line()
            print(f"  || {DIM}Pausado -- [P] retomar  [Q] sair{R}", end="", flush=True)
            time.sleep(0.2)
            continue

        remaining = total - elapsed
        bar = progress_bar(elapsed, total, color=color)
        time_str = f"{color}{BOLD}{fmt_time(remaining)}{R}"

        clear_line()
        print(f"  {time_str}  {bar}  {DIM}[P] pausar  [S] pular  [Q] sair{R}",
              end="", flush=True)

        time.sleep(1)
        elapsed += 1

    return True


def print_header():
    os.system("cls" if WINDOWS else "clear")
    print()
    print(f"  {MAG}{BOLD}[ FOCO TIMER ]{R}  {DIM}Pomodoro interativo{R}")
    print(f"  {DIM}{'-' * 50}{R}")
    print()


def print_stats():
    duration  = datetime.now() - state["session_start"]
    total_min = int(duration.total_seconds() // 60)
    pomos     = state["completed_pomodoros"]
    focus     = state["total_focus_min"]

    print()
    print(f"  {DIM}{'-' * 50}{R}")
    print(f"  {BOLD}Resumo da sessao{R}")
    print()
    print(f"  {GREEN}[+]{R} Pomodoros completos : {BOLD}{pomos}{R}")
    print(f"  {CYAN}[t]{R} Tempo em foco       : {BOLD}{focus} min{R}")
    print(f"  {YELLOW}[~]{R} Duracao total       : {BOLD}{total_min} min{R}")
    print()
    if pomos == 0:
        print(f"  {DIM}Voce mal comecou -- mas apareceu, e isso conta!{R}")
    elif pomos < 3:
        print(f"  {YELLOW}Bom comeco! Amanha voce vai mais longe.{R}")
    elif pomos < 6:
        print(f"  {GREEN}Sessao solida! Continua assim.{R}")
    else:
        print(f"  {MAG}{BOLD}Maquina! Sessao epica hoje.{R}")
    print()


def run():
    print_header()
    print(f"  {BOLD}Como funciona:{R}")
    print(f"  {GREEN}[*]{R} {WORK_MIN} min de foco  -->  {SHORT_BREAK_MIN} min de pausa")
    print(f"  {BLUE}[*]{R} A cada {POMODOROS_UNTIL_LONG} pomodoros: pausa longa de {LONG_BREAK_MIN} min")
    print()
    print(f"  {DIM}[P] pausar/retomar   [S] pular   [Q] sair{R}")
    print()
    input(f"  Pressione {BOLD}ENTER{R} para comecar...")

    t = threading.Thread(target=input_thread_fn, daemon=True)
    t.start()

    while not state["quit"]:
        pomos_done   = state["completed_pomodoros"]
        total_cycles = pomos_done + 1

        print_header()
        print(f"  {DIM}Pomodoro #{total_cycles}{R}  "
              f"{DIM}Completos: {pomos_done}{R}")

        # Bloco de foco
        ok = countdown(f">> FOCO -- {WORK_MIN} minutos", WORK_MIN, GREEN)
        if not ok:
            break

        with lock:
            state["completed_pomodoros"] += 1
            state["total_focus_min"]     += WORK_MIN

        beep("work")
        print()
        print(f"\n  {GREEN}{BOLD}[OK] Bloco concluido!{R}  "
              f"{DIM}{random.choice(WORK_DONE)}{R}")
        time.sleep(2)

        if state["quit"]:
            break

        # Pausa
        is_long = (state["completed_pomodoros"] % POMODOROS_UNTIL_LONG == 0)
        if is_long:
            break_label = f"~~ PAUSA LONGA -- {LONG_BREAK_MIN} minutos"
            break_min   = LONG_BREAK_MIN
            break_color = MAG
        else:
            break_label = f"~~ PAUSA -- {SHORT_BREAK_MIN} minutos"
            break_min   = SHORT_BREAK_MIN
            break_color = BLUE

        print_header()
        print(f"  {DIM}Pomodoros: {state['completed_pomodoros']}{R}")

        ok = countdown(break_label, break_min, break_color)
        if not ok:
            break

        beep("break")
        print()
        print(f"\n  {break_color}{BOLD}[->] Pausa encerrada!{R}  "
              f"{DIM}{random.choice(BREAK_DONE)}{R}")
        time.sleep(2)

    print_stats()


if __name__ == "__main__":
    try:
        run()
    except KeyboardInterrupt:
        print_stats()
