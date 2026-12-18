import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Button, InputBase, Dialog, DialogTitle, DialogContent, DialogActions, 
  TextField, Grid, Chip, Tooltip, IconButton, Switch, FormControlLabel, Select, MenuItem, InputAdornment,
  Divider, CircularProgress
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import AddIcon from '@mui/icons-material/Add'
import RouterIcon from '@mui/icons-material/Router'
import SyncIcon from '@mui/icons-material/Sync'
import EditIcon from '@mui/icons-material/Edit'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import NetworkCheckIcon from '@mui/icons-material/NetworkCheck'
import BugReportIcon from '@mui/icons-material/BugReport'
import LockIcon from '@mui/icons-material/Lock'
import DeleteIcon from '@mui/icons-material/Delete'
import { toast } from 'react-toastify'
import { oltsApi } from '../api'
import type { OLT } from '../types'
import { useAuth } from '../context/AuthContext'

const OltStatusChip = ({ reachable }: { reachable: boolean | null }) => {
  if (reachable === true) {
    return <Chip label="ONLINE" size="small" sx={{ bgcolor: '#10B98115', color: '#10B981', fontWeight: 700, fontSize: '0.7rem', border: '1px solid #10B98130' }} />
  }
  if (reachable === false) {
    return <Chip label="ERROR SNMP / OFFLINE" size="small" sx={{ bgcolor: '#EF444415', color: '#EF4444', fontWeight: 700, fontSize: '0.7rem', border: '1px solid #EF444430' }} />
  }
  return <Chip label="NO PROBADA" size="small" sx={{ bgcolor: '#64748B15', color: 'text.secondary', fontWeight: 700, fontSize: '0.7rem', border: '1px solid #64748B30' }} />
}

