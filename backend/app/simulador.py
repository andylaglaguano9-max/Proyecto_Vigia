"""Simulador de OLT: responde SNMP v2c por UDP con la forma de las MIB de Huawei y ZTE.

Cada OLT escucha en su propio puerto. VIGÍA lo consulta igual que a un equipo real.
El servicio HTTP (puerto 8090) solo sirve para cortar o reparar la fibra de un puerto PON.
"""
import asyncio
import bisect
import logging
import os
import random
import time

import uvicorn
from fastapi import FastAPI, HTTPException
from pyasn1.codec.ber import decoder, encoder
from pysnmp.proto import api

from .inventario import ISPS
from .perfiles import PERFILES, SIN_DATO

log = logging.getLogger("simulador")
M = api.PROTOCOL_MODULES[api.SNMP_VERSION_2C]
COMUNIDAD = "public"
ARRANQUE = time.time()


def ifindex(perfil: str, puerto: str) -> int:
    _, slot, p = (int(x) for x in puerto.split("/"))
    return 0xFA000000 + (slot << 13) + (p << 8) if perfil.startswith("huawei") else 0x10000000 + (slot << 16) + (p << 8)


def oid(texto: str, *indice: int) -> tuple[int, ...]:
    return tuple(int(x) for x in texto.split(".")) + indice


class OltSimulada:
    def __init__(self, nombre, marca, modelo, udp, perfil, puertos, semilla, primero):
        self.nombre, self.marca, self.modelo, self.udp = nombre, marca, modelo, udp
        self.p = PERFILES[perfil]
        self.caidos: set[str] = set()
        az = random.Random(semilla)
        self.onus, n = [], primero
        for puerto, _, total in puertos:
            for k in range(1, total + 1):
                q = az.random()
                rx = (-13 - az.random() * 7 if q < .84 else -20 - az.random() * 5 if q < .965
                      else -25.2 - az.random() * 1.2 if q < .99 else -27.8 - az.random())
                serie = (b"HWTC" if marca == "Huawei" else b"ZTEG") + (0x4A100000 + n * 7919).to_bytes(4, "big")
                self.onus.append(dict(puerto=puerto, idx=(ifindex(perfil, puerto), k), nombre=f"Cliente {n:04d}",
                                      serie=serie, rx=rx, tx=1.8 + az.random(), temp=int(38 + az.random() * 15),
                                      apagada=az.random() < .012))
                n += 1
        self.siguiente = n
        self.tabla: dict[tuple, object] = {
            oid("1.3.6.1.2.1.1.1.0"): M.OctetString(f"{marca} {modelo} (simulador VIGÍA)".encode()),
            oid("1.3.6.1.2.1.1.3.0"): None,
            oid("1.3.6.1.2.1.1.5.0"): M.OctetString(nombre.encode()),
        }
        for i, o in enumerate(self.onus):
            p = self.p
            for campo, base in (("nombre", p.nombre), ("serie", p.serie), ("estado", p.estado), ("rx", p.rx),
                                ("tx", p.tx), ("temp", p.temperatura), ("volt", p.voltaje)):
                if base:
                    extra = p.sufijo if campo == "rx" else ()
                    self.tabla[oid(base, *o["idx"], *extra)] = (i, campo)
        self.oids = sorted(self.tabla)

    def valor(self, clave):
        v = self.tabla[clave]
        if v is None:
            return M.TimeTicks(int((time.time() - ARRANQUE) * 100))
        if not isinstance(v, tuple):
            return v
        o, campo = self.onus[v[0]], v[1]
        if campo == "nombre":
            return M.OctetString(o["nombre"].encode())
        if campo == "serie":
            return M.OctetString(o["serie"])
        fuera = o["apagada"] or o["puerto"] in self.caidos
        huawei = self.marca == "Huawei"
        if campo == "estado":
            return M.Integer32((2 if fuera else 1) if huawei else (2 if fuera else 4))
        if fuera:
            return M.Integer32(SIN_DATO)
        if campo in ("rx", "tx"):
            dbm = o[campo] + random.uniform(-.15, .15)
            return M.Integer32(round(dbm * 100) if huawei else round((dbm + 30) / .002))
        return M.Integer32(o["temp"] + random.randint(-1, 1) if campo == "temp" else random.randint(3230, 3320))

    def responder(self, datos: bytes) -> bytes | None:
        if api.decodeMessageVersion(datos) != api.SNMP_VERSION_2C:
            return None
        msg, _ = decoder.decode(datos, asn1Spec=M.Message())
        if bytes(M.apiMessage.get_community(msg)) != COMUNIDAD.encode():
            return None  # como un equipo real: comunidad incorrecta, sin respuesta
        res = M.apiMessage.get_response(msg)
        pdu, salida = M.apiMessage.get_pdu(msg), []
        pedidos = [tuple(o) for o, _ in M.apiPDU.get_varbinds(pdu)]

        def siguiente(clave):
            i = bisect.bisect_right(self.oids, clave)
            return (self.oids[i], self.valor(self.oids[i])) if i < len(self.oids) else (clave, M.EndOfMibView(""))

        if pdu.isSameTypeWith(M.GetRequestPDU()):
            salida = [(c, self.valor(c) if c in self.tabla else M.NoSuchInstance("")) for c in pedidos]
        elif pdu.isSameTypeWith(M.GetNextRequestPDU()):
            salida = [siguiente(c) for c in pedidos]
        elif pdu.isSameTypeWith(M.GetBulkRequestPDU()):
            fijos = int(M.apiBulkPDU.get_non_repeaters(pdu))
            salida = [siguiente(c) for c in pedidos[:fijos]]
            actuales = pedidos[fijos:]
            for _ in range(min(int(M.apiBulkPDU.get_max_repetitions(pdu)), 50)):
                fila = [siguiente(c) for c in actuales]
                salida += fila
                actuales = [c for c, _ in fila]
        else:
            return None
        M.apiPDU.set_varbinds(M.apiMessage.get_pdu(res), [(M.ObjectIdentifier(c), v) for c, v in salida])
        return encoder.encode(res)


