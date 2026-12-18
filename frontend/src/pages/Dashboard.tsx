import { useQuery } from '@tanstack/react-query'
import {
  Box, Grid, Card, CardContent, Typography, Chip,
  Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Paper, TextField, InputAdornment, CircularProgress,
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import RouterIcon from '@mui/icons-material/Router'
import DeviceHubIcon from '@mui/icons-material/DeviceHub'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ErrorIcon from '@mui/icons-material/Error'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, Label, LabelList } from 'recharts'
import { oltsApi, onusApi, alertsApi, healthApi } from '../api'
import { getRxQuality, signalColors, signalEmojis, statusColors } from '../theme'
import type { ONUSummary } from '../types'

function StatCard({ label, value, icon, color }: {
  label: string; value: number | string; icon: React.ReactNode; color?: string
}) {
  const mainColor = color || '#3B82F6'
  return (
    <Card 
      sx={{ 
        bgcolor: 'background.paper',
        borderRadius: 3,
        border: '1px solid',
        borderColor: 'divider',
        position: 'relative',
        overflow: 'hidden',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: `0 12px 20px -8px ${mainColor}40`,
          borderColor: `${mainColor}50`,
          '& .stat-icon-bg': {
            transform: 'scale(1.1) rotate(5deg)',
          }
        }
      }}
    >
      {/* Decorative gradient glow */}
      <Box 
        sx={{
          position: 'absolute', top: 0, left: 0, width: '40%', height: '100%',
          background: `linear-gradient(90deg, ${mainColor}15 0%, transparent 100%)`,
          pointerEvents: 'none'
        }}
      />
      
      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 }, position: 'relative', zIndex: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="overline" color="text.secondary" fontWeight={600} letterSpacing={0.5} display="block" mb={0.5}>
              {label}
            </Typography>
            <Typography variant="h4" color="text.primary" fontWeight={800} sx={{ textShadow: '0 2px 10px action.hover' }}>
              {value}
            </Typography>
          </Box>
          <Box 
            className="stat-icon-bg"
            sx={{ 
              color: mainColor,
              bgcolor: `${mainColor}15`,
              borderRadius: '12px',
              p: 1.2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'transform 0.3s ease',
              border: `1px solid ${mainColor}30`
            }}
          >
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  )
}

function RxBadge({ rx }: { rx: number | null }) {
  if (rx === null) return <Typography variant="caption" color="text.secondary">N/D</Typography>
  const quality = getRxQuality(rx)
  return (
    <Typography
      variant="caption"
      fontFamily='"JetBrains Mono", monospace'
      sx={{ color: signalColors[quality], fontWeight: 600 }}
    >
      {signalEmojis[quality]} {typeof rx === 'number' ? rx.toFixed(1) : '-'} dBm
    </Typography>
  )
}

function StatusChip({ status }: { status: string }) {
  const color = statusColors[status as keyof typeof statusColors] || statusColors.UNKNOWN
  return (
    <Chip
      label={status}
      size="small"
      sx={{
        bgcolor: `${color}22`,
        color: color,
        borderColor: `${color}44`,
        border: '1px solid',
        fontWeight: 600,
        fontSize: '0.7rem',
        height: 22,
      }}
    />
  )
}

