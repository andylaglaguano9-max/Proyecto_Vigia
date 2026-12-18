"""Motor de VIGÍA: lee las OLT por SNMP, correlaciona por puerto PON y avisa."""
import asyncio
import logging
import time
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import timedelta, timezone

import httpx
from pysnmp.hlapi.v3arch.asyncio import (CommunityData, ContextData, ObjectIdentity, ObjectType, SnmpEngine,
                                         UdpTransportTarget, bulk_walk_cmd, get_cmd)
from sqlalchemy import delete, select

from . import config
from .db import Alerta, Aviso, Cliente, Evento, Lectura, Olt, Onu, Pon, Sesion, ahora
from .perfiles import Perfil, perfil_de, texto_serie

log = logging.getLogger("vigia")
motor = SnmpEngine()

MINIMO_ONU = 3          # con menos ONU no se puede afirmar que falló el puerto
PORCENTAJE_CAIDA = 1.0  # el puerto cae cuando no responde ninguna ONU
RX_CRITICA, RX_RECUPERADA = -27.0, -26.5  # dos umbrales para que la alerta no parpadee
FALLOS_OLT = 2


# ── Reglas puras (se prueban sin red ni base de datos) ────────────────────
def puerto_caido(estados: list[bool]) -> bool:
    """RF-05: una sola falla de puerto cuando todas sus ONU pierden conexión a la vez."""
    return len(estados) >= MINIMO_ONU and estados.count(False) / len(estados) >= PORCENTAJE_CAIDA


def rx_critica(rx: float | None, abierta: bool) -> bool:
    if rx is None:
        return abierta
    return rx < (RX_RECUPERADA if abierta else RX_CRITICA)


# ── SNMP ──────────────────────────────────────────────────────────────────
class ErrorSnmp(Exception):
    pass


async def _destino(o: Olt):
    return await UdpTransportTarget.create((o.host, o.snmp_port), timeout=2, retries=1)


async def columna(o: Olt, base: str, largo: int = 2) -> dict[tuple[int, ...], object]:
    """Recorre una columna SNMP con GETBULK y la devuelve como {(ifIndex, onu): valor}."""
    n, salida = len(base.split(".")), {}
    async for err, est, _, filas in bulk_walk_cmd(
            motor, CommunityData(o.snmp_community, mpModel=1), await _destino(o), ContextData(), 0, 25,
            ObjectType(ObjectIdentity(base)), lexicographicMode=False, lookupMib=False):
        if err or est:
            raise ErrorSnmp(str(err or est.prettyPrint()))
        for oid, valor in filas:
            salida[tuple(oid)[n:n + largo]] = valor
    return salida


async def identificar(o: Olt) -> tuple[str, str, int]:
    t = time.perf_counter()
    err, est, _, filas = await get_cmd(
        motor, CommunityData(o.snmp_community, mpModel=1), await _destino(o), ContextData(),
        ObjectType(ObjectIdentity("1.3.6.1.2.1.1.1.0")), ObjectType(ObjectIdentity("1.3.6.1.2.1.1.5.0")), lookupMib=False)
    if err or est:
        raise ErrorSnmp(str(err or est.prettyPrint()))
    return _txt(filas[0][1]), _txt(filas[1][1]), round((time.perf_counter() - t) * 1000)


def _txt(v) -> str:
    return bytes(v).decode("utf-8", "replace")


@dataclass
class Foto:
    """Lo que se leyó de una OLT en una pasada."""
    perfil: Perfil
    ms: int
    estado: dict[tuple, bool]
    optica: dict[str, dict[tuple, float | None]] = field(default_factory=dict)
    nombres: dict[tuple, str] = field(default_factory=dict)
    series: dict[tuple, str] = field(default_factory=dict)


