import { toast } from 'react-toastify'
import { useState, useRef, useEffect } from 'react'
import { 
  Box, Typography, Card, CardContent, Grid, Avatar, IconButton, 
  Button, TextField, Divider, InputAdornment, Tooltip, CircularProgress, Alert, Stack
} from '@mui/material'
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera'
import EmailIcon from '@mui/icons-material/Email'
import PersonIcon from '@mui/icons-material/Person'
import BadgeIcon from '@mui/icons-material/Badge'
import SaveIcon from '@mui/icons-material/Save'
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser'
import PhoneIcon from '@mui/icons-material/Phone'
import LockIcon from '@mui/icons-material/Lock'
import EditIcon from '@mui/icons-material/Edit'
import CancelIcon from '@mui/icons-material/Cancel'
import { useAuth } from '../context/AuthContext'
import { useQuery, useMutation } from '@tanstack/react-query'
import { usersApi } from '../api'

export function ProfilePage() {
  const { user: authUser } = useAuth()
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [successMsg, setSuccessMsg] = useState('')
  const [isEditing, setIsEditing] = useState(false)

  const { data: profile, isLoading, refetch } = useQuery({
    queryKey: ['profile'],
    queryFn: usersApi.getMe,
  })

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    email: '',
    password: '',
    current_password: ''
  })

  useEffect(() => {
    if (profile) {
      setFormData({
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        phone: profile.phone || '',
        email: profile.email || '',
        password: '', current_password: ''
      })
    }
  }, [profile])

  const mutation = useMutation({
    mutationFn: usersApi.updateMe,
    onSuccess: () => {
      setSuccessMsg('Perfil actualizado correctamente')
      setTimeout(() => setSuccessMsg(''), 3000)
      setIsEditing(false)
      refetch()
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Error al actualizar el perfil')
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleSave = () => {
    const updateData: any = { ...formData }
    if (!updateData.password) {
      delete updateData.password
      delete updateData.current_password
    }
    mutation.mutate(updateData)
  }

  const handleCancel = () => {
    if (profile) {
      setFormData({
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        phone: profile.phone || '',
        email: profile.email || '',
        password: '', current_password: ''
      })
    }
    setIsEditing(false)
  }

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      const url = URL.createObjectURL(file)
      setAvatarUrl(url)
    }
  }

  const handleUploadClick = () => {
    if (!isEditing) return
    fileInputRef.current?.click()
  }

  if (isLoading) return <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box>

  const displayUsername = profile?.username || authUser?.username || 'Usuario'
  const displayRole = profile?.role || authUser?.role || 'viewer'

  return (
    <Box sx={{ color: 'text.primary', maxWidth: 1000, mx: 'auto', pb: 6 }}>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Box>
          <Typography variant="h4" fontWeight={800} sx={{ mb: 0.5, letterSpacing: '-0.5px' }}>
            Mi Perfil
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Administra tu información personal y personaliza tu cuenta.
          </Typography>
        </Box>
        
        {isEditing ? (
          <Stack direction="row" spacing={2}>
            <Button
              variant="outlined"
              startIcon={<CancelIcon />}
              onClick={handleCancel}
              disabled={mutation.isPending}
              sx={{
                color: 'text.secondary', borderColor: 'rgba(255,255,255,0.2)', textTransform: 'none', borderRadius: 2, px: 3, py: 1, fontWeight: 600,
                '&:hover': { borderColor: 'rgba(255,255,255,0.5)', bgcolor: 'divider' }
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="contained"
              startIcon={mutation.isPending ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
              onClick={handleSave}
              disabled={mutation.isPending}
              sx={{
                bgcolor: '#3B82F6', textTransform: 'none', borderRadius: 2, px: 3, py: 1, fontWeight: 600,
                boxShadow: '0 4px 14px 0 rgba(59, 130, 246, 0.39)',
                '&:hover': { bgcolor: '#2563EB', boxShadow: '0 6px 20px rgba(59,130,246,0.23)' }
              }}
            >
              {mutation.isPending ? 'Guardando...' : 'Guardar'}
            </Button>
          </Stack>
        ) : (
          <Button
            variant="contained"
            startIcon={<EditIcon />}
            onClick={() => setIsEditing(true)}
            sx={{
              bgcolor: '#10B981', textTransform: 'none', borderRadius: 2, px: 3, py: 1, fontWeight: 600,
              boxShadow: '0 4px 14px 0 rgba(16, 185, 129, 0.39)',
              '&:hover': { bgcolor: '#059669', boxShadow: '0 6px 20px rgba(16,185,129,0.23)' }
            }}
          >
            Editar Perfil
          </Button>
        )}
      </Box>

      {successMsg && (
        <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>{successMsg}</Alert>
      )}

      <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', overflow: 'visible', position: 'relative' }}>
        {/* Portada (Banner) */}
        <Box 
          sx={{ 
            height: 160, 
            background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
            borderTopLeftRadius: 12,
            borderTopRightRadius: 12,
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          <Box sx={{ position: 'absolute', top: -50, right: -50, width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle, rgba(59,130,246,0.2) 0%, rgba(0,0,0,0) 70%)' }} />
        </Box>

        <CardContent sx={{ pt: 0, px: { xs: 2, md: 5 }, pb: 5 }}>
          <Grid container spacing={4}>
            {/* Columna Izquierda: Avatar y Rol */}
            <Grid item xs={12} md={4} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Box sx={{ position: 'relative', mt: -8, mb: 3 }}>
                <Avatar 
                  src={avatarUrl || undefined}
                  sx={{ 
                    width: 140, 
                    height: 140, 
                    bgcolor: avatarUrl ? 'transparent' : 'primary.main', 
                    fontSize: '3rem', 
                    fontWeight: 700, 
                    border: '6px solid background.paper',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.5)'
                  }}
                >
                  {!avatarUrl && displayUsername.substring(0, 2).toUpperCase()}
                </Avatar>
                
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleImageChange}
                  accept="image/png, image/jpeg, image/webp"
                  style={{ display: 'none' }} 
                />

                {isEditing && (
                  <Tooltip title="Cambiar foto de perfil" placement="right">
                    <IconButton 
                      onClick={handleUploadClick}
                      sx={{ 
                        position: 'absolute', bottom: 4, right: 4, 
                        bgcolor: '#3B82F6', color: '#fff', 
                        boxShadow: '0 4px 12px action.hover',
                        '&:hover': { bgcolor: '#2563EB' } 
                      }}
                      size="small"
                    >
                      <PhotoCameraIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
              
              <Typography variant="h5" fontWeight={800} gutterBottom sx={{ textTransform: 'capitalize' }}>
                {displayUsername}
              </Typography>
              
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3, color: '#10B981', bgcolor: 'rgba(16, 185, 129, 0.1)', px: 1.5, py: 0.5, borderRadius: 2, border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                <VerifiedUserIcon fontSize="small" />
                <Typography variant="caption" fontWeight={700} sx={{ letterSpacing: 0.5 }}>
                  {displayRole === 'admin' ? 'ADMINISTRADOR PRINCIPAL' : displayRole === 'operator' ? 'OPERADOR' : 'VISUALIZADOR'}
                </Typography>
              </Box>

              <Divider sx={{ width: '100%', borderColor: 'divider', mb: 3 }} />
              
              <Box sx={{ width: '100%' }}>
                <Typography variant="overline" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 1 }}>
                  Detalles de la cuenta
                </Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2" color="text.secondary">Estado:</Typography>
                  <Typography variant="body2" color="success.main" fontWeight={600}>{profile?.is_active ? 'Activo' : 'Inactivo'}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2" color="text.secondary">Miembro desde:</Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '---'}
                  </Typography>
                </Box>
              </Box>
            </Grid>
            
            {/* Columna Derecha: Formulario */}
            <Grid item xs={12} md={8} sx={{ pt: { xs: 4, md: 5 } }}>
              <Typography variant="h6" fontWeight={700} sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 1 }}>
                Información Personal
              </Typography>
              
              <Grid container spacing={3}>
                <Grid item xs={12} sm={6}>
                  <TextField 
                    fullWidth 
                    label="Nombres" 
                    name="first_name"
                    value={formData.first_name} 
                    onChange={handleChange}
                    disabled={!isEditing}
                    variant="outlined"
                    InputProps={{ 
                      sx: { bgcolor: 'action.hover', color: 'text.primary', borderRadius: 2 },
                      startAdornment: <InputAdornment position="start"><BadgeIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>
                    }} 
                    InputLabelProps={{ sx: { color: 'text.secondary' } }} 
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField 
                    fullWidth 
                    label="Apellidos" 
                    name="last_name"
                    value={formData.last_name} 
                    onChange={handleChange}
                    disabled={!isEditing}
                    variant="outlined"
                    InputProps={{ 
                      sx: { bgcolor: 'action.hover', color: 'text.primary', borderRadius: 2 },
                      startAdornment: <InputAdornment position="start"><BadgeIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>
                    }} 
                    InputLabelProps={{ sx: { color: 'text.secondary' } }} 
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField 
                    fullWidth 
                    label="Nombre de Usuario (Login)" 
                    value={displayUsername} 
                    disabled 
                    helperText={isEditing ? "El nombre de usuario no puede ser modificado." : ""}
                    InputProps={{ 
                      sx: { bgcolor: 'action.hover', color: 'text.secondary', borderRadius: 2 },
                      startAdornment: <InputAdornment position="start"><PersonIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>
                    }} 
                    InputLabelProps={{ sx: { color: 'text.secondary' } }} 
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField 
                    fullWidth 
                    label="Teléfono / Celular" 
                    name="phone"
                    value={formData.phone} 
                    onChange={handleChange}
                    disabled={!isEditing}
                    InputProps={{ 
                      sx: { bgcolor: 'action.hover', color: 'text.primary', borderRadius: 2 },
                      startAdornment: <InputAdornment position="start"><PhoneIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>
                    }} 
                    InputLabelProps={{ sx: { color: 'text.secondary' } }} 
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField 
                    fullWidth 
                    label="Rol del Sistema" 
                    value={displayRole === 'admin' ? 'Administrador' : displayRole === 'operator' ? 'Operador' : 'Visualizador'} 
                    disabled
                    InputProps={{ 
                      sx: { bgcolor: 'action.hover', color: 'text.secondary', borderRadius: 2 },
                      startAdornment: <InputAdornment position="start"><VerifiedUserIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>
                    }} 
                    InputLabelProps={{ sx: { color: 'text.secondary' } }} 
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField 
                    fullWidth 
                    label="Correo Electrónico" 
                    name="email"
                    value={formData.email} 
                    onChange={handleChange}
                    disabled={!isEditing}
                    InputProps={{ 
                      sx: { bgcolor: 'action.hover', color: 'text.primary', borderRadius: 2 },
                      startAdornment: <InputAdornment position="start"><EmailIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>
                    }} 
                    InputLabelProps={{ sx: { color: 'text.secondary' } }} 
                  />
                </Grid>
                {isEditing && (
                  <Grid item xs={12}>
                    <Divider sx={{ my: 2, borderColor: 'divider' }} />
                    <Typography variant="subtitle2" sx={{ mb: 2, color: 'text.secondary' }}>Cambiar Contraseña (opcional)</Typography>
                    <TextField 
                      fullWidth 
                      label="Contraseña Actual" 
                      name="current_password"
                      type="password"
                      value={formData.current_password} 
                      onChange={handleChange}
                      placeholder="Solo si va a cambiarla"
                      sx={{ mb: 2 }}
                      InputProps={{ 
                        sx: { bgcolor: 'action.hover', color: 'text.primary', borderRadius: 2 },
                        startAdornment: <InputAdornment position="start"><LockIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>
                      }} 
                      InputLabelProps={{ sx: { color: 'text.secondary' } }} 
                    />
                    <TextField 
                      fullWidth 
                      label="Nueva Contraseña" 
                      name="password"
                      type="password"
                      value={formData.password} 
                      onChange={handleChange}
                      placeholder="Dejar en blanco para mantener actual"
                      InputProps={{ 
                        sx: { bgcolor: 'action.hover', color: 'text.primary', borderRadius: 2 },
                        startAdornment: <InputAdornment position="start"><LockIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>
                      }} 
                      InputLabelProps={{ sx: { color: 'text.secondary' } }} 
                    />
                  </Grid>
                )}
              </Grid>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    </Box>
  )
}
