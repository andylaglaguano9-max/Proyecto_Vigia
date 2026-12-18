import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  InputAdornment,
  IconButton,
  Fade,
  CircularProgress
} from '@mui/material'
import { Visibility, VisibilityOff, Router as RouterIcon } from '@mui/icons-material'
import { authApi } from '../api'
import { useAuth } from '../context/AuthContext'

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    
    try {
      const formData = new FormData()
      formData.append('username', username)
      formData.append('password', password)
      
      const data = await authApi.login(formData)
      login(data.access_token)
      navigate('/dashboard')
    } catch (err: any) {
      if (err.response?.status === 401) {
        setError('Usuario o contraseña incorrectos.')
      } else if (err.response?.data?.detail) {
        setError(err.response.data.detail)
      } else {
        setError('Error al conectar con el servidor.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at 50% 50%, #111827 0%, #030712 100%)',
        position: 'relative',
        overflow: 'hidden',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: '-20%',
          left: '-10%',
          width: '50%',
          height: '50%',
          background: 'radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%)',
          filter: 'blur(60px)',
          animation: 'pulse 10s ease-in-out infinite alternate',
        },
        '&::after': {
          content: '""',
          position: 'absolute',
          bottom: '-20%',
          right: '-10%',
          width: '50%',
          height: '50%',
          background: 'radial-gradient(circle, rgba(16,185,129,0.1) 0%, transparent 70%)',
          filter: 'blur(60px)',
        },
        '@keyframes pulse': {
          '0%': { transform: 'scale(1)', opacity: 0.8 },
          '100%': { transform: 'scale(1.2)', opacity: 1 },
        }
      }}
    >
      <Fade in={true} timeout={1000}>
        <Card 
          sx={{ 
            maxWidth: 420, 
            width: '100%', 
            mx: 2, 
            p: { xs: 2, md: 4 }, 
            bgcolor: 'background.paper',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.1)', 
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
            borderRadius: 4,
            position: 'relative',
            zIndex: 1
          }}
        >
          <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
            <Box mb={4} display="flex" flexDirection="column" alignItems="center" textAlign="center">
              <Box
                sx={{
                  width: 60,
                  height: 60,
                  borderRadius: 3,
                  background: 'linear-gradient(135deg, #3B82F6 0%, #6366F1 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mb: 2,
                  boxShadow: '0 10px 25px -5px rgba(59, 130, 246, 0.5)'
                }}
              >
                <RouterIcon sx={{ color: '#fff', fontSize: 32 }} />
              </Box>
              <Typography variant="h4" color="text.primary" fontWeight={800} letterSpacing={0.5}>
                VIGÍA
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, letterSpacing: 0.5 }}>
                Panel de Administración FTTH
              </Typography>
            </Box>

            {error && (
              <Fade in={!!error}>
                <Alert 
                  severity="error" 
                  sx={{ 
                    mb: 3, 
                    bgcolor: 'rgba(239, 68, 68, 0.1)', 
                    color: '#FCA5A5', 
                    border: '1px solid rgba(239, 68, 68, 0.2)',
                    '& .MuiAlert-icon': { color: '#F87171' }
                  }}
                >
                  {error}
                </Alert>
              </Fade>
            )}

            <form onSubmit={handleSubmit}>
              <TextField
                fullWidth
                label="Usuario"
                variant="outlined"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                disabled={loading}
                sx={{ 
                  mb: 2.5,
                  '& .MuiOutlinedInput-root': { 
                    bgcolor: 'action.hover',
                    color: 'text.primary',
                    transition: 'all 0.3s ease',
                    '& fieldset': { borderColor: 'divider' },
                    '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                    '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 },
                    '&.Mui-focused': { bgcolor: 'action.hover' }
                  },
                  '& .MuiInputLabel-root': { color: 'text.secondary' }
                }}
              />
              <TextField
                fullWidth
                label="Contraseña"
                type={showPassword ? 'text' : 'password'}
                variant="outlined"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                sx={{ 
                  mb: 4,
                  '& .MuiOutlinedInput-root': { 
                    bgcolor: 'action.hover',
                    color: 'text.primary',
                    transition: 'all 0.3s ease',
                    '& fieldset': { borderColor: 'divider' },
                    '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                    '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 },
                    '&.Mui-focused': { bgcolor: 'action.hover' }
                  },
                  '& .MuiInputLabel-root': { color: 'text.secondary' }
                }}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton 
                        onClick={() => setShowPassword(!showPassword)} 
                        edge="end" 
                        size="small"
                        sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                      >
                        {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
              <Button
                type="submit"
                fullWidth
                variant="contained"
                size="large"
                disabled={loading}
                sx={{
                  py: 1.5,
                  fontWeight: 700,
                  fontSize: '1rem',
                  letterSpacing: 1,
                  background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
                  boxShadow: '0 4px 14px 0 rgba(59, 130, 246, 0.39)',
                  transition: 'all 0.2s ease',
                  '&:hover': { 
                    background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                    transform: 'translateY(-2px)',
                    boxShadow: '0 6px 20px rgba(59, 130, 246, 0.5)'
                  },
                  '&:disabled': {
                    background: 'divider',
                    color: 'rgba(255,255,255,0.3)'
                  }
                }}
              >
                {loading ? (
                  <Box display="flex" alignItems="center" gap={1}>
                    <CircularProgress size={20} color="inherit" />
                    Autenticando...
                  </Box>
                ) : (
                  'Ingresar al Sistema'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </Fade>
    </Box>
  )
}
