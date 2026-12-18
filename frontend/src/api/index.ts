/// <reference types="vite/client" />
/**
 * Cliente API tipado para el backend ISP Network Monitor.
 * Usa axios con interceptores para manejo de errores y autenticación.
 */
import axios from 'axios';
import type {
  OLT,
  ONUSummary,
  ONU,
  Client,
  Alert,
  AlertSummary,
  OpticalReading,
  HealthResponse,
  User,
  Plan,
  EventLog,
  SystemResources,
  MikroTikRouter,
  Ticket,
  TicketComment
} from '../types';

const BASE_URL = import.meta.env.PROD && import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api`
  : '/api';

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor: añadir token JWT si existe
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor para manejar 401 Unauthorized
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ─── APIs ────────────────────────────────────────────────────────

export const authApi = {
  login: async (formData: FormData): Promise<{ access_token: string; token_type: string }> => {
    const { data } = await apiClient.post('/auth/token', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
};

// ─── Health ──────────────────────────────────────────────────
export const healthApi = {
  check: () => apiClient.get<HealthResponse>('/health').then((r) => r.data),
  resources: () => apiClient.get<SystemResources>('/resources').then((r) => r.data),
};

// ─── OLTs ─────────────────────────────────────────────────────
export const oltsApi = {
  list: () => apiClient.get<OLT[]>('/olts/').then((r) => r.data),
  get: (id: number) => apiClient.get<OLT>(`/olts/${id}`).then((r) => r.data),
  create: (data: Partial<OLT>) =>
    apiClient.post<OLT>('/olts/', data).then((r) => r.data),
  update: (id: number, data: Partial<OLT>) =>
    apiClient.patch<OLT>(`/olts/${id}`, data).then((r) => r.data),
  poll: (id: number) =>
    apiClient.post(`/olts/${id}/poll`).then((r) => r.data),
  testSnmp: (id: number) =>
    apiClient.post(`/olts/${id}/snmp/test`).then((r) => r.data),
  diagnose: (id: number) =>
    apiClient.post<{output: string, success: boolean}>(`/olts/${id}/snmp/diagnose`).then((r) => r.data),
  delete: (id: number) => apiClient.delete(`/olts/${id}`),
};

// ─── ONUs ─────────────────────────────────────────────────────
export const onusApi = {
  list: (params?: { olt_id?: number; status?: string; limit?: number; offset?: number }) =>
    apiClient.get<ONUSummary[]>('/onus/', { params }).then((r) => r.data),
  get: (id: number) => apiClient.get<ONU>(`/onus/${id}`).then((r) => r.data),
  search: (q: string) =>
    apiClient.get<ONUSummary[]>('/onus/search', { params: { q } }).then((r) => r.data),
  history: (id: number, limit = 100) =>
    apiClient
      .get<OpticalReading[]>(`/onus/${id}/history`, { params: { limit } })
      .then((r) => r.data),
  reboot: (id: number) =>
    apiClient.post<{message: string, success: boolean}>(`/onus/${id}/reboot`).then((r) => r.data),
};

// ─── Clients ──────────────────────────────────────────────────
export const clientsApi = {
  list: async (params?: { offset?: number; limit?: number }) => {
    const { data } = await apiClient.get<Client[]>('/clients/', { params });
    return data;
  },
  search: async (q: string) => {
    const { data } = await apiClient.get<Client[]>('/clients/search', { params: { q } });
    return data;
  },
  getById: async (id: number) => {
    const { data } = await apiClient.get<Client>(`/clients/${id}`);
    return data;
  },
  create: async (client: Partial<Client>) => {
    const { data } = await apiClient.post<Client>('/clients/', client);
    return data;
  },
  update: async (id: number, client: Partial<Client>) => {
    const { data } = await apiClient.put<Client>(`/clients/${id}`, client);
    return data;
  },
  delete: async (id: number) => {
    await apiClient.delete(`/clients/${id}`);
  },
  syncFromOlts: async () => {
    const { data } = await apiClient.post<{status: string, synced_clients: number}>('/clients/sync-from-olts');
    return data;
  },
};

// ─── Alerts ───────────────────────────────────────────────────
export const alertsApi = {
  list: (params?: { resolved?: boolean; severity?: string; limit?: number }) =>
    apiClient.get<Alert[]>('/alerts/', { params }).then((r) => r.data),
  summary: () => apiClient.get<AlertSummary>('/alerts/summary').then((r) => r.data),
  resolve: (id: number) =>
    apiClient.post(`/alerts/${id}/resolve`).then((r) => r.data),
};

// ─── Users ────────────────────────────────────────────────────
export const usersApi = {
  list: () => apiClient.get<User[]>('/users/').then((r) => r.data),
  create: (data: Partial<User>) => apiClient.post<User>('/users/', data).then((r) => r.data),
  update: (id: number, data: Partial<User>) => apiClient.put<User>(`/users/${id}`, data).then((r) => r.data),
  delete: (id: number) => apiClient.delete(`/users/${id}`),
  getMe: () => apiClient.get<User>('/users/me').then((r) => r.data),
  updateMe: (data: Partial<User>) => apiClient.put<User>('/users/me', data).then((r) => r.data),
};

// ─── Plans ────────────────────────────────────────────────────
export const plansApi = {
  list: () => apiClient.get<Plan[]>('/plans/').then((r) => r.data),
  create: (data: Partial<Plan>) => apiClient.post<Plan>('/plans/', data).then((r) => r.data),
  update: (id: number, data: Partial<Plan>) =>
    apiClient.put<Plan>(`/plans/${id}`, data).then((r) => r.data),
  delete: (id: number) => apiClient.delete(`/plans/${id}`).then((r) => r.data),
  syncFromClients: () => apiClient.post<{message: string, added: number}>('/plans/sync-from-clients').then(r => r.data),
};

// ─── Events (History) ─────────────────────────────────────────
export const eventsApi = {
  list: (params?: { limit?: number; offset?: number }) => 
    apiClient.get<EventLog[]>('/events/', { params }).then((r) => r.data),
};

// ─── MikroTik ─────────────────────────────────────────────────
export const mikrotikApi = {
  testConnection: (data: any) => apiClient.post('/mikrotik/test', data).then((r) => r.data),
  sync: () => apiClient.post('/mikrotik/sync').then((r) => r.data),
};

// ─── Settings ─────────────────────────────────────────────────
export const settingsApi = {
  get: () => apiClient.get<Record<string, string>>('/settings/').then((r) => r.data),
  update: (data: Record<string, string>) => apiClient.put<Record<string, string>>('/settings/', data).then((r) => r.data),
};

// ─── Puertos PON y avisos ─────────────────────────────────────
export interface PortONU { id: number; client_name: string | null; status: string; rx_power: number | null }
export interface PonPort { id: number; port: string; zona: string; olt: string; caido: boolean; simulado: boolean; corte: string | null; detectada_seg: number | null; onus: PortONU[] }
export interface Notice { id: number; canal: string; pon_id: number | null; texto: string; estado: string; created_at: string }
export const portsApi = {
  list: () => apiClient.get<PonPort[]>('/ports/').then((r) => r.data),
  cut: (id: number, cortada: boolean) => apiClient.post(`/simulador/puertos/${id}`, null, { params: { cortada } }).then((r) => r.data),
  notices: () => apiClient.get<Notice[]>('/notifications/', { params: { limit: 5 } }).then((r) => r.data),
};

// ─── Network ──────────────────────────────────────────────────
export const networkApi = {
  topology: () => apiClient.get('/network/topology').then((r) => r.data),
};

// ─── MikroTik Routers (Nodos) ─────────────────────────────────
export const mikrotikRoutersApi = {
  list: () => apiClient.get<MikroTikRouter[]>('/mikrotik-routers/').then(r => r.data),
  get: (id: number) => apiClient.get<MikroTikRouter>(`/mikrotik-routers/${id}`).then(r => r.data),
  create: (data: Partial<MikroTikRouter>) => apiClient.post<MikroTikRouter>('/mikrotik-routers/', data).then(r => r.data),
  update: (id: number, data: Partial<MikroTikRouter>) => apiClient.put<MikroTikRouter>(`/mikrotik-routers/${id}`, data).then(r => r.data),
  delete: (id: number) => apiClient.delete(`/mikrotik-routers/${id}`).then(r => r.data),
  getClients: (id: number) => apiClient.get<any[]>(`/mikrotik-routers/${id}/clients`).then(r => r.data),
  toggleClientStatus: (id: number, username: string, action: 'suspend' | 'activate') => 
    apiClient.post<{success: boolean, message: string}>(`/mikrotik-routers/${id}/clients/${username}/toggle-status`, { action }).then(r => r.data),
};

// ─── Tickets (Mesa de Ayuda) ──────────────────────────────────
export const ticketsApi = {
  list: () => apiClient.get<Ticket[]>('/tickets/').then(r => r.data),
  get: (id: number) => apiClient.get<Ticket>(`/tickets/${id}`).then(r => r.data),
  create: (data: Partial<Ticket>) => apiClient.post<Ticket>('/tickets/', data).then(r => r.data),
  update: (id: number, data: Partial<Ticket>) => apiClient.put<Ticket>(`/tickets/${id}`, data).then(r => r.data),
  delete: (id: number) => apiClient.delete(`/tickets/${id}`).then(r => r.data),
  addComment: (id: number, comment: string) => apiClient.post<TicketComment>(`/tickets/${id}/comments`, { comment }).then(r => r.data),
};
