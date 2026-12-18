import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Box, Typography, Card, CardContent,
  Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Paper, Chip, TextField, InputAdornment,
  Button, Grid, Select, MenuItem, FormControl, Dialog, DialogTitle, DialogContent, DialogActions, Tabs, Tab,
  IconButton, Tooltip
} from '@mui/material'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend } from 'recharts'
import SearchIcon from '@mui/icons-material/Search'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CancelIcon from '@mui/icons-material/Cancel'
import WarningIcon from '@mui/icons-material/Warning'
import RouterIcon from '@mui/icons-material/Router'
import DownloadIcon from '@mui/icons-material/Download'
import SyncIcon from '@mui/icons-material/Sync'
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew'
import BlockIcon from '@mui/icons-material/Block'
import VisibilityIcon from '@mui/icons-material/Visibility'
import { useState } from 'react'
import { onusApi, oltsApi } from '../api'
import { getRxQuality, signalColors, statusColors } from '../theme'
import type { ONUSummary } from '../types'
import { toast } from 'react-toastify'

function StatusChip({ status }: { status: string }) {
  const isOnline = status === 'ONLINE'
  const isWarning = status === 'WARNING'
  const isOffline = status === 'OFFLINE'
  
  let color = statusColors.UNKNOWN
  let label = 'DESCONOCIDO'
  let icon = <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: color, display: 'inline-block', marginRight: 4 }} />

  if (isOnline) { color = statusColors.ONLINE; label = 'CONECTADA' }
  else if (isOffline) { color = statusColors.OFFLINE; label = 'CAÍDA' }
  else if (isWarning) { color = statusColors.WARNING; label = 'ADVERTENCIA' }

  return (
    <Chip
      label={label}
      size="small"
      icon={icon as any}
      sx={{
        bgcolor: `${color}15`, color, borderColor: `${color}30`,
        border: '1px solid', fontWeight: 700, fontSize: '0.65rem', height: 24, px: 0.5,
        '& .MuiChip-icon': { ml: 0.5 }
      }}
    />
  )
}

