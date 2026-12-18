"""Validaciones: qué pasa cuando alguien escribe datos incorrectos. Ejecutar: python -m pytest -v pruebas/test_validaciones.py"""
import pytest

from app import perfiles, seguridad
from pruebas.conftest import entrar


@pytest.fixture(scope="session")
def admin(api):
    return entrar(api, "admin.norte")


OLT, USR, PLAN, CLI = "/api/olts/", "/api/users/", "/api/plans/", "/api/clients/"
CLAVE = "clave-segura-1"

MALOS = [
    # ruta, datos enviados, parte del mensaje esperado
    (OLT, {"host": "10.0.0.1"}, "Nombre: falta"),
    (OLT, {"name": "   ", "host": "10.0.0.1"}, "Nombre: debe tener"),
    (OLT, {"name": "A" * 101, "host": "10.0.0.1"}, "hasta 100"),
    (OLT, {"name": "OLT"}, "Dirección IP: falta"),
    (OLT, {"name": "OLT", "host": "999.1.1.1"}, "Dirección IP"),
    (OLT, {"name": "OLT", "host": "no es ip!!"}, "Dirección IP"),
    (OLT, {"name": "OLT", "host": "10.0.0.1", "snmp_port": "abc"}, "número entero"),
    (OLT, {"name": "OLT", "host": "10.0.0.1", "snmp_port": 0}, "1 o más"),
    (OLT, {"name": "OLT", "host": "10.0.0.1", "snmp_port": 70000}, "65535 o menos"),
    (OLT, {"name": "OLT", "host": "10.0.0.1", "enabled": "quizás"}, "Activo"),
    (USR, {"username": "ana.lopez"}, "Contraseña: falta"),
    (USR, {"username": "ana.lopez", "password": "1234567"}, "al menos 8"),
    (USR, {"username": "ana lopez", "password": CLAVE}, "sin espacios"),
    (USR, {"username": "ana.lopez", "password": CLAVE, "role": "dueño"}, "Rol"),
    (USR, {"username": "ana.lopez", "password": CLAVE, "email": "ana.com"}, "Correo"),
    (USR, {"username": "ana.lopez", "password": "solamenteletras"}, "letras y números"),
    (USR, {"username": "ana.lopez", "password": "1234567890"}, "letras y números"),
    (PLAN, {"price": 20}, "Nombre: falta"),
    (PLAN, {"name": "Plan", "price": -5}, "Precio: debe ser 0"),
    (PLAN, {"name": "Plan", "price": "caro"}, "Precio: debe ser un número"),
    (PLAN, {"name": "Plan", "download_speed": -1}, "Velocidad"),
    (CLI, {}, "Nombre: falta"),
    (CLI, {"name": "Ana", "ip": "300.1.1.1"}, "IP del cliente"),
    (CLI, {"name": "Ana", "vlan": 5000}, "4094 o menos"),
    (CLI, {"name": "Ana", "email": "ana@"}, "Correo"),
    (CLI, {"name": "Ana", "phone": "abc"}, "Teléfono"),
    (CLI, {"name": "Ana", "identification": "1710034066"}, "cédula"),  # falla el dígito verificador
    (CLI, {"name": "Ana", "identification": "9910034065"}, "cédula"),  # la provincia 99 no existe
    (CLI, {"name": "Ana", "identification": "12345"}, "cédula"),
    (CLI, {"name": "Ana", "identification": "AB 1!"}, "pasaporte"),
    (CLI, {"name": "Ana", "phone": "-------"}, "Teléfono"),
    (CLI, {"name": "Ana", "birth_date": "2099-01-01"}, "Fecha de nacimiento: debe estar"),
    (CLI, {"name": "Ana", "birth_date": "2000-02-30"}, "no es una fecha"),
    (CLI, {"name": "Ana", "status": "cualquiera"}, "Estado: solo admite"),
    (CLI, {"name": "Ana", "otro": "x" * 201}, "demasiado largos"),
    (CLI, {"name": "Empresa", "person_type": "JURIDICA", "identification": "1710034065"}, "RUC de 13"),
    (OLT, {"name": "OLT", "host": "10.0.0.1", "vendor": "Cisco"}, "Huawei o ZTE"),
    (OLT, {"name": "OLT", "host": "10.0.0.1"}, "Huawei o ZTE"),
    (OLT, {"name": "OLT", "host": "10.0.0.1", "vendor": "ZTE", "snmp_version": "v3"}, "Versión SNMP"),
    (USR, {"username": "ana.lopez", "password": "ana.lopez1"}, "nombre de usuario"),
]


@pytest.mark.parametrize("ruta,datos,texto", MALOS, ids=[f"{r.split('/')[2]}-{n}" for n, (r, _, _) in enumerate(MALOS, 1)])
def test_rechaza_datos_incorrectos(api, admin, ruta, datos, texto):
    antes = len(api.get(ruta, headers=admin).json())
    r = api.post(ruta, headers=admin, json=datos)
    assert r.status_code == 422
    assert texto in r.json()["detail"]
    assert len(api.get(ruta, headers=admin).json()) == antes  # no se guardó nada


def test_editar_tambien_valida(api, admin):
    o = api.get(OLT, headers=admin).json()[0]
    assert api.patch(f"{OLT}{o['id']}", headers=admin, json={"snmp_port": "abc"}).status_code == 422
    assert api.get(f"{OLT}{o['id']}", headers=admin).json()["snmp_port"] == o["snmp_port"]


