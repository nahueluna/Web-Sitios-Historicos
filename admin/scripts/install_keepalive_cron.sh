#!/usr/bin/env bash
# Instala, quita o muestra la entrada de crontab que ejecuta keep_alive.py
# con --once cada 14 minutos, para que Render no suspenda el backend
# (lo suspende tras 15 minutos sin trafico).
#
# Uso:
#   scripts/install_keepalive_cron.sh            # instala (o reemplaza) la entrada
#   scripts/install_keepalive_cron.sh status     # muestra la entrada y el ultimo log
#   scripts/install_keepalive_cron.sh uninstall  # quita la entrada
#
# Notas:
#   - "*/14" en cron corre en los minutos 0, 14, 28, 42 y 56 de cada hora: el
#     hueco maximo entre pings es de 14 minutos (al cambiar de hora es de 4).
#   - flock -n evita que se superpongan dos ejecuciones si un ping se cuelga.
#   - Solo funciona mientras esta maquina este encendida y sin suspender.
#   - Variables opcionales: KEEPALIVE_SCHEDULE, KEEPALIVE_URL.

set -euo pipefail

MARKER="# sitios-historicos-keepalive"
SCHEDULE="${KEEPALIVE_SCHEDULE:-*/14 * * * *}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPT="$SCRIPT_DIR/keep_alive.py"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/sitios-historicos"
LOG="$STATE_DIR/keepalive.log"
LOCK="$STATE_DIR/keepalive.lock"

# cron corre con un PATH minimo: se resuelven rutas absolutas ahora.
PYTHON="$(command -v python3)" || { echo "python3 no encontrado" >&2; exit 1; }
FLOCK="$(command -v flock)" || { echo "flock no encontrado" >&2; exit 1; }
command -v crontab >/dev/null || { echo "crontab no encontrado (instalar cronie)" >&2; exit 1; }

current_crontab() {
    crontab -l 2>/dev/null || true
}

without_entry() {
    current_crontab | grep -vF "$MARKER" || true
}

build_entry() {
    local env_prefix=""
    if [[ -n "${KEEPALIVE_URL:-}" ]]; then
        env_prefix="KEEPALIVE_URL='$KEEPALIVE_URL' "
    fi
    printf '%s %s"%s" -n "%s" "%s" "%s" --once >> "%s" 2>&1 %s\n' \
        "$SCHEDULE" "$env_prefix" "$FLOCK" "$LOCK" "$PYTHON" "$SCRIPT" "$LOG" "$MARKER"
}

install() {
    if [[ "$SCHEDULE" == *%* ]]; then
        echo "KEEPALIVE_SCHEDULE no puede contener '%' (cron lo interpreta)" >&2
        exit 1
    fi
    mkdir -p "$STATE_DIR"
    { without_entry; build_entry; } | crontab -
    echo "Entrada instalada:"
    current_crontab | grep -F "$MARKER"
    echo "Log: $LOG"
}

uninstall() {
    without_entry | crontab -
    echo "Entrada de keep-alive eliminada."
}

status() {
    if current_crontab | grep -qF "$MARKER"; then
        echo "Entrada activa:"
        current_crontab | grep -F "$MARKER"
    else
        echo "No hay entrada de keep-alive instalada."
    fi
    if command -v systemctl >/dev/null; then
        echo "Servicio cron: $(systemctl is-active crond 2>/dev/null || systemctl is-active cron 2>/dev/null || echo desconocido)"
    fi
    if [[ -f "$LOG" ]]; then
        echo "Ultimas lineas de $LOG:"
        tail -n 5 "$LOG"
    fi
}

case "${1:-install}" in
    install) install ;;
    uninstall) uninstall ;;
    status) status ;;
    *) echo "Uso: $0 [install|status|uninstall]" >&2; exit 2 ;;
esac
