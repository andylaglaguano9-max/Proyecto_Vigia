import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box, Typography, Card, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Chip, Button,
  Select, MenuItem, FormControl, InputLabel, Dialog, DialogTitle, DialogContent, Pagination
} from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive'
import CalendarTodayIcon from '@mui/icons-material/CalendarToday'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { alertsApi } from '../api'

const severityColor: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
  CRITICAL: 'error',
  WARNING: 'warning',
  INFO: 'info',
}

const SEVERITY_ES: Record<string, string> = {
  CRITICAL: 'CRÍTICA',
  WARNING: 'ADVERTENCIA',
  INFO: 'INFO'
}

const TYPE_ES: Record<string, string> = {
  ONU_OFFLINE: 'ONU DESCONECTADA',
  OLT_OFFLINE: 'OLT DESCONECTADA',
  HIGH_CPU: 'CPU ALTO',
  HIGH_MEMORY: 'MEMORIA ALTA',
  PORT_DOWN: 'PUERTO CAÍDO',
  RX_CRITICAL: 'SEÑAL CRÍTICA'
}

export function AlertsPage() {
  const { t } = useTranslation()
  const [filterResolved, setFilterResolved] = useState<string>('false')
  const [selectedAlert, setSelectedAlert] = useState<any>(null)
  const [page, setPage] = useState(1)
  const rowsPerPage = 15
  const qc = useQueryClient()

  const { data: alerts = [] } = useQuery({
    queryKey: ['alerts', filterResolved],
    queryFn: () =>
      alertsApi.list({
        resolved: filterResolved === '' ? undefined : filterResolved === 'true',
        limit: 200,
      }),
  })

  const { data: summary } = useQuery({
    queryKey: ['alerts', 'summary'],
    queryFn: alertsApi.summary,
  })

  const resolveMut = useMutation({
    mutationFn: alertsApi.resolve,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alerts'] })
    },
  })

  return (
    <Box>
      <Box mb={4} display="flex" alignItems="center" justifyContent="space-between">
        <Box display="flex" alignItems="center" gap={2}>
          <Box sx={{ width: 56, height: 56, borderRadius: 3, bgcolor: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            <NotificationsActiveIcon sx={{ fontSize: 32 }} />
          </Box>
          <Box>
            <Typography variant="h3" fontWeight={800} sx={{ letterSpacing: '-0.5px' }}>{t('alerts_page.title')}</Typography>
            {summary && (
              <Box display="flex" gap={1.5} mt={0.5}>
                <Chip label={`${summary.total_active} ${t('alerts_page.active')}`} sx={{ bgcolor: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', fontWeight: 700, border: '1px solid rgba(245, 158, 11, 0.3)', height: 24, fontSize: '0.75rem' }} />
                <Chip label={`${summary.critical} ${t('alerts_page.critical')}`} sx={{ bgcolor: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', fontWeight: 700, border: '1px solid rgba(239, 68, 68, 0.3)', height: 24, fontSize: '0.75rem' }} />
              </Box>
            )}
          </Box>
        </Box>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <Select
            value={filterResolved}
            displayEmpty
            onChange={(e) => { setFilterResolved(e.target.value); setPage(1); }}
            sx={{ 
              borderRadius: 2, 
              bgcolor: 'action.hover', 
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
              '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' }
            }}
          >
            <MenuItem value="false">Solo Activas</MenuItem>
            <MenuItem value="true">Solo Resueltas</MenuItem>
            <MenuItem value="">Todas las Alertas</MenuItem>
          </Select>
        </FormControl>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {(() => {
          if (alerts.length === 0) {
            return (
              <Card sx={{ p: 6, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 4, border: '1px dashed divider' }}>
                <CheckCircleIcon sx={{ fontSize: 64, color: '#10B981', mb: 2, opacity: 0.8 }} />
                <Typography variant="h6" color="text.secondary" fontWeight={600}>
                  {filterResolved === 'false' ? '¡Todo en orden! No hay alertas activas.' : 'No se encontraron alertas.'}
                </Typography>
              </Card>
            );
          }

                const paginatedAlerts = alerts.slice((page - 1) * rowsPerPage, page * rowsPerPage);
                const rows: any[] = [];
                let lastDate = '';

                paginatedAlerts.forEach((alert: any) => {
                  const alertDate = new Date(alert.created_at).toLocaleDateString('es-ES', { 
                    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' 
                  });
                  
                  if (alertDate !== lastDate) {
                    rows.push(
                      <Box key={`date-${alertDate}`} sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 3, mb: 1 }}>
                        <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(99, 102, 241, 0.1)', color: '#818cf8', display: 'flex' }}>
                          <CalendarTodayIcon sx={{ fontSize: 18 }} />
                        </Box>
                        <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#c7d2fe', textTransform: 'capitalize', letterSpacing: 0.5 }}>
                          {alertDate}
                        </Typography>
                        <Box sx={{ flex: 1, height: '1px', bgcolor: 'divider' }} />
                      </Box>
                    );
                    lastDate = alertDate;
                  }

                  // Estilos por severidad
                  let sevColor = '#9ca3af';
                  let sevBg = 'rgba(156, 163, 175, 0.1)';
                  let sevBorder = 'rgba(156, 163, 175, 0.3)';
                  
                  if (alert.severity === 'CRITICAL') {
                    sevColor = '#ef4444'; sevBg = 'rgba(239, 68, 68, 0.1)'; sevBorder = 'rgba(239, 68, 68, 0.3)';
                  } else if (alert.severity === 'WARNING') {
                    sevColor = '#f59e0b'; sevBg = 'rgba(245, 158, 11, 0.1)'; sevBorder = 'rgba(245, 158, 11, 0.3)';
                  } else if (alert.severity === 'INFO') {
                    sevColor = '#3b82f6'; sevBg = 'rgba(59, 130, 246, 0.1)'; sevBorder = 'rgba(59, 130, 246, 0.3)';
                  }

                  rows.push(
                    <Card key={alert.id} sx={{ 
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      p: 2.5, borderRadius: 3, 
                      bgcolor: alert.resolved ? 'action.hover' : 'background.paper',
                      backdropFilter: 'blur(10px)',
                      border: `1px solid ${alert.resolved ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.08)'}`,
                      opacity: alert.resolved ? 0.6 : 1,
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        transform: 'translateY(-2px)',
                        boxShadow: `0 8px 24px ${sevBg}`,
                        borderColor: sevBorder
                      }
                    }}>
                      {/* Left: Sev + Info */}
                      <Box display="flex" alignItems="center" gap={3} flex={1}>
                        <Box display="flex" flexDirection="column" alignItems="center" justifyContent="center" sx={{ minWidth: 80 }}>
                          <Typography variant="h5" fontWeight={800} color="text.primary">
                            {new Date(alert.created_at).toLocaleString('es', { hour: '2-digit', minute: '2-digit' })}
                          </Typography>
                          <Chip
                            label={SEVERITY_ES[alert.severity] || alert.severity}
                            size="small"
                            sx={{ mt: 1, fontWeight: 800, fontSize: '0.65rem', height: 22, color: sevColor, bgcolor: sevBg, border: `1px solid ${sevBorder}`, borderRadius: 1.5 }}
                          />
                        </Box>

                        <Box sx={{ width: '1px', height: 40, bgcolor: 'divider' }} />

                        <Box flex={1}>
                          <Box display="flex" alignItems="center" gap={1.5} mb={0.5}>
                            <Typography variant="caption" fontFamily="monospace" fontWeight={700} sx={{ color: sevColor, bgcolor: sevBg, px: 1, py: 0.25, borderRadius: 1 }}>
                              {TYPE_ES[alert.type] || alert.type}
                            </Typography>
                            <Box display="flex" gap={1}>
                              {alert.olt_id && (
                                <Chip label={`OLT-${alert.olt_id}`} size="small" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, bgcolor: 'divider' }} />
                              )}
                              {alert.onu_id && (
                                <Chip label={`ONU-${alert.onu_id}`} size="small" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, bgcolor: 'divider' }} />
                              )}
                            </Box>
                          </Box>
                          <Typography variant="body1" fontWeight={500} color="text.primary" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {alert.message}
                          </Typography>
                        </Box>
                      </Box>

                      {/* Right: Actions */}
                      <Box display="flex" flexDirection="column" gap={1} ml={3}>
                        <Button
                          variant="outlined"
                          onClick={() => setSelectedAlert(alert)}
                          sx={{ minWidth: 100, fontSize: '0.75rem', py: 0.5, borderRadius: 2, borderColor: 'rgba(59, 130, 246, 0.4)', color: '#60a5fa', '&:hover': { bgcolor: 'rgba(59, 130, 246, 0.1)', borderColor: '#3b82f6' } }}
                        >
                          Detalles
                        </Button>
                        {!alert.resolved && (
                          <Button
                            variant="contained"
                            onClick={() => resolveMut.mutate(alert.id)}
                            disabled={resolveMut.isPending}
                            sx={{ minWidth: 100, fontSize: '0.75rem', py: 0.5, borderRadius: 2, bgcolor: '#10b981', color: '#fff', '&:hover': { bgcolor: '#059669' }, boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)' }}
                          >
                            Resolver
                          </Button>
                        )}
                      </Box>
                    </Card>
                  );
                });

                return rows;
              })()}
      </Box>

      {alerts.length > rowsPerPage && (
        <Box display="flex" justifyContent="center" mt={4} mb={2}>
          <Pagination 
            count={Math.ceil(alerts.length / rowsPerPage)} 
            page={page} 
            onChange={(_, value) => setPage(value)} 
            color="primary" 
            size="large"
            sx={{
              '& .MuiPaginationItem-root': { color: 'text.secondary', fontWeight: 600 },
              '& .Mui-selected': { bgcolor: 'primary.main', color: '#fff' }
            }}
          />
        </Box>
      )}

      {/* Modal Detalles de Alerta */}
      <Dialog open={!!selectedAlert} onClose={() => setSelectedAlert(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { bgcolor: 'background.paper', backgroundImage: 'none' } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: '#F59E0B' }}>
          Detalles de la Alerta
        </DialogTitle>
        <DialogContent>
          {selectedAlert && (
            <Box display="flex" flexDirection="column" gap={2} mt={1}>
              <Box>
                <Typography variant="caption" color="text.secondary">Severidad</Typography>
                <Typography variant="body2" fontWeight={600} color={severityColor[selectedAlert.severity] + '.main'}>{selectedAlert.severity}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Fecha y Hora</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {new Date(selectedAlert.created_at).toLocaleString('es')}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Tipo de Alerta</Typography>
                <Typography variant="body2" fontWeight={600} fontFamily="monospace">{selectedAlert.type}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Mensaje Completo</Typography>
                <Paper sx={{ p: 2, mt: 0.5, bgcolor: 'rgba(245, 158, 11, 0.1)', color: '#FCD34D', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {selectedAlert.message}
                  </Typography>
                </Paper>
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  )
}