def test_acepta_datos_correctos(api, admin):
    casos = [(OLT, {"name": " OLT nueva ", "host": "10.0.0.9", "snmp_port": "161", "vendor": "Huawei", "enabled": False}),
             (USR, {"username": "ana.lopez", "password": CLAVE, "email": "ana@example.com", "role": "viewer"}),
             (PLAN, {"name": "Hogar 50", "price": 15.5, "download_speed": 50}),
             (CLI, {"name": "Ana López", "ip": "10.1.1.5", "vlan": 100, "phone": "", "email": "",
                   "identification": "1710034065"})]
    for ruta, datos in casos:
        r = api.post(ruta, headers=admin, json=datos)
        assert r.status_code == 201, r.text
        assert api.delete(f"{ruta}{r.json()['id']}", headers=admin).status_code == 200


def test_olt_repetida(api, admin):
    o = api.get(OLT, headers=admin).json()[0]
    r = api.post(OLT, headers=admin, json={"name": "Copia", "vendor": "Huawei", "host": o["host"], "snmp_port": o["snmp_port"]})
    assert r.status_code == 409 and o["name"] in r.json()["detail"]
    assert api.patch(f"{OLT}{o['id']}", headers=admin, json={"location": "Nodo principal"}).status_code == 200  # editarse a sí misma sí se puede


def test_bloqueo_por_intentos(api, monkeypatch):
    def probar(clave):
        return api.post("/api/auth/token", data={"username": "noc.sur", "password": clave}).status_code
    assert [probar("mala") for _ in range(5)] == [401] * 5
    assert probar("vigia2026") == 429  # ni con la contraseña correcta
    assert entrar(api, "admin.sur")  # los demás usuarios no se afectan
    reloj = seguridad.monotonic
    monkeypatch.setattr(seguridad, "monotonic", lambda: reloj() + 61)
    assert probar("vigia2026") == 200  # después de un minuto vuelve a entrar


def test_ficha_une_nombres_y_apellidos(api, admin):
    c = api.post(CLI, headers=admin, json={"first_name": "Ana", "second_name": "", "paternal_last_name": "López"}).json()
    assert c["name"] == "Ana López"
    api.delete(f"{CLI}{c['id']}", headers=admin)


def test_cliente_y_plan_repetidos(api, admin):
    ana = {"name": "Ana", "identification": "1710034065", "ip": "10.1.1.7", "pppoe_user": "ana.l"}
    c = api.post(CLI, headers=admin, json=ana).json()
    for campo in ("identification", "ip", "pppoe_user"):
        assert api.post(CLI, headers=admin, json={"name": "Otra", campo: ana[campo]}).status_code == 409, campo
    assert api.put(f"{CLI}{c['id']}", headers=admin, json=ana).status_code == 200  # editar el mismo sí se puede
    sur = entrar(api, "admin.sur")  # otro proveedor sí puede tener el mismo cliente
    r = api.post(CLI, headers=sur, json=ana)
    assert r.status_code == 201
    api.delete(f"{CLI}{r.json()['id']}", headers=sur)
    api.delete(f"{CLI}{c['id']}", headers=admin)
    assert api.post(PLAN, headers=admin, json={"name": "HOGAR 100"}).status_code == 409


def test_cambio_de_contrasena(api):
    h = entrar(api, "tecnico.sur")
    cambiar = lambda **d: api.put("/api/users/me", headers=h, json=d)  # noqa: E731
    assert cambiar(password="otra-clave-1").status_code == 422  # falta la actual
    assert cambiar(password="otra-clave-1", current_password="equivocada1").status_code == 422
    assert cambiar(password="otra-clave-1", current_password="vigia2026").status_code == 200
    assert api.post("/api/auth/token", data={"username": "tecnico.sur", "password": "otra-clave-1"}).status_code == 200


def test_lectura_imposible_se_descarta():
    """Si el equipo responde una potencia absurda, no se guarda como medición."""
    huawei, zte = perfiles.PERFILES["huawei_ma5800"].potencia, perfiles.PERFILES["zte_c300"].potencia
    assert huawei(-1850) == -18.5
    assert huawei(999999) is None and huawei(2147483647) is None
    assert zte(5750) == -18.5 and zte(32000) is None


def test_usuario_repetido(api, admin):
    assert api.post(USR, headers=admin, json={"username": "ADMIN.NORTE", "password": CLAVE}).status_code == 409
    assert api.post(USR, headers=admin, json={"username": "admin.norte", "password": CLAVE}).status_code == 409


def test_no_se_puede_cambiar_de_isp(api, admin):
    """Enviar isp_id a mano no mueve el registro a otro proveedor."""
    c = api.post(CLI, headers=admin, json={"name": "Intruso", "isp_id": 2, "id": 1}).json()
    sur = entrar(api, "admin.sur")
    assert api.get(f"{CLI}{c['id']}", headers=sur).status_code == 404
    api.delete(f"{CLI}{c['id']}", headers=admin)


def test_inyeccion_sql_en_la_busqueda(api, admin):
    assert api.get("/api/onus/search", params={"q": "' OR 1=1 --"}, headers=admin).json() == []


def test_consultas_mal_formadas(api, admin):
    assert api.get("/api/onus/?limit=-1", headers=admin).status_code == 422
    assert api.get("/api/onus/99999999999999999999", headers=admin).status_code == 422
    assert api.get("/api/onus/search?q=", headers=admin).status_code == 422
    assert api.get("/api/alerts/?severity=otra", headers=admin).status_code == 422
    assert api.get("/api/onus/abc", headers=admin).status_code == 422
    assert api.post(OLT, headers=admin, content=b"{roto").status_code == 422
    assert api.get(OLT, headers={"Authorization": "Bearer falso"}).status_code == 401
