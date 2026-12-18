"""Claves con PBKDF2, sesión con JWT y control por rol."""
import hashlib
import hmac
import secrets
from time import monotonic
from datetime import timedelta

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer

from .config import JWT_HORAS, JWT_SECRET
from .db import Sesion, Usuario, ahora

_VUELTAS = 310_000
esquema = OAuth2PasswordBearer(tokenUrl="/api/auth/token")


MAX_INTENTOS, BLOQUEO_SEG = 5, 60
_fallos: dict[str, list[float]] = {}


def revisar_bloqueo(usuario: str):
    """Tras 5 contraseñas incorrectas en un minuto, el usuario espera antes de volver a probar."""
    ahora_s = monotonic()
    _fallos[usuario] = [t for t in _fallos.get(usuario, []) if ahora_s - t < BLOQUEO_SEG]
    if len(_fallos[usuario]) >= MAX_INTENTOS:
        espera = int(BLOQUEO_SEG - (ahora_s - _fallos[usuario][0])) + 1
        raise HTTPException(429, f"Demasiados intentos. Espere {espera} segundos.")
    if not _fallos[usuario]:
        del _fallos[usuario]


def anotar_fallo(usuario: str):
    _fallos.setdefault(usuario, []).append(monotonic())


def cifrar(clave: str) -> str:
    sal = secrets.token_bytes(16)
    return f"{sal.hex()}${hashlib.pbkdf2_hmac('sha256', clave.encode(), sal, _VUELTAS).hex()}"


def verificar(clave: str, guardada: str) -> bool:
    sal, h = guardada.split("$")
    return hmac.compare_digest(hashlib.pbkdf2_hmac("sha256", clave.encode(), bytes.fromhex(sal), _VUELTAS).hex(), h)


def crear_token(u: Usuario, isp: str) -> str:
    return jwt.encode({"sub": u.username, "role": u.role, "isp": isp, "exp": ahora() + timedelta(hours=JWT_HORAS)},
                      JWT_SECRET, algorithm="HS256")


def usuario_de(token: str) -> Usuario | None:
    """El ISP y el rol se leen de la base, no del token, para que un cambio aplique de inmediato."""
    try:
        sub = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])["sub"]
    except (jwt.PyJWTError, KeyError):
        return None
    with Sesion() as s:
        u = s.query(Usuario).filter_by(username=sub).first()
    return u if u and u.is_active else None


def actual(token: str = Depends(esquema)) -> Usuario:
    u = usuario_de(token)
    if not u:
        raise HTTPException(401, "Sesión no válida", headers={"WWW-Authenticate": "Bearer"})
    return u


def con_rol(*roles: str):
    def revisar(u: Usuario = Depends(actual)) -> Usuario:
        if u.role not in roles:
            raise HTTPException(403, "Su rol no permite esta acción")
        return u
    return revisar


admin = con_rol("admin")
noc = con_rol("admin", "operator")
