import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Box, Typography, Card, TextField, InputAdornment, CardContent, Button, Dialog, DialogTitle, DialogContent, DialogActions, Divider, Chip, Pagination, Paper } from '@mui/material'
import HistoryIcon from '@mui/icons-material/History'
import SearchIcon from '@mui/icons-material/Search'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import CalendarTodayIcon from '@mui/icons-material/CalendarToday'
import { format } from 'date-fns'
import { eventsApi } from '../api'

const parseUTCDate = (dateString?: string) => {
  if (!dateString) return new Date()
  try {
    const d = new Date(dateString.endsWith('Z') ? dateString : dateString + 'Z')
    return isNaN(d.getTime()) ? new Date() : d
  } catch (e) {
    return new Date()
  }
}

const ACTION_ES: Record<string, string> = {
  ALERT: 'ALERTA',
  UPDATE: 'ACTUALIZACIÓN',
  PAYMENT: 'PAGO',
  CREATE: 'CREACIÓN',
  DELETE: 'ELIMINACIÓN',
  LOGIN: 'INGRESO',
}

export function EventsPage() {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [selectedEvent, setSelectedEvent] = useState<any>(null)
  const limit = 30

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events', page],
    queryFn: async () => {
      return await eventsApi.list({ limit, offset: page * limit })
    },
    refetchInterval: 30000 // Refrescar cada 30 segs
  })

  const getActionColor = (action: string) => {
    switch (action) {
      case 'CREATE': return '#10B981'
      case 'UPDATE': return '#3B82F6'
      case 'DELETE': return '#EF4444'
      case 'ALERT': return '#F59E0B'
      case 'PAYMENT': return '#8B5CF6'
      case 'LOGIN': return '#06B6D4'
      default: return 'text.secondary'
    }
  }

  const filteredEvents = events.filter((ev: any) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      (ev.description || '').toLowerCase().includes(q) ||
      (ev.action || '').toLowerCase().includes(q) ||
      (ev.entity_type || '').toLowerCase().includes(q) ||
      (ev.username || '').toLowerCase().includes(q)
    )
  })

  const groupedEventsList: { label: string, events: any[] }[] = []
  let lastKey = null
  const now = new Date()
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)

  for (const ev of filteredEvents) {
    const date = parseUTCDate(ev.created_at)
    
    const isToday = date.getDate() === now.getDate() && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
    const isYesterday = date.getDate() === yesterday.getDate() && date.getMonth() === yesterday.getMonth() && date.getFullYear() === yesterday.getFullYear()
    
    let dateKey = ''
    if (isToday) {
      dateKey = 'Hoy'
    } else if (isYesterday) {
      dateKey = 'Ayer'
    } else {
      dateKey = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
      dateKey = dateKey.charAt(0).toUpperCase() + dateKey.slice(1)
    }
    
    if (lastKey !== dateKey) {
      groupedEventsList.push({ label: dateKey, events: [] })
      lastKey = dateKey
    }
    groupedEventsList[groupedEventsList.length - 1].events.push(ev)
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1200, margin: '0 auto' }}>
      <Box display="flex" alignItems="center" gap={2} mb={4}>
        <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(59, 130, 246, 0.1)', color: '#3B82F6', display: 'flex' }}>
          <HistoryIcon />
        </Box>
        <Box>
          <Typography variant="h5" fontWeight={700} color="text.primary">
            Auditoría y Logs
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Registro de actividad y eventos del sistema
          </Typography>
        </Box>
      </Box>

      <Card sx={{ mb: 2, bgcolor: 'background.paper', border: 'none' }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', gap: 2, alignItems: 'center' }}>
          <TextField 
            size="small" 
            placeholder="Buscar por usuario, acción, entidad o descripción..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            sx={{ flexGrow: 1, '& .MuiOutlinedInput-root': { bgcolor: 'background.default', '& fieldset': { border: 'none' } } }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: 'text.secondary', fontSize: 18 }} /></InputAdornment> }}
          />
        </CardContent>
      </Card>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {isLoading ? (
          <Box p={4} textAlign="center" color="text.secondary">Cargando eventos...</Box>
        ) : groupedEventsList.length === 0 ? (
          <Box p={4} textAlign="center" color="text.secondary">
            {search ? 'No se encontraron resultados para tu búsqueda' : 'No hay registros de eventos'}
          </Box>
        ) : (
          groupedEventsList.map((group, index) => (
            <React.Fragment key={group.label + index}>
              <Box display="flex" alignItems="center" gap={1.5} pl={1} mt={index > 0 ? 3 : 1} mb={1}>
                <CalendarTodayIcon sx={{ fontSize: 18, color: '#818cf8' }} />
                <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#818cf8', textTransform: 'uppercase', letterSpacing: 1 }}>
                  {group.label}
                </Typography>
              </Box>
              {group.events.map((ev: any) => {
                const color = getActionColor(ev.action);
                const actionEs = ACTION_ES[ev.action] || ev.action;
                
                return (
                  <Card 
                    key={ev.id} 
                    sx={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      p: 2, 
                      bgcolor: 'background.paper',
                      backdropFilter: 'blur(20px)',
                      border: '1px solid divider',
                      borderRadius: 3,
                      transition: 'all 0.2s',
                      '&:hover': {
                        transform: 'translateY(-2px)',
                        bgcolor: 'action.hover',
                        boxShadow: `0 8px 24px ${color}20`
                      }
                    }}
                  >
                    {/* Hora */}
                    <Box sx={{ width: 100, borderRight: '1px solid divider', mr: 3 }}>
                      <Typography variant="h6" fontWeight={800} sx={{ color: 'text.primary', fontFamily: 'monospace' }}>
                        {format(parseUTCDate(ev.created_at), 'HH:mm')}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        {format(parseUTCDate(ev.created_at), 'ss')} segs
                      </Typography>
                    </Box>

                    {/* Contenido Principal */}
                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Box display="flex" alignItems="center" gap={2}>
                        <Chip 
                          label={actionEs} 
                          size="small" 
                          sx={{ 
                            bgcolor: `${color}15`, 
                            color: color, 
                            fontWeight: 800, 
                            border: `1px solid ${color}30`,
                            borderRadius: 1
                          }} 
                        />
                        <Chip 
                          label={ev.entity_type} 
                          size="small" 
                          variant="outlined"
                          sx={{ color: 'text.secondary', borderColor: 'divider', borderRadius: 1 }}
                        />
                        {ev.entity_id && (
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontFamily: 'monospace', bgcolor: 'action.hover', px: 1, py: 0.5, borderRadius: 1 }}>
                            ID: {ev.entity_id}
                          </Typography>
                        )}
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto' }}>
                          <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#64748B' }} />
                          {ev.username || 'Sistema'}
                        </Typography>
                      </Box>
                      <Typography variant="body2" sx={{ color: 'text.primary', mt: 0.5 }}>
                        {ev.description}
                      </Typography>
                    </Box>

                    {/* Acciones */}
                    <Box sx={{ ml: 3, pl: 3, borderLeft: '1px solid divider' }}>
                      <Button 
                        variant="outlined" 
                        startIcon={<InfoOutlinedIcon />}
                        onClick={() => setSelectedEvent(ev)}
                        sx={{ 
                          color: 'text.secondary',
                          borderColor: 'divider',
                          textTransform: 'none',
                          borderRadius: 2,
                          '&:hover': {
                            bgcolor: 'divider',
                            borderColor: 'text.secondary',
                            color: '#fff'
                          }
                        }}
                      >
                        Detalles
                      </Button>
                    </Box>
                  </Card>
                )
              })}
            </React.Fragment>
          ))
        )}
      </Box>

      {/* Paginación Modificada */}
      <Box display="flex" justifyContent="center" mt={4}>
        <Pagination 
          count={events.length === limit ? page + 2 : page + 1} 
          page={page + 1} 
          onChange={(_, val) => setPage(val - 1)} 
          color="primary" 
          sx={{
            '& .MuiPaginationItem-root': {
              color: 'text.secondary',
              '&.Mui-selected': { bgcolor: 'primary.main', color: '#fff' }
            }
          }}
        />
      </Box>

      {/* Modal Detalles de Alerta */}
      <Dialog open={!!selectedEvent} onClose={() => setSelectedEvent(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { bgcolor: 'background.paper', backgroundImage: 'none' } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: '#F59E0B' }}>
          <InfoOutlinedIcon /> Detalles de la Alerta
        </DialogTitle>
        <Divider sx={{ borderColor: 'divider' }} />
        <DialogContent>
          {selectedEvent && (
            <Box display="flex" flexDirection="column" gap={2}>
              <Box>
                <Typography variant="caption" color="text.secondary">Fecha y Hora</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {format(parseUTCDate(selectedEvent.created_at), 'dd/MM/yyyy HH:mm:ss')}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Entidad Afectada</Typography>
                <Typography variant="body2" fontWeight={600}>{selectedEvent.entity_type} {selectedEvent.entity_id ? `#${selectedEvent.entity_id}` : ''}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Descripción Completa</Typography>
                <Paper sx={{ p: 2, mt: 0.5, bgcolor: 'rgba(245, 158, 11, 0.1)', color: '#FCD34D', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {selectedEvent.description}
                  </Typography>
                </Paper>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setSelectedEvent(null)} sx={{ color: 'text.secondary' }}>Cerrar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
