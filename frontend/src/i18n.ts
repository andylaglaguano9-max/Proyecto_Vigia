import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  es: {
    translation: {
      "sidebar": {
        "dashboard": "Dashboard",
        "map": "Mapa geográfico",
        "topology": "Mapa de Red",
        "olt": "OLT",
        "onu": "ONT / ONU",
        "alerts": "Alertas",
        "history": "Historial",
        "clients": "Clientes",
        "plans": "Planes",
        "mikrotik_nodes": "Nodos MikroTik",
        "billing": "Facturación / Pagos",
        "tickets": "Tickets",
        "events": "Auditoría",
        "users": "Usuarios",
        "settings": "Configuración",
        "monitoring": "MONITOREO",
        "administration": "ADMINISTRACIÓN",
        "logout": "Cerrar Sesión"
      },
      "settings": {
        "title": "Configuración del Sistema",
        "subtitle": "Administra los parámetros técnicos, notificaciones y conexión con MikroTik.",
        "save_button": "Guardar Cambios",
        "general": "General",
        "appearance": "Apariencia",
        "security": "Seguridad",
        "mikrotik": "MikroTik",
        "company_id": "Identidad de la Empresa",
        "region_loc": "Región y Localización"
      },
      "dashboard": {
        "title": "Panel de Control",
        "subtitle": "Estado en tiempo real de la red. Actualización automática cada 60 segundos.",
        "cpu": "CPU Server",
        "ram": "RAM",
        "olts": "OLTs",
        "total_onus": "Total ONUs",
        "online": "ONLINE",
        "offline": "OFFLINE",
        "alerts": "ALERTAS",
        "critical_rx": "RX CRÍTICO",
        "status_distribution": "DISTRIBUCIÓN DE ESTADO",
        "rx_quality": "CALIDAD ÓPTICA (POTENCIA RX)",
        "search_placeholder": "Buscar cliente, ONU, IP, MAC o serial...",
        "onus_overview": "ONUs — Vista General",
        "showing": "mostrando",
        "of": "de",
        "excelent": "Excelente",
        "good": "Bueno",
        "warning": "Alerta",
        "critical": "Crítico",
        "table": {
          "olt": "OLT",
          "pon": "PON",
          "onu": "ONU",
          "client": "CLIENTE",
          "status": "ESTADO",
          "rx": "RX",
          "tx": "TX",
          "temp": "T (°C)",
          "model": "MODELO"
        },
        "no_data": "Sin datos",
        "results_for": "resultados para"
      },
      "layout": {
        "realtime": "Tiempo real"
      },
      "onus_page": {
        "title": "ONT / ONU",
        "subtitle": "Monitoreo de dispositivos ópticos en tiempo real",
        "total_onts": "TOTAL ONTS",
        "connected": "CONECTADAS",
        "disconnected": "CAÍDAS",
        "warnings": "ADVERTENCIAS",
        "search": "Buscar cliente, serial, PON..."
      },
      "alerts_page": {
        "title": "Centro de Alertas",
        "active": "Activas",
        "critical": "Críticas",
        "details": "Detalles",
        "resolve": "Resolver"
      },
      "history_page": {
        "title": "Gráficas de Atenuación",
        "subtitle": "Historial de rendimiento óptico por ONU — Señal RX, TX y Temperatura",
        "search": "Buscar y Seleccionar ONU / Cliente",
        "avg_rx": "RX PROMEDIO",
        "min_rx": "RX MÍNIMO"
      },
      "assistant": {
        "welcome": "Hola. Soy VIGÍA. Puedo ayudarte a interpretar OLTs, ONUs y alertas de la red.",
        "role": "Asistente de operaciones",
        "placeholder": "Pregúntame algo..."
      }
    }
  },
  en: {
    translation: {
      "sidebar": {
        "dashboard": "Dashboard",
        "map": "Geographic Map",
        "topology": "Network Map",
        "olt": "OLT",
        "onu": "ONT / ONU",
        "alerts": "Alerts",
        "history": "History",
        "clients": "Customers",
        "plans": "Plans",
        "mikrotik_nodes": "MikroTik Nodes",
        "billing": "Billing / Payments",
        "tickets": "Tickets",
        "events": "Audit Logs",
        "users": "Users",
        "settings": "Settings",
        "monitoring": "MONITORING",
        "administration": "ADMINISTRATION",
        "logout": "Logout"
      },
      "settings": {
        "title": "System Settings",
        "subtitle": "Manage technical parameters, notifications, and MikroTik connection.",
        "save_button": "Save Changes",
        "general": "General",
        "appearance": "Appearance",
        "security": "Security",
        "mikrotik": "MikroTik",
        "company_id": "Company Identity",
        "region_loc": "Region & Localization"
      },
      "dashboard": {
        "title": "Dashboard",
        "subtitle": "Real-time network status. Auto-updates every 60 seconds.",
        "cpu": "CPU Server",
        "ram": "RAM",
        "olts": "OLTs",
        "total_onus": "Total ONUs",
        "online": "ONLINE",
        "offline": "OFFLINE",
        "alerts": "ALERTS",
        "critical_rx": "CRITICAL RX",
        "status_distribution": "STATUS DISTRIBUTION",
        "rx_quality": "OPTICAL QUALITY (RX POWER)",
        "search_placeholder": "Search client, ONU, IP, MAC or serial...",
        "onus_overview": "ONUs — Overview",
        "showing": "showing",
        "of": "of",
        "excelent": "Excellent",
        "good": "Good",
        "warning": "Warning",
        "critical": "Critical",
        "table": {
          "olt": "OLT",
          "pon": "PON",
          "onu": "ONU",
          "client": "CLIENT",
          "status": "STATUS",
          "rx": "RX",
          "tx": "TX",
          "temp": "T (°C)",
          "model": "MODEL"
        },
        "no_data": "No data",
        "results_for": "results for"
      },
      "layout": {
        "realtime": "Real time"
      },
      "onus_page": {
        "title": "ONT / ONU",
        "subtitle": "Real-time optical device monitoring",
        "total_onts": "TOTAL ONTS",
        "connected": "CONNECTED",
        "disconnected": "DISCONNECTED",
        "warnings": "WARNINGS",
        "search": "Search client, serial, PON..."
      },
      "alerts_page": {
        "title": "Alerts Center",
        "active": "Active",
        "critical": "Critical",
        "details": "Details",
        "resolve": "Resolve"
      },
      "history_page": {
        "title": "Attenuation Charts",
        "subtitle": "Optical performance history per ONU — RX, TX, and Temperature Signal",
        "search": "Search and Select ONU / Client",
        "avg_rx": "AVG RX",
        "min_rx": "MIN RX"
      },
      "assistant": {
        "welcome": "Hello. I'm VIGÍA. I can help you interpret OLTs, ONUs, and network alerts.",
        "role": "Operations Assistant",
        "placeholder": "Ask me anything..."
      }
    }
  },
  pt: {
    translation: {
      "sidebar": {
        "dashboard": "Painel de Controle",
        "topology": "Mapa da Rede",
        "olt": "OLT",
        "onu": "ONT / ONU",
        "alerts": "Alertas",
        "history": "Histórico",
        "clients": "Clientes",
        "plans": "Planos",
        "mikrotik_nodes": "Nós MikroTik",
        "billing": "Faturamento / Pagamentos",
        "tickets": "Chamados",
        "events": "Auditoria",
        "users": "Usuários",
        "settings": "Configurações",
        "monitoring": "MONITORAMENTO",
        "administration": "ADMINISTRAÇÃO",
        "logout": "Sair"
      },
      "settings": {
        "title": "Configurações do Sistema",
        "subtitle": "Gerencie os parâmetros técnicos, notificações e a conexão MikroTik.",
        "save_button": "Salvar Alterações",
        "general": "Geral",
        "appearance": "Aparência",
        "security": "Segurança",
        "mikrotik": "MikroTik",
        "company_id": "Identidade da Empresa",
        "region_loc": "Região e Localização"
      }
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: "es", // idioma inicial por defecto (luego se puede actualizar mediante settings)
    fallbackLng: "es",
    interpolation: {
      escapeValue: false 
    }
  });

export default i18n;
