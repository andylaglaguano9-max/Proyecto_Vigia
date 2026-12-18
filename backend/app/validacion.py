"""Reglas de los datos que entran a la API. Lo que no cumple se rechaza con 422 y un mensaje claro."""
import ipaddress
import re
from datetime import date
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints, model_validator

# Un campo vacío del formulario equivale a "sin dato".
Vacio = BeforeValidator(lambda v: None if isinstance(v, str) and not v.strip() else v)


def _patron(expresion: str, mensaje: str):
    def revisar(v: str) -> str:
        if not re.fullmatch(expresion, v):
            raise ValueError(mensaje)
        return v
    return AfterValidator(revisar)


def _ip(v: str) -> str:
    try:
        return str(ipaddress.ip_address(v))
    except ValueError:
        raise ValueError("no es una dirección IP válida") from None


def _host(v: str) -> str:
    if re.fullmatch(r"[\d.]+", v) or ":" in v:
        return _ip(v)
    if not re.fullmatch(r"[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?", v):
        raise ValueError("debe ser una dirección IP o un nombre de equipo")
    return v


def cedula_valida(c: str) -> bool:
    """Cédula ecuatoriana: provincia, tercer dígito y dígito verificador (módulo 10)."""
    if not re.fullmatch(r"\d{10}", c) or not (1 <= int(c[:2]) <= 24 or c[:2] == "30") or int(c[2]) > 5:
        return False
    suma = 0
    for i, n in enumerate(int(d) for d in c[:9]):
        if i % 2 == 0:
            n = n * 2 - 9 if n > 4 else n * 2
        suma += n
    return (10 - suma % 10) % 10 == int(c[9])


def _identificacion(v: str) -> str:
    if re.fullmatch(r"\d+", v):
        if len(v) == 10 and cedula_valida(v):
            return v
        if len(v) == 13 and (1 <= int(v[:2]) <= 24 or v[:2] == "30") and v[10:] != "000":
            return v  # RUC: se revisan el largo, la provincia y el establecimiento
        raise ValueError("no es una cédula o un RUC válido")
    if not re.fullmatch(r"[A-Za-z0-9-]{5,20}", v):
        raise ValueError("el pasaporte debe tener de 5 a 20 letras o números")
    return v


def _nacimiento(v: str) -> str:
    try:
        d = date.fromisoformat(v[:10])
    except ValueError:
        raise ValueError("no es una fecha válida") from None
    if not date(1900, 1, 1) <= d <= date.today():
        raise ValueError("debe estar entre 1900 y hoy")
    return d.isoformat()


def _clave_segura(v: str) -> str:
    if not re.search(r"[A-Za-zÁ-ÿ]", v) or not re.search(r"\d", v):
        raise ValueError("debe combinar letras y números")
    return v


Corto = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Texto = Annotated[Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None, Vacio]
Correo = Annotated[Annotated[str, _patron(r"[^@\s]+@[^@\s]+\.[^@\s]+", "no es un correo válido")] | None, Vacio]
Telefono = Annotated[Annotated[str, _patron(r"\+?(?:[\s-]*\d){7,15}", "debe tener de 7 a 15 números")] | None, Vacio]
Nacimiento = Annotated[Annotated[str, AfterValidator(_nacimiento)] | None, Vacio]
Puerto = Annotated[int, Field(ge=1, le=65535)]
Usuario = Annotated[str, StringConstraints(strip_whitespace=True),
                    _patron(r"[A-Za-z0-9._-]{3,50}", "use de 3 a 50 letras, números, punto o guion, sin espacios")]
ClaveSegura = Annotated[str, StringConstraints(min_length=8, max_length=128), AfterValidator(_clave_segura)]
Clave = Annotated[ClaveSegura | None, Vacio]
Identificacion = Annotated[Annotated[str, StringConstraints(strip_whitespace=True), AfterValidator(_identificacion)] | None, Vacio]
Velocidad = Annotated[int, Field(ge=0, le=100_000)]


class Entrada(BaseModel):
    model_config = ConfigDict(extra="ignore")  # id, isp_id y otros campos ajenos no se aceptan


class OltEditada(Entrada):
    name: Corto | None = None
    host: Annotated[Annotated[str, StringConstraints(strip_whitespace=True, max_length=200), AfterValidator(_host)] | None, Vacio] = None
    snmp_port: Puerto | None = None
    snmp_version: Annotated[Literal["v2c"] | None, Vacio] = None  # v1 y v3 todavía no se leen
    snmp_community: Annotated[Corto | None, Vacio] = None
    vendor: Texto = None
    model: Texto = None
    oid_profile: Texto = None
    location: Texto = None
    description: Texto = None
    poll_interval_sec: Annotated[int, Field(ge=5, le=86_400)] | None = None
    enabled: bool | None = None


class OltNueva(OltEditada):
    name: Corto
    host: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200), AfterValidator(_host)]


class Zona(Entrada):
    zona: Texto = None


