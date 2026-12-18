import asyncio
import os
import socket
import tempfile
import threading
import time

import pytest

# Las pruebas usan una base temporal: nunca tocan los datos de trabajo.
os.environ["VIGIA_DATOS"] = tempfile.mkdtemp(prefix="vigia-pruebas-")
os.environ.setdefault("CICLO_ESTADO_SEG", "1")

import httpx  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import config, simulador  # noqa: E402
from app.main import app  # noqa: E402


def pytest_sessionstart():
    with socket.socket() as s:
        if s.connect_ex(("127.0.0.1", 8090)) == 0:
            pytest.exit("VIGÍA está abierta. Ciérrela antes de ejecutar las pruebas.", 1)


@pytest.fixture(scope="session")
def api():
    hilo = threading.Thread(target=lambda: asyncio.run(simulador.main()), daemon=True)
    hilo.start()
    for _ in range(50):
        try:
            httpx.get(f"{config.SIM_CONTROL}/estado", trust_env=False)
            break
        except httpx.HTTPError:
            time.sleep(.2)
    with TestClient(app) as c:
        yield c


def entrar(api, usuario):
    r = api.post("/api/auth/token", data={"username": usuario, "password": config.CLAVE_DEMO})
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['access_token']}"}
