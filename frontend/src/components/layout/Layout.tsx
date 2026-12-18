import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Box, Drawer, AppBar, Toolbar, Typography, List, ListItem,
  ListItemButton, ListItemIcon, ListItemText, Chip, IconButton,
  Tooltip, Avatar, Badge, Menu, MenuItem, useMediaQuery, useTheme,
  Divider, Popover, Button
} from '@mui/material'
import { useTranslation } from 'react-i18next'
import DashboardIcon from '@mui/icons-material/Dashboard'
import RouterIcon from '@mui/icons-material/Router'
import DeviceHubIcon from '@mui/icons-material/DeviceHub'
import SettingsEthernetIcon from '@mui/icons-material/SettingsEthernet'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import HistoryIcon from '@mui/icons-material/History'
import PeopleIcon from '@mui/icons-material/People'
import LayersIcon from '@mui/icons-material/Layers'
import EventNoteIcon from '@mui/icons-material/EventNote'
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts'
import SettingsIcon from '@mui/icons-material/Settings'
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone'
import CircleIcon from '@mui/icons-material/Circle'
import MenuIcon from '@mui/icons-material/Menu'
import PersonIcon from '@mui/icons-material/Person'
import LogoutIcon from '@mui/icons-material/Logout'
import { useQuery } from '@tanstack/react-query'
import { useState, useEffect } from 'react'
import { alertsApi } from '../../api'
import { useAuth } from '../../context/AuthContext'
import { useWebSockets } from '../../hooks/useWebSockets'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

const DRAWER_WIDTH = 260

const NAV_MONITORING = [
  { label: 'sidebar.dashboard', path: '/dashboard', icon: <DashboardIcon fontSize="small" /> },
  { label: 'Puertos PON', path: '/ports', icon: <SettingsEthernetIcon fontSize="small" /> },
  { label: 'sidebar.topology', path: '/topology', icon: <DeviceHubIcon fontSize="small" /> },
  { label: 'sidebar.olt', path: '/olts', icon: <RouterIcon fontSize="small" /> },
  { label: 'sidebar.onu', path: '/onus', icon: <DeviceHubIcon fontSize="small" /> },
  { label: 'sidebar.alerts', path: '/alerts', icon: <WarningAmberIcon fontSize="small" />, alert: true },
  { label: 'sidebar.history', path: '/history', icon: <HistoryIcon fontSize="small" /> },
]

const NAV_ADMIN = [
  { label: 'sidebar.clients', path: '/clients', icon: <PeopleIcon fontSize="small" /> },
  { label: 'sidebar.plans', path: '/plans', icon: <LayersIcon fontSize="small" /> },
  { label: 'sidebar.events', path: '/events', icon: <EventNoteIcon fontSize="small" /> },
  { label: 'sidebar.users', path: '/users', icon: <ManageAccountsIcon fontSize="small" /> },
]