async def leer(o: Olt, con_optica: bool, conocidas: int) -> Foto:
    p = perfil_de(o.oid_profile, o.vendor)
    if not p:
        raise ErrorSnmp(f"No hay perfil SNMP para {o.vendor or 'esta marca'}")
    t = time.perf_counter()
    est = await columna(o, p.estado)
    f = Foto(p, round((time.perf_counter() - t) * 1000), {k: int(v) in p.en_linea for k, v in est.items()})
    if len(f.estado) != conocidas:  # RF-02: hay ONU nuevas, se descubren
        f.nombres = {k: _txt(v) for k, v in (await columna(o, p.nombre)).items()}
        f.series = {k: texto_serie(bytes(v)) for k, v in (await columna(o, p.serie)).items()}
    if con_optica or len(f.estado) != conocidas:
        f.optica["rx"] = {k: p.potencia(int(v)) for k, v in (await columna(o, p.rx)).items()}
        for campo, oid, conv in (("tx", p.tx, p.potencia), ("temperature", p.temperatura, float),
                                 ("voltage", p.voltaje, lambda v: round(v / 1000, 2))):
            if oid:
                f.optica[campo] = {k: None if int(v) == 2147483647 else conv(int(v)) for k, v in (await columna(o, oid)).items()}
    return f


# ── Guardado y correlación ────────────────────────────────────────────────
def hora_local(d) -> str:
    return d.astimezone(timezone(timedelta(hours=-5))).strftime("%H:%M:%S")


def _abrir(s, o: Olt, novedades: list, tipo: str, severidad: str, mensaje: str, **k) -> Alerta:
    a = Alerta(isp_id=o.isp_id, olt_id=o.id, type=tipo, severity=severidad, message=mensaje, **k)
    s.add(a)
    s.flush()
    novedades.append(("NEW_ALERT", o.isp_id, {"id": a.id, "type": tipo, "severity": severidad, "message": mensaje}))
    return a


def _cerrar(a: Alerta):
    a.resolved, a.resolved_at = True, ahora()


def _evento(s, o: Olt, accion: str, tipo: str, id_: int, texto: str):
    s.add(Evento(isp_id=o.isp_id, username="sistema", action=accion, entity_type=tipo, entity_id=id_, description=texto))


