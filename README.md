# VIGÍA

Monitoreo de redes de fibra GPON para varios proveedores de internet. Lee las OLT por SNMP, agrupa las fallas por puerto PON y avisa al técnico. Grupo 6, Gestión de Proyectos de TI, ESPE Santo Domingo.

Versión 0.2: avance del MVP.

## Cómo ejecutarlo

**En Windows, sin Docker.** Doble clic en `INICIAR.bat`. La primera vez instala las librerías y necesita internet; después funciona sin conexión. Usa SQLite.

**Con Docker y PostgreSQL.**

```
docker compose up --build
```

En los dos casos se abre en http://localhost:8000

| Usuario | Rol | ISP |
|---|---|---|
| admin.norte | Administrador | Fibra Norte (demo) |
| noc.norte | Operador NOC | Fibra Norte (demo) |
| tecnico.norte | Técnico, solo lectura | Fibra Norte (demo) |
| admin.sur | Administrador | Red Sur (demo) |

La contraseña de todos es `vigia2026`. Es para la demostración: cámbiela antes de usarlo en una red real.

## Tecnologías

| Parte | Tecnología |
|---|---|
| API y monitor | Python, FastAPI, SQLAlchemy, pysnmp |
| Base de datos | PostgreSQL 16 con Docker, SQLite sin Docker |
| Interfaz | React 18, TypeScript, Material UI, Vite |
| Tiempo real | WebSocket |
| Pruebas | pytest |

## Cómo funciona

1. `simulador.py` levanta 4 OLT (dos Huawei y dos ZTE) con 482 ONU. Responden SNMP v2c por UDP en los puertos 16101 a 16104.
2. `monitor.py` lee el estado de las ONU cada 5 segundos y la potencia óptica cada 30. Las ONU no están cargadas en la base: se descubren por SNMP.
3. Si caen todas las ONU de un puerto, abre una sola alerta de puerto en lugar de una por cliente.
4. Guarda la alerta, la muestra en la web y envía un aviso por Telegram.

El botón «Cortar la fibra» solo cambia el simulador. La alerta la abre el monitor cuando la lectura SNMP lo confirma.

## Estado frente a los requisitos

| Requisito | Estado |
|---|---|
| RF-01 Leer estado y potencia de Huawei y ZTE | Funciona con el simulador. Falta validarlo en una OLT real |
| RF-02 Descubrir las ONU | Funciona a partir de la IP de la OLT |
| RF-03 Histórico de señal y estado | Funciona. Falta probar 90 días de datos |
| RF-04 Salud por zona, OLT y puerto | Funciona |
| RF-05 Una alerta por puerto PON | Funciona, con prueba automática en las dos marcas |
| RF-06 Aviso por Telegram y correo | Telegram listo, requiere configurar el bot. Correo pendiente |
| RF-07 Roles por ISP | Funciona, con prueba automática |
| RF-08 Reportes de disponibilidad | Pendiente |
| RF-09 Facturación y soporte | Pendiente |
| RNF-01 67 consultas por segundo | Pendiente de medir |
| RNF-02 Aislamiento entre ISP | 17 accesos cruzados rechazados en la prueba automática. Falta SNMPv3 y el escaneo OWASP ZAP |
| RNF-03 Detección en 5 minutos o menos | Segundos en el simulador. Falta medirlo en el piloto |

Los OID están en `perfiles.py` y salen de las MIB HUAWEI-XPON-MIB, ZXGPON-SERVICE-MIB y ZXGPON-ONTMGMT-MIB. La escala de potencia y los códigos de estado de ZTE dependen del firmware y deben confirmarse con el equipo.

## Telegram

1. En Telegram, escriba a @BotFather, use `/newbot` y copie el token.
2. Envíe un mensaje a su bot y abra `https://api.telegram.org/bot<TOKEN>/getUpdates` para ver el `chat id`.
3. Copie `.env.example` como `.env`, complete los dos datos y reinicie.

No suba el archivo `.env` a GitHub.

## Pruebas

Cierre VIGÍA y haga doble clic en `PROBAR.bat`. Son 63 pruebas:

- `test_vigia.py` (11): reglas de falla, lectura SNMP, una sola alerta por puerto, aislamiento entre ISP y roles.
- `test_validaciones.py` (52): datos incorrectos y repetidos en OLT, usuarios, planes y clientes, cambio de contraseña, bloqueo, inyección SQL y sesión falsa.

Usan una base temporal, así que no cambian los datos de trabajo.

## Cambiar la interfaz

Con VIGÍA en marcha: `cd frontend`, `npm install` y `npm run dev`. Para publicar los cambios, `npx vite build`.

## Estructura

```
backend/app/perfiles.py     OID de cada marca
backend/app/simulador.py    OLT simuladas que responden SNMP
backend/app/monitor.py      Lectura, correlación y avisos
backend/app/main.py         API
backend/app/seguridad.py    Sesión y roles
backend/app/validacion.py   Reglas de los datos de entrada
backend/app/db.py           Tablas
backend/pruebas/            Pruebas automáticas
frontend/src/               Interfaz React
```