export function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const { t, i18n } = useTranslation()

  // Activar WebSockets globales
  useWebSockets()

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [notifAnchorEl, setNotifAnchorEl] = useState<null | HTMLElement>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const openMenu = Boolean(anchorEl)
  const openNotif = Boolean(notifAnchorEl)

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => setAnchorEl(event.currentTarget)
  const handleMenuClose = () => setAnchorEl(null)
  const handleNotifClick = (event: React.MouseEvent<HTMLElement>) => setNotifAnchorEl(event.currentTarget)
  const handleNotifClose = () => setNotifAnchorEl(null)

  const handleLogout = () => {
    handleMenuClose()
    logout()
  }

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen)
  }

  const { data: alertSummary } = useQuery({
    queryKey: ['alerts', 'summary'],
    queryFn: alertsApi.summary,
    refetchInterval: 30_000,
  })

  // Fetch recent alerts for the notifications menu (only if open, or fetch normally)
  const { data: recentAlerts = [] } = useQuery({
    queryKey: ['alerts', 'recent'],
    queryFn: () => alertsApi.list({ limit: 5 }),
    refetchInterval: 30_000,
  })



  const renderNavSection = (items: typeof NAV_MONITORING, titleKey: string) => (
    <Box sx={{ mb: 2 }}>
      <Typography variant="overline" sx={{ px: 3, color: 'text.secondary', fontWeight: 600, letterSpacing: 1 }}>
        {t(titleKey)}
      </Typography>
      <List sx={{ px: 1.5, pt: 1 }}>
        {items.map((item) => {
          // Hide 'Usuarios' if user is not admin
          if (item.label === 'sidebar.users' && user?.role !== 'admin') {
            return null
          }
          const active = location.pathname.startsWith(item.path)
          return (
            <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                onClick={() => navigate(item.path)}
                selected={active}
                sx={{
                  borderRadius: 2,
                  py: 1,
                  px: 2,
                  '&.Mui-selected': {
                    bgcolor: 'rgba(59, 130, 246, 0.15)',
                    color: 'primary.main',
                    borderLeft: '4px solid',
                    borderColor: 'primary.main',
                    '& .MuiListItemIcon-root': { color: 'primary.main' },
                    '&:hover': { bgcolor: 'rgba(59, 130, 246, 0.25)' },
                  },
                  '&:not(.Mui-selected)': {
                    borderLeft: '4px solid transparent',
                    color: 'text.secondary',
                    '&:hover': {
                      bgcolor: 'rgba(255, 255, 255, 0.05)',
                      color: 'text.primary',
                      '& .MuiListItemIcon-root': { color: 'text.primary' }
                    }
                  }
                }}
              >
                <ListItemIcon sx={{ minWidth: 36, color: 'inherit' }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={t(item.label)}
                  primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: active ? 600 : 500 }}
                />
                {item.alert && alertSummary && alertSummary.critical > 0 && (
                  <CircleIcon sx={{ fontSize: 10, color: 'error.main', ml: 1 }} />
                )}
              </ListItemButton>
            </ListItem>
          )
        })}
      </List>
    </Box>
  )

  const drawerContent = (
    <>
      {/* Logo */}
      <Box sx={{ px: 3, py: 3, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <svg width="42" height="42" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="9" fill="#3B82F6"/><path d="M7 19a11 11 0 0 1 22 0M12 19a6 6 0 0 1 12 0" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round"/><circle cx="18" cy="20" r="2.6" fill="#fff"/><path d="M18 22v7" stroke="#fff" strokeWidth="2.8" strokeLinecap="round"/></svg>
        <Box>
          <Typography variant="body1" fontWeight={800} color="text.primary" lineHeight={1.2}>
            VIGÍA
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
            Monitoreo de redes GPON
          </Typography>
        </Box>
      </Box>

      {renderNavSection(NAV_MONITORING, 'sidebar.monitoring')}
      {renderNavSection(NAV_ADMIN, 'sidebar.administration')}
    </>
  )

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* ── Sidebar ─────────────────────────────────────────── */}
      <Box
        component="nav"
        sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant={isMobile ? 'temporary' : 'permanent'}
          open={isMobile ? mobileOpen : true}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true, // Better open performance on mobile.
          }}
          sx={{
            display: { xs: 'block', md: 'block' },
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              bgcolor: 'background.paper',
              borderRight: '1px solid',
              borderColor: 'divider',
            },
          }}
        >
          {drawerContent}
        </Drawer>
      </Box>

      {/* ── Contenido principal ──────────────────────────────── */}
      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', width: { xs: '100%', md: `calc(100% - ${DRAWER_WIDTH}px)` } }}>
        {/* Topbar */}
        <AppBar position="static" elevation={0} sx={{ bgcolor: 'transparent', borderBottom: '1px solid divider' }}>
          <Toolbar sx={{ px: { xs: 2, md: 4 }, minHeight: '70px !important' }}>
            {isMobile && (
              <IconButton
                color="inherit"
                aria-label="open drawer"
                edge="start"
                onClick={handleDrawerToggle}
                sx={{ mr: 2 }}
              >
                <MenuIcon />
              </IconButton>
            )}

            {/* Espaciador */}
            <Box sx={{ flexGrow: 1 }} />

            <Typography sx={{ mr: 3, fontWeight: 600, whiteSpace: 'nowrap' }}>{user?.isp}</Typography>
            {/* Acciones derecha */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <Chip
                icon={<CircleIcon sx={{ fontSize: '10px !important', color: '#4CAF50' }} />}
                label={t('layout.realtime')}
                size="small"
                sx={{ bgcolor: 'rgba(76, 175, 80, 0.1)', color: '#4CAF50', border: '1px solid rgba(76, 175, 80, 0.2)', fontWeight: 600 }}
              />
              
              <Tooltip title="Notificaciones">
                <IconButton onClick={handleNotifClick} sx={{ color: 'text.secondary' }}>
                  <Badge color="error" variant="dot" invisible={!alertSummary || alertSummary.total_active === 0}>
                    <NotificationsNoneIcon />
                  </Badge>
                </IconButton>
              </Tooltip>

              <Popover
                open={openNotif}
                anchorEl={notifAnchorEl}
                onClose={handleNotifClose}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                PaperProps={{
                  sx: { mt: 1, width: 320, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', backgroundImage: 'none' }
                }}
              >
                <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid divider' }}>
                  <Typography variant="subtitle2" fontWeight={600}>Notificaciones</Typography>
                  {alertSummary && alertSummary.total_active > 0 && (
                    <Chip size="small" label={`${alertSummary.total_active} nuevas`} color="error" sx={{ height: 20, fontSize: '0.7rem' }} />
                  )}
                </Box>
                <List sx={{ p: 0, maxHeight: 300, overflow: 'auto' }}>
                  {recentAlerts.length === 0 ? (
                    <Box sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary">No hay notificaciones recientes</Typography>
                    </Box>
                  ) : (
                    recentAlerts.map((alert: any) => (
                      <ListItemButton key={alert.id} onClick={() => { handleNotifClose(); navigate('/alerts'); }} sx={{ borderBottom: '1px solid rgba(255,255,255,0.02)', py: 1.5 }}>
                        <ListItemIcon sx={{ minWidth: 40 }}>
                          <CircleIcon sx={{ fontSize: 12, color: alert.severity === 'CRITICAL' ? 'error.main' : 'warning.main' }} />
                        </ListItemIcon>
                        <ListItemText
                          primary={alert.message}
                          secondary={formatDistanceToNow(new Date(alert.created_at), { addSuffix: true, locale: es })}
                          primaryTypographyProps={{ variant: 'body2', fontWeight: 500, sx: { wordBreak: 'break-word' } }}
                          secondaryTypographyProps={{ variant: 'caption', fontSize: '0.7rem', mt: 0.5 }}
                        />
                      </ListItemButton>
                    ))
                  )}
                </List>
                <Box sx={{ p: 1, borderTop: '1px solid divider' }}>
                  <Button fullWidth size="small" onClick={() => { handleNotifClose(); navigate('/alerts'); }}>
                    Ver todas las alertas
                  </Button>
                </Box>
              </Popover>

              <Box
                onClick={handleMenuClick}
                sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer', p: 0.5, borderRadius: 2, '&:hover': { bgcolor: 'divider' } }}
              >
                <Avatar sx={{ bgcolor: 'primary.main', width: 34, height: 34, fontSize: '0.9rem', fontWeight: 600 }}>
                  {user?.username ? user.username.substring(0, 2).toUpperCase() : 'U'}
                </Avatar>
                <Typography variant="body2" fontWeight={600} color="text.primary" sx={{ display: { xs: 'none', sm: 'block' } }}>
                  {user?.username || 'Usuario'}
                </Typography>
              </Box>
              <Menu
                anchorEl={anchorEl}
                open={openMenu}
                onClose={handleMenuClose}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                PaperProps={{
                  sx: { bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', mt: 1, minWidth: 200, backgroundImage: 'none' }
                }}
              >
                <Box sx={{ px: 2, py: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ textTransform: 'capitalize' }}>
                    {user?.username || 'Usuario'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                    {user?.role === 'admin' ? 'Administrador' : user?.role === 'operator' ? 'Operador' : 'Visualizador'}
                  </Typography>
                </Box>
                <Divider sx={{ borderColor: 'divider' }} />
                <MenuItem onClick={() => { handleMenuClose(); navigate('/profile'); }} sx={{ py: 1.5, fontSize: '0.9rem' }}>
                  <ListItemIcon><PersonIcon fontSize="small" sx={{ color: 'text.secondary' }} /></ListItemIcon>
                  Mi Perfil
                </MenuItem>
                <Divider sx={{ borderColor: 'divider' }} />
                <MenuItem onClick={handleLogout} sx={{ color: '#ef4444', py: 1.5, fontSize: '0.9rem', fontWeight: 500 }}>
                  <ListItemIcon><LogoutIcon fontSize="small" sx={{ color: '#ef4444' }} /></ListItemIcon>
                  Cerrar sesión
                </MenuItem>
              </Menu>
            </Box>
          </Toolbar>
        </AppBar>

        {/* Página activa */}
        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'auto', bgcolor: 'background.default' }}>
          <Box sx={{ flexGrow: 1, p: { xs: 2, md: 4 } }}>
            <Outlet />
          </Box>


          {/* Footer */}
          <Box component="footer" sx={{
            py: 3, px: { xs: 2, md: 4 },
            borderTop: '1px solid divider',
            mt: 'auto',
            textAlign: 'center',
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 1
          }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>
              VIGÍA 0.2, avance del MVP. La red de prueba es simulada.
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
              Grupo 6, ESPE
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
