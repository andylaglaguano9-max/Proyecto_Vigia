"""API de VIGÍA. Cada consulta filtra por el ISP del usuario que inició sesión."""
import asyncio
import logging
from collections import defaultdict
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy import func, or_, select, text

from . import config, seguridad, validacion
from .db import Alerta, Aviso, Base, Cliente, Evento, Isp, Lectura, Olt, Onu, Plan, Pon, Sesion, Usuario, ahora, engine
from .inventario import ISPS
from .monitor import ErrorSnmp, Monitor, identificar
from .perfiles import perfil_de
from .seguridad import actual, admin, noc

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s: %(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)  # httpx escribiría el token de Telegram en la URL


def sembrar():
    """Primer arranque: ISP, usuarios y OLT. Las ONU no se cargan: se descubren por SNMP."""
    Base.metadata.create_all(engine)
    with Sesion.begin() as s:
        if s.scalar(select(Isp.id).limit(1)):
            return
        for nombre, corto, olts in ISPS:
            isp = Isp(nombre=nombre)
            s.add(isp)
            s.flush()
            for usuario, rol, pila in (("admin", "admin", "Administrador"), ("noc", "operator", "Operador NOC"), ("tecnico", "viewer", "Técnico")):
                s.add(Usuario(isp_id=isp.id, username=f"{usuario}.{corto}", clave=seguridad.cifrar(config.CLAVE_DEMO), role=rol,
                              first_name=pila, last_name="Demo", email=f"{usuario}.{corto}@example.com"))
            for n, v, p in (("Hogar 100", 100, 18), ("Hogar 200", 200, 24), ("Negocio 300", 300, 38)):
                s.add(Plan(isp_id=isp.id, name=n, download_speed=v, upload_speed=v, price=p, description="Plan de ejemplo"))
            for o_nombre, marca, modelo, udp, perfil, puertos in olts:
                o = Olt(isp_id=isp.id, name=o_nombre, host=config.SIM_HOST, snmp_port=udp, vendor=marca, model=modelo,
                        oid_profile=perfil, location="Nodo principal", description="Equipo simulado", simulada=True)
                s.add(o)
                s.flush()
                s.add_all(Pon(isp_id=isp.id, olt_id=o.id, port=p, zona=z) for p, z, _ in puertos)


class Canales:
    def __init__(self):
        self.por_isp: dict[int, set[WebSocket]] = defaultdict(set)

    async def difundir(self, isp: int, dato: dict):
        for w in list(self.por_isp[isp]):
            try:
                await w.send_json(dato)
            except Exception:
                self.por_isp[isp].discard(w)


canales = Canales()
monitor = Monitor(canales.difundir)


@asynccontextmanager
async def vida(_: FastAPI):
    sembrar()
    tarea = asyncio.create_task(monitor.correr())
    yield
    tarea.cancel()


app = FastAPI(title="VIGÍA", version="0.2.0", description="Monitoreo de redes GPON para varios ISP", lifespan=vida)
api = APIRouter(prefix="/api")


@app.exception_handler(RequestValidationError)
async def datos_invalidos(_, error: RequestValidationError):
    return JSONResponse({"detail": validacion.mensaje(error.errors())}, 422)


@app.exception_handler(OverflowError)
@app.exception_handler(DataError)
async def numero_fuera_de_rango(_, __):
    return JSONResponse({"detail": "Un número está fuera del rango permitido"}, 422)


@app.exception_handler(IntegrityError)
async def choque(_, __):
    """Última barrera: dos personas guardan lo mismo al mismo tiempo."""
    return JSONResponse({"detail": "Ese registro ya existe o está en uso"}, 409)


# ── Utilidades ────────────────────────────────────────────────────────────
def iso(v):
    if isinstance(v, datetime):
        return (v if v.tzinfo else v.replace(tzinfo=timezone.utc)).isoformat()
    return v


OCULTOS = {"clave", "snmp_community", "isp_id", "extra"}


def dic(x) -> dict:
    d = {c.key: iso(getattr(x, c.key)) for c in x.__table__.columns if c.key not in OCULTOS}
    return {**getattr(x, "extra", {}), **d} if isinstance(x, Cliente) else d


