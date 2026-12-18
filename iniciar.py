"""Arranca VIGÍA sin Docker: simulador de OLT, API e interfaz. Detener con Ctrl + C."""
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

raiz = Path(__file__).resolve().parent
env = {**os.environ, "PYTHONUTF8": "1"}
archivo = raiz / ".env"
if archivo.exists():
    for linea in archivo.read_text(encoding="utf-8").splitlines():
        k, igual, v = linea.partition("=")
        if igual and not k.strip().startswith("#") and v.strip():
            env.setdefault(k.strip(), v.strip())
puerto = env.get("PUERTO", "8000")
for p in (int(puerto), 8090):
    with socket.socket() as s:
        if s.connect_ex(("127.0.0.1", p)) == 0:
            sys.exit(f"El puerto {p} ya está en uso. Cierre el otro programa (o ponga PUERTO=8010 en el archivo .env si es el {puerto}).")
url = f"http://localhost:{puerto}"
procesos = [subprocess.Popen([sys.executable, "-m", *a], cwd=raiz / "backend", env=env) for a in (
    ["app.simulador"], ["uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", puerto, "--log-level", "warning"])]


def abrir():
    for _ in range(60):
        try:
            urllib.request.urlopen(url + "/api/health", timeout=2)
            break
        except OSError:
            time.sleep(1)
    print(f"\n  VIGÍA está lista en {url}\n  Usuario: admin.norte   Contraseña: vigia2026\n  Para detener: Ctrl + C\n", flush=True)
    if "--sin-navegador" not in sys.argv:
        webbrowser.open(url)


threading.Thread(target=abrir, daemon=True).start()
try:
    while all(p.poll() is None for p in procesos):
        time.sleep(1)
    print("Uno de los servicios se detuvo. Revise el mensaje de arriba.")
except KeyboardInterrupt:
    pass
finally:
    for p in procesos:
        p.terminate()
