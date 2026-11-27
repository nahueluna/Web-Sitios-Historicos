#!/usr/bin/env python3
"""
Keep-alive para el backend desplegado en el free tier de Render.

Render suspende un web service gratuito tras 15 minutos sin trafico entrante,
y volver a levantarlo tarda alrededor de un minuto. Este script hace un GET
periodico a /healthz para que el servicio nunca llegue a ese umbral.

Usa solo la libreria estandar para no agregar dependencias al proyecto.

Uso:
    python scripts/keep_alive.py                       # loop cada 14 minutos
    python scripts/keep_alive.py --once                # un solo ping (para cron)
    python scripts/keep_alive.py --interval 840        # intervalo en segundos
    python scripts/keep_alive.py --url https://otro.onrender.com/healthz

Variables de entorno equivalentes: KEEPALIVE_URL, KEEPALIVE_INTERVAL.

Salida: codigo 0 si el ping respondio 2xx, 1 si fallo (util para monitoreo).

Cron local: scripts/install_keepalive_cron.sh instala una entrada de crontab
que ejecuta este script con --once cada 14 minutos.
"""

import argparse
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

DEFAULT_URL = "https://sitios-historicos-api.onrender.com/healthz"
DEFAULT_INTERVAL = 840  # 14 min: por debajo de los 15 min de Render
TIMEOUT = 90  # un servicio suspendido tarda ~1 min en responder


def log(message):
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{stamp}Z] {message}", flush=True)


def ping(url, timeout=TIMEOUT):
    """Hace un GET a la URL. Devuelve True si respondio 2xx."""
    request = urllib.request.Request(
        url,
        method="GET",
        headers={"User-Agent": "sitios-historicos-keepalive/1.0"},
    )
    started = time.monotonic()
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            elapsed = time.monotonic() - started
            log(f"OK {response.status} en {elapsed:.1f}s -> {url}")
            return True
    except urllib.error.HTTPError as exc:
        elapsed = time.monotonic() - started
        log(f"FALLO HTTP {exc.code} en {elapsed:.1f}s -> {url}")
    except urllib.error.URLError as exc:
        elapsed = time.monotonic() - started
        log(f"FALLO de red en {elapsed:.1f}s: {exc.reason} -> {url}")
    except TimeoutError:
        log(f"TIMEOUT tras {timeout}s -> {url}")
    return False


def parse_args(argv):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--url",
        default=os.environ.get("KEEPALIVE_URL", DEFAULT_URL),
        help=f"URL a pinguear (default: {DEFAULT_URL})",
    )
    parser.add_argument(
        "--interval",
        type=int,
        default=int(os.environ.get("KEEPALIVE_INTERVAL", DEFAULT_INTERVAL)),
        help=f"Segundos entre pings (default: {DEFAULT_INTERVAL})",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Hace un unico ping y termina. Para usar desde un cron externo.",
    )
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(sys.argv[1:] if argv is None else argv)

    if args.once:
        return 0 if ping(args.url) else 1

    if args.interval >= 900:
        log(f"AVISO: interval={args.interval}s >= 900s; Render suspende a los 900s.")

    log(f"Keep-alive iniciado: {args.url} cada {args.interval}s. Ctrl+C para salir.")
    try:
        while True:
            ping(args.url)
            time.sleep(args.interval)
    except KeyboardInterrupt:
        log("Keep-alive detenido.")
        return 0


if __name__ == "__main__":
    sys.exit(main())