def propio(s, modelo, id_: int, u: Usuario):
    """Busca un registro solo dentro del ISP del usuario. Si es de otro ISP responde 404."""
    x = s.scalar(select(modelo).where(modelo.id == id_, modelo.isp_id == u.isp_id))
    if not x:
        raise HTTPException(404, "No encontrado")
    return x


def anotar(s, u: Usuario, accion: str, tipo: str, id_: int | None, texto: str):
    s.add(Evento(isp_id=u.isp_id, username=u.username, action=accion, entity_type=tipo, entity_id=id_, description=texto))


# ── Sesión y salud ────────────────────────────────────────────────────────
@api.post("/auth/token")
def entrar(f: OAuth2PasswordRequestForm = Depends()):
    seguridad.revisar_bloqueo(f.username)
    with Sesion.begin() as s:
        u = s.scalar(select(Usuario).filter_by(username=f.username))
        if not u or not u.is_active or not seguridad.verificar(f.password, u.clave):
            seguridad.anotar_fallo(f.username)
            raise HTTPException(401, "Usuario o contraseña incorrectos")
        u.last_login = ahora()
        return {"access_token": seguridad.crear_token(u, s.get(Isp, u.isp_id).nombre), "token_type": "bearer"}


@api.get("/health")
def salud():
    try:
        with Sesion() as s:
            s.execute(text("SELECT 1"))
        base = engine.dialect.name
    except Exception:
        return {"status": "degraded", "timestamp": iso(ahora()), "database": "error", "version": app.version}
    return {"status": "ok", "timestamp": iso(ahora()), "database": base, "version": app.version}


@api.get("/resources")
def recursos(_: Usuario = Depends(actual)):
    return None


# ── Red ───────────────────────────────────────────────────────────────────
def ver_onu(x: Onu, p: Pon, c: Cliente | None) -> dict:
    d = dic(x)
    d.update(rx_power=d.pop("rx"), tx_power=d.pop("tx"), client_name=c.name if c else x.nombre, db_client_id=x.cliente_id,
             client_ip=c.ip if c else None, client_plan=c.plan if c else None, pon_port=int(p.port.split("/")[-1]), pon=p.port,
             model=None, mac=None, distance=None, firmware=None, uptime_sec=None, wavelength=None, frequency=None, channel=None)
    return d


def consulta_onus(u: Usuario):
    return (select(Onu, Pon, Cliente).join(Pon, Onu.pon_id == Pon.id).outerjoin(Cliente, Onu.cliente_id == Cliente.id)
            .where(Onu.isp_id == u.isp_id).order_by(Onu.olt_id, Pon.port, Onu.onu_number))


@api.get("/onus/")
def onus(olt_id: int | None = None, status: Literal["ONLINE", "OFFLINE", "UNKNOWN"] | None = None, limit: int = Query(5000, ge=1), offset: int = Query(0, ge=0), u: Usuario = Depends(actual)):
    q = consulta_onus(u)
    if olt_id:
        q = q.where(Onu.olt_id == olt_id)
    if status:
        q = q.where(Onu.status == status)
    with Sesion() as s:
        return [ver_onu(*f) for f in s.execute(q.limit(min(limit, 10000)).offset(offset))]


@api.get("/onus/search")
def buscar_onu(q: str = Query(min_length=2, max_length=100), u: Usuario = Depends(actual)):
    t = f"%{q}%"
    with Sesion() as s:
        return [ver_onu(*f) for f in s.execute(consulta_onus(u).where(
            or_(Cliente.name.ilike(t), Onu.serial.ilike(t), Cliente.ip.ilike(t))).limit(50))]


@api.get("/onus/{id_}")
def onu(id_: int, u: Usuario = Depends(actual)):
    with Sesion() as s:
        f = s.execute(consulta_onus(u).where(Onu.id == id_)).first()
        if not f:
            raise HTTPException(404, "No encontrado")
        return ver_onu(*f)


@api.get("/onus/{id_}/history")
def historial(id_: int, limit: int = Query(100, ge=1), u: Usuario = Depends(actual)):
    with Sesion() as s:
        propio(s, Onu, id_, u)
        return [dic(x) for x in s.scalars(select(Lectura).filter_by(onu_id=id_).order_by(Lectura.timestamp.desc()).limit(min(limit, 5000)))]


