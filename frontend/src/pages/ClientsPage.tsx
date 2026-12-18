import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Chip, Button, Select, MenuItem, InputBase, TablePagination,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Grid, InputAdornment
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import AddIcon from '@mui/icons-material/Add'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import PauseCircleIcon from '@mui/icons-material/PauseCircle'
import WarningIcon from '@mui/icons-material/Warning'
import PeopleIcon from '@mui/icons-material/People'
import PersonIcon from '@mui/icons-material/Person'
import BadgeIcon from '@mui/icons-material/Badge'
import PhoneIcon from '@mui/icons-material/Phone'
import EmailIcon from '@mui/icons-material/Email'
import RouterIcon from '@mui/icons-material/Router'
import { toast } from 'react-toastify'
import { clientsApi, mikrotikRoutersApi } from '../api'
import type { Client } from '../types'

const statusConfig = {
  ACTIVE: { label: 'ACTIVO', color: '#4CAF50', icon: <CheckCircleIcon sx={{ fontSize: 14 }} /> },
  SUSPENDED: { label: 'SUSPENDIDO', color: '#FF9800', icon: <PauseCircleIcon sx={{ fontSize: 14 }} /> },
  NO_ONT: { label: 'SIN ONT', color: '#F44336', icon: <WarningIcon sx={{ fontSize: 14 }} /> },
}