class Agente(asyncio.DatagramProtocol):
    def __init__(self, olt):
        self.olt = olt

    def connection_made(self, transport):
        self.t = transport

    def datagram_received(self, datos, origen):
        try:
            r = self.olt.responder(datos)
        except Exception:
            log.exception("Paquete SNMP no válido")
            return
        if r:
            self.t.sendto(r, origen)


def crear_olts() -> dict[int, OltSimulada]:
    olts, n = {}, 1
    for _, _, lista in ISPS:
        for nombre, marca, modelo, udp, perfil, puertos in lista:
            olts[udp] = OltSimulada(nombre, marca, modelo, udp, perfil, puertos, udp, n)
            n = olts[udp].siguiente
    return olts


OLTS = crear_olts()
control = FastAPI(title="Control del simulador")


@control.get("/estado")
def estado():
    return {u: {"olt": o.nombre, "onus": len(o.onus), "caidos": sorted(o.caidos)} for u, o in OLTS.items()}


@control.post("/olts/{udp}/fibra")
def fibra(udp: int, puerto: str, cortada: bool):
    o = OLTS.get(udp)
    if not o or puerto not in {x["puerto"] for x in o.onus}:
        raise HTTPException(404, "Ese puerto no existe en el simulador")
    (o.caidos.add if cortada else o.caidos.discard)(puerto)
    log.info("%s PON %s: fibra %s", o.nombre, puerto, "cortada" if cortada else "reparada")
    return {"ok": True}


async def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s simulador: %(message)s")
    ip = os.getenv("SIM_ESCUCHA", "127.0.0.1")
    loop = asyncio.get_running_loop()
    for u, o in OLTS.items():
        await loop.create_datagram_endpoint(lambda o=o: Agente(o), local_addr=(ip, u))
        log.info("%s (%s %s) responde SNMP en udp/%s con %s ONU", o.nombre, o.marca, o.modelo, u, len(o.onus))
    await uvicorn.Server(uvicorn.Config(control, host=ip, port=8090, log_level="warning")).serve()


if __name__ == "__main__":
    asyncio.run(main())
