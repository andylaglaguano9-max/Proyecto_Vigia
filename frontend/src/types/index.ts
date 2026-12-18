/**
 * Tipos TypeScript para el ISP Network Monitor.
 * Espejo de los schemas Pydantic del backend.
 */

export type OLTStatus = 'reachable' | 'unreachable' | 'unknown';

export interface OLT {
  id: number;
  name: string;
  host: string;
  vendor: string | null;
  model: string | null;
  version: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  snmp_version: string;
  snmp_community?: string;
  snmp_port: number;
  ssh_username?: string;
  ssh_password?: string;
  oid_profile: string | null;
  poll_interval_sec: number;
  description?: string;
  response_time_ms?: number;
  temperature?: number;
  enabled: boolean;
  reachable: boolean | null;
  last_polled_at: string | null;
  created_at: string;
  updated_at: string;
}

export type ONUStatus = 'ONLINE' | 'OFFLINE' | 'WARNING' | 'UNKNOWN' | 'POWER_FAIL';

export interface ONUSummary {
  id: number;
  olt_id: number;
  pon_id: number;
  pon_port?: number | null;
  onu_number: number;
  client_name: string | null;
  db_client_id?: number | null;
  client_ip?: string | null;
  client_plan?: string | null;
  status: ONUStatus;
  rx_power: number | null;
  tx_power: number | null;
  temperature: number | null;
  voltage: number | null;
  distance?: number | null;
  model: string | null;
  serial: string | null;
  mac: string | null;
  last_update: string | null;
}

export interface ONU extends ONUSummary {
  firmware: string | null;
  voltage: number | null;
  distance: number | null;
  uptime_sec: number | null;
  wavelength: number | null;
  frequency: number | null;
  channel: string | null;
  last_seen: string | null;
}

export interface Client {
  id: number;
  name: string | null;
  identification: string | null;
  
  person_type?: string;
  document_type?: string;
  has_ruc?: boolean;
  first_name?: string | null;
  second_name?: string | null;
  paternal_last_name?: string | null;
  maternal_last_name?: string | null;
  
  birth_date?: string | null;
  gender?: string | null;
  civil_status?: string | null;
  blood_type?: string | null;
  nationality?: string | null;
  is_foreigner?: boolean;
  has_disability?: boolean;

  phone: string | null;
  email: string | null;
  plan: string | null;
  status: string;
  ip: string | null;
  vlan: number | null;
  pppoe_user: string | null;
  onu_id: number | null;
  mikrotik_router_id: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type AlertType =
  | 'ONU_OFFLINE'
  | 'RX_LOW'
  | 'RX_CRITICAL'
  | 'TEMP_HIGH'
  | 'SNMP_ERROR'
  | 'OLT_UNREACHABLE';

export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface Alert {
  id: number;
  onu_id: number | null;
  olt_id: number | null;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  resolved: boolean;
  created_at: string;
  resolved_at: string | null;
}

export interface AlertSummary {
  total_active: number;
  critical: number;
  warnings: number;
}

export interface OpticalReading {
  id: number;
  onu_id: number;
  rx: number | null;
  tx: number | null;
  temperature: number | null;
  voltage: number | null;
  status: ONUStatus | null;
  timestamp: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  timestamp: string;
  database: string;
  version: string;
}

export interface DashboardStats {
  total_olts: number;
  total_onus: number;
  online_onus: number;
  offline_onus: number;
  unknown_onus: number;
  active_alerts: number;
  critical_rx: number;
}

export interface Plan {
  id: number;
  name: string;
  download_speed: number;
  upload_speed: number;
  price: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  username: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  role: string;
  is_active: boolean;
  created_at: string;
  last_login: string | null;
}

export interface EventLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  username: string | null;
  description: string;
  created_at: string;
}

export interface SystemResources {
  cpu_percent: number;
  ram_percent: number;
  ram_used_gb: number;
  ram_total_gb: number;
}

export interface MikroTikRouter {
  id: number;
  name: string;
  host: string;
  username: string;
  password?: string;
  normal_profile: string;
  suspended_profile: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface TicketComment {
  id: number;
  ticket_id: number;
  user_id: number | null;
  comment: string;
  created_at: string;
}

export interface Ticket {
  id: number;
  title: string;
  description: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  client_id: number | null;
  assigned_to: number | null;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  comments: TicketComment[];
}