class ClienteEditado(BaseModel):
    model_config = ConfigDict(extra="allow")  # los datos adicionales de la ficha se guardan aparte

    @model_validator(mode="before")
    @classmethod
    def unir_nombres(cls, d):
        """La ficha envía nombres y apellidos por separado: se unen en un solo nombre."""
        if isinstance(d, dict) and d.get("person_type") != "JURIDICA":
            partes = [str(d.get(k) or "").strip() for k in ("first_name", "second_name", "paternal_last_name", "maternal_last_name")]
            if any(partes):
                d = {**d, "name": " ".join(p for p in partes if p)}
        return d

    name: Corto | None = None
    identification: Identificacion = None
    email: Correo = None
    phone: Telefono = None
    plan: Texto = None
    status: Annotated[Literal["ACTIVE", "SUSPENDED", "INACTIVE"] | None, Vacio] = None
    person_type: Annotated[Literal["NATURAL", "JURIDICA"] | None, Vacio] = None
    birth_date: Nacimiento = None
    ip: Annotated[Annotated[str, AfterValidator(_ip)] | None, Vacio] = None
    vlan: Annotated[Annotated[int, Field(ge=1, le=4094)] | None, Vacio] = None
    pppoe_user: Texto = None
    notes: Annotated[Annotated[str, StringConstraints(max_length=2000)] | None, Vacio] = None


    @model_validator(mode="after")
    def revisar_ficha(self):
        if self.person_type == "JURIDICA" and self.identification and not re.fullmatch(r"\d{13}", self.identification):
            raise ValueError("una empresa se identifica con un RUC de 13 números")
        otros = self.model_extra or {}
        if len(otros) > 40 or any(len(str(v)) > 200 for v in otros.values()):
            raise ValueError("la ficha tiene datos demasiado largos")
        return self


class ClienteNuevo(ClienteEditado):
    name: Corto


class PlanEditado(Entrada):
    name: Corto | None = None
    download_speed: Velocidad | None = None
    upload_speed: Velocidad | None = None
    price: Annotated[float, Field(ge=0, le=100_000)] | None = None
    description: Texto = None


class PlanNuevo(PlanEditado):
    name: Corto


class Perfil(Entrada):
    email: Correo = None
    first_name: Texto = None
    last_name: Texto = None
    phone: Telefono = None
    password: Clave = None


class MiPerfil(Perfil):
    current_password: Annotated[str | None, Vacio] = None

    @model_validator(mode="after")
    def pedir_la_actual(self):
        if self.password and not self.current_password:
            raise ValueError("para cambiar la contraseña escriba también la actual")
        return self


class UsuarioEditado(Perfil):
    role: Literal["admin", "operator", "viewer"] | None = None
    is_active: bool | None = None


class UsuarioNuevo(UsuarioEditado):
    username: Usuario
    password: ClaveSegura

    @model_validator(mode="after")
    def clave_distinta(self):
        if self.username.lower() in self.password.lower():
            raise ValueError("la contraseña no puede contener el nombre de usuario")
        return self


# ── Mensajes en español ───────────────────────────────────────────────────
CAMPOS = {"name": "Nombre", "host": "Dirección IP", "snmp_port": "Puerto SNMP", "snmp_community": "Comunidad SNMP",
          "poll_interval_sec": "Intervalo de lectura", "enabled": "Activo", "email": "Correo", "identification": "Identificación", "birth_date": "Fecha de nacimiento", "status": "Estado", "person_type": "Tipo de persona",
          "snmp_version": "Versión SNMP", "zona": "Zona", "q": "Búsqueda", "severity": "Severidad", "phone": "Teléfono", "ip": "IP del cliente",
          "vlan": "VLAN", "price": "Precio", "download_speed": "Velocidad de bajada", "upload_speed": "Velocidad de subida",
          "username": "Usuario", "password": "Contraseña", "role": "Rol", "limit": "Límite", "offset": "Inicio"}


def mensaje(errores) -> str:
    e = errores[0]
    if len(e["loc"]) == 1 and e["type"] == "value_error":  # regla de toda la ficha, no de un campo
        t = str(e["ctx"]["error"])
        return t[0].upper() + t[1:]
    c, t = {k: f"{v:g}" if isinstance(v, float) else v for k, v in e.get("ctx", {}).items()}, e["type"]
    campo = next((str(x) for x in reversed(e["loc"]) if x in CAMPOS), str(e["loc"][-1]))
    if t == "json_invalid":
        return "Los datos enviados no tienen un formato válido"
    texto = {
        "missing": "falta este dato", "string_too_short": f"debe tener al menos {c.get('min_length')} caracteres",
        "string_too_long": f"puede tener hasta {c.get('max_length')} caracteres", "string_type": "debe ser un texto",
        "greater_than_equal": f"debe ser {c.get('ge')} o más", "less_than_equal": f"debe ser {c.get('le')} o menos",
        "int_parsing": "debe ser un número entero", "int_type": "debe ser un número entero", "int_from_float": "debe ser un número entero",
        "float_parsing": "debe ser un número", "float_type": "debe ser un número", "bool_parsing": "debe ser sí o no",
        "literal_error": f"solo admite {c.get('expected', '')}".replace("'", "").replace(" or ", " o "), "value_error": str(c.get("error", "no es válido")),
    }.get(t, "no es válido")
    return f"{CAMPOS.get(campo, campo)}: {texto}"