def guardar(olt_id: int, f: Foto) -> list:
    """Compara la lectura con lo anterior, abre o cierra alertas y devuelve las novedades."""
    nov, t = [], ahora()
    with Sesion.begin() as s:
        o = s.get(Olt, olt_id)
        if not o:
            return nov
        o.reachable, o.fallos, o.response_time_ms, o.last_polled_at = True, 0, f.ms, t
        for a in s.scalars(select(Alerta).filter_by(olt_id=o.id, type="OLT_UNREACHABLE", resolved=False)):
            _cerrar(a)
        pons = {p.port: p for p in s.scalars(select(Pon).filter_by(olt_id=o.id))}
        onus = {(x.pon_id, x.onu_number): x for x in s.scalars(select(Onu).filter_by(olt_id=o.id))}
        abiertas = {(a.type, a.pon_id if a.type == "PORT_DOWN" else a.onu_id): a
                    for a in s.scalars(select(Alerta).filter_by(olt_id=o.id, resolved=False))}
        por_pon: dict[int, list[tuple[Onu, bool]]] = defaultdict(list)
        nuevas, volvieron = 0, False
        for (ifi, num), en_linea in f.estado.items():
            puerto = f.perfil.puerto(ifi)
            pon = pons.get(puerto)
            if not pon:
                pon = pons[puerto] = Pon(isp_id=o.isp_id, olt_id=o.id, port=puerto)
                s.add(pon)
                s.flush()
            x = onus.get((pon.id, num))
            if not x:
                nombre = f.nombres.get((ifi, num)) or f"ONU {puerto}:{num}"
                c = Cliente(isp_id=o.isp_id, name=nombre, notes="Creado al descubrir la ONU por SNMP", extra={})
                s.add(c)
                s.flush()
                x = Onu(isp_id=o.isp_id, olt_id=o.id, pon_id=pon.id, onu_number=num, cliente_id=c.id, nombre=nombre,
                        serial=f.series.get((ifi, num)))
                s.add(x)
                nuevas += 1
            for campo, valores in f.optica.items():
                setattr(x, campo, valores.get((ifi, num)))
            if en_linea and x.status == "OFFLINE" and not f.optica:
                volvieron = True  # al volver, se lee su potencia de inmediato
            x.status, x.last_update = "ONLINE" if en_linea else "OFFLINE", t
            if en_linea:
                x.last_seen = t
            else:
                x.rx = x.tx = None
            por_pon[pon.id].append((x, en_linea))
        s.flush()
        if nuevas:
            _evento(s, o, "CREATE", "ONU", o.id, f"{nuevas} ONU descubiertas por SNMP en {o.name}")

        for pon in pons.values():
            lista = por_pon.get(pon.id, [])
            if not lista:
                continue
            zona = f"zona {pon.zona}" if pon.zona else "zona sin nombre"
            caido = puerto_caido([e for _, e in lista])
            previa = abiertas.get(("PORT_DOWN", pon.id))
            if caido and not previa:
                seg = None
                if pon.corte_simulado_at:
                    c = pon.corte_simulado_at
                    seg = round((t - (c if c.tzinfo else c.replace(tzinfo=timezone.utc))).total_seconds(), 1)
                n = len(lista)
                _abrir(s, o, nov, "PORT_DOWN", "CRITICAL",
                       f"Falla del puerto PON {pon.port} en {o.name}: {n} ONU afectadas, {zona}",
                       pon_id=pon.id, afectadas=n, detectada_seg=seg)
                _evento(s, o, "ALERT", "PON", pon.id, f"Puerto {pon.port} caído: {n} ONU agrupadas en 1 alerta")
                av = Aviso(isp_id=o.isp_id, pon_id=pon.id, texto=(
                    f"VIGÍA: falla de puerto PON\n{o.name} ({o.vendor} {o.model})\nPuerto {pon.port}, {zona}\n"
                    f"{n} ONU sin conexión\nCausa probable: corte de fibra o módulo óptico\nHora: {hora_local(t)}"))
                s.add(av)
                s.flush()
                nov.append(("AVISO", o.isp_id, av.id))
            elif previa and not caido:
                _cerrar(previa)
                _evento(s, o, "RESOLVE", "PON", pon.id, f"Puerto {pon.port} recuperado")
                av = Aviso(isp_id=o.isp_id, pon_id=pon.id, texto=(
                    f"VIGÍA: puerto recuperado\n{o.name}, puerto {pon.port}, {zona}\nHora: {hora_local(t)}"))
                s.add(av)
                s.flush()
                nov += [("AVISO", o.isp_id, av.id), ("PORT_UP", o.isp_id, {"message": f"Puerto {pon.port} recuperado, {zona}"})]
            pon.caido = caido
            if caido:
                continue  # la alerta del puerto reemplaza a las de cada ONU
            for x, en_linea in lista:
                off, crit = abiertas.get(("ONU_OFFLINE", x.id)), abiertas.get(("RX_CRITICAL", x.id))
                # Al volver un puerto, se espera una pasada para no alertar las ONU que aún registran.
                if not en_linea and not off and not previa:
                    _abrir(s, o, nov, "ONU_OFFLINE", "WARNING", f"{x.nombre} sin conexión ({o.name}, PON {pon.port}, {zona})", onu_id=x.id)
                elif en_linea and off:
                    _cerrar(off)
                if en_linea and f.optica:
                    mala = rx_critica(x.rx, bool(crit))
                    if mala and not crit:
                        _abrir(s, o, nov, "RX_CRITICAL", "WARNING",
                               f"Señal crítica en {x.nombre}: {x.rx:.1f} dBm ({o.name}, PON {pon.port})".replace(f"{x.rx:.1f}", f"{x.rx:.1f}".replace(".", ",")), onu_id=x.id)
                    elif crit and not mala:
                        _cerrar(crit)
        if volvieron:
            nov.append(("OPTICA", o.isp_id, o.id))
        if f.optica:
            s.add_all(Lectura(onu_id=x.id, rx=x.rx, tx=x.tx, temperature=x.temperature if e else None,
                              voltage=x.voltage if e else None, status=x.status, timestamp=t)
                      for l in por_pon.values() for x, e in l)
    return nov