export default function OLTsPage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingOlt, setEditingOlt] = useState<Partial<OLT> | null>(null)
  const [showSnmpPassword, setShowSnmpPassword] = useState(false)
  const [showSshPassword, setShowSshPassword] = useState(false)
  const [isViewMode, setIsViewMode] = useState(false)
  const [diagModalOpen, setDiagModalOpen] = useState(false)
  const [diagOutput, setDiagOutput] = useState('')
  const [, setDiagOltId] = useState<number | null>(null)

  const { data: olts = [], isLoading, isError } = useQuery({
    queryKey: ['olts'],
    queryFn: () => oltsApi.list(),
  })

  const filteredOlts = olts.filter(o => 
    o.name.toLowerCase().includes(search.toLowerCase()) || 
    o.host.toLowerCase().includes(search.toLowerCase()) ||
    (o.vendor && o.vendor.toLowerCase().includes(search.toLowerCase()))
  )

  const createMutation = useMutation({
    mutationFn: (data: Partial<OLT>) => oltsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['olts'] })
      setModalOpen(false)
      toast.success('OLT agregada exitosamente')
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al guardar la OLT')
  })

  const updateMutation = useMutation({
    mutationFn: (data: Partial<OLT>) => oltsApi.update(data.id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['olts'] })
      setModalOpen(false)
      toast.success('OLT actualizada exitosamente')
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al actualizar la OLT')
  })

  const pollMutation = useMutation({
    mutationFn: (id: number) => oltsApi.poll(id),
    onSuccess: () => {
      toast.success('Ejecutando Poll...')
      queryClient.invalidateQueries({ queryKey: ['olts'] })
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al ejecutar Poll')
  })

  const testSnmpMutation = useMutation({
    mutationFn: (id: number) => oltsApi.testSnmp(id),
    onSuccess: () => {
      toast.success('Prueba SNMP exitosa. Conectividad verificada.')
      queryClient.invalidateQueries({ queryKey: ['olts'] })
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Fallo en la prueba SNMP. Revisa la IP, puerto o community.')
  })

  const diagnoseMutation = useMutation({
    mutationFn: (id: number) => oltsApi.diagnose(id),
    onSuccess: (data) => {
      setDiagOutput(data.output)
    },
    onError: () => {
      setDiagOutput('Error crítico de red. El backend no pudo ejecutar el comando.')
      toast.error('Fallo al ejecutar el diagnóstico')
    }
  })

  const handleOpenDiag = (id: number) => {
    setDiagOltId(id)
    setDiagOutput('Ejecutando snmpwalk -v2c -c community host sysDescr...\nEstableciendo conexión y recolectando OIDs básicos, por favor espera...\n')
    setDiagModalOpen(true)
    diagnoseMutation.mutate(id)
  }

  const deleteMutation = useMutation({
    mutationFn: (id: number) => oltsApi.delete(id),
    onSuccess: () => {
      toast.success('OLT eliminada exitosamente')
      queryClient.invalidateQueries({ queryKey: ['olts'] })
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al eliminar la OLT')
  })

  const handleDelete = (id: number) => {
    if (window.confirm('¿Estás seguro de eliminar esta OLT y todos sus registros?')) {
      deleteMutation.mutate(id)
    }
  }

  const handleSave = () => {
    if (editingOlt?.id) {
      updateMutation.mutate(editingOlt)
    } else {
      createMutation.mutate(editingOlt as Partial<OLT>)
    }
  }

  const handleOpenModal = (olt?: OLT, viewOnly = false) => {
    setIsViewMode(viewOnly)
    setEditingOlt(olt || { 
      snmp_version: 'v2c', 
      snmp_port: 161, 
      poll_interval_sec: 300, // 5 minutes default
      enabled: true,
      snmp_community: ''
    })
    setModalOpen(true)
  }

  return (
    <Box sx={{ color: 'text.primary', pb: 4 }}>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>Equipos OLT</Typography>
          <Typography variant="body2" color="text.secondary">Gestión de Terminales de Línea Óptica y parámetros SNMP</Typography>
        </Box>
        {isAdmin && <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenModal()}
          sx={{
            bgcolor: '#3B82F6', textTransform: 'none', borderRadius: 2, px: 3, fontWeight: 600,
            boxShadow: '0 4px 14px 0 rgba(59, 130, 246, 0.39)',
            '&:hover': { bgcolor: '#2563EB', boxShadow: '0 6px 20px rgba(59,130,246,0.23)' }
          }}
        >
          Agregar OLT
        </Button>}
      </Box>

      <Box sx={{
        display: 'flex', gap: 2, mb: 3, p: 2, bgcolor: 'background.paper',
        borderRadius: 2, border: '1px solid divider'
      }}>
        <Box sx={{
          display: 'flex', flex: 1, alignItems: 'center', bgcolor: 'action.hover',
          borderRadius: 1.5, px: 2, py: 0.5, border: '1px solid divider'
        }}>
          <SearchIcon sx={{ color: 'text.secondary', mr: 1, fontSize: 20 }} />
          <InputBase
            placeholder="Buscar OLT por nombre, IP o fabricante..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: 1, color: 'text.primary', fontSize: '0.9rem' }}
          />
        </Box>
      </Box>

      <TableContainer sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider' }}>
        <Table sx={{ minWidth: 1000 }}>
          <TableHead sx={{ bgcolor: 'action.hover' }}>
            <TableRow>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>NOMBRE</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>FABRICANTE</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>MODELO</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>IP / HOST</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>PUERTO SNMP</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>ÚLTIMA COMPROBACIÓN</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>TIEMPO RESPUESTA</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>TEMP</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>ESTADO</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', textAlign: 'right', borderBottom: '1px solid divider' }}>ACCIONES</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 6, color: 'text.secondary', border: 0 }}>
                  Cargando OLTs...
                </TableCell>
              </TableRow>
            )}
            {isError && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 6, color: '#EF4444', border: 0 }}>
                  Ocurrió un error al cargar los datos desde el servidor.
                </TableCell>
              </TableRow>
            )}
            {!isLoading && !isError && filteredOlts.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 8, border: 0 }}>
                  <RouterIcon sx={{ fontSize: 64, color: 'divider', mb: 2 }} />
                  <Typography variant="h6" color="text.secondary" fontWeight={600} gutterBottom>
                    Sin OLTs configuradas
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                    Agrega tu primer equipo OLT para comenzar a monitorear la red.
                  </Typography>
                  {isAdmin && <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => handleOpenModal()}
                    sx={{ bgcolor: '#3B82F6', textTransform: 'none', borderRadius: 2, fontWeight: 600 }}
                  >
                    Agregar primera OLT
                  </Button>}
                </TableCell>
              </TableRow>
            )}
            {filteredOlts.map((olt) => (
              <TableRow key={olt.id} sx={{ '&:last-child td': { border: 0 }, '&:hover': { bgcolor: 'rgba(255,255,255,0.02)' } }}>
                <TableCell sx={{ fontWeight: 600, color: 'text.primary', py: 2, borderBottom: '1px solid divider' }}>{olt.name}</TableCell>
                <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid divider' }}>{olt.vendor || '-'}</TableCell>
                <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid divider' }}>{olt.model || '-'}</TableCell>
                <TableCell sx={{ color: '#3B82F6', py: 2, borderBottom: '1px solid divider', fontWeight: 600, fontFamily: 'monospace' }}>{olt.host}</TableCell>
                <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid divider' }}>{olt.snmp_port}</TableCell>
                <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid divider' }}>{olt.last_polled_at ? new Date(olt.last_polled_at).toLocaleString() : 'Nunca'}</TableCell>
                <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid divider' }}>{olt.response_time_ms && olt.reachable !== false ? `${olt.response_time_ms} ms` : '-'}</TableCell>
                <TableCell sx={{ py: 2, borderBottom: '1px solid divider' }}>
                  <Typography variant="caption" sx={{ color: olt.temperature && olt.temperature > 65 ? '#EF4444' : '#10B981', fontWeight: 600 }}>
                    {olt.temperature && olt.reachable !== false ? `${olt.temperature} °C` : '-'}
                  </Typography>
                </TableCell>
                <TableCell sx={{ py: 2, borderBottom: '1px solid divider' }}>
                  <OltStatusChip reachable={olt.reachable} />
                </TableCell>
                <TableCell align="right" sx={{ py: 2, borderBottom: '1px solid divider' }}>
                  <Tooltip title="Ver detalles">
                    <IconButton size="small" onClick={() => handleOpenModal(olt, true)} sx={{ color: 'text.secondary', mr: 0.5 }}>
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {isAdmin && <Tooltip title="Editar">
                    <IconButton size="small" onClick={() => handleOpenModal(olt)} sx={{ color: 'text.secondary', mr: 0.5 }}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>}
                  {isAdmin && <Tooltip title="Probar SNMP">
                    <IconButton size="small" onClick={() => testSnmpMutation.mutate(olt.id)} sx={{ color: '#10B981', mr: 0.5 }}>
                      <NetworkCheckIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>}
                  {isAdmin && <Tooltip title="Diagnóstico SNMP">
                    <IconButton size="small" onClick={() => handleOpenDiag(olt.id)} sx={{ color: '#F59E0B', mr: 0.5 }}>
                      <BugReportIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>}
                  {isAdmin && <Tooltip title="Ejecutar Poll">
                    <IconButton size="small" onClick={() => pollMutation.mutate(olt.id)} sx={{ color: '#3B82F6', mr: 0.5 }}>
                      <SyncIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>}
                  {isAdmin && <Tooltip title="Eliminar OLT">
                    <IconButton size="small" onClick={() => handleDelete(olt.id)} sx={{ color: '#EF4444' }}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Modal CRUD */}
      <Dialog 
        open={modalOpen} 
        onClose={() => setModalOpen(false)} 
        maxWidth="md" 
        fullWidth 
        PaperProps={{ 
          sx: { bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', backgroundImage: 'none' } 
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: 'text.primary', borderBottom: '1px solid divider', pb: 2, pt: 3 }}>
          {isViewMode ? 'Detalles de la OLT' : (editingOlt?.id ? 'Editar OLT' : 'Agregar Nueva OLT')}
        </DialogTitle>
        <DialogContent sx={{ mt: 1 }}>
          <Grid container spacing={3}>
            {/* Sección General */}
            <Grid item xs={12}>
              <Divider sx={{ borderColor: 'divider', mb: 2 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600} letterSpacing={1}>INFORMACIÓN GENERAL</Typography>
              </Divider>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth label="Nombre del Equipo" size="medium"
                value={editingOlt?.name || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, name: e.target.value })}
                disabled={isViewMode}
                InputProps={{ sx: { color: 'text.primary', borderRadius: 2 } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                fullWidth label="Fabricante" size="medium"
                value={editingOlt?.vendor || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, vendor: e.target.value })}
                disabled={isViewMode}
                InputProps={{ sx: { color: 'text.primary', borderRadius: 2 } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                fullWidth label="Modelo" size="medium"
                value={editingOlt?.model || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, model: e.target.value })}
                disabled={isViewMode}
                InputProps={{ sx: { color: 'text.primary', borderRadius: 2 } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <Select
                fullWidth size="medium"
                value={editingOlt?.oid_profile || 'auto'}
                onChange={(e) => setEditingOlt({ ...editingOlt, oid_profile: e.target.value })}
                disabled={isViewMode}
                sx={{ color: 'text.primary', borderRadius: 2 }}
                displayEmpty
              >
                <MenuItem value="auto">Perfil: Auto-detectar</MenuItem>
                <MenuItem value="zte_c300">ZTE (C300/C320)</MenuItem>
                <MenuItem value="huawei_ma5800">Huawei (MA5800)</MenuItem>
              </Select>
            </Grid>
            
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth label="Ubicación Física" size="medium"
                value={editingOlt?.location || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, location: e.target.value })}
                disabled={isViewMode}
                InputProps={{ sx: { color: 'text.primary', borderRadius: 2 } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth label="Descripción Adicional" size="medium"
                value={editingOlt?.description || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, description: e.target.value })}
                disabled={isViewMode}
                InputProps={{ sx: { color: 'text.primary', borderRadius: 2 } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>

            {/* Sección SNMP */}
            <Grid item xs={12} sx={{ mt: 1 }}>
              <Divider sx={{ borderColor: 'divider', mb: 2 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600} letterSpacing={1}>CONFIGURACIÓN SNMP</Typography>
              </Divider>
            </Grid>
            
            <Grid item xs={12} sm={8}>
              <TextField
                fullWidth label="Dirección IP / Hostname" size="medium"
                value={editingOlt?.host || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, host: e.target.value })}
                disabled={isViewMode}
                InputProps={{ sx: { color: 'text.primary', borderRadius: 2, fontFamily: 'monospace' } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth label="Puerto SNMP" size="medium" type="number"
                value={editingOlt?.snmp_port || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, snmp_port: Number(e.target.value) })}
                disabled={isViewMode}
                InputProps={{ sx: { color: 'text.primary', borderRadius: 2 } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>

            <Grid item xs={12} sm={4}>
              <Select
                fullWidth size="medium"
                value={editingOlt?.snmp_version || 'v2c'}
                onChange={(e) => setEditingOlt({ ...editingOlt, snmp_version: e.target.value })}
                disabled={isViewMode}
                sx={{ color: 'text.primary', borderRadius: 2 }}
                displayEmpty
              >
                <MenuItem value="" disabled>Versión SNMP</MenuItem>
                <MenuItem value="v2c">v2c</MenuItem>
              </Select>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth label="Comunidad SNMP" size="medium" type={showSnmpPassword ? "text" : "password"}
                value={editingOlt?.snmp_community || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, snmp_community: e.target.value })}
                disabled={isViewMode}
                InputProps={{ 
                  startAdornment: <InputAdornment position="start"><LockIcon sx={{ color: 'text.secondary', fontSize: 20 }}/></InputAdornment>,
                  endAdornment: isAdmin && !isViewMode ? (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowSnmpPassword(!showSnmpPassword)} edge="end" sx={{ color: 'text.secondary' }}>
                        {showSnmpPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                  sx: { color: 'text.primary', borderRadius: 2 } 
                }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Select
                fullWidth size="medium"
                value={editingOlt?.poll_interval_sec || 300}
                onChange={(e) => setEditingOlt({ ...editingOlt, poll_interval_sec: Number(e.target.value) })}
                disabled={isViewMode}
                sx={{ color: 'text.primary', borderRadius: 2 }}
              >
                <MenuItem value={60}>Polling: 1 Minuto</MenuItem>
                <MenuItem value={180}>Polling: 3 Minutos</MenuItem>
                <MenuItem value={300}>Polling: 5 Minutos</MenuItem>
                <MenuItem value={600}>Polling: 10 Minutos</MenuItem>
                <MenuItem value={1800}>Polling: 30 Minutos</MenuItem>
                <MenuItem value={3600}>Polling: 1 Hora</MenuItem>
                <MenuItem value={43200}>Polling: 12 Horas</MenuItem>
                <MenuItem value={86400}>Polling: 24 Horas</MenuItem>
              </Select>
            </Grid>

            {/* Sección SSH */}
            <Grid item xs={12} sx={{ mt: 1 }}>
              <Divider sx={{ borderColor: 'divider', mb: 2 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600} letterSpacing={1}>ACCESO SSH (DISTANCIA)</Typography>
              </Divider>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth label="Usuario SSH" size="medium"
                value={editingOlt?.ssh_username || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, ssh_username: e.target.value })}
                disabled={isViewMode}
                InputProps={{ sx: { color: 'text.primary', borderRadius: 2 } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth label="Contraseña SSH" size="medium" type={showSshPassword ? "text" : "password"}
                value={editingOlt?.ssh_password || ''}
                onChange={(e) => setEditingOlt({ ...editingOlt, ssh_password: e.target.value })}
                disabled={isViewMode}
                InputProps={{ 
                  startAdornment: <InputAdornment position="start"><LockIcon sx={{ color: 'text.secondary', fontSize: 20 }}/></InputAdornment>,
                  endAdornment: isAdmin && !isViewMode ? (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowSshPassword(!showSshPassword)} edge="end" sx={{ color: 'text.secondary' }}>
                        {showSshPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                  sx: { color: 'text.primary', borderRadius: 2 } 
                }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            
            {/* Opciones Avanzadas */}
            <Grid item xs={12} sx={{ mt: 2 }}>
              <Box sx={{ bgcolor: 'rgba(59, 130, 246, 0.05)', p: 2, borderRadius: 2, border: '1px solid rgba(59, 130, 246, 0.1)' }}>
                <FormControlLabel 
                  control={
                    <Switch 
                      checked={editingOlt?.enabled !== false} 
                      onChange={(e) => setEditingOlt({ ...editingOlt, enabled: e.target.checked })}
                      disabled={isViewMode}
                      color="primary" 
                    />
                  } 
                  label="OLT Habilitada para Polling Automático" 
                />
              </Box>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3, borderTop: '1px solid divider' }}>
          <Button onClick={() => setModalOpen(false)} sx={{ color: 'text.secondary', textTransform: 'none', fontWeight: 600, mr: 1 }}>
            {isViewMode ? 'Cerrar' : 'Cancelar'}
          </Button>
          {!isViewMode && (
            <Button onClick={handleSave} variant="contained" sx={{ bgcolor: '#3B82F6', textTransform: 'none', fontWeight: 600, px: 4, borderRadius: 2 }}>
              Guardar OLT
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Modal de Diagnóstico SNMP */}
      <Dialog open={diagModalOpen} onClose={() => setDiagModalOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: '#F59E0B' }}>
          <BugReportIcon /> Diagnóstico SNMP Profundo
        </DialogTitle>
        <DialogContent dividers sx={{ bgcolor: '#0B0F19' }}>
          <Box sx={{ 
            bgcolor: '#000000', 
            color: '#10B981', 
            p: 2, 
            borderRadius: 2, 
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: '0.85rem',
            whiteSpace: 'pre-wrap',
            minHeight: '250px',
            maxHeight: '400px',
            overflowY: 'auto',
            boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)',
            border: '1px solid #1E293B'
          }}>
            {diagOutput}
            {diagnoseMutation.isPending && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2, color: 'text.secondary' }}>
                <CircularProgress size={14} thickness={5} sx={{ color: '#3B82F6' }} />
                <span>Esperando respuesta del dispositivo...</span>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDiagModalOpen(false)} variant="contained" sx={{ bgcolor: '#3B82F6', borderRadius: 2 }}>
            Cerrar Terminal
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