function StatCard({ title, value, icon, iconColor, bg }: { title: string, value: number, icon: any, iconColor: string, bg: string }) {
  return (
    <Card sx={{ bgcolor: bg, border: 'none', boxShadow: 'none' }}>
      <CardContent sx={{ p: '16px !important', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="overline" color="text.secondary" sx={{ fontSize: '0.65rem', mb: 0.5, display: 'block' }}>
            {title}
          </Typography>
          <Typography variant="h4" fontWeight={700} color={iconColor}>
            {value}
          </Typography>
        </Box>
        <Box sx={{ color: iconColor, opacity: 0.9, display: 'flex' }}>
          {icon}
        </Box>
      </CardContent>
    </Card>
  )
}

export function ONUsPage() {
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<ONUSummary[] | null>(null)
  const [selectedOltId, setSelectedOltId] = useState<number | 'todas'>('todas')
  const [selectedStatus, setSelectedStatus] = useState<string>('todos')
  
  // Reboot state
  const [rebootDialogOpen, setRebootDialogOpen] = useState(false)
  const [onuToReboot, setOnuToReboot] = useState<ONUSummary | null>(null)
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [selectedOnuId, setSelectedOnuId] = useState<number | null>(null)
  const [modalTab, setModalTab] = useState(0)
  
  const { data: oltsList = [] } = useQuery({
    queryKey: ['olts_list'],
    queryFn: oltsApi.list
  })

  const { data: onus = [], refetch, isRefetching } = useQuery({
    queryKey: ['onus', selectedOltId, selectedStatus],
    queryFn: () => {
      const params: any = { limit: 1000 }
      if (selectedOltId !== 'todas') params.olt_id = selectedOltId
      if (selectedStatus !== 'todos') params.status = selectedStatus
      return onusApi.list(params)
    },
  })

  const { data: selectedOnu, isLoading: isLoadingOnu } = useQuery({
    queryKey: ['onu', selectedOnuId],
    queryFn: () => onusApi.get(selectedOnuId!),
    enabled: !!selectedOnuId
  })

  const { data: history = [], isLoading: isLoadingHistory } = useQuery({
    queryKey: ['onu_history', selectedOnuId],
    queryFn: () => onusApi.history(selectedOnuId!),
    enabled: !!selectedOnuId && modalTab === 1
  })

  const handleOpenView = (id: number) => {
    setSelectedOnuId(id)
    setModalTab(0)
    setViewModalOpen(true)
  }

  const handleUnsupported = (action: string) => {
    toast.info(`Las ONUs se sincronizan automáticamente. Modifique el cliente asociado para ${action}.`, { autoClose: 4000 })
  }

  const handleSearch = async (q: string) => {
    setSearch(q)
    if (q.length < 2) { setSearchResults(null); return }
    const results = await onusApi.search(q)
    setSearchResults(results)
  }

  const rebootMutation = useMutation({
    mutationFn: (id: number) => onusApi.reboot(id),
    onSuccess: (data) => {
      toast.success(data.message)
      setRebootDialogOpen(false)
    },
    onError: () => toast.error('Error al intentar reiniciar la ONU')
  })

  const handleRebootClick = (onu: ONUSummary) => {
    setOnuToReboot(onu)
    setRebootDialogOpen(true)
  }

  const confirmReboot = () => {
    if (onuToReboot) {
      rebootMutation.mutate(onuToReboot.id)
    }
  }

  const baseDisplay = searchResults ?? onus
  const display = [...baseDisplay].sort((a, b) => {
    const nameA = a.client_name?.toLowerCase() || ''
    const nameB = b.client_name?.toLowerCase() || ''
    return nameA.localeCompare(nameB)
  })

  const exportToCSV = () => {
    if (display.length === 0) return
    const headers = ['PON', 'ONU', 'Serial', 'Cliente', 'Modelo', 'Estado', 'RX (dBm)', 'TX (dBm)', 'Temperatura (C)', 'Voltaje (V)', 'Distancia (m)', 'IP', 'Plan']
    const csvRows = [headers.join(',')]
    
    for (const onu of display) {
      const row = [
        onu.pon_port ?? onu.pon_id,
        onu.onu_number,
        onu.serial || '',
        `"${(onu.client_name || '').replace(/"/g, '""')}"`,
        onu.model || '',
        onu.status,
        onu.rx_power !== null && onu.rx_power !== undefined ? Number(onu.rx_power).toFixed(2) : '',
        onu.tx_power !== null && onu.tx_power !== undefined ? Number(onu.tx_power).toFixed(2) : '',
        onu.temperature !== null && onu.temperature !== undefined ? Number(onu.temperature).toFixed(1) : '',
        onu.voltage !== null && onu.voltage !== undefined ? Number(onu.voltage).toFixed(2) : '',
        onu.distance !== null ? onu.distance : '',
        onu.client_ip || '',
        onu.client_plan || ''
      ]
      csvRows.push(row.join(','))
    }

    const csvData = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(csvData)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `ONUs_Export_${new Date().toISOString().slice(0,10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const onlineCount = display.filter(o => o.status === 'ONLINE').length
  const offlineCount = display.filter(o => o.status === 'OFFLINE').length
  const warningCount = display.filter(o => o.status === 'WARNING').length

  return (
    <Box>
      <Box mb={4} display="flex" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h2" fontWeight={700} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            ONT / ONU
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Monitoreo de dispositivos ópticos en tiempo real
          </Typography>
        </Box>
      </Box>

      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="TOTAL ONTS" value={display.length} icon={<RouterIcon />} iconColor="#3B82F6" bg="background.paper" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="CONECTADAS" value={onlineCount} icon={<CheckCircleIcon />} iconColor="#10B981" bg="background.paper" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="CAIDAS" value={offlineCount} icon={<CancelIcon />} iconColor="#EF4444" bg="background.paper" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="ADVERTENCIAS" value={warningCount} icon={<WarningIcon />} iconColor="#F59E0B" bg="background.paper" />
        </Grid>
      </Grid>

      <Card sx={{ mb: 2, bgcolor: 'background.paper', border: 'none' }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField 
            size="small" 
            placeholder="Buscar cliente, serial, PON..."
            value={search} onChange={(e) => handleSearch(e.target.value)}
            sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 200 }, '& .MuiOutlinedInput-root': { bgcolor: 'background.default', '& fieldset': { border: 'none' } } }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: 'text.secondary', fontSize: 18 }} /></InputAdornment> }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <Select 
              value={selectedOltId} 
              onChange={(e) => setSelectedOltId(e.target.value as any)}
              sx={{ bgcolor: 'background.default', '& fieldset': { border: 'none' }, fontSize: '0.85rem' }}
            >
              <MenuItem value="todas">Todas las OLTs</MenuItem>
              {oltsList.map(olt => (
                <MenuItem key={olt.id} value={olt.id}>{olt.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <Select 
              value={selectedStatus} 
              onChange={(e) => setSelectedStatus(e.target.value)}
              sx={{ bgcolor: 'background.default', '& fieldset': { border: 'none' }, fontSize: '0.85rem' }}
            >
              <MenuItem value="todos">Todos</MenuItem>
              <MenuItem value="ONLINE">En Línea</MenuItem>
              <MenuItem value="OFFLINE">Caídas</MenuItem>
              <MenuItem value="WARNING">Advertencia</MenuItem>
            </Select>
          </FormControl>
          <Button size="small" sx={{ color: 'text.secondary', minWidth: 'auto', px: 2 }} onClick={() => { setSearch(''); setSearchResults(null) }}>Limpiar</Button>
          
          <Button 
            size="small" 
            variant="outlined" 
            onClick={exportToCSV}
            startIcon={<DownloadIcon />}
            sx={{ borderColor: 'divider', color: 'text.primary', '&:hover': { borderColor: 'rgba(255,255,255,0.3)' } }}
          >
            Exportar CSV
          </Button>

          <Button 
            size="small" 
            variant="outlined" 
            onClick={() => refetch()} 
            disabled={isRefetching}
            startIcon={isRefetching ? undefined : <SyncIcon />}
            sx={{ borderColor: 'divider', color: 'text.primary', '&:hover': { borderColor: 'rgba(255,255,255,0.3)' } }}
          >
            {isRefetching ? 'Actualizando...' : 'Actualizar'}
          </Button>
        </CardContent>
      </Card>

      <Card sx={{ bgcolor: 'background.paper', border: 'none' }}>
        <TableContainer component={Paper} elevation={0} sx={{ bgcolor: 'transparent', maxHeight: 600, overflowX: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow sx={{ '& th': { whiteSpace: 'nowrap' } }}>
                <TableCell sx={{ bgcolor: 'background.paper' }}>PON</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>ONU</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>SERIAL</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>CLIENTE</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>MODELO</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>ESTADO</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>RX (dBm)</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>TX (dBm)</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>TEMP °C</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>VOLT (V)</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>DISTANCIA</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>IP</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>PLAN</TableCell>
                <TableCell sx={{ bgcolor: 'background.paper' }}>ACCIONES</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {display.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={14} align="center" sx={{ py: 6, borderBottom: 'none' }}>
                    <Typography variant="body2" color="text.secondary">
                      {search.length >= 2 ? 'Sin resultados' : 'Sin ONUs registradas.'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                display.map((onu) => {
                  const q = getRxQuality(onu.rx_power)
                  return (
                    <TableRow key={onu.id} hover sx={{ '& td': { borderBottom: '1px solid', borderColor: 'divider', py: 1.5 } }}>
                      <TableCell><Typography variant="caption" fontFamily="monospace">{onu.pon_port ?? onu.pon_id}</Typography></TableCell>
                      <TableCell><Typography variant="caption" fontFamily="monospace" fontWeight={600}>00{onu.onu_number}</Typography></TableCell>
                      <TableCell><Typography variant="caption" fontFamily="monospace" color="text.secondary">{onu.serial ?? '—'}</Typography></TableCell>
                      <TableCell><Typography variant="body2" fontWeight={600}>{onu.client_name ?? <span style={{ color: '#6B7280' }}>—</span>}</Typography></TableCell>
                      <TableCell><Typography variant="caption" color="text.secondary">{onu.model ?? '—'}</Typography></TableCell>
                      <TableCell><StatusChip status={onu.status} /></TableCell>
                      <TableCell>
                        <Typography variant="caption" sx={{ color: signalColors[q], fontFamily: 'monospace', fontWeight: 600 }}>
                          {onu.rx_power !== null && onu.rx_power !== undefined ? Number(onu.rx_power).toFixed(1) : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" fontFamily="monospace" color="text.secondary">
                          {onu.tx_power !== null && onu.tx_power !== undefined ? Number(onu.tx_power).toFixed(1) : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color={onu.temperature !== null && onu.temperature !== undefined && Number(onu.temperature) > 70 ? 'error.main' : 'text.secondary'}>
                          {onu.temperature !== null && onu.temperature !== undefined ? `${Number(onu.temperature).toFixed(0)} °C` : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {onu.voltage !== null && onu.voltage !== undefined ? `${Number(onu.voltage).toFixed(2)} V` : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {typeof onu.distance === 'number'
                            ? (onu.distance < 1000 
                                ? `${onu.distance} m` 
                                : `${(onu.distance / 1000).toFixed(1)} km`) 
                            : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell><Typography variant="caption" color="text.secondary" fontFamily="monospace">{onu.client_ip ?? '—'}</Typography></TableCell>
                      <TableCell><Typography variant="caption" color="text.secondary">{onu.client_plan ?? '—'}</Typography></TableCell>
                      <TableCell>
                        <Box display="flex" gap={1.5} alignItems="center">
                          <Tooltip title="Ver Detalles">
                            <IconButton 
                              size="small" 
                              onClick={() => handleOpenView(onu.id)} 
                              sx={{ 
                                color: '#60A5FA', 
                                bgcolor: 'rgba(96, 165, 250, 0.1)', 
                                border: '1px solid rgba(96, 165, 250, 0.2)',
                                borderRadius: 1.5,
                                '&:hover': { bgcolor: 'rgba(96, 165, 250, 0.2)', borderColor: 'rgba(96, 165, 250, 0.4)' },
                                p: 0.7 
                              }}
                            >
                              <VisibilityIcon sx={{ fontSize: '1rem' }} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Inactivar ONU">
                            <IconButton 
                              size="small" 
                              onClick={() => handleUnsupported('inactivar la ONU')} 
                              sx={{ 
                                color: '#F59E0B', 
                                bgcolor: 'rgba(245, 158, 11, 0.1)',
                                border: '1px solid rgba(245, 158, 11, 0.2)',
                                borderRadius: 1.5,
                                '&:hover': { bgcolor: 'rgba(245, 158, 11, 0.2)', borderColor: 'rgba(245, 158, 11, 0.4)' },
                                p: 0.7 
                              }}
                            >
                              <BlockIcon sx={{ fontSize: '1rem' }} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Reiniciar ONU (Reboot)">
                            <IconButton 
                              size="small" 
                              onClick={() => handleRebootClick(onu)} 
                              sx={{ 
                                color: '#EF4444', 
                                bgcolor: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.2)',
                                borderRadius: 1.5,
                                '&:hover': { bgcolor: 'rgba(239, 68, 68, 0.2)', borderColor: 'rgba(239, 68, 68, 0.4)' },
                                p: 0.7 
                              }}
                            >
                              <PowerSettingsNewIcon sx={{ fontSize: '1rem' }} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={viewModalOpen} onClose={() => setViewModalOpen(false)} maxWidth="md" fullWidth PaperProps={{ sx: { bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider' } }}>
        <DialogTitle sx={{ fontWeight: 800, color: 'text.primary', borderBottom: '1px solid divider' }}>
          Detalles de la ONU {selectedOnu?.onu_number ? `(00${selectedOnu.onu_number})` : ''}
          <Tabs value={modalTab} onChange={(_e, v) => setModalTab(v)} sx={{ minHeight: 36, mt: 1, '& .MuiTab-root': { minHeight: 36, py: 0 } }}>
            <Tab label="Información General" />
            <Tab label="Historial / Gráficas" />
          </Tabs>
        </DialogTitle>
        <DialogContent sx={{ mt: 2, minHeight: 400 }}>
          {modalTab === 0 && (
            isLoadingOnu ? (
              <Box display="flex" justifyContent="center" alignItems="center" minHeight={200}>
                <Typography color="text.secondary">Cargando información avanzada de la ONU...</Typography>
              </Box>
            ) : selectedOnu ? (
              <Box display="flex" flexDirection="column" gap={3}>
                {/* Cliente y Estado Principal */}
                <Box 
                  display="flex" 
                  alignItems="center" 
                  gap={2} 
                  p={2.5} 
                  sx={{ 
                    bgcolor: 'rgba(59, 130, 246, 0.05)', 
                    borderRadius: 3, 
                    border: '1px solid rgba(59, 130, 246, 0.15)',
                    boxShadow: 'inset 0 0 20px rgba(59, 130, 246, 0.02)'
                  }}
                >
                  <Box flexGrow={1}>
                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1.2, fontWeight: 600 }}>
                      Cliente Asociado
                    </Typography>
                    <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5, color: 'text.primary' }}>
                      {selectedOnu.client_name || 'Sin Asignar'}
                    </Typography>
                  </Box>
                  <Box textAlign="right">
                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1.2, display: 'block', mb: 0.5, fontWeight: 600 }}>
                      Estado
                    </Typography>
                    <StatusChip status={selectedOnu.status} />
                  </Box>
                </Box>

                {/* Grid de Tarjetas */}
                <Grid container spacing={2}>
                  {/* Tarjeta Identificación */}
                  <Grid item xs={12} sm={6}>
                    <Card sx={{ bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 3, boxShadow: 'none', height: '100%' }}>
                      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                        <Typography variant="subtitle2" color="primary.light" mb={2.5} display="flex" alignItems="center" gap={1} fontWeight={700}>
                          IDENTIFICACIÓN DEL EQUIPO
                        </Typography>
                        <Box display="flex" flexDirection="column" gap={1.8}>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Serial</Typography>
                            <Typography variant="body2" fontWeight={700} fontFamily="monospace" sx={{ bgcolor: 'divider', px: 1, py: 0.5, borderRadius: 1 }}>{selectedOnu.serial || '—'}</Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Modelo</Typography>
                            <Typography variant="body2" fontWeight={600}>{selectedOnu.model || '—'}</Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Firmware</Typography>
                            <Typography variant="body2" fontWeight={600} color="text.primary">{selectedOnu.firmware || '—'}</Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">IP Cliente</Typography>
                            <Typography variant="body2" fontWeight={600} fontFamily="monospace">{selectedOnu.client_ip || '—'}</Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Distancia</Typography>
                            <Typography variant="body2" fontWeight={600} color="info.light">
                              {selectedOnu.distance ? (selectedOnu.distance < 1000 ? `${selectedOnu.distance} m` : `${(selectedOnu.distance / 1000).toFixed(1)} km`) : '—'}
                            </Typography>
                          </Box>
                        </Box>
                      </CardContent>
                    </Card>
                  </Grid>

                  {/* Tarjeta Parámetros Ópticos y Eléctricos */}
                  <Grid item xs={12} sm={6}>
                    <Card sx={{ bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 3, boxShadow: 'none', height: '100%' }}>
                      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                        <Typography variant="subtitle2" color="primary.light" mb={2.5} display="flex" alignItems="center" gap={1} fontWeight={700}>
                          PARÁMETROS DE OPERACIÓN
                        </Typography>
                        <Box display="flex" flexDirection="column" gap={1.8}>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Potencia Óptica (RX)</Typography>
                            <Typography variant="body2" fontWeight={800} color={signalColors[getRxQuality(selectedOnu.rx_power)]}>
                              {selectedOnu.rx_power !== null && selectedOnu.rx_power !== undefined ? `${Number(selectedOnu.rx_power).toFixed(2)} dBm` : '—'}
                            </Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Potencia Transmisión (TX)</Typography>
                            <Typography variant="body2" fontWeight={600} color="text.primary">
                              {selectedOnu.tx_power !== null && selectedOnu.tx_power !== undefined ? `${Number(selectedOnu.tx_power).toFixed(2)} dBm` : '—'}
                            </Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Voltaje</Typography>
                            <Typography variant="body2" fontWeight={600}>
                              {selectedOnu.voltage !== null && selectedOnu.voltage !== undefined ? `${Number(selectedOnu.voltage).toFixed(2)} V` : '—'}
                            </Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Temperatura</Typography>
                            <Typography variant="body2" fontWeight={700} color={selectedOnu.temperature && Number(selectedOnu.temperature) > 70 ? 'error.main' : 'text.primary'}>
                              {selectedOnu.temperature !== null && selectedOnu.temperature !== undefined ? `${Number(selectedOnu.temperature).toFixed(0)} °C` : '—'}
                            </Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography variant="body2" color="text.secondary">Última Vez Visto</Typography>
                            <Typography variant="caption" fontWeight={600} color="text.secondary">
                              {selectedOnu.last_seen ? new Date(selectedOnu.last_seen).toLocaleString() : '—'}
                            </Typography>
                          </Box>
                        </Box>
                      </CardContent>
                    </Card>
                  </Grid>
                </Grid>
              </Box>
            ) : (
              <Typography color="error">No se pudo cargar la información de la ONU.</Typography>
            )
          )}

          {modalTab === 1 && (
            isLoadingHistory ? (
              <Typography color="text.secondary">Cargando datos históricos...</Typography>
            ) : history.length > 0 ? (
              <Box sx={{ width: '100%', height: 350 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[...history].reverse()} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="divider" />
                    <XAxis 
                      dataKey="timestamp" 
                      tickFormatter={(val) => new Date(val).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} 
                      stroke="text.secondary" 
                      fontSize={11}
                    />
                    <YAxis stroke="text.secondary" fontSize={11} domain={['auto', 'auto']} />
                    <RechartsTooltip 
                      labelFormatter={(val) => new Date(val).toLocaleString()}
                      contentStyle={{ backgroundColor: 'background.paper', borderColor: '#334155', color: '#fff', borderRadius: 8 }}
                      itemStyle={{ fontWeight: 600 }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="rx" name="RX Power (dBm)" stroke="#10B981" strokeWidth={2} dot={false} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="tx" name="TX Power (dBm)" stroke="#3B82F6" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            ) : (
              <Typography color="text.secondary">No hay historial de lecturas disponible para esta ONU.</Typography>
            )
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: '1px solid divider' }}>
          <Button onClick={() => setViewModalOpen(false)} sx={{ color: 'text.secondary', fontWeight: 600 }}>Cerrar</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={rebootDialogOpen} onClose={() => setRebootDialogOpen(false)} PaperProps={{ sx: { bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider' } }}>
        <DialogTitle sx={{ color: '#EF4444', display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningIcon /> Confirmar Reinicio
        </DialogTitle>
        <DialogContent>
          <Typography color="text.primary" mb={1}>
            ¿Estás seguro de que deseas reiniciar la ONU <b>{onuToReboot?.client_name ?? onuToReboot?.serial ?? `PON ${onuToReboot?.pon_id} ONU ${onuToReboot?.onu_number}`}</b>?
          </Typography>
          <Typography variant="body2" color="text.secondary">
            El cliente perderá conexión a internet por un par de minutos mientras el equipo vuelve a iniciar.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setRebootDialogOpen(false)} sx={{ color: 'text.secondary' }}>Cancelar</Button>
          <Button onClick={confirmReboot} variant="contained" color="error" disabled={rebootMutation.isPending}>
            {rebootMutation.isPending ? 'Reiniciando...' : 'Sí, Reiniciar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
