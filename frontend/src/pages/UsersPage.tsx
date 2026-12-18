import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box, Typography, Card, Button, InputBase, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Grid, Select, MenuItem, Chip
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import AddIcon from '@mui/icons-material/Add'
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts'
import PersonIcon from '@mui/icons-material/Person'
import EmailIcon from '@mui/icons-material/Email'
import LockIcon from '@mui/icons-material/Lock'
import LockPersonIcon from '@mui/icons-material/LockPerson'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import InputAdornment from '@mui/material/InputAdornment'
import { toast } from 'react-toastify'
import { usersApi } from '../api'
import { useAuth } from '../context/AuthContext'
import type { User } from '../types'

export function UsersPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<Partial<User> & { password?: string }>({})

  // Block non-admin users
  if (user?.role !== 'admin') {
    return (
      <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', textAlign: 'center' }}>
        <LockPersonIcon sx={{ fontSize: 64, color: 'error.main', mb: 2 }} />
        <Typography variant="h5" fontWeight={700} color="text.primary" gutterBottom>
          Acceso Denegado
        </Typography>
        <Typography variant="body1" color="text.secondary" maxWidth={400}>
          No tienes los permisos necesarios para acceder a la gestión de usuarios. Solo los Administradores pueden ver y modificar esta sección.
        </Typography>
      </Box>
    )
  }

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
  })

  const filteredUsers = users.filter(u => 
    u.username.toLowerCase().includes(search.toLowerCase()) || 
    (u.email && u.email.toLowerCase().includes(search.toLowerCase()))
  )

  const createMutation = useMutation({
    mutationFn: (data: Partial<User>) => usersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setModalOpen(false)
      toast.success('Usuario creado exitosamente')
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al crear usuario')
  })

  const updateMutation = useMutation({
    mutationFn: (data: Partial<User>) => usersApi.update(data.id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setModalOpen(false)
      toast.success('Usuario actualizado exitosamente')
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al actualizar usuario')
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => usersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Usuario eliminado exitosamente')
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al eliminar usuario')
  })

  const handleSave = () => {
    if (editingUser.id) {
      updateMutation.mutate(editingUser)
    } else {
      if (!editingUser.password) {
        toast.error('La contraseña es obligatoria')
        return
      }
      createMutation.mutate(editingUser)
    }
  }

  const handleOpenModal = (user?: User) => {
    setEditingUser(user || { role: 'viewer', is_active: true })
    setModalOpen(true)
  }

  const handleDelete = (id: number) => {
    if (confirm('¿Estás seguro de eliminar este usuario?')) {
      deleteMutation.mutate(id)
    }
  }

  return (
    <Box sx={{ color: 'text.primary' }}>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>Usuarios del Sistema</Typography>
          <Typography variant="body2" color="text.secondary">Gestión de roles y acceso</Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenModal()}
          sx={{
            bgcolor: '#3B82F6', textTransform: 'none', borderRadius: 2, px: 3, fontWeight: 600,
            '&:hover': { bgcolor: '#2563EB' }
          }}
        >
          Nuevo Usuario
        </Button>
      </Box>

      {/* Métricas simples */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid', borderColor: 'divider', boxShadow: 'none' }}>
            <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{
                width: 42, height: 42, borderRadius: 2,
                bgcolor: `#10B98115`, display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                <ManageAccountsIcon sx={{ color: '#10B981' }} />
              </Box>
              <Box>
                <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1, display: 'block', mb: 0.5 }}>
                  TOTAL USUARIOS
                </Typography>
                <Typography variant="h5" fontWeight={700} color="#10B981">
                  {users.length}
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
            placeholder="Buscar usuario o correo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: 1, color: 'text.primary', fontSize: '0.9rem' }}
          />
        </Box>
      </Box>

      {/* Lista de Usuarios */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {filteredUsers.map((user) => (
          <Card 
            key={user.id} 
            sx={{ 
              display: 'flex', 
              alignItems: 'center', 
              p: 2.5, 
              bgcolor: 'background.paper',
              backdropFilter: 'blur(20px)',
              border: '1px solid divider',
              borderRadius: 3,
              transition: 'all 0.2s',
              '&:hover': {
                transform: 'translateY(-2px)',
                bgcolor: 'action.hover',
                boxShadow: '0 8px 24px action.hover'
              }
            }}
          >
            {/* Avatar Genérico */}
            <Box sx={{ 
              width: 56, 
              height: 56, 
              borderRadius: '50%', 
              background: 'linear-gradient(135deg, #3B82F6, #6366F1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mr: 3,
              boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
            }}>
              <Typography variant="h5" fontWeight={800} color="#fff">
                {user.username.charAt(0).toUpperCase()}
              </Typography>
            </Box>

            {/* Info Principal */}
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Typography variant="h6" fontWeight={700} color="text.primary">
                {user.username}
              </Typography>
              <Box display="flex" alignItems="center" gap={1}>
                <EmailIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                <Typography variant="body2" color="text.secondary">
                  {user.email || 'Sin correo registrado'}
                </Typography>
              </Box>
            </Box>

            {/* Chips Rol y Estado */}
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mr: 4 }}>
              <Chip 
                label={user.role.toUpperCase()} 
                size="small"
                sx={{ 
                  bgcolor: user.role === 'admin' ? '#3B82F615' : '#8B5CF615',
                  color: user.role === 'admin' ? '#3B82F6' : '#8B5CF6',
                  fontWeight: 800, 
                  border: `1px solid ${user.role === 'admin' ? '#3B82F630' : '#8B5CF630'}`,
                  borderRadius: 1
                }} 
              />
              <Chip 
                label={user.is_active ? 'ACTIVO' : 'INACTIVO'} 
                size="small"
                sx={{ 
                  bgcolor: user.is_active ? '#10B98115' : '#EF444415',
                  color: user.is_active ? '#10B981' : '#EF4444',
                  fontWeight: 800, 
                  border: `1px solid ${user.is_active ? '#10B98130' : '#EF444430'}`,
                  borderRadius: 1
                }} 
              />
            </Box>

            {/* Acciones */}
            <Box sx={{ display: 'flex', gap: 1, pl: 3, borderLeft: '1px solid divider' }}>
              <Button 
                variant="outlined" 
                startIcon={<EditIcon />}
                onClick={() => handleOpenModal(user)} 
                sx={{ 
                  color: '#3B82F6', 
                  borderColor: 'rgba(59, 130, 246, 0.3)', 
                  textTransform: 'none', 
                  borderRadius: 2,
                  '&:hover': { bgcolor: 'action.selected', borderColor: '#3B82F6' }
                }}
              >
                Editar
              </Button>
              <Button 
                variant="outlined" 
                startIcon={<DeleteIcon />}
                onClick={() => handleDelete(user.id)} 
                disabled={user.username === 'admin'}
                sx={{ 
                  color: '#EF4444', 
                  borderColor: 'rgba(239, 68, 68, 0.3)', 
                  textTransform: 'none', 
                  borderRadius: 2,
                  '&:hover': { bgcolor: 'action.selected', borderColor: '#EF4444' },
                  '&.Mui-disabled': { color: 'rgba(255,255,255,0.2)', borderColor: 'divider' }
                }}
              >
                Eliminar
              </Button>
            </Box>
          </Card>
        ))}
        {filteredUsers.length === 0 && !isLoading && (
          <Box p={6} textAlign="center" color="text.secondary">
            No se encontraron usuarios
          </Box>
        )}
      </Box>

      {/* Modal CRUD */}
      <Dialog 
        open={modalOpen} 
        onClose={() => setModalOpen(false)} 
        maxWidth="sm" 
        fullWidth 
        PaperProps={{ 
          sx: { 
            bgcolor: 'background.paper', 
            backdropFilter: 'blur(16px)',
            borderRadius: 4, 
            border: '1px solid divider',
            backgroundImage: 'linear-gradient(to bottom, rgba(59, 130, 246, 0.03), transparent)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)'
          } 
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: 'text.primary', borderBottom: '1px solid divider', pb: 2.5, pt: 3.5, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 48, height: 48, borderRadius: 2, background: 'linear-gradient(135deg, #3B82F6 0%, #6366F1 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 16px -4px rgba(59, 130, 246, 0.4)' }}>
            <ManageAccountsIcon sx={{ color: '#fff', fontSize: 28 }} />
          </Box>
          <Box>
            {editingUser?.id ? 'Editar Cuenta de Usuario' : 'Crear Nueva Cuenta'}
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400, letterSpacing: 0.2 }}>
              {editingUser?.id ? 'Actualiza los datos del usuario en el sistema.' : 'Ingresa los datos para autorizar un nuevo usuario.'}
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ mt: 3, overflowY: 'visible' }}>
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <TextField
                fullWidth label="Nombre de Usuario (Username)" size="medium"
                value={editingUser?.username || ''}
                onChange={(e) => setEditingUser({ ...editingUser, username: e.target.value })}
                InputProps={{ 
                  startAdornment: <InputAdornment position="start"><PersonIcon sx={{ color: 'text.secondary' }}/></InputAdornment>,
                }}
                sx={{ 
                  '& .MuiOutlinedInput-root': { bgcolor: 'action.hover', borderRadius: 2, transition: 'all 0.3s ease', '& fieldset': { borderColor: 'divider' }, '&:hover fieldset': { borderColor: 'divider' }, '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 } },
                  '& input:-webkit-autofill': { WebkitBoxShadow: '0 0 0 100px #0F172A inset', WebkitTextFillColor: 'text.primary' }
                }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth label="Correo Electrónico" size="medium"
                value={editingUser?.email || ''}
                onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                InputProps={{ 
                  startAdornment: <InputAdornment position="start"><EmailIcon sx={{ color: 'text.secondary' }}/></InputAdornment>,
                }}
                sx={{ 
                  '& .MuiOutlinedInput-root': { bgcolor: 'action.hover', borderRadius: 2, transition: 'all 0.3s ease', '& fieldset': { borderColor: 'divider' }, '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' }, '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 } },
                  '& input:-webkit-autofill': { WebkitBoxShadow: '0 0 0 100px #0F172A inset', WebkitTextFillColor: 'text.primary' }
                }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth label={editingUser?.id ? "Nueva Contraseña (Opcional)" : "Contraseña"} size="medium" type="password"
                value={editingUser?.password || ''}
                onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                InputProps={{ 
                  startAdornment: <InputAdornment position="start"><LockIcon sx={{ color: 'text.secondary' }}/></InputAdornment>,
                }}
                sx={{ 
                  '& .MuiOutlinedInput-root': { bgcolor: 'action.hover', borderRadius: 2, transition: 'all 0.3s ease', '& fieldset': { borderColor: 'divider' }, '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' }, '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 } },
                  '& input:-webkit-autofill': { WebkitBoxShadow: '0 0 0 100px #0F172A inset', WebkitTextFillColor: 'text.primary' }
                }}
              />
            </Grid>
            <Grid item xs={6}>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block', fontWeight: 600 }}>Nivel de Acceso (Rol)</Typography>
              <Select
                fullWidth size="medium"
                value={editingUser?.role || 'viewer'}
                onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                sx={{ 
                  bgcolor: 'action.hover', borderRadius: 2, color: 'text.primary',
                  '& fieldset': { borderColor: 'divider' }, '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' }, '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 }
                }}
                MenuProps={{ PaperProps: { sx: { bgcolor: '#1E293B', border: '1px solid divider', '& .MuiMenuItem-root:hover': { bgcolor: 'divider' } } } }}
              >
                <MenuItem value="admin">Administrador (Total)</MenuItem>
                <MenuItem value="operator">Operador (Escritura)</MenuItem>
                <MenuItem value="viewer">Visualizador (Lectura)</MenuItem>
              </Select>
            </Grid>
            <Grid item xs={6}>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block', fontWeight: 600 }}>Estado de la Cuenta</Typography>
              <Select
                fullWidth size="medium"
                value={editingUser?.is_active !== false ? 'true' : 'false'}
                onChange={(e) => setEditingUser({ ...editingUser, is_active: e.target.value === 'true' })}
                sx={{ 
                  bgcolor: 'action.hover', borderRadius: 2, color: 'text.primary',
                  '& fieldset': { borderColor: 'divider' }, '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' }, '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 }
                }}
                MenuProps={{ PaperProps: { sx: { bgcolor: '#1E293B', border: '1px solid divider', '& .MuiMenuItem-root:hover': { bgcolor: 'divider' } } } }}
              >
                <MenuItem value="true">Activo</MenuItem>
                <MenuItem value="false">Inactivo (Suspendido)</MenuItem>
              </Select>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 2, borderTop: '1px solid divider' }}>
          <Button onClick={() => setModalOpen(false)} sx={{ color: 'text.secondary', textTransform: 'none', fontWeight: 600, mr: 1, '&:hover': { bgcolor: 'divider' } }}>Cancelar</Button>
          <Button onClick={handleSave} variant="contained" sx={{ background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)', textTransform: 'none', fontWeight: 600, px: 4, py: 1, borderRadius: 2, boxShadow: '0 4px 14px 0 rgba(59, 130, 246, 0.39)', '&:hover': { transform: 'translateY(-1px)', boxShadow: '0 6px 20px rgba(59, 130, 246, 0.5)' } }}>
            {editingUser?.id ? 'Guardar Cambios' : 'Crear Usuario'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