export function ClientsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('Todos')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<Partial<Client> | null>(null)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(25)

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => clientsApi.list(),
  })

  const { data: mikrotikRouters = [] } = useQuery({
    queryKey: ['mikrotik-routers'],
    queryFn: mikrotikRoutersApi.list,
  })

  const filteredClients = clients.filter(c => {
    const matchesSearch = (c.name ?? '').toLowerCase().includes(search.toLowerCase()) ||
                          (c.identification ?? '').toLowerCase().includes(search.toLowerCase()) ||
                          (c.email ?? '').toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    
    if (statusFilter === 'Todos') return true;
    if (statusFilter === 'Activos') return c.status === 'ACTIVE';
    if (statusFilter === 'Suspendidos') return c.status === 'SUSPENDED';
    if (statusFilter === 'Sin ONT') return !c.onu_id;
    return true;
  })

  const stats = {
    total: clients.length,
    active: clients.filter(c => c.status === 'ACTIVE').length,
    suspended: clients.filter(c => c.status === 'SUSPENDED').length,
    noOnt: clients.filter(c => !c.onu_id).length,
  }

  const createMutation = useMutation({
    mutationFn: (data: Partial<Client>) => clientsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      setModalOpen(false)
      toast.success('Cliente creado exitosamente')
    },
    onError: (err: any) => {
      const msg = err.response?.data?.detail || 'Error al crear el cliente'
      toast.error(msg)
    }
  })

  const updateMutation = useMutation({
    mutationFn: (data: Partial<Client>) => clientsApi.update(data.id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      setModalOpen(false)
      toast.success('Cliente actualizado exitosamente')
    },
    onError: (err: any) => {
      const msg = err.response?.data?.detail || 'Error al actualizar el cliente'
      toast.error(msg)
    }
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => clientsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      toast.success('Cliente eliminado exitosamente')
    },
    onError: (err: any) => {
      const msg = err.response?.data?.detail || 'Error al eliminar el cliente'
      toast.error(msg)
    }
  })

  const syncMutation = useMutation({
    mutationFn: () => clientsApi.syncFromOlts(),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      toast.success(`Se sincronizaron ${data.synced_clients} clientes desde las OLTs`)
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al sincronizar desde las OLTs')
  })

  const handleSave = () => {
    if (editingClient?.id) {
      updateMutation.mutate(editingClient)
    } else {
      createMutation.mutate({ ...editingClient, status: editingClient?.status || 'ACTIVE' })
    }
  }

  const handleOpenModal = (client?: Client) => {
    setEditingClient(client || { status: 'ACTIVE' })
    setModalOpen(true)
  }

  const handleDelete = (id: number) => {
    if (confirm('¿Estás seguro de eliminar este cliente?')) {
      deleteMutation.mutate(id)
    }
  }

  return (
    <Box sx={{ color: 'text.primary' }}>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>Clientes</Typography>
          <Typography variant="body2" color="text.secondary">Gestión de suscriptores del servicio FTTH</Typography>
        </Box>
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            sx={{
              borderColor: 'rgba(255,255,255,0.2)', color: 'text.primary', textTransform: 'none', borderRadius: 2, px: 3, fontWeight: 600,
              '&:hover': { borderColor: 'rgba(255,255,255,0.4)', bgcolor: 'divider' }
            }}
          >
            {syncMutation.isPending ? 'Sincronizando...' : 'Importar desde OLT'}
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenModal()}
            sx={{
              bgcolor: '#3B82F6', textTransform: 'none', borderRadius: 2, px: 3, fontWeight: 600,
              '&:hover': { bgcolor: '#2563EB' }
            }}
          >
            Nuevo cliente
          </Button>
        </Box>
      </Box>

      {/* Tarjetas de Métricas */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {[
          { label: 'CLIENTES TOTALES', value: stats.total, color: '#3B82F6', icon: <PeopleIcon sx={{ color: '#3B82F6' }} /> },
          { label: 'ACTIVOS', value: stats.active, color: '#4CAF50', icon: <CheckCircleIcon sx={{ color: '#4CAF50' }} /> },
          { label: 'SUSPENDIDOS', value: stats.suspended, color: '#FF9800', icon: <PauseCircleIcon sx={{ color: '#FF9800' }} /> },
          { label: 'SIN ONT', value: stats.noOnt, color: '#F44336', icon: <WarningIcon sx={{ color: '#F44336' }} /> },
        ].map((stat, i) => (
          <Grid item xs={12} sm={6} md={3} key={i}>
            <Card sx={{ bgcolor: '#0B1120', borderRadius: 4, border: '1px solid #1E293B', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.5)' }}>
              <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{
                  width: 42, height: 42, borderRadius: 2,
                  bgcolor: `${stat.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {stat.icon}
                </Box>
                <Box>
                  <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1, display: 'block', mb: 0.5 }}>
                    {stat.label}
                  </Typography>
                  <Typography variant="h5" fontWeight={700} color={stat.color}>
                    {stat.value}
                  </Typography>
                </Box>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Barra de Filtros */}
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
            placeholder="Buscar nombre, ID, correo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: 1, color: 'text.primary', fontSize: '0.9rem' }}
          />
        </Box>
        <Select
          size="small"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          sx={{
            color: '#F8FAFC', bgcolor: '#0F172A',
            borderRadius: 2, '& fieldset': { borderColor: '#1E293B' },
            '& .MuiSelect-icon': { color: '#64748B' }
          }}
        >
          <MenuItem value="Todos">Todos</MenuItem>
          <MenuItem value="Activos">Activos</MenuItem>
          <MenuItem value="Suspendidos">Suspendidos</MenuItem>
          <MenuItem value="Sin ONT">Sin ONT</MenuItem>
        </Select>
      </Box>

      {/* Tabla */}
      <TableContainer sx={{ bgcolor: '#0B1120', borderRadius: 3, border: '1px solid #1E293B', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)' }}>
        <Table sx={{ minWidth: 800 }}>
          <TableHead sx={{ bgcolor: '#0F172A' }}>
            <TableRow>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid #1E293B' }}>ID</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid #1E293B' }}>NOMBRE</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid #1E293B' }}>IDENTIFICACIÓN</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid #1E293B' }}>TELÉFONO</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid #1E293B' }}>CORREO</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid #1E293B' }}>PLAN</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid #1E293B' }}>ONT</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid #1E293B' }}>ESTADO</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', textAlign: 'right', borderBottom: '1px solid #1E293B' }}>ACCIONES</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredClients.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((client, index) => {
              const statusLabel = statusConfig[client.status as keyof typeof statusConfig] || statusConfig.ACTIVE
              const rowNumber = page * rowsPerPage + index + 1
              return (
                <TableRow key={client.id} sx={{ '&:last-child td': { border: 0 }, '&:hover': { bgcolor: 'rgba(59, 130, 246, 0.05)' } }}>
                  <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid #1E293B' }}>{rowNumber}</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: 'text.primary', py: 2, borderBottom: '1px solid #1E293B' }}>{client.name}</TableCell>
                  <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid #1E293B' }}>{client.identification || '-'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid #1E293B' }}>{client.phone || '-'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid #1E293B' }}>{client.email || '-'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid #1E293B' }}>{client.plan || '-'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid #1E293B' }}>{client.onu_id ? `ONU #${client.onu_id}` : <span style={{ color: '#F44336' }}>Sin ONT</span>}</TableCell>
                  <TableCell sx={{ py: 2, borderBottom: '1px solid #1E293B' }}>
                    <Chip
                      icon={statusLabel.icon}
                      label={statusLabel.label}
                      size="small"
                      sx={{
                        bgcolor: `${statusLabel.color}15`,
                        color: statusLabel.color,
                        border: `1px solid ${statusLabel.color}30`,
                        fontWeight: 600,
                        fontSize: '0.7rem'
                      }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ py: 2, borderBottom: '1px solid #1E293B' }}>
                    <Button size="small" onClick={() => handleOpenModal(client)} sx={{ minWidth: 0, px: 1.5, color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>Editar</Button>
                    <Button size="small" onClick={() => handleDelete(client.id)} sx={{ minWidth: 0, px: 1.5, color: '#F44336', fontWeight: 600, fontSize: '0.75rem' }}>Eliminar</Button>
                  </TableCell>
                </TableRow>
              )
            })}
            {filteredClients.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 6, color: 'text.secondary', border: 0 }}>
                  No se encontraron clientes
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={filteredClients.length}
        page={page}
        onPageChange={(_, newPage) => setPage(newPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
        rowsPerPageOptions={[25, 50, 100]}
        labelRowsPerPage="Filas por página:"
        labelDisplayedRows={({ from, to, count }) => `${from}-${to} de ${count}`}
        sx={{
          color: 'text.secondary', bgcolor: 'background.paper', borderRadius: '0 0 12px 12px',
          border: '1px solid divider', borderTop: 'none',
          '.MuiTablePagination-selectIcon': { color: 'text.secondary' },
          '.MuiTablePagination-actions button': { color: 'text.secondary' },
        }}
      />

      {/* Modal CRUD Premium */}
      <Dialog 
        open={modalOpen} 
        onClose={() => setModalOpen(false)} 
        maxWidth="lg" 
        fullWidth 
        PaperProps={{ 
          elevation: 0,
          sx: { 
            bgcolor: '#0B1120', // Darker premium background
            backgroundImage: 'none',
            borderRadius: 4, 
            border: '1px solid #1E293B',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.7)',
            overflow: 'hidden'
          } 
        }}
      >
        <Box sx={{ borderBottom: '1px solid #1E293B', bgcolor: '#0F172A', p: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#F8FAFC' }}>
                {editingClient?.id ? 'Editar Cliente' : 'Nuevo Cliente'}
                </Typography>
                <Typography variant="body2" sx={{ color: '#64748B' }}>Complete la información detallada del cliente</Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 3 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <Box sx={{ width: 40, height: 40, borderRadius: '50%', bgcolor: '#3B82F6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', mb: 0.5 }}>
                        <PersonIcon />
                    </Box>
                    <Typography variant="caption" sx={{ color: '#3B82F6', fontWeight: 600 }}>DATOS BÁSICOS</Typography>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: 0.5 }}>
                    <Box sx={{ width: 40, height: 40, borderRadius: '50%', bgcolor: '#1E293B', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', mb: 0.5 }}>
                        <RouterIcon />
                    </Box>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>SERVICIOS</Typography>
                </Box>
            </Box>
        </Box>

        <DialogContent sx={{ p: 4, overflowX: 'hidden', bgcolor: '#0B1120' }}>
            {/* TIPO DE PERSONA */}
            <Typography variant="overline" sx={{ color: '#64748B', fontWeight: 700, mb: 2, display: 'block' }}>TIPO DE PERSONA</Typography>
            <Grid container spacing={2} sx={{ mb: 4 }}>
                <Grid item xs={6}>
                    <Box 
                        onClick={() => setEditingClient({ ...editingClient, person_type: 'NATURAL' })}
                        sx={{ 
                            p: 3, borderRadius: 3, border: '2px solid', 
                            borderColor: (!editingClient?.person_type || editingClient.person_type === 'NATURAL') ? '#3B82F6' : '#1E293B',
                            bgcolor: (!editingClient?.person_type || editingClient.person_type === 'NATURAL') ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
                            cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', transition: 'all 0.2s',
                            '&:hover': { borderColor: '#3B82F6' }
                        }}
                    >
                        <PersonIcon sx={{ fontSize: 40, color: (!editingClient?.person_type || editingClient.person_type === 'NATURAL') ? '#3B82F6' : '#64748B', mb: 1 }} />
                        <Typography sx={{ fontWeight: 600, color: (!editingClient?.person_type || editingClient.person_type === 'NATURAL') ? '#3B82F6' : '#94A3B8' }}>Persona Natural</Typography>
                    </Box>
                </Grid>
                <Grid item xs={6}>
                    <Box 
                        onClick={() => setEditingClient({ ...editingClient, person_type: 'JURIDICA' })}
                        sx={{ 
                            p: 3, borderRadius: 3, border: '2px solid', 
                            borderColor: editingClient?.person_type === 'JURIDICA' ? '#3B82F6' : '#1E293B',
                            bgcolor: editingClient?.person_type === 'JURIDICA' ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
                            cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', transition: 'all 0.2s',
                            '&:hover': { borderColor: '#3B82F6' }
                        }}
                    >
                        <BadgeIcon sx={{ fontSize: 40, color: editingClient?.person_type === 'JURIDICA' ? '#3B82F6' : '#64748B', mb: 1 }} />
                        <Typography sx={{ fontWeight: 600, color: editingClient?.person_type === 'JURIDICA' ? '#3B82F6' : '#94A3B8' }}>Persona Jurídica</Typography>
                    </Box>
                </Grid>
            </Grid>

            {/* BORDERED CONTAINER FOR DETAILS */}
            <Box sx={{ border: '1px solid #1E293B', borderRadius: 3, p: 4, position: 'relative', mt: 4 }}>
                <Typography variant="overline" sx={{ 
                    position: 'absolute', top: -12, left: 24, bgcolor: '#0B1120', px: 1, 
                    color: '#64748B', fontWeight: 700 
                }}>DATOS BÁSICOS DEL CLIENTE</Typography>

                <Grid container spacing={3}>
                    {/* Identificación */}
                    <Grid item xs={12}>
                        <Typography variant="caption" sx={{ color: '#475569', fontWeight: 700, display: 'block', mb: 2, borderBottom: '1px dashed #1E293B', pb: 1 }}>IDENTIFICACIÓN</Typography>
                    </Grid>
                    <Grid item xs={4}>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>TIPO DOCUMENTO *</Typography>
                        <Select fullWidth size="small" value={editingClient?.document_type || 'Cédula'} onChange={(e) => setEditingClient({ ...editingClient, document_type: e.target.value })}
                            sx={{ borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } }}>
                            <MenuItem value="Cédula">Cédula</MenuItem>
                            <MenuItem value="Pasaporte">Pasaporte</MenuItem>
                            <MenuItem value="RUC">RUC</MenuItem>
                        </Select>
                    </Grid>
                    <Grid item xs={6}>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>DOCUMENTO *</Typography>
                        <TextField fullWidth size="small" placeholder="Ej. 1712345678" value={editingClient?.identification || ''} onChange={(e) => setEditingClient({ ...editingClient, identification: e.target.value })}
                            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                    </Grid>
                    <Grid item xs={2} sx={{ display: 'flex', alignItems: 'flex-end', pb: 1 }}>
                        {/* Fake switch to match design */}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 36, height: 20, borderRadius: 10, bgcolor: editingClient?.has_ruc ? '#3B82F6' : '#1E293B', position: 'relative', cursor: 'pointer' }}
                                 onClick={() => setEditingClient({...editingClient, has_ruc: !editingClient?.has_ruc})}>
                                <Box sx={{ width: 16, height: 16, borderRadius: '50%', bgcolor: '#fff', position: 'absolute', top: 2, left: editingClient?.has_ruc ? 18 : 2, transition: '0.2s' }} />
                            </Box>
                            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>TIENE RUC</Typography>
                        </Box>
                    </Grid>

                    {/* Nombres */}
                    <Grid item xs={12} sx={{ mt: 1 }}>
                        <Typography variant="caption" sx={{ color: '#475569', fontWeight: 700, display: 'block', mb: 2, borderBottom: '1px dashed #1E293B', pb: 1 }}>NOMBRES</Typography>
                    </Grid>
                    {(!editingClient?.person_type || editingClient.person_type === 'NATURAL') ? (
                        <>
                            <Grid item xs={3}>
                            <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>PRIMER NOMBRE *</Typography>
                            <TextField fullWidth size="small" value={editingClient?.first_name || ''} onChange={(e) => setEditingClient({ ...editingClient, first_name: e.target.value })} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                            </Grid>
                            <Grid item xs={3}>
                            <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>SEGUNDO NOMBRE *</Typography>
                            <TextField fullWidth size="small" value={editingClient?.second_name || ''} onChange={(e) => setEditingClient({ ...editingClient, second_name: e.target.value })} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                            </Grid>
                            <Grid item xs={3}>
                            <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>APELLIDO PATERNO *</Typography>
                            <TextField fullWidth size="small" value={editingClient?.paternal_last_name || ''} onChange={(e) => setEditingClient({ ...editingClient, paternal_last_name: e.target.value })} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                            </Grid>
                            <Grid item xs={3}>
                            <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>APELLIDO MATERNO</Typography>
                            <TextField fullWidth size="small" value={editingClient?.maternal_last_name || ''} onChange={(e) => setEditingClient({ ...editingClient, maternal_last_name: e.target.value })} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                            </Grid>
                        </>
                    ) : (
                        <Grid item xs={12}>
                            <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>NOMBRE DE LA EMPRESA (RAZÓN SOCIAL) *</Typography>
                            <TextField fullWidth size="small" value={editingClient?.name || ''} onChange={(e) => setEditingClient({ ...editingClient, name: e.target.value })} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                        </Grid>
                    )}

                    {/* Datos Personales Demograficos */}
                    <Grid item xs={12} sx={{ mt: 1 }}>
                        <Typography variant="caption" sx={{ color: '#475569', fontWeight: 700, display: 'block', mb: 2, borderBottom: '1px dashed #1E293B', pb: 1 }}>DATOS PERSONALES Y CONTACTO</Typography>
                    </Grid>
                    <Grid item xs={3}>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>NACIMIENTO *</Typography>
                        <TextField type="date" fullWidth size="small" InputLabelProps={{ shrink: true }} value={editingClient?.birth_date ? String(editingClient.birth_date).split('T')[0] : ''} onChange={(e) => setEditingClient({ ...editingClient, birth_date: e.target.value })} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' }, 'input::-webkit-calendar-picker-indicator': { filter: 'invert(1)' } } }} />
                    </Grid>
                    <Grid item xs={3}>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>GÉNERO *</Typography>
                        <Select fullWidth size="small" value={editingClient?.gender || ''} onChange={(e) => setEditingClient({ ...editingClient, gender: e.target.value })} sx={{ borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } }}>
                        <MenuItem value="MASCULINO">Masculino</MenuItem>
                        <MenuItem value="FEMENINO">Femenino</MenuItem>
                        </Select>
                    </Grid>
                    <Grid item xs={3}>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>ESTADO CIVIL</Typography>
                        <Select fullWidth size="small" value={editingClient?.civil_status || ''} onChange={(e) => setEditingClient({ ...editingClient, civil_status: e.target.value })} sx={{ borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } }}>
                        <MenuItem value="SOLTERO">Soltero/a</MenuItem>
                        <MenuItem value="CASADO">Casado/a</MenuItem>
                        <MenuItem value="DIVORCIADO">Divorciado/a</MenuItem>
                        </Select>
                    </Grid>
                    <Grid item xs={3}>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>NACIONALIDAD *</Typography>
                        <Select fullWidth size="small" value={editingClient?.nationality || 'ECUATORIANO/A'} onChange={(e) => setEditingClient({ ...editingClient, nationality: e.target.value })} sx={{ borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } }}>
                        <MenuItem value="ECUATORIANO/A">Ecuatoriano/a</MenuItem>
                        <MenuItem value="EXTRANJERO">Extranjero</MenuItem>
                        </Select>
                    </Grid>

                    <Grid item xs={4}>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>TELÉFONO *</Typography>
                        <TextField fullWidth size="small" placeholder="Ej. 0991234567" value={editingClient?.phone || ''} onChange={(e) => setEditingClient({ ...editingClient, phone: e.target.value })} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                    </Grid>
                    <Grid item xs={4}>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>CORREO *</Typography>
                        <TextField fullWidth size="small" placeholder="ejemplo@correo.com" value={editingClient?.email || ''} onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                    </Grid>
                    <Grid item xs={4} sx={{ display: 'flex', alignItems: 'flex-end', pb: 1, gap: 3 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 36, height: 20, borderRadius: 10, bgcolor: editingClient?.is_foreigner ? '#3B82F6' : '#1E293B', position: 'relative', cursor: 'pointer' }}
                                 onClick={() => setEditingClient({...editingClient, is_foreigner: !editingClient?.is_foreigner})}>
                                <Box sx={{ width: 16, height: 16, borderRadius: '50%', bgcolor: '#fff', position: 'absolute', top: 2, left: editingClient?.is_foreigner ? 18 : 2, transition: '0.2s' }} />
                            </Box>
                            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>EXTRANJERO</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 36, height: 20, borderRadius: 10, bgcolor: editingClient?.has_disability ? '#3B82F6' : '#1E293B', position: 'relative', cursor: 'pointer' }}
                                 onClick={() => setEditingClient({...editingClient, has_disability: !editingClient?.has_disability})}>
                                <Box sx={{ width: 16, height: 16, borderRadius: '50%', bgcolor: '#fff', position: 'absolute', top: 2, left: editingClient?.has_disability ? 18 : 2, transition: '0.2s' }} />
                            </Box>
                            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>DISCAPACIDAD</Typography>
                        </Box>
                    </Grid>
                </Grid>
            </Box>

            {/* BORDERED CONTAINER FOR RED */}
            <Box sx={{ border: '1px solid #1E293B', borderRadius: 3, p: 4, position: 'relative', mt: 5 }}>
                <Typography variant="overline" sx={{ 
                    position: 'absolute', top: -12, left: 24, bgcolor: '#0B1120', px: 1, 
                    color: '#64748B', fontWeight: 700 
                }}>DATOS TÉCNICOS Y FACTURACIÓN</Typography>
                <Grid container spacing={3}>
                    <Grid item xs={6}>
                    <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>Usuario PPPoE</Typography>
                    <TextField
                        fullWidth size="small" placeholder="Ej. juan.perez"
                        value={editingClient?.pppoe_user || ''} onChange={(e) => setEditingClient({ ...editingClient, pppoe_user: e.target.value })}
                        InputProps={{ startAdornment: <InputAdornment position="start"><RouterIcon sx={{ color: '#64748B' }}/></InputAdornment> }}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }}
                    />
                    </Grid>
                    <Grid item xs={6}>
                    <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>Nodo MikroTik Asignado</Typography>
                    <Select fullWidth size="small" value={editingClient?.mikrotik_router_id || ''} onChange={(e) => setEditingClient({ ...editingClient, mikrotik_router_id: e.target.value ? Number(e.target.value) : null })} displayEmpty
                        sx={{ borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' }, '& .MuiSelect-icon': { color: '#64748B' } }}>
                        <MenuItem value="" disabled>Selecciona un Nodo...</MenuItem>
                        {mikrotikRouters.map((r) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
                    </Select>
                    </Grid>
                    
                    <Grid item xs={6}>
                    <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>Plan de Internet</Typography>
                    <TextField fullWidth size="small" placeholder="Ej. 50 Megas" value={editingClient?.plan || ''} onChange={(e) => setEditingClient({ ...editingClient, plan: e.target.value })}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' } } }} />
                    </Grid>
                    <Grid item xs={6}>
                    <Typography variant="body2" sx={{ color: '#94A3B8', fontWeight: 600, mb: 1 }}>Estado del Servicio</Typography>
                    <Select fullWidth size="small" value={editingClient?.status || 'ACTIVE'} onChange={(e) => setEditingClient({ ...editingClient, status: e.target.value })}
                        sx={{ borderRadius: 2, bgcolor: '#0F172A', color: '#F8FAFC', '& fieldset': { borderColor: '#1E293B' }, '& .MuiSelect-icon': { color: '#64748B' } }}>
                        <MenuItem value="ACTIVE">ACTIVO</MenuItem>
                        <MenuItem value="SUSPENDIDO">SUSPENDIDO</MenuItem>
                        <MenuItem value="NO_ONT">SIN ONT</MenuItem>
                    </Select>
                    </Grid>
                </Grid>
            </Box>

        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 2, bgcolor: '#0B1120', borderTop: '1px solid #1E293B' }}>
          <Button onClick={() => setModalOpen(false)} sx={{ color: '#94A3B8', textTransform: 'none', fontWeight: 600, px: 3 }}>
            Cancelar
          </Button>
          <Button 
            onClick={handleSave} 
            variant="contained" 
            sx={{ 
                bgcolor: '#3B82F6', textTransform: 'none', borderRadius: 2, px: 4, py: 1, fontWeight: 600,
                boxShadow: '0 4px 14px 0 rgba(59, 130, 246, 0.39)',
                '&:hover': { bgcolor: '#2563EB', boxShadow: '0 6px 20px rgba(59, 130, 246, 0.23)' }
            }}
          >
            Continuar &gt;
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
