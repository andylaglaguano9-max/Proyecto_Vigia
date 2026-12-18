"""Modelos y conexión. Todo dato de red lleva isp_id para separar a cada proveedor."""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Index, String, Text, UniqueConstraint, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from .config import DATABASE_URL

_lite = DATABASE_URL.startswith("sqlite")
engine = create_engine(DATABASE_URL, pool_pre_ping=True, connect_args={"check_same_thread": False, "timeout": 30} if _lite else {})
if _lite:
    @event.listens_for(engine, "connect")
    def _pragmas(con, _):
        con.execute("PRAGMA journal_mode=WAL")
        con.execute("PRAGMA foreign_keys=ON")

Sesion = sessionmaker(engine, expire_on_commit=False)


def ahora() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    type_annotation_map = {datetime: DateTime(timezone=True), str: String(200)}


class Isp(Base):
    __tablename__ = "isps"
    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(unique=True)


class DelIsp:
    id: Mapped[int] = mapped_column(primary_key=True)
    isp_id: Mapped[int] = mapped_column(ForeignKey("isps.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(default=ahora)


class Usuario(DelIsp, Base):
    __tablename__ = "usuarios"
    username: Mapped[str] = mapped_column(unique=True)
    clave: Mapped[str]
    role: Mapped[str]  # admin, operator (NOC) o viewer (técnico)
    email: Mapped[str | None]
    first_name: Mapped[str | None]
    last_name: Mapped[str | None]
    phone: Mapped[str | None]
    is_active: Mapped[bool] = mapped_column(default=True)
    last_login: Mapped[datetime | None]


class Olt(DelIsp, Base):
    __tablename__ = "olts"
    name: Mapped[str]
    host: Mapped[str]
    snmp_port: Mapped[int] = mapped_column(default=161)
    snmp_community: Mapped[str] = mapped_column(default="public")
    snmp_version: Mapped[str] = mapped_column(default="v2c")
    vendor: Mapped[str | None]
    model: Mapped[str | None]
    oid_profile: Mapped[str | None]
    location: Mapped[str | None]
    description: Mapped[str | None]
    poll_interval_sec: Mapped[int] = mapped_column(default=60)
    enabled: Mapped[bool] = mapped_column(default=True)
    simulada: Mapped[bool] = mapped_column(default=False)
    reachable: Mapped[bool | None]
    fallos: Mapped[int] = mapped_column(default=0)
    response_time_ms: Mapped[int | None]
    last_polled_at: Mapped[datetime | None]
    updated_at: Mapped[datetime] = mapped_column(default=ahora, onupdate=ahora)


class Pon(DelIsp, Base):
    __tablename__ = "pons"
    __table_args__ = (UniqueConstraint("olt_id", "port"),)
    olt_id: Mapped[int] = mapped_column(ForeignKey("olts.id", ondelete="CASCADE"), index=True)
    port: Mapped[str]
    zona: Mapped[str | None]
    caido: Mapped[bool] = mapped_column(default=False)
    corte_simulado_at: Mapped[datetime | None]


class Cliente(DelIsp, Base):
    __tablename__ = "clientes"
    name: Mapped[str | None]
    identification: Mapped[str | None]
    phone: Mapped[str | None]
    email: Mapped[str | None]
    plan: Mapped[str | None]
    status: Mapped[str] = mapped_column(default="ACTIVE")
    ip: Mapped[str | None]
    vlan: Mapped[int | None]
    pppoe_user: Mapped[str | None]
    notes: Mapped[str | None] = mapped_column(Text)
    extra: Mapped[dict] = mapped_column(JSON, default=dict)
    updated_at: Mapped[datetime] = mapped_column(default=ahora, onupdate=ahora)


class Onu(DelIsp, Base):
    __tablename__ = "onus"
    __table_args__ = (UniqueConstraint("pon_id", "onu_number"),)
    olt_id: Mapped[int] = mapped_column(ForeignKey("olts.id", ondelete="CASCADE"), index=True)
    pon_id: Mapped[int] = mapped_column(ForeignKey("pons.id", ondelete="CASCADE"), index=True)
    cliente_id: Mapped[int | None] = mapped_column(ForeignKey("clientes.id", ondelete="SET NULL"))
    onu_number: Mapped[int]
    nombre: Mapped[str | None]
    serial: Mapped[str | None]
    status: Mapped[str] = mapped_column(default="UNKNOWN")
    rx: Mapped[float | None] = mapped_column(Float)
    tx: Mapped[float | None] = mapped_column(Float)
    temperature: Mapped[float | None] = mapped_column(Float)
    voltage: Mapped[float | None] = mapped_column(Float)
    last_update: Mapped[datetime | None]
    last_seen: Mapped[datetime | None]


class Lectura(Base):
    __tablename__ = "lecturas"
    __table_args__ = (Index("ix_lecturas_onu_fecha", "onu_id", "timestamp"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    onu_id: Mapped[int] = mapped_column(ForeignKey("onus.id", ondelete="CASCADE"))
    rx: Mapped[float | None] = mapped_column(Float)
    tx: Mapped[float | None] = mapped_column(Float)
    temperature: Mapped[float | None] = mapped_column(Float)
    voltage: Mapped[float | None] = mapped_column(Float)
    status: Mapped[str]
    timestamp: Mapped[datetime] = mapped_column(default=ahora, index=True)


class Alerta(DelIsp, Base):
    __tablename__ = "alertas"
    olt_id: Mapped[int | None] = mapped_column(ForeignKey("olts.id", ondelete="CASCADE"))
    pon_id: Mapped[int | None] = mapped_column(ForeignKey("pons.id", ondelete="CASCADE"))
    onu_id: Mapped[int | None] = mapped_column(ForeignKey("onus.id", ondelete="CASCADE"))
    type: Mapped[str]
    severity: Mapped[str]
    message: Mapped[str] = mapped_column(Text)
    afectadas: Mapped[int] = mapped_column(default=1)
    detectada_seg: Mapped[float | None] = mapped_column(Float)
    resolved: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    resolved_at: Mapped[datetime | None]


class Aviso(DelIsp, Base):
    __tablename__ = "avisos"
    canal: Mapped[str] = mapped_column(default="telegram")
    pon_id: Mapped[int | None]
    texto: Mapped[str] = mapped_column(Text)
    estado: Mapped[str] = mapped_column(default="pendiente")  # enviado, sin configurar o error


class Plan(DelIsp, Base):
    __tablename__ = "planes"
    name: Mapped[str]
    download_speed: Mapped[int | None]
    upload_speed: Mapped[int | None]
    price: Mapped[float | None] = mapped_column(Float)
    description: Mapped[str | None]
    updated_at: Mapped[datetime] = mapped_column(default=ahora, onupdate=ahora)


class Evento(DelIsp, Base):
    __tablename__ = "eventos"
    username: Mapped[str]
    action: Mapped[str]
    entity_type: Mapped[str]
    entity_id: Mapped[int | None]
    description: Mapped[str] = mapped_column(Text)