@api.post("/onus/{id_}/reboot")
def reiniciar(id_: int, _: Usuario = Depends(noc)):
    return {"success": False, "message": "El reinicio remoto está fuera del MVP (RF-10, fase 2)"}


@api.get("/ports/")
def puertos(u: Usuario = Depends(actual)):
    with Sesion() as s:
        olts = {o.id: o for o in s.scalars(select(Olt).filter_by(isp_id=u.isp_id))}
        grupos = defaultdict(list)
        for x, p, c in s.execute(consulta_onus(u)):
            grupos[p.id].append({"id": x.id, "client_name": c.name if c else x.nombre, "status": x.status, "rx_power": x.rx})
        alertas = {a.pon_id: a for a in s.scalars(select(Alerta).filter_by(isp_id=u.isp_id, type="PORT_DOWN", resolved=False))}
        return [{"id": p.id, "port": p.port, "zona": p.zona or "Sin zona", "olt": olts[p.olt_id].name, "caido": p.caido,
                 "simulado": olts[p.olt_id].simulada, "corte": iso(p.corte_simulado_at), "onus": grupos[p.id],
                 "detectada_seg": alertas[p.id].detectada_seg if p.id in alertas else None}
                for p in s.scalars(select(Pon).filter_by(isp_id=u.isp_id).order_by(Pon.olt_id, Pon.port)) if p.olt_id in olts]