def sin_respuesta(olt_id: int, motivo: str) -> list:
    nov = []
    with Sesion.begin() as s:
        o = s.get(Olt, olt_id)
        if not o:
            return nov
        o.fallos += 1
        o.last_polled_at = ahora()
        if o.fallos >= FALLOS_OLT:
            o.reachable = False
            if not s.scalar(select(Alerta.id).filter_by(olt_id=o.id, type="OLT_UNREACHABLE", resolved=False)):
                _abrir(s, o, nov, "OLT_UNREACHABLE", "CRITICAL", f"La OLT {o.name} no responde por SNMP ({motivo})")
    return nov


# ── Avisos ────────────────────────────────────────────────────────────────
async def enviar_telegram(aviso_id: int):
    with Sesion() as s:
        texto = s.get(Aviso, aviso_id).texto
    estado = "sin configurar"
    if config.TELEGRAM_TOKEN and config.TELEGRAM_CHAT:
        try:
            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.post(f"https://api.telegram.org/bot{config.TELEGRAM_TOKEN}/sendMessage",
                                 json={"chat_id": config.TELEGRAM_CHAT, "text": texto})
            estado = "enviado" if r.status_code == 200 else f"error {r.status_code}"
        except httpx.HTTPError as e:
            estado = f"error {type(e).__name__}"  # sin el detalle: incluiría el token
    with Sesion.begin() as s:
        s.get(Aviso, aviso_id).estado = estado


# ── Ciclo ─────────────────────────────────────────────────────────────────
class Monitor:
    def __init__(self, difundir):
        self.difundir, self.candados = difundir, defaultdict(asyncio.Lock)
        self.optica: dict[int, float] = {}

    async def sondear(self, olt_id: int, optica: bool = False) -> bool:
        async with self.candados[olt_id]:
            with Sesion() as s:
                o = s.get(Olt, olt_id)
                if not o or not o.enabled:
                    return False
                conocidas = s.query(Onu).filter_by(olt_id=olt_id).count()
            optica = optica or time.monotonic() - self.optica.get(olt_id, -1e9) >= config.CICLO_OPTICA_SEG
            try:
                foto = await leer(o, optica, conocidas)
                ok = True
            except Exception as e:
                log.warning("%s: %s", o.name, e)
                nov, ok = await asyncio.to_thread(sin_respuesta, olt_id, str(e)[:120]), False
            else:
                nov = await asyncio.to_thread(guardar, olt_id, foto)
                if foto.optica:
                    self.optica[olt_id] = time.monotonic()
            for tipo, isp, dato in nov:
                if tipo == "OPTICA":
                    asyncio.create_task(self.sondear(olt_id, optica=True))
                elif tipo == "AVISO":
                    asyncio.create_task(enviar_telegram(dato))
                else:
                    await self.difundir(isp, {"event": tipo, "alert": dato})
            return ok

    async def correr(self):
        limpieza = 0.0
        while True:
            inicio = time.monotonic()
            with Sesion() as s:
                ids = list(s.scalars(select(Olt.id).filter_by(enabled=True)))
            for r in await asyncio.gather(*(self.sondear(i) for i in ids), return_exceptions=True):
                if isinstance(r, Exception):
                    log.error("Error en el ciclo", exc_info=r)
            if inicio - limpieza > 3600 or not limpieza:
                limpieza = inicio
                with Sesion.begin() as s:
                    s.execute(delete(Lectura).where(Lectura.timestamp < ahora() - timedelta(days=config.DIAS_HISTORIAL)))
            await asyncio.sleep(max(.5, config.CICLO_ESTADO_SEG - (time.monotonic() - inicio)))
