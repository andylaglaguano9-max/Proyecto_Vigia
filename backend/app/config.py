"""Configuración. Todo se puede cambiar con variables de entorno."""
import os
import secrets
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
DATOS = Path(os.getenv("VIGIA_DATOS", RAIZ / "datos"))
DATOS.mkdir(parents=True, exist_ok=True)

# PostgreSQL con Docker; SQLite cuando se ejecuta sin Docker.
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{(DATOS / 'vigia.db').as_posix()}")


def _secreto() -> str:
    """Usa JWT_SECRET o genera uno la primera vez y lo guarda fuera del código."""
    if os.getenv("JWT_SECRET"):
        return os.environ["JWT_SECRET"]
    archivo = DATOS / "jwt_secret"
    if not archivo.exists():
        archivo.write_text(secrets.token_urlsafe(48))
    return archivo.read_text().strip()


JWT_SECRET = _secreto()
JWT_HORAS = 8

CICLO_ESTADO_SEG = float(os.getenv("CICLO_ESTADO_SEG", "5"))     # estado de las ONU
CICLO_OPTICA_SEG = float(os.getenv("CICLO_OPTICA_SEG", "30"))    # potencia óptica e historial
DIAS_HISTORIAL = int(os.getenv("DIAS_HISTORIAL", "90"))          # RF-03

SIM_HOST = os.getenv("SIM_HOST", "127.0.0.1")
SIM_CONTROL = os.getenv("SIM_CONTROL", f"http://{SIM_HOST}:8090")

TELEGRAM_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT = os.getenv("TELEGRAM_CHAT_ID", "")

CLAVE_DEMO = os.getenv("CLAVE_DEMO", "vigia2026")
WEB = Path(os.getenv("VIGIA_WEB", RAIZ / "frontend" / "dist"))
