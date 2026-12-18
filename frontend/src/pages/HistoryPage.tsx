import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Box, Typography, Card, Grid,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip,
  Autocomplete, TextField, Button, Pagination
} from '@mui/material'
import DownloadIcon from '@mui/icons-material/Download'
import TimelineIcon from '@mui/icons-material/Timeline'
import SignalCellularAltIcon from '@mui/icons-material/SignalCellularAlt'
import ThermostatIcon from '@mui/icons-material/Thermostat'
import CalendarTodayIcon from '@mui/icons-material/CalendarToday'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, AreaChart, Area, ReferenceLine
} from 'recharts'
import { onusApi } from '../api'
import { getRxQuality, signalColors } from '../theme'

export function HistoryPage() {
  const [selectedOnuId, setSelectedOnuId] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const rowsPerPage = 15

  const { data: onus = [] } = useQuery({
    queryKey: ['onus-for-history'],
    queryFn: () => onusApi.list(),
  })

  const { data: history = [], isLoading: isLoadingHistory } = useQuery({
    queryKey: ['onu-history', selectedOnuId],
    queryFn: () => onusApi.history(selectedOnuId!, 500),
    enabled: !!selectedOnuId,
  })

  const selectedOnu = onus.find(o => o.id === selectedOnuId)

  const chartData = useMemo(() => {
    return [...history].reverse().map(r => ({
      ...r,
      time: new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: new Date(r.timestamp).toLocaleDateString(),
      rx: r.rx,
      tx: r.tx,
      temperature: r.temperature,
    }))
  }, [history])

  // Estadísticas
  const stats = useMemo(() => {
    if (history.length === 0) return null
    const rxValues = history.filter(r => r.rx !== null).map(r => r.rx!)
    const txValues = history.filter(r => r.tx !== null).map(r => r.tx!)
    const tempValues = history.filter(r => r.temperature !== null).map(r => r.temperature!)
    return {
      rxMin: rxValues.length ? Math.min(...rxValues).toFixed(2) : '-',
      rxMax: rxValues.length ? Math.max(...rxValues).toFixed(2) : '-',
      rxAvg: rxValues.length ? (rxValues.reduce((a, b) => a + b, 0) / rxValues.length).toFixed(2) : '-',
      txAvg: txValues.length ? (txValues.reduce((a, b) => a + b, 0) / txValues.length).toFixed(2) : '-',
      tempAvg: tempValues.length ? (tempValues.reduce((a, b) => a + b, 0) / tempValues.length).toFixed(1) : '-',
      tempMax: tempValues.length ? Math.max(...tempValues).toFixed(1) : '-',
      lecturas: history.length,
    }
  }, [history])

  const handleExportCSV = () => {
    if (!history.length) return
    const headers = ['Fecha/Hora', 'RX (dBm)', 'TX (dBm)', 'Temperatura (C)', 'Estado']
    const csvContent = [
      headers.join(','),
      ...history.map(r => 
        `"${new Date(r.timestamp).toLocaleString()}","${r.rx || ''}","${r.tx || ''}","${r.temperature || ''}","${r.status || 'ONLINE'}"`
      )
    ].join('\n')
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `historial_onu_${selectedOnuId}_${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  return (
    <Box sx={{ color: 'text.primary' }}>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>
            Gráficas de Atenuación
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Historial de rendimiento óptico por ONU — Señal RX, TX y Temperatura
          </Typography>
        </Box>
        {selectedOnuId && chartData.length > 0 && (
          <Button 
            variant="contained" 
            startIcon={<DownloadIcon />} 
            onClick={handleExportCSV}
            sx={{ bgcolor: '#3B82F6', textTransform: 'none', borderRadius: 2, fontWeight: 600, boxShadow: '0 4px 14px 0 rgba(59, 130, 246, 0.39)' }}
          >
            Exportar Historial (CSV)
          </Button>
        )}
      </Box>

      {/* Selector de ONU */}
      <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', mb: 3, p: 3 }}>
        <Autocomplete
          options={onus}
          getOptionLabel={(onu) => `${onu.client_name || 'Sin nombre'} - PON ${onu.pon_port ?? onu.pon_id} / ONU ${onu.onu_number}`}
          value={selectedOnu || null}
          onChange={(_event, newValue) => {
            setSelectedOnuId(newValue ? newValue.id : null)
          }}
          renderOption={(props, onu) => (
            <li {...props} key={onu.id}>
              <Box display="flex" alignItems="center" gap={2} width="100%">
                <Chip
                  label={onu.status}
                  size="small"
                  sx={{
                    bgcolor: onu.status === 'ONLINE' ? '#10B98115' : '#F4433615',
                    color: onu.status === 'ONLINE' ? '#10B981' : '#F44336',
                    fontWeight: 600, fontSize: '0.65rem', minWidth: 75
                  }}
                />
                <Typography variant="body2" fontWeight={600} sx={{ minWidth: 120 }}>
                  PON {onu.pon_port ?? onu.pon_id} / ONU {onu.onu_number}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
                  {onu.client_name || 'Sin nombre'}
                </Typography>
                <Typography variant="caption" fontFamily="monospace" color={signalColors[getRxQuality(onu.rx_power)]}>
                  {onu.rx_power !== null && onu.rx_power !== undefined ? `${Number(onu.rx_power).toFixed(1)} dBm` : '-'}
                </Typography>
              </Box>
            </li>
          )}
          renderInput={(params) => (
            <TextField 
              {...params} 
              label="Buscar y Seleccionar ONU / Cliente" 
              variant="outlined"
              sx={{
                '& .MuiOutlinedInput-root': {
                  color: 'text.primary',
                  '& fieldset': { borderColor: 'divider' },
                  '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.3)' },
                  '&.Mui-focused fieldset': { borderColor: 'primary.main' },
                },
                '& .MuiInputLabel-root': { color: 'text.secondary' }
              }}
            />
          )}
          noOptionsText="No se encontraron ONUs"
        />
      </Card>

      {!selectedOnuId && (
        <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', p: 8, textAlign: 'center' }}>
          <TimelineIcon sx={{ fontSize: 64, color: 'divider', mb: 2 }} />
          <Typography variant="h6" color="text.secondary" fontWeight={600}>
            Selecciona una ONU para ver su historial de atenuación
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Podrás ver gráficas de señal RX, TX y temperatura a lo largo del tiempo
          </Typography>
        </Card>
      )}

      {selectedOnuId && selectedOnu && (
        <>
          {/* Tarjetas de Estadísticas */}
          {stats && (
            <Grid container spacing={3} sx={{ mb: 3 }}>
              {[
                { label: 'RX PROMEDIO', value: `${stats.rxAvg} dBm`, color: '#10B981', icon: <SignalCellularAltIcon sx={{ color: '#10B981' }} /> },
                { label: 'RX MÍNIMO', value: `${stats.rxMin} dBm`, color: '#F59E0B', icon: <SignalCellularAltIcon sx={{ color: '#F59E0B' }} /> },
                { label: 'RX MÁXIMO', value: `${stats.rxMax} dBm`, color: '#3B82F6', icon: <SignalCellularAltIcon sx={{ color: '#3B82F6' }} /> },
                { label: 'TEMP. MÁXIMA', value: `${stats.tempMax} °C`, color: Number(stats.tempMax) > 65 ? '#F44336' : '#8B5CF6', icon: <ThermostatIcon sx={{ color: Number(stats.tempMax) > 65 ? '#F44336' : '#8B5CF6' }} /> },
              ].map((stat, i) => (
                <Grid item xs={12} sm={6} md={3} key={i}>
                  <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', boxShadow: 'none' }}>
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
                        <Typography variant="h6" fontWeight={700} color={stat.color}>
                          {stat.value}
                        </Typography>
                      </Box>
                    </Box>
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}

          {/* Gráfica de Señal RX / TX */}
          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', mb: 3, p: 3 }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 0.5 }}>
              Señal Óptica — {selectedOnu.client_name || `ONU ${selectedOnu.onu_number}`}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 2, display: 'block' }}>
              Potencia de Recepción (RX) y Transmisión (TX) en dBm · {stats?.lecturas} lecturas registradas
            </Typography>
            {chartData.length > 0 ? (
              <Box sx={{ width: '100%', height: 350 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <defs>
                      <linearGradient id="rxGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="txGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="time" stroke="text.secondary" fontSize={11} />
                    <YAxis stroke="text.secondary" fontSize={11} domain={['auto', 'auto']} />
                    <Tooltip
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.date ? `${payload[0].payload.date} ${payload[0].payload.time}` : ''}
                      contentStyle={{ backgroundColor: '#1E293B', borderColor: '#334155', color: '#fff', borderRadius: 8, fontSize: 13 }}
                      itemStyle={{ fontWeight: 600 }}
                    />
                    <Legend />
                    <ReferenceLine y={-27} stroke="#F44336" strokeDasharray="5 5" label={{ value: 'Umbral -27 dBm', fill: '#F44336', fontSize: 11 }} />
                    <ReferenceLine y={-8} stroke="#F59E0B" strokeDasharray="5 5" label={{ value: 'Saturación -8 dBm', fill: '#F59E0B', fontSize: 11 }} />
                    <Area type="monotone" dataKey="rx" name="RX Power (dBm)" stroke="#10B981" strokeWidth={2} fill="url(#rxGradient)" dot={false} activeDot={{ r: 5 }} />
                    <Area type="monotone" dataKey="tx" name="TX Power (dBm)" stroke="#3B82F6" strokeWidth={2} fill="url(#txGradient)" dot={false} activeDot={{ r: 5 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <Typography color="text.secondary">
                  {isLoadingHistory ? 'Cargando datos históricos...' : 'No hay lecturas registradas aún. El sistema guardará datos cada vez que se haga un Poll.'}
                </Typography>
              </Box>
            )}
          </Card>

          {/* Gráfica de Temperatura */}
          {chartData.length > 0 && (
            <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', mb: 3, p: 3 }}>
              <Typography variant="h6" fontWeight={700} sx={{ mb: 0.5 }}>
                Temperatura del Módulo
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 2, display: 'block' }}>
                Monitoreo térmico de la ONU en °C
              </Typography>
              <Box sx={{ width: '100%', height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="time" stroke="text.secondary" fontSize={11} />
                    <YAxis stroke="text.secondary" fontSize={11} domain={['auto', 'auto']} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1E293B', borderColor: '#334155', color: '#fff', borderRadius: 8, fontSize: 13 }}
                      itemStyle={{ fontWeight: 600 }}
                    />
                    <Legend />
                    <ReferenceLine y={65} stroke="#F44336" strokeDasharray="5 5" label={{ value: 'Límite 65°C', fill: '#F44336', fontSize: 11 }} />
                    <Line type="monotone" dataKey="temperature" name="Temperatura (°C)" stroke="#8B5CF6" strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </Card>
          )}

          {/* Tabla de lecturas recientes */}
          {chartData.length > 0 && (
            <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid divider', p: 3 }}>
              <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
                Últimas Lecturas
              </Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead sx={{ bgcolor: 'action.hover' }}>
                    <TableRow>
                      <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>FECHA / HORA</TableCell>
                      <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>RX (dBm)</TableCell>
                      <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>TX (dBm)</TableCell>
                      <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>TEMP (°C)</TableCell>
                      <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>ESTADO</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(() => {
                      const paginatedHistory = history.slice((page - 1) * rowsPerPage, page * rowsPerPage);
                      const rows: any[] = [];
                      let lastDate = '';

                      paginatedHistory.forEach((r: any, i: number) => {
                        const alertDate = new Date(r.timestamp).toLocaleDateString('es-ES', { 
                          weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' 
                        });
                        
                        if (alertDate !== lastDate) {
                          rows.push(
                            <TableRow key={`date-${alertDate}-${i}`} sx={{ bgcolor: 'rgba(99, 102, 241, 0.05)' }}>
                              <TableCell colSpan={5} sx={{ py: 1.5, borderBottom: '1px solid divider' }}>
                                <Box display="flex" alignItems="center" gap={1.5} pl={1}>
                                  <CalendarTodayIcon sx={{ fontSize: 16, color: '#818cf8' }} />
                                  <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#818cf8', textTransform: 'capitalize', letterSpacing: 0.5 }}>
                                    {alertDate}
                                  </Typography>
                                </Box>
                              </TableCell>
                            </TableRow>
                          );
                          lastDate = alertDate;
                        }

                        rows.push(
                          <TableRow key={i} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.02)' } }}>
                            <TableCell sx={{ color: 'text.secondary', borderBottom: '1px solid divider' }}>
                              {new Date(r.timestamp).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </TableCell>
                            <TableCell sx={{ borderBottom: '1px solid divider' }}>
                              <Typography variant="caption" fontFamily="monospace" fontWeight={600} color={signalColors[getRxQuality(r.rx)]}>
                                {typeof r.rx === 'number' ? r.rx.toFixed(2) : '-'}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ color: 'text.secondary', borderBottom: '1px solid divider', fontFamily: 'monospace' }}>
                              {typeof r.tx === 'number' ? r.tx.toFixed(2) : '-'}
                            </TableCell>
                            <TableCell sx={{ borderBottom: '1px solid divider' }}>
                              <Typography variant="caption" color={r.temperature && r.temperature > 65 ? 'error.main' : 'text.secondary'}>
                                {typeof r.temperature === 'number' ? `${r.temperature.toFixed(1)}°` : '-'}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ borderBottom: '1px solid divider' }}>
                              <Chip
                                label={r.status || 'ONLINE'}
                                size="small"
                                sx={{
                                  bgcolor: r.status === 'OFFLINE' ? '#F4433615' : '#10B98115',
                                  color: r.status === 'OFFLINE' ? '#F44336' : '#10B981',
                                  fontWeight: 600, fontSize: '0.65rem'
                                }}
                              />
                            </TableCell>
                          </TableRow>
                        );
                      });

                      return rows;
                    })()}
                  </TableBody>
                </Table>
              </TableContainer>
              {history.length > rowsPerPage && (
                <Box display="flex" justifyContent="center" p={2} borderTop="1px solid divider">
                  <Pagination 
                    count={Math.ceil(history.length / rowsPerPage)} 
                    page={page} 
                    onChange={(_, value) => setPage(value)} 
                    color="primary" 
                    size="medium"
                  />
                </Box>
              )}
            </Card>
          )}
        </>
      )}
    </Box>
  )
}