@api.patch("/ports/{id_}")
def zona(id_: int, e: validacion.Zona, u: Usuario = Depends(admin)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        p = propio(s, Pon, id_, u)
        p.zona = str(d.get("zona") or "")[:200] or None
        return dic(p)


@api.post("/simulador/puertos/{id_}")
async def cortar(id_: int, cortada: bool, u: Usuario = Depends(noc)):
    """Corta o repara la fibra en el simulador. La alerta la abre el monitor cuando lo detecta por SNMP."""
    with Sesion() as s:
        p = propio(s, Pon, id_, u)
        o = s.get(Olt, p.olt_id)
    if not o.simulada:
        raise HTTPException(400, "Solo se puede cortar la fibra de un equipo simulado")
    with Sesion.begin() as s:
        s.get(Pon, id_).corte_simulado_at = ahora() if cortada else None
        anotar(s, u, "SIMULATE", "PON", id_, f"Fibra {'cortada' if cortada else 'reparada'} en el simulador, puerto {p.port}")
    try:
        async with httpx.AsyncClient(timeout=5, trust_env=False) as c:
            (await c.post(f"{config.SIM_CONTROL}/olts/{o.snmp_port}/fibra", params={"puerto": p.port, "cortada": cortada})).raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(502, "El simulador no responde")
    return {"ok": True}


@api.get("/notifications/")
def avisos(limit: int = Query(20, ge=1), u: Usuario = Depends(actual)):
    with Sesion() as s:
        return [dic(a) for a in s.scalars(select(Aviso).filter_by(isp_id=u.isp_id).order_by(Aviso.id.desc()).limit(min(limit, 200)))]


@api.get("/network/topology")
def topologia(u: Usuario = Depends(actual)):
    ps = puertos(u)
    with Sesion() as s:
        olts = list(s.scalars(select(Olt).filter_by(isp_id=u.isp_id).order_by(Olt.id)))

    def nodo(p):
        n, bien = len(p["onus"]), sum(o["status"] == "ONLINE" for o in p["onus"])
        return {"id": f"pon_{p['id']}", "type": "pon", "name": f"{p['zona']}: {bien} de {n} ONU",
                "status": "OFFLINE" if p["caido"] else "ONLINE" if bien == n else "WARNING", "children": []}
    return {"id": "root", "type": "router", "name": "Núcleo del ISP", "status": "ONLINE", "children": [
        {"id": f"olt_{o.id}", "type": "olt", "name": f"{o.name} ({o.host}:{o.snmp_port})",
         "status": "OFFLINE" if o.reachable is False else "ONLINE", "children": [nodo(p) for p in ps if p["olt"] == o.name]} for o in olts]}


# ── OLT ───────────────────────────────────────────────────────────────────
CAMPOS_OLT = ("name", "host", "snmp_port", "snmp_community", "vendor", "model", "oid_profile", "location", "description",
              "poll_interval_sec", "enabled")


@api.get("/olts/")
def olts(u: Usuario = Depends(actual)):
    with Sesion() as s:
        return [dic(o) for o in s.scalars(select(Olt).filter_by(isp_id=u.isp_id).order_by(Olt.id))]


@api.get("/olts/{id_}")
def olt(id_: int, u: Usuario = Depends(actual)):
    with Sesion() as s:
        return dic(propio(s, Olt, id_, u))


def _poner(x, d: dict, campos):
    for k in campos:
        if k in d and d[k] is not None:
            setattr(x, k, d[k])


def marca_con_lectura(perfil: str | None, marca: str | None):
    if not perfil_de(perfil, marca):
        raise HTTPException(422, "Fabricante: escriba Huawei o ZTE, las marcas que VIGÍA sabe leer")


def sin_repetir_olt(s, u: Usuario, host: str, puerto: int, propia: int | None = None):
    """Dos registros del mismo equipo duplicarían clientes y alertas."""
    otra = s.scalar(select(Olt).where(Olt.isp_id == u.isp_id, Olt.host == host, Olt.snmp_port == puerto, Olt.id != (propia or 0)))
    if otra:
        raise HTTPException(409, f"Esa dirección y puerto ya están registrados en {otra.name}")


@api.post("/olts/", status_code=201)
def crear_olt(e: validacion.OltNueva, u: Usuario = Depends(admin)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        marca_con_lectura(d.get("oid_profile"), d.get("vendor"))
        sin_repetir_olt(s, u, d["host"], d.get("snmp_port") or 161)
        o = Olt(isp_id=u.isp_id, name=d["name"], host=d["host"])
        _poner(o, d, CAMPOS_OLT)
        s.add(o)
        s.flush()
        anotar(s, u, "CREATE", "OLT", o.id, f"OLT {o.name} registrada")
        s.refresh(o)
        return dic(o)


@api.patch("/olts/{id_}")
def editar_olt(id_: int, e: validacion.OltEditada, u: Usuario = Depends(admin)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        o = propio(s, Olt, id_, u)
        sin_repetir_olt(s, u, d.get("host") or o.host, d.get("snmp_port") or o.snmp_port, o.id)
        if o.simulada and (d.get("host") not in (None, o.host) or d.get("snmp_port") not in (None, o.snmp_port)):
            o.simulada = False
        _poner(o, d, CAMPOS_OLT)
        marca_con_lectura(o.oid_profile, o.vendor)
        anotar(s, u, "UPDATE", "OLT", o.id, f"OLT {o.name} modificada")
        s.flush()
        s.refresh(o)
        return dic(o)


@api.delete("/olts/{id_}")
def borrar_olt(id_: int, u: Usuario = Depends(admin)):
    with Sesion.begin() as s:
        o = propio(s, Olt, id_, u)
        anotar(s, u, "DELETE", "OLT", o.id, f"OLT {o.name} eliminada")
        s.delete(o)
    return {"ok": True}


@api.post("/olts/{id_}/poll")
async def sondear(id_: int, u: Usuario = Depends(noc)):
    with Sesion() as s:
        propio(s, Olt, id_, u)
    return {"status": "ok" if await monitor.sondear(id_, optica=True) else "error"}


@api.post("/olts/{id_}/snmp/{accion}")
async def probar_snmp(id_: int, accion: str, u: Usuario = Depends(noc)):
    with Sesion() as s:
        o = propio(s, Olt, id_, u)
        n = s.scalar(select(func.count(Onu.id)).filter_by(olt_id=id_))
    try:
        descr, nombre, ms = await identificar(o)
    except (ErrorSnmp, Exception) as e:
        m = f"Sin respuesta SNMP de {o.host}:{o.snmp_port} ({e})"
        return {"success": False, "reachable": False, "message": m, "output": m}
    return {"success": True, "reachable": True, "response_time_ms": ms, "message": f"Responde en {ms} ms",
            "output": f"sysDescr: {descr}\nsysName: {nombre}\nRespuesta: {ms} ms\nONU registradas: {n}"}


# ── Alertas y auditoría ───────────────────────────────────────────────────
@api.get("/alerts/")
def alertas(resolved: bool | None = None, severity: Literal["CRITICAL", "WARNING"] | None = None, limit: int = Query(500, ge=1), u: Usuario = Depends(actual)):
    q = select(Alerta).filter_by(isp_id=u.isp_id)
    if resolved is not None:
        q = q.filter_by(resolved=resolved)
    if severity:
        q = q.filter_by(severity=severity)
    with Sesion() as s:
        return [dic(a) for a in s.scalars(q.order_by(Alerta.created_at.desc(), Alerta.id.desc()).limit(min(limit, 2000)))]


@api.get("/alerts/summary")
def resumen(u: Usuario = Depends(actual)):
    with Sesion() as s:
        g = dict(s.execute(select(Alerta.severity, func.count()).filter_by(isp_id=u.isp_id, resolved=False).group_by(Alerta.severity)).all())
    return {"total_active": sum(g.values()), "critical": g.get("CRITICAL", 0), "warnings": g.get("WARNING", 0)}


@api.post("/alerts/{id_}/resolve")
def resolver(id_: int, u: Usuario = Depends(noc)):
    with Sesion.begin() as s:
        a = propio(s, Alerta, id_, u)
        if a.type == "PORT_DOWN" and a.pon_id and s.get(Pon, a.pon_id).caido and not a.resolved:
            raise HTTPException(409, "El puerto sigue caído. La alerta se cierra sola cuando VIGÍA detecta que volvió.")
        a.resolved, a.resolved_at = True, ahora()
        anotar(s, u, "RESOLVE", "ALERT", a.id, f"Alerta resuelta: {a.message}")
        return dic(a)


@api.get("/events/")
def eventos(limit: int = Query(200, ge=1), offset: int = Query(0, ge=0), u: Usuario = Depends(actual)):
    with Sesion() as s:
        return [dic(e) for e in s.scalars(select(Evento).filter_by(isp_id=u.isp_id).order_by(Evento.id.desc()).limit(min(limit, 1000)).offset(offset))]


# ── Clientes, planes y usuarios ───────────────────────────────────────────
FIJOS_CLIENTE = ("name", "identification", "phone", "email", "plan", "status", "ip", "vlan", "pppoe_user", "notes")


def _cliente(c: Cliente, d: dict):
    for k in FIJOS_CLIENTE:
        if k in d:
            setattr(c, k, d[k] or (c.status if k == "status" else None))
    quitar = {*FIJOS_CLIENTE, "id", "created_at", "updated_at", "onu_id", "mikrotik_router_id"}
    c.extra = {**(c.extra or {}), **{k: v for k, v in d.items() if k not in quitar}}


def _con_onu(s, cs):
    cs = list(cs)
    m = dict(s.execute(select(Onu.cliente_id, Onu.id).where(Onu.cliente_id.in_([c.id for c in cs]))).all())
    return [{**dic(c), "onu_id": m.get(c.id), "mikrotik_router_id": None} for c in cs]


@api.get("/clients/")
def clientes(limit: int = Query(5000, ge=1), offset: int = Query(0, ge=0), u: Usuario = Depends(actual)):
    with Sesion() as s:
        return _con_onu(s, s.scalars(select(Cliente).filter_by(isp_id=u.isp_id).order_by(Cliente.id).limit(min(limit, 10000)).offset(offset)))


@api.get("/clients/search")
def buscar_cliente(q: str = Query(min_length=2, max_length=100), u: Usuario = Depends(actual)):
    with Sesion() as s:
        return _con_onu(s, s.scalars(select(Cliente).where(Cliente.isp_id == u.isp_id, or_(
            Cliente.name.ilike(f"%{q}%"), Cliente.identification.ilike(f"%{q}%"))).limit(50)))


@api.post("/clients/sync-from-olts")
async def sincronizar(u: Usuario = Depends(noc)):
    with Sesion() as s:
        ids, antes = list(s.scalars(select(Olt.id).filter_by(isp_id=u.isp_id))), s.scalar(select(func.count(Cliente.id)).filter_by(isp_id=u.isp_id))
    await asyncio.gather(*(monitor.sondear(i) for i in ids))
    with Sesion() as s:
        return {"status": "ok", "synced_clients": s.scalar(select(func.count(Cliente.id)).filter_by(isp_id=u.isp_id)) - antes}


@api.get("/clients/{id_}")
def cliente(id_: int, u: Usuario = Depends(actual)):
    with Sesion() as s:
        return _con_onu(s, [propio(s, Cliente, id_, u)])[0]


def sin_repetir(s, u: Usuario, modelo, campo: str, valor, propio_id: int | None, aviso: str):
    """Busca el mismo valor en otro registro del proveedor, sin distinguir mayúsculas."""
    if valor and s.scalar(select(modelo.id).where(modelo.isp_id == u.isp_id, modelo.id != (propio_id or 0),
                                                  func.lower(getattr(modelo, campo)) == str(valor).lower()).limit(1)):
        raise HTTPException(409, aviso)


def cliente_unico(s, u: Usuario, d: dict, propio_id: int | None = None):
    sin_repetir(s, u, Cliente, "identification", d.get("identification"), propio_id, "Ya hay un cliente con esa identificación")
    sin_repetir(s, u, Cliente, "ip", d.get("ip"), propio_id, "Otro cliente ya usa esa dirección IP")
    sin_repetir(s, u, Cliente, "pppoe_user", d.get("pppoe_user"), propio_id, "Otro cliente ya usa ese usuario PPPoE")


@api.post("/clients/", status_code=201)
def crear_cliente(e: validacion.ClienteNuevo, u: Usuario = Depends(noc)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        cliente_unico(s, u, d)
        c = Cliente(isp_id=u.isp_id, extra={})
        _cliente(c, d)
        s.add(c)
        s.flush()
        anotar(s, u, "CREATE", "CLIENT", c.id, f"Cliente {c.name} creado")
        s.refresh(c)
        return _con_onu(s, [c])[0]


@api.put("/clients/{id_}")
def editar_cliente(id_: int, e: validacion.ClienteEditado, u: Usuario = Depends(noc)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        c = propio(s, Cliente, id_, u)
        cliente_unico(s, u, d, c.id)
        _cliente(c, d)
        anotar(s, u, "UPDATE", "CLIENT", c.id, f"Cliente {c.name} modificado")
        s.flush()
        s.refresh(c)
        return _con_onu(s, [c])[0]


@api.delete("/clients/{id_}")
def borrar_cliente(id_: int, u: Usuario = Depends(admin)):
    with Sesion.begin() as s:
        c = propio(s, Cliente, id_, u)
        anotar(s, u, "DELETE", "CLIENT", c.id, f"Cliente {c.name} eliminado")
        s.delete(c)
    return {"ok": True}


CAMPOS_PLAN = ("name", "download_speed", "upload_speed", "price", "description")


@api.get("/plans/")
def planes(u: Usuario = Depends(actual)):
    with Sesion() as s:
        return [dic(p) for p in s.scalars(select(Plan).filter_by(isp_id=u.isp_id).order_by(Plan.id))]


@api.post("/plans/", status_code=201)
def crear_plan(e: validacion.PlanNuevo, u: Usuario = Depends(admin)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        sin_repetir(s, u, Plan, "name", d["name"], None, "Ya existe un plan con ese nombre")
        p = Plan(isp_id=u.isp_id, name=d["name"])
        _poner(p, d, CAMPOS_PLAN)
        s.add(p)
        s.flush()
        s.refresh(p)
        return dic(p)


@api.post("/plans/sync-from-clients")
def planes_de_clientes(u: Usuario = Depends(admin)):
    with Sesion.begin() as s:
        hay = set(s.scalars(select(Plan.name).filter_by(isp_id=u.isp_id)))
        faltan = {x for x in s.scalars(select(Cliente.plan).filter_by(isp_id=u.isp_id).distinct()) if x} - hay
        s.add_all(Plan(isp_id=u.isp_id, name=x) for x in faltan)
    return {"message": f"{len(faltan)} planes agregados", "added": len(faltan)}


@api.put("/plans/{id_}")
def editar_plan(id_: int, e: validacion.PlanEditado, u: Usuario = Depends(admin)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        p = propio(s, Plan, id_, u)
        sin_repetir(s, u, Plan, "name", d.get("name"), p.id, "Ya existe un plan con ese nombre")
        _poner(p, d, CAMPOS_PLAN)
        s.flush()
        s.refresh(p)
        return dic(p)


@api.delete("/plans/{id_}")
def borrar_plan(id_: int, u: Usuario = Depends(admin)):
    with Sesion.begin() as s:
        s.delete(propio(s, Plan, id_, u))
    return {"ok": True}


PERFIL = ("email", "first_name", "last_name", "phone")


@api.get("/users/me")
def yo(u: Usuario = Depends(actual)):
    return dic(u)


@api.put("/users/me")
def mi_perfil(e: validacion.MiPerfil, u: Usuario = Depends(actual)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        x = propio(s, Usuario, u.id, u)
        if d.get("password") and not seguridad.verificar(d["current_password"], x.clave):
            raise HTTPException(422, "La contraseña actual no es correcta")
        _poner(x, d, PERFIL)
        if d.get("password"):
            x.clave = seguridad.cifrar(d["password"])
        return dic(x)


@api.get("/users/")
def usuarios(u: Usuario = Depends(admin)):
    with Sesion() as s:
        return [dic(x) for x in s.scalars(select(Usuario).filter_by(isp_id=u.isp_id).order_by(Usuario.id))]


@api.post("/users/", status_code=201)
def crear_usuario(e: validacion.UsuarioNuevo, u: Usuario = Depends(admin)):
    d = e.model_dump(exclude_unset=True)
    with Sesion.begin() as s:
        if s.scalar(select(Usuario.id).where(func.lower(Usuario.username) == d["username"].lower())):
            raise HTTPException(409, "Ese usuario ya existe")
        x = Usuario(isp_id=u.isp_id, username=d["username"], clave=seguridad.cifrar(d["password"]), role=d.get("role") or "viewer")
        _poner(x, d, PERFIL)
        s.add(x)
        s.flush()
        anotar(s, u, "CREATE", "USER", x.id, f"Usuario {x.username} creado")
        return dic(x)


@api.put("/users/{id_}")
def editar_usuario(id_: int, e: validacion.UsuarioEditado, u: Usuario = Depends(admin)):
    d = e.model_dump(exclude_unset=True)
    if id_ == u.id and (d.get("is_active") is False or d.get("role") not in (None, "admin")):
        raise HTTPException(409, "No puede quitarse a sí mismo el acceso de administrador")
    with Sesion.begin() as s:
        x = propio(s, Usuario, id_, u)
        _poner(x, d, (*PERFIL, "role", "is_active"))
        if d.get("password"):
            x.clave = seguridad.cifrar(d["password"])
        anotar(s, u, "UPDATE", "USER", x.id, f"Usuario {x.username} modificado")
        return dic(x)


@api.delete("/users/{id_}")
def borrar_usuario(id_: int, u: Usuario = Depends(admin)):
    if id_ == u.id:
        raise HTTPException(409, "No puede eliminar su propio usuario")
    with Sesion.begin() as s:
        x = propio(s, Usuario, id_, u)
        anotar(s, u, "DELETE", "USER", x.id, f"Usuario {x.username} eliminado")
        s.delete(x)
    return {"ok": True}


@api.get("/mikrotik-routers/")
def sin_mikrotik(_: Usuario = Depends(actual)):
    return []


app.include_router(api)


@app.websocket("/ws")
async def ws(w: WebSocket):
    """Alertas en tiempo real. El token viaja como subprotocolo para que no quede en la URL."""
    partes = [x.strip() for x in w.headers.get("sec-websocket-protocol", "").split(",")]
    u = seguridad.usuario_de(partes[1]) if len(partes) == 2 and partes[0] == "bearer" else None
    if not u:
        await w.close(4401)
        return
    await w.accept(subprotocol="bearer")
    canales.por_isp[u.isp_id].add(w)
    try:
        while True:
            await w.receive_text()
    except WebSocketDisconnect:
        canales.por_isp[u.isp_id].discard(w)


# ── Interfaz web compilada ────────────────────────────────────────────────
if (config.WEB / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=config.WEB / "assets"), name="assets")

    @app.get("/{ruta:path}", include_in_schema=False)
    def web(ruta: str):
        if ruta.startswith("api/"):
            raise HTTPException(404, "No encontrado")
        return FileResponse(config.WEB / "index.html")
