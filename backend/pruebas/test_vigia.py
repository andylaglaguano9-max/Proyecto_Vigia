"""Pruebas automáticas. Ejecutar desde backend: python -m pytest -v

Usan el simulador SNMP de verdad: los datos viajan por UDP, igual que con una OLT.
"""
import time

import pytest

from app import config, monitor, perfiles, simulador
from pruebas.conftest import entrar


def esperar(condicion, segundos=25):
    fin = time.time() + segundos
    while time.time() < fin:
        v = condicion()
        if v:
            return v
        time.sleep(.3)
    pytest.fail("No ocurrió a tiempo")


@pytest.fixture(scope="session")
def norte(api):
    h = entrar(api, "admin.norte")
    esperar(lambda: sum(len(p["onus"]) for p in api.get("/api/ports/", headers=h).json()) == 342)
    return h


# ── Reglas ────────────────────────────────────────────────────────────────
def test_regla_de_puerto():
    assert monitor.puerto_caido([False] * 64)
    assert not monitor.puerto_caido([False] * 63 + [True])
    assert not monitor.puerto_caido([False, False])  # muy pocas ONU para culpar al puerto


def test_umbral_de_senal_no_parpadea():
    assert monitor.rx_critica(-27.1, abierta=False)
    assert not monitor.rx_critica(-26.9, abierta=False)
    assert monitor.rx_critica(-26.9, abierta=True)
    assert not monitor.rx_critica(-26.4, abierta=True)


def test_puertos_de_cada_marca():
    for perfil, puerto in (("huawei_ma5800", "0/1/3"), ("huawei_ma5800", "0/17/15"), ("zte_c300", "1/2/1")):
        assert perfiles.PERFILES[perfil].puerto(simulador.ifindex(perfil, puerto)) == puerto


# ── Con SNMP ──────────────────────────────────────────────────────────────
def test_descubre_las_onu_de_dos_marcas(api, norte):
    onus = api.get("/api/onus/", headers=norte).json()
    assert len(onus) == 342
    assert {o["serial"][:4] for o in onus} == {"HWTC", "ZTEG"}
    assert all(-32 < o["rx_power"] < -10 for o in onus if o["status"] == "ONLINE")


@pytest.mark.parametrize("zona", ["Centro", "Los Rosales"])  # Huawei y ZTE
def test_una_falla_de_puerto_genera_una_sola_alerta(api, norte, zona):
    puerto = next(p for p in api.get("/api/ports/", headers=norte).json() if p["zona"] == zona)
    antes = {a["id"] for a in api.get("/api/alerts/", headers=norte).json()}
    avisos = len(api.get("/api/notifications/", headers=norte).json())
    assert api.post(f"/api/simulador/puertos/{puerto['id']}?cortada=true", headers=norte).status_code == 200

    def nuevas():
        return [a for a in api.get("/api/alerts/", headers=norte).json() if a["id"] not in antes]
    esperar(nuevas)
    time.sleep(3)  # dos ciclos más: no deben aparecer alertas repetidas
    a = nuevas()
    assert [x["type"] for x in a] == ["PORT_DOWN"]
    assert a[0]["afectadas"] == len(puerto["onus"])
    assert a[0]["detectada_seg"] < 300  # RNF-03
    assert len(api.get("/api/notifications/", headers=norte).json()) == avisos + 1
    assert api.post(f"/api/alerts/{a[0]['id']}/resolve", headers=norte).status_code == 409  # sigue caído

    api.post(f"/api/simulador/puertos/{puerto['id']}?cortada=false", headers=norte)
    esperar(lambda: nuevas()[0]["resolved"])
    time.sleep(2)
    assert len(nuevas()) == 1


# ── Aislamiento y roles ───────────────────────────────────────────────────
def test_un_isp_no_ve_datos_de_otro(api, norte):
    sur = entrar(api, "admin.sur")
    ids = {r: {x["id"] for x in api.get(f"/api/{r}/", headers=norte).json()} for r in ("olts", "onus", "clients", "ports", "alerts", "users", "plans")}
    for r, propios in ids.items():
        assert propios.isdisjoint(x["id"] for x in api.get(f"/api/{r}/", headers=sur).json()), r
    ajeno = {r: next(iter(v)) for r, v in ids.items() if v}
    cruzados = [("get", f"/api/olts/{ajeno['olts']}"), ("patch", f"/api/olts/{ajeno['olts']}"), ("delete", f"/api/olts/{ajeno['olts']}"),
                ("post", f"/api/olts/{ajeno['olts']}/poll"), ("post", f"/api/olts/{ajeno['olts']}/snmp/test"),
                ("get", f"/api/onus/{ajeno['onus']}"), ("get", f"/api/onus/{ajeno['onus']}/history"),
                ("get", f"/api/clients/{ajeno['clients']}"), ("put", f"/api/clients/{ajeno['clients']}"), ("delete", f"/api/clients/{ajeno['clients']}"),
                ("post", f"/api/simulador/puertos/{ajeno['ports']}?cortada=true"), ("patch", f"/api/ports/{ajeno['ports']}"),
                ("post", f"/api/alerts/{ajeno['alerts']}/resolve"), ("put", f"/api/users/{ajeno['users']}"), ("delete", f"/api/users/{ajeno['users']}"),
                ("put", f"/api/plans/{ajeno['plans']}"), ("delete", f"/api/plans/{ajeno['plans']}")]
    for metodo, ruta in cruzados:
        kw = {"json": {}} if metodo in ("patch", "put") else {}
        assert api.request(metodo, ruta, headers=sur, **kw).status_code == 404, (metodo, ruta)


def test_roles(api, norte):
    tecnico, olt = entrar(api, "tecnico.norte"), api.get("/api/olts/", headers=norte).json()[0]["id"]
    assert api.get("/api/onus/", headers=tecnico).status_code == 200
    for metodo, ruta in (("get", "/api/users/"), ("delete", f"/api/olts/{olt}"), ("post", "/api/simulador/puertos/1?cortada=true")):
        assert api.request(metodo, ruta, headers=tecnico).status_code == 403


def test_sin_sesion_no_hay_datos(api):
    for r in ("olts", "onus", "clients", "alerts", "users", "ports"):
        assert api.get(f"/api/{r}/").status_code == 401
    assert api.post("/api/auth/token", data={"username": "admin.norte", "password": "otra"}).status_code == 401


def test_no_se_expone_la_comunidad_ni_la_clave(api, norte):
    assert "snmp_community" not in api.get("/api/olts/", headers=norte).json()[0]
    assert "clave" not in api.get("/api/users/", headers=norte).json()[0]


def test_olt_que_no_responde(api, norte):
    o = api.post("/api/olts/", headers=norte, json={"name": "OLT-Prueba", "host": "127.0.0.1", "snmp_port": 16999, "vendor": "Huawei"}).json()
    esperar(lambda: any(a["type"] == "OLT_UNREACHABLE" and a["olt_id"] == o["id"] for a in api.get("/api/alerts/", headers=norte).json()), 40)
    assert api.delete(f"/api/olts/{o['id']}", headers=norte).status_code == 200