export function Dashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<ONUSummary[] | null>(null)
  const [searching, setSearching] = useState(false)

  const { data: olts = [] } = useQuery({ queryKey: ['olts'], queryFn: oltsApi.list })
  const { data: onus = [] } = useQuery({ queryKey: ['onus'], queryFn: () => onusApi.list({ limit: 500 }), refetchInterval: 10000 })
  const { data: alertSummary } = useQuery({ queryKey: ['alerts', 'summary'], queryFn: alertsApi.summary })
  const { data: resources } = useQuery({ queryKey: ['resources'], queryFn: healthApi.resources, refetchInterval: 5000 })

  // Estadísticas
  const onlineCount = onus.filter((o) => o.status === 'ONLINE').length
  const offlineCount = onus.filter((o) => o.status === 'OFFLINE').length
  const powerFailCount = onus.filter((o) => o.status === 'POWER_FAIL').length
  const criticalRx = onus.filter((o) => o.rx_power !== null && o.rx_power < -27).length

  // Datos para Gráficos
  const statusData = useMemo(() => {
    return [
      { name: 'Online', value: onlineCount, color: '#10B981' },
      { name: 'Offline', value: offlineCount, color: '#EF4444' },
      { name: 'Corte Energía', value: powerFailCount, color: '#F59E0B' },
      { name: 'Otros', value: onus.length - onlineCount - offlineCount - powerFailCount, color: '#6B7280' },
    ].filter(d => d.value > 0)
  }, [onlineCount, offlineCount, powerFailCount, onus.length])

  const signalData = useMemo(() => {
    let exc = 0, good = 0, warn = 0, crit = 0
    onus.forEach(o => {
      if (o.rx_power === null) return
      if (o.rx_power >= -19) exc++
      else if (o.rx_power >= -25) good++
      else if (o.rx_power >= -27) warn++
      else crit++
    })
    return [
      { name: t('dashboard.excelent'), count: exc, color: '#10B981' },
      { name: t('dashboard.good'), count: good, color: '#3B82F6' },
      { name: t('dashboard.warning'), count: warn, color: '#F59E0B' },
      { name: t('dashboard.critical'), count: crit, color: '#EF4444' }
    ]
  }, [onus])

  const handleSearch = async (q: string) => {
    setSearch(q)
    if (q.length < 2) {
      setSearchResults(null)
      return
    }
    setSearching(true)
    try {
      const results = await onusApi.search(q)
      setSearchResults(results)
    } finally {
      setSearching(false)
    }
  }

  const displayedOnus = searchResults ?? onus.slice(0, 100)

  return (
    <Box>
      {/* ── Título ─────────────────────────────────────────── */}
      <Box mb={3}>
        <Typography variant="h2" color="text.primary" gutterBottom>
          {t('dashboard.title')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('dashboard.subtitle')}
        </Typography>
      </Box>

      {/* ── Estadísticas ───────────────────────────────────── */}
      <Grid container spacing={2} mb={3}>
        {resources && (
          <>
            <Grid item xs={6} sm={4} md={2}>
              <StatCard
                label="CPU Server"
                value={`${resources.cpu_percent}%`}
                icon={<CircularProgress variant="determinate" value={resources.cpu_percent} size={32} color={resources.cpu_percent > 80 ? 'error' : 'primary'} />}
                color={resources.cpu_percent > 80 ? '#EF4444' : '#3B82F6'}
              />
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <StatCard
                label={`RAM (${resources.ram_used_gb} / ${resources.ram_total_gb} GB)`}
                value={`${resources.ram_percent}%`}
                icon={<CircularProgress variant="determinate" value={resources.ram_percent} size={32} color={resources.ram_percent > 80 ? 'error' : 'secondary'} />}
                color={resources.ram_percent > 80 ? '#EF4444' : '#8B5CF6'}
              />
            </Grid>
          </>
        )}
        <Grid item xs={6} sm={4} md={2}>
          <StatCard
            label={t('dashboard.olts')}
            value={olts.length}
            icon={<RouterIcon sx={{ fontSize: 32 }} />}
            color="#3B82F6"
          />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard
            label={t('dashboard.total_onus')}
            value={onus.length}
            icon={<DeviceHubIcon sx={{ fontSize: 32 }} />}
          />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard
            label={t('dashboard.online')}
            value={onlineCount}
            icon={<CheckCircleIcon sx={{ fontSize: 32 }} />}
            color="#10B981"
          />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard
            label={t('dashboard.offline')}
            value={offlineCount}
            icon={<ErrorIcon sx={{ fontSize: 32 }} />}
            color={offlineCount > 0 ? '#EF4444' : undefined}
          />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard
            label={t('dashboard.alerts')}
            value={alertSummary?.total_active ?? 0}
            icon={<WarningAmberIcon sx={{ fontSize: 32 }} />}
            color={alertSummary && alertSummary.total_active > 0 ? '#F59E0B' : undefined}
          />
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <StatCard
            label={t('dashboard.critical_rx')}
            value={criticalRx}
            icon={<WarningAmberIcon sx={{ fontSize: 32 }} />}
            color={criticalRx > 0 ? '#EF4444' : undefined}
          />
        </Grid>
      </Grid>

      {/* ── Gráficos NOC ───────────────────────────────────── */}
      <Grid container spacing={3} mb={3}>
        {/* Gráfico de Estado */}
        <Grid item xs={12} md={4}>
          <Card sx={{ 
            height: '100%', 
            bgcolor: 'background.paper', 
            borderRadius: 3, 
            border: '1px solid divider',
            boxShadow: '0 4px 20px action.hover',
            backgroundImage: 'none'
          }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="subtitle2" fontWeight={800} color="text.secondary" letterSpacing={0.5} sx={{ mb: 3, textTransform: 'uppercase' }}>
                {t('dashboard.status_distribution')}
              </Typography>
              <Box sx={{ height: 240, width: '100%' }}>
                {onus.length === 0 ? (
                  <Box display="flex" height="100%" alignItems="center" justifyContent="center">
                    <Typography variant="body2" color="text.secondary">Sin datos</Typography>
                  </Box>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={65}
                        outerRadius={85}
                        paddingAngle={5}
                        dataKey="value"
                        stroke="none"
                      >
                        {statusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                        <Label 
                          value={onus.length} 
                          position="center" 
                          fill="#F8FAFC" 
                          style={{ fontSize: '32px', fontWeight: 800 }} 
                        />
                      </Pie>
                      <RechartsTooltip 
                        contentStyle={{ 
                          backgroundColor: 'rgba(15, 23, 42, 0.9)', 
                          backdropFilter: 'blur(10px)',
                          borderColor: 'divider', 
                          borderRadius: 12, 
                          boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
                          color: '#F8FAFC',
                          padding: '10px 15px'
                        }}
                        itemStyle={{ fontWeight: 600, color: '#F8FAFC' }}
                        cursor={false}
                      />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '0.8rem', fontWeight: 500, color: 'text.secondary' }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Gráfico de Señal */}
        <Grid item xs={12} md={8}>
          <Card sx={{ 
            height: '100%', 
            bgcolor: 'background.paper', 
            borderRadius: 3, 
            border: '1px solid divider',
            boxShadow: '0 4px 20px action.hover',
            backgroundImage: 'none'
          }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="subtitle2" fontWeight={800} color="text.secondary" letterSpacing={0.5} sx={{ mb: 3, textTransform: 'uppercase' }}>
                {t('dashboard.rx_quality')}
              </Typography>
              <Box sx={{ height: 240, width: '100%' }}>
                {onus.length === 0 ? (
                  <Box display="flex" height="100%" alignItems="center" justifyContent="center">
                    <Typography variant="body2" color="text.secondary">{t('dashboard.no_data')}</Typography>
                  </Box>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={signalData}
                      margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="divider" vertical={false} />
                      <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.5)' }} axisLine={false} tickLine={false} dy={10} />
                      <YAxis stroke="rgba(255,255,255,0.3)" tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.5)' }} allowDecimals={false} axisLine={false} tickLine={false} dx={-10} />
                      <RechartsTooltip 
                        cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                        contentStyle={{ 
                          backgroundColor: 'rgba(15, 23, 42, 0.9)', 
                          backdropFilter: 'blur(10px)',
                          borderColor: 'divider', 
                          borderRadius: 12, 
                          boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
                          color: '#F8FAFC',
                          padding: '10px 15px'
                        }}
                        itemStyle={{ fontWeight: 600, color: '#F8FAFC' }}
                      />
                      <Bar dataKey="count" name="ONUs" radius={[6, 6, 0, 0]} maxBarSize={60}>
                        {signalData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                        <LabelList dataKey="count" position="top" fill="rgba(255,255,255,0.8)" fontSize={14} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ── Buscador NOC ───────────────────────────────────────── */}
      <Card sx={{ 
        mb: 3, 
        bgcolor: 'background.paper', 
        borderRadius: 3, 
        border: '1px solid divider',
        boxShadow: '0 4px 20px action.hover',
        backgroundImage: 'none'
      }}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <TextField
            fullWidth
            placeholder={t('dashboard.search_placeholder')}
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            variant="outlined"
            size="medium"
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    {searching ? (
                      <CircularProgress size={20} sx={{ color: 'primary.main' }} />
                    ) : (
                      <SearchIcon sx={{ color: 'text.secondary', fontSize: 22 }} />
                    )}
                  </InputAdornment>
                ),
              }
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                bgcolor: 'action.hover',
                borderRadius: 2,
                transition: 'all 0.3s ease',
                '& fieldset': { borderColor: 'divider', borderWidth: '1px' },
                '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: '1px' },
                '&.Mui-focused': {
                  bgcolor: 'rgba(59, 130, 246, 0.05)'
                }
              },
            }}
          />
          {searchResults !== null && (
            <Typography variant="caption" sx={{ mt: 1, display: 'block', color: 'primary.light', fontWeight: 500, letterSpacing: 0.5 }}>
              {searchResults.length} {t('dashboard.results_for')} "{search}"
            </Typography>
          )}
        </CardContent>
      </Card>

      {/* ── Tabla ONUs NOC ─────────────────────────────────────── */}
      <TableContainer 
        component={Paper} 
        elevation={0} 
        sx={{ 
          bgcolor: 'background.paper', 
          borderRadius: 3, 
          border: '1px solid divider',
          boxShadow: '0 4px 20px action.hover',
          backgroundImage: 'none',
          maxHeight: 600, 
          overflowX: 'auto',
          '&::-webkit-scrollbar': { width: 8, height: 8 },
          '&::-webkit-scrollbar-thumb': { backgroundColor: 'divider', borderRadius: 4 },
        }}
      >
        <Box sx={{ px: 3, py: 2.5, borderBottom: '1px solid divider' }}>
          <Typography variant="h6" color="text.primary" fontWeight={800}>
            {t('dashboard.onus_overview')}
            {searchResults === null && (
              <Typography component="span" variant="body2" color="text.secondary" ml={1} fontWeight={500}>
                ({t('dashboard.showing')} {displayedOnus.length} {t('dashboard.of')} {onus.length})
              </Typography>
            )}
          </Typography>
        </Box>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow sx={{ '& th': { whiteSpace: 'nowrap', bgcolor: 'background.paper', color: 'text.secondary', fontWeight: 700, fontSize: '0.75rem', letterSpacing: 0.5, py: 2, borderBottom: '1px solid divider' } }}>
              <TableCell>{t('dashboard.table.olt')}</TableCell>
              <TableCell>{t('dashboard.table.pon')}</TableCell>
              <TableCell>{t('dashboard.table.onu')}</TableCell>
              <TableCell>{t('dashboard.table.client')}</TableCell>
              <TableCell>{t('dashboard.table.status')}</TableCell>
              <TableCell>{t('dashboard.table.rx')}</TableCell>
              <TableCell>{t('dashboard.table.tx')}</TableCell>
              <TableCell>{t('dashboard.table.temp')}</TableCell>
              <TableCell>{t('dashboard.table.model')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {displayedOnus.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    {search.length >= 2 ? 'Sin resultados' : 'Sin ONUs. Agrega una OLT y ejecuta un poll.'}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              displayedOnus.map((onu) => (
                <TableRow
                  key={onu.id}
                  hover
                  sx={{ 
                    cursor: 'pointer',
                    transition: 'background-color 0.2s',
                    '&:hover': { bgcolor: 'rgba(59, 130, 246, 0.05)' },
                    '&:last-child td': { border: 0 },
                    '& td': { py: 1.5, borderBottom: '1px solid rgba(255,255,255,0.02)' }
                  }}
                  onClick={() => navigate(`/onus?selected=${onu.id}`)}
                >
                  <TableCell>
                    <Typography variant="caption" fontFamily="monospace" color="primary.main">
                      OLT-{onu.olt_id}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" fontFamily="monospace" color="text.secondary">
                      {onu.pon_port ?? onu.pon_id}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" fontFamily="monospace" fontWeight={600} color="text.primary">
                      #{onu.onu_number}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" noWrap sx={{ maxWidth: 180, color: 'text.primary', fontWeight: 600 }}>
                      {onu.client_name ?? <span style={{ color: '#6B7280' }}>—</span>}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <StatusChip status={onu.status} />
                  </TableCell>
                  <TableCell>
                    <RxBadge rx={onu.rx_power} />
                  </TableCell>
                  <TableCell>
                    {onu.tx_power !== null && onu.tx_power !== undefined ? (
                      <Typography variant="caption" fontFamily="monospace" color="text.secondary">
                        {Number(onu.tx_power).toFixed(1)} dBm
                      </Typography>
                    ) : (
                      <Typography variant="caption" color="text.secondary">—</Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    {onu.temperature !== null && onu.temperature !== undefined ? (
                      <Typography
                        variant="caption"
                        color={Number(onu.temperature) > 70 ? 'error.main' : 'text.secondary'}
                      >
                        {Number(onu.temperature).toFixed(0)}°C
                      </Typography>
                    ) : (
                      <Typography variant="caption" color="text.secondary">—</Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {onu.model ?? '—'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}
