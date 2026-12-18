"""Perfiles OID por marca de OLT.

Los OID salen de HUAWEI-XPON-MIB, ZXGPON-SERVICE-MIB y ZXGPON-ONTMGMT-MIB.
Pendiente: validarlos contra una OLT real (prueba CP-01), sobre todo la escala
de potencia y los códigos de estado de ZTE, que cambian según el firmware.
"""
from dataclasses import dataclass
from typing import Callable

SIN_DATO = 2147483647


def _creible(dbm: float) -> float | None:
    """Una potencia fuera de este rango es un error del equipo, no una medición."""
    return round(dbm, 2) if -50 <= dbm <= 10 else None


def _centi(v: int) -> float | None:
    return None if v == SIN_DATO else _creible(v / 100)


def _zte_potencia(v: int) -> float | None:
    if v == SIN_DATO or v == 0:
        return None
    if v > 32767:
        v -= 65536
    return _creible(v * 0.002 - 30)


def _huawei_ifindex(i: int) -> str:
    """0xFA000000 + slot << 13 + puerto << 8"""
    r = i - 0xFA000000
    return f"0/{(r >> 13) & 0x3F}/{(r >> 8) & 0x1F}"


def _zte_ifindex(i: int) -> str:
    """0x10 | slot | puerto | 0"""
    return f"1/{(i >> 16) & 0xFF}/{(i >> 8) & 0xFF}"


@dataclass(frozen=True)
class Perfil:
    clave: str
    marca: str
    estado: str
    en_linea: frozenset[int]
    nombre: str
    serie: str
    rx: str
    potencia: Callable[[int], float | None]
    puerto: Callable[[int], str]
    tx: str | None = None
    temperatura: str | None = None
    voltaje: str | None = None
    sufijo: tuple[int, ...] = ()  # índice extra al final (ZTE agrega .1 en la óptica)


_H = "1.3.6.1.4.1.2011.6.128.1.1.2"
_Z = "1.3.6.1.4.1.3902.1012.3"

PERFILES: dict[str, Perfil] = {
    "huawei_ma5800": Perfil(
        "huawei_ma5800", "Huawei", estado=f"{_H}.46.1.15", en_linea=frozenset({1}),
        nombre=f"{_H}.43.1.9", serie=f"{_H}.43.1.3", rx=f"{_H}.51.1.4", potencia=_centi,
        puerto=_huawei_ifindex, tx=f"{_H}.51.1.3", temperatura=f"{_H}.51.1.1", voltaje=f"{_H}.51.1.5"),
    "zte_c300": Perfil(
        "zte_c300", "ZTE", estado=f"{_Z}.28.2.1.4", en_linea=frozenset({3, 4}),
        nombre=f"{_Z}.28.1.1.2", serie=f"{_Z}.28.1.1.5", rx=f"{_Z}.50.12.1.1.10",
        potencia=_zte_potencia, puerto=_zte_ifindex, sufijo=(1,)),
}


def perfil_de(clave: str | None, marca: str | None) -> Perfil | None:
    if clave in PERFILES:
        return PERFILES[clave]
    return next((p for p in PERFILES.values() if p.marca.lower() == (marca or "").lower()), None)


def texto_serie(b: bytes) -> str:
    """Número de serie GPON: 4 letras del fabricante y 4 bytes en hexadecimal."""
    return b[:4].decode("ascii", "replace") + b[4:8].hex().upper() if len(b) == 8 else b.decode("ascii", "replace")
