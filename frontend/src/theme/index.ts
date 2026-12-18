/**
 * Tema MUI personalizado — Modo oscuro profesional.
 * Paleta inspirada en herramientas de red profesionales (Grafana, Zabbix).
 */
import { createTheme } from '@mui/material/styles';

const baseTypography = {
  fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
  h1: { fontWeight: 700, fontSize: '1.875rem' },
  h2: { fontWeight: 600, fontSize: '1.5rem' },
  h3: { fontWeight: 600, fontSize: '1.25rem' },
  h4: { fontWeight: 600, fontSize: '1.125rem' },
  h5: { fontWeight: 500, fontSize: '1rem' },
  h6: { fontWeight: 500, fontSize: '0.875rem' },
  body1: { fontSize: '0.875rem' },
  body2: { fontSize: '0.8125rem' },
  caption: { fontSize: '0.75rem', color: '#94A3B8' },
  overline: {
    fontFamily: '"JetBrains Mono", "Fira Code", monospace',
    fontSize: '0.75rem',
    letterSpacing: '0.05em',
  },
};

const baseShape = { borderRadius: 8 };

export const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#3B82F6', light: '#60A5FA', dark: '#1D4ED8' },
    secondary: { main: '#10B981', light: '#34D399', dark: '#059669' },
    error: { main: '#EF4444' },
    warning: { main: '#F59E0B' },
    success: { main: '#10B981' },
    info: { main: '#6366F1' },
    background: { default: '#080C14', paper: '#111726' },
    text: { primary: '#E2E8F0', secondary: '#94A3B8' },
    divider: '#1E293B',
  },
  typography: baseTypography,
  shape: baseShape,
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarColor: '#2D3748 #0F1117',
          '&::-webkit-scrollbar': { width: '6px' },
          '&::-webkit-scrollbar-track': { background: '#0F1117' },
          '&::-webkit-scrollbar-thumb': { background: '#2D3748', borderRadius: '3px' },
        },
      },
    },
    MuiCard: { styleOverrides: { root: { backgroundImage: 'none', border: '1px solid #2D3748', '&:hover': { borderColor: '#3B82F6', transition: 'border-color 0.2s ease' } } } },
    MuiTableCell: { styleOverrides: { head: { backgroundColor: '#0F1117', color: '#94A3B8', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' } } },
    MuiDrawer: { styleOverrides: { paper: { backgroundColor: '#1A1D2E', borderRight: '1px solid #2D3748' } } },
    MuiAppBar: { styleOverrides: { root: { backgroundColor: '#1A1D2E', borderBottom: '1px solid #2D3748', backgroundImage: 'none', boxShadow: 'none' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500, fontSize: '0.75rem' } } },
    MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500 } } },
  },
});

export const lightTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#3B82F6', light: '#60A5FA', dark: '#1D4ED8' },
    secondary: { main: '#10B981', light: '#34D399', dark: '#059669' },
    error: { main: '#EF4444' },
    warning: { main: '#F59E0B' },
    success: { main: '#10B981' },
    info: { main: '#6366F1' },
    background: { default: '#F8FAFC', paper: '#FFFFFF' },
    text: { primary: '#0F172A', secondary: '#64748B' },
    divider: '#E2E8F0',
  },
  typography: baseTypography,
  shape: baseShape,
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarColor: '#CBD5E1 #F1F5F9',
          '&::-webkit-scrollbar': { width: '6px' },
          '&::-webkit-scrollbar-track': { background: '#F1F5F9' },
          '&::-webkit-scrollbar-thumb': { background: '#CBD5E1', borderRadius: '3px' },
        },
      },
    },
    MuiCard: { styleOverrides: { root: { backgroundImage: 'none', border: '1px solid #E2E8F0', '&:hover': { borderColor: '#3B82F6', transition: 'border-color 0.2s ease', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' } } } },
    MuiTableCell: { styleOverrides: { head: { backgroundColor: '#F1F5F9', color: '#64748B', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' } } },
    MuiDrawer: { styleOverrides: { paper: { backgroundColor: '#FFFFFF', borderRight: '1px solid #E2E8F0' } } },
    MuiAppBar: { styleOverrides: { root: { backgroundColor: '#FFFFFF', borderBottom: '1px solid #E2E8F0', color: '#0F172A', boxShadow: 'none' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500, fontSize: '0.75rem' } } },
    MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500 } } },
  },
});

export const readingTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#D97706', light: '#F59E0B', dark: '#B45309' },
    secondary: { main: '#059669', light: '#10B981', dark: '#047857' },
    error: { main: '#DC2626' },
    warning: { main: '#D97706' },
    success: { main: '#059669' },
    info: { main: '#4F46E5' },
    background: { default: '#FEF3C7', paper: '#FFFBEB' },
    text: { primary: '#451A03', secondary: '#78350F' },
    divider: '#FDE68A',
  },
  typography: baseTypography,
  shape: baseShape,
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarColor: '#FCD34D #FEF3C7',
          '&::-webkit-scrollbar': { width: '6px' },
          '&::-webkit-scrollbar-track': { background: '#FEF3C7' },
          '&::-webkit-scrollbar-thumb': { background: '#FCD34D', borderRadius: '3px' },
        },
      },
    },
    MuiCard: { styleOverrides: { root: { backgroundImage: 'none', border: '1px solid #FDE68A', '&:hover': { borderColor: '#D97706', transition: 'border-color 0.2s ease', boxShadow: '0 4px 6px -1px rgb(217 119 6 / 0.1)' } } } },
    MuiTableCell: { styleOverrides: { head: { backgroundColor: '#FDE68A', color: '#78350F', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' } } },
    MuiDrawer: { styleOverrides: { paper: { backgroundColor: '#FFFBEB', borderRight: '1px solid #FDE68A' } } },
    MuiAppBar: { styleOverrides: { root: { backgroundColor: '#FFFBEB', borderBottom: '1px solid #FDE68A', color: '#451A03', boxShadow: 'none' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500, fontSize: '0.75rem' } } },
    MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500 } } },
  },
});


// Colores para estados de ONU — usar en toda la app
export const statusColors = {
  ONLINE: '#10B981',
  OFFLINE: '#EF4444',
  WARNING: '#F59E0B',
  UNKNOWN: '#6B7280',
};

// Clasificación de potencia óptica RX
export type SignalQuality = 'excellent' | 'normal' | 'warning' | 'critical' | 'unknown';

export function getRxQuality(rx: number | null): SignalQuality {
  if (rx === null || rx === undefined) return 'unknown';
  if (rx >= -20) return 'excellent';
  if (rx >= -25) return 'normal';
  if (rx >= -27) return 'warning';
  return 'critical';
}

export const signalColors: Record<SignalQuality, string> = {
  excellent: '#10B981',
  normal: '#3B82F6',
  warning: '#F59E0B',
  critical: '#EF4444',
  unknown: '#6B7280',
};

export const signalLabels: Record<SignalQuality, string> = {
  excellent: 'Excelente',
  normal: 'Normal',
  warning: 'Advertencia',
  critical: 'Crítico',
  unknown: 'N/D',
};

export const signalEmojis: Record<SignalQuality, string> = {
  excellent: '🟢',
  normal: '🟢',
  warning: '🟡',
  critical: '🔴',
  unknown: '⚪',
};
