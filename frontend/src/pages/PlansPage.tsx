import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Button, InputBase, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Grid
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import AddIcon from '@mui/icons-material/Add'
import SpeedIcon from '@mui/icons-material/Speed'
import { toast } from 'react-toastify'
import { plansApi } from '../api'
import type { Plan } from '../types'

export function PlansPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<Partial<Plan> | null>(null)

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['plans'],
    queryFn: () => plansApi.list(),
  })

  const filteredPlans = plans.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase())
  )

  const createMutation = useMutation({
    mutationFn: (data: Partial<Plan>) => plansApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] })
      setModalOpen(false)
      toast.success('Plan creado exitosamente')
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al crear plan')
  })

  const syncMutation = useMutation({
    mutationFn: () => plansApi.syncFromClients(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['plans'] })
      if (res.added > 0) {
        toast.success(res.message)
      } else {
        toast.info('No se encontraron planes nuevos en los clientes.')
      }
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al descubrir planes')
  })

  const updateMutation = useMutation({
    mutationFn: (data: Partial<Plan>) => plansApi.update(data.id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] })
      setModalOpen(false)
      toast.success('Plan actualizado exitosamente')
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al actualizar plan')
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => plansApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] })
      toast.success('Plan eliminado exitosamente')
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al eliminar plan')
  })

  const handleSave = () => {
    if (editingPlan?.id) {
      updateMutation.mutate(editingPlan)
    } else {
      createMutation.mutate(editingPlan as Partial<Plan>)
    }
  }

  const handleOpenModal = (plan?: Plan) => {
    setEditingPlan(plan || { download_speed: 100, upload_speed: 50, price: 0 })
    setModalOpen(true)
  }

  const handleDelete = (id: number) => {
    if (confirm('¿Estás seguro de eliminar este plan?')) {
      deleteMutation.mutate(id)
    }
  }

  return (
    <Box sx={{ color: 'text.primary' }}>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>Planes de Internet</Typography>
          <Typography variant="body2" color="text.secondary">Gestión de velocidades y precios</Typography>
        </Box>
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            startIcon={<SpeedIcon />}
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            sx={{
              borderColor: 'rgba(255,255,255,0.2)', color: 'text.primary', textTransform: 'none', borderRadius: 2, px: 3, fontWeight: 600,
              '&:hover': { borderColor: 'rgba(255,255,255,0.4)', bgcolor: 'divider' }
            }}
          >
            {syncMutation.isPending ? 'Descubriendo...' : 'Auto-descubrir de clientes'}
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
            Nuevo plan
          </Button>
        </Box>
      </Box>

      {/* Métricas simples */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', boxShadow: 'none' }}>
            <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{
                width: 42, height: 42, borderRadius: 2,
                bgcolor: `#8B5CF615`, display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                <SpeedIcon sx={{ color: '#8B5CF6' }} />
              </Box>
              <Box>
                <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1, display: 'block', mb: 0.5 }}>
                  TOTAL PLANES
                </Typography>
                <Typography variant="h5" fontWeight={700} color="#8B5CF6">
                  {plans.length}
                </Typography>
              </Box>
            </Box>
          </Card>
        </Grid>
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
            placeholder="Buscar plan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: 1, color: 'text.primary', fontSize: '0.9rem' }}
          />
        </Box>
      </Box>

      {/* Tabla */}
      <TableContainer sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider' }}>
        <Table sx={{ minWidth: 600 }}>
          <TableHead sx={{ bgcolor: 'action.hover' }}>
            <TableRow>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>NOMBRE</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>VEL. BAJADA</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>VEL. SUBIDA</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>PRECIO</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', borderBottom: '1px solid divider' }}>DESCRIPCIÓN</TableCell>
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', textAlign: 'right', borderBottom: '1px solid divider' }}>ACCIONES</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredPlans.map((plan) => (
              <TableRow key={plan.id} sx={{ '&:last-child td': { border: 0 }, '&:hover': { bgcolor: 'rgba(255,255,255,0.02)' } }}>
                <TableCell sx={{ fontWeight: 600, color: 'text.primary', py: 2, borderBottom: '1px solid divider' }}>{plan.name}</TableCell>
                <TableCell sx={{ color: '#4CAF50', py: 2, borderBottom: '1px solid divider', fontWeight: 600 }}>{plan.download_speed} Mbps</TableCell>
                <TableCell sx={{ color: '#3B82F6', py: 2, borderBottom: '1px solid divider', fontWeight: 600 }}>{plan.upload_speed} Mbps</TableCell>
                <TableCell sx={{ color: '#F59E0B', py: 2, borderBottom: '1px solid divider', fontWeight: 600 }}>${plan.price}</TableCell>
                <TableCell sx={{ color: 'text.secondary', py: 2, borderBottom: '1px solid divider' }}>{plan.description || '-'}</TableCell>
                <TableCell align="right" sx={{ py: 2, borderBottom: '1px solid divider' }}>
                  <Button size="small" onClick={() => handleOpenModal(plan)} sx={{ minWidth: 0, px: 1.5, color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>Editar</Button>
                  <Button size="small" onClick={() => handleDelete(plan.id)} sx={{ minWidth: 0, px: 1.5, color: '#F44336', fontWeight: 600, fontSize: '0.75rem' }}>Eliminar</Button>
                </TableCell>
              </TableRow>
            ))}
            {filteredPlans.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6, color: 'text.secondary', border: 0 }}>
                  No se encontraron planes
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Modal CRUD */}
      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider' } }}>
        <DialogTitle sx={{ fontWeight: 700, color: 'text.primary', borderBottom: '1px solid divider' }}>
          {editingPlan?.id ? 'Editar Plan' : 'Nuevo Plan'}
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                fullWidth label="Nombre del Plan" size="small"
                value={editingPlan?.name || ''}
                onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                InputProps={{ sx: { bgcolor: 'action.hover', color: 'text.primary' } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth label="Velocidad Bajada (Mbps)" size="small" type="number"
                value={editingPlan?.download_speed || ''}
                onChange={(e) => setEditingPlan({ ...editingPlan, download_speed: Number(e.target.value) })}
                InputProps={{ sx: { bgcolor: 'action.hover', color: 'text.primary' } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth label="Velocidad Subida (Mbps)" size="small" type="number"
                value={editingPlan?.upload_speed || ''}
                onChange={(e) => setEditingPlan({ ...editingPlan, upload_speed: Number(e.target.value) })}
                InputProps={{ sx: { bgcolor: 'action.hover', color: 'text.primary' } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth label="Precio" size="small" type="number"
                value={editingPlan?.price || ''}
                onChange={(e) => setEditingPlan({ ...editingPlan, price: Number(e.target.value) })}
                InputProps={{ sx: { bgcolor: 'action.hover', color: 'text.primary' } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth label="Descripción" size="small" multiline rows={2}
                value={editingPlan?.description || ''}
                onChange={(e) => setEditingPlan({ ...editingPlan, description: e.target.value })}
                InputProps={{ sx: { bgcolor: 'action.hover', color: 'text.primary' } }}
                InputLabelProps={{ sx: { color: 'text.secondary' } }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3, borderTop: '1px solid divider' }}>
          <Button onClick={() => setModalOpen(false)} sx={{ color: 'text.secondary', textTransform: 'none', fontWeight: 600 }}>Cancelar</Button>
          <Button onClick={handleSave} variant="contained" sx={{ bgcolor: '#3B82F6', textTransform: 'none', fontWeight: 600 }}>
            Guardar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
