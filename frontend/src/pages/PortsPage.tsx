import { useEffect, useState } from 'react'
import { Box, Button, Card, Chip, CircularProgress, MenuItem, Select, Tooltip, Typography } from '@mui/material'
import SettingsEthernetIcon from '@mui/icons-material/SettingsEthernet'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-toastify'
import { PageHeader } from '../components/common'
import { portsApi, type PortONU } from '../api'
import { useAuth } from '../context/AuthContext'

const tono = (o: PortONU) => o.status !== 'ONLINE' ? ['#EF4444', 'Sin conexión'] : o.rx_power === null ? ['#64748B', 'Sin lectura'] : o.rx_power >= -20 ? ['#10B981', 'Excelente'] : o.rx_power >= -25 ? ['#3B82F6', 'Buena'] : o.rx_power >= -27 ? ['#FACC15', 'En alerta'] : ['#FB923C', 'Crítica']
const CLAVE = [['#10B981', 'Excelente, −20 dBm o más'], ['#3B82F6', 'Buena, hasta −25'], ['#FACC15', 'En alerta, hasta −27'], ['#FB923C', 'Crítica, menos de −27'], ['#EF4444', 'Sin conexión']]
const coma = (n: number, d = 1) => n.toFixed(d).replace('.', ',').replace('-', '−')

export function PortsPage() {
  const qc = useQueryClient(), { user } = useAuth()
  const { data: P = [], isLoading, isError } = useQuery({ queryKey: ['ports'], queryFn: portsApi.list, refetchInterval: 2000 })
  const { data: avisos = [] } = useQuery({ queryKey: ['notices'], queryFn: portsApi.notices, refetchInterval: 2000 })
  const [sel, setSel] = useState<number | ''>(''), [seg, setSeg] = useState(0)
  const p = P.find(x => x.id === sel) ?? P[0]
  const cortar = useMutation({
    mutationFn: (v: { id: number; cortada: boolean }) => portsApi.cut(v.id, v.cortada),
    onSuccess: () => qc.invalidateQueries(),
    onError: (e: any) => toast.error(e.response?.data?.detail || 'No se pudo conectar con el simulador'),
  })
  const esperando = !!p && !!p.corte !== p.caido  // ya se cortó o reparó, falta que SNMP lo confirme
  useEffect(() => {
    if (!esperando) { setSeg(0); return }
    const t = setInterval(() => setSeg(s => s + 1), 1000)
    return () => clearInterval(t)
  }, [esperando, p?.id])

  if (isLoading) return <Box sx={{ p: 6, textAlign: 'center' }}><CircularProgress /></Box>
  if (isError) return <Typography color="error">No se pudo leer el estado de los puertos. Revise que el servidor esté en marcha.</Typography>
  if (!p) return <Typography color="text.secondary">Todavía no hay puertos. Registre una OLT y espere la primera lectura SNMP.</Typography>
  const aviso = avisos[0]
  return (
    <Box>
      <PageHeader title="Puertos PON" subtitle="Cada cuadro es una ONU leída por SNMP. Si un puerto falla, VIGÍA abre una sola alerta." icon={<SettingsEthernetIcon />} />
      <Box sx={{ display: 'flex', gap: 1.5, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <Select size="small" value={p.id} onChange={e => setSel(Number(e.target.value))} sx={{ minWidth: 240 }} inputProps={{ 'aria-label': 'Puerto' }}>{P.map(x => <MenuItem key={x.id} value={x.id}>{x.zona}, PON {x.port}</MenuItem>)}</Select>
        {p.simulado && user?.role !== 'viewer' && (
          <Button id="probar" variant="contained" color={p.corte ? 'success' : 'error'} disabled={cortar.isPending || esperando} onClick={() => cortar.mutate({ id: p.id, cortada: !p.corte })} sx={{ color: '#fff' }}>
            {p.corte ? 'Reparar la fibra' : 'Cortar la fibra'}
          </Button>)}
        {esperando && <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}><CircularProgress size={18} /><Typography color="text.secondary">{p.corte ? 'Fibra cortada' : 'Fibra reparada'}. Esperando la lectura SNMP, {seg} s</Typography></Box>}
        {!esperando && p.caido && p.detectada_seg !== null && <Chip color="error" label={`Falla detectada en ${coma(p.detectada_seg)} s`} />}
      </Box>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1fr) 330px' }, alignItems: 'start' }}>
        <Card sx={{ p: 2.5, borderRadius: 3 }}>
          {P.map((x, i) => { const up = x.onus.filter(o => o.status === 'ONLINE').length; return (
            <Box key={x.id} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 80px', sm: '150px minmax(0,1fr) 84px' }, gap: 2, alignItems: 'center', py: 1.4, borderTop: i ? '1px solid' : 0, borderColor: 'divider' }}>
              <Box><Typography fontWeight={700} sx={{ fontSize: '0.95rem' }}>{x.zona}</Typography><Typography variant="caption" color="text.secondary">{x.olt.replace('OLT-', '')} · PON {x.port}</Typography></Box>
              <Box role="img" aria-label={`${x.zona}: ${up} de ${x.onus.length} ONU en línea`} sx={{ display: 'grid', gridTemplateColumns: 'repeat(32, minmax(0,1fr))', gap: '3px', order: { xs: 3, sm: 0 }, gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
                {x.onus.map(o => { const [c, t] = tono(o); return <Tooltip key={o.id} title={`${o.client_name}: ${t}${o.rx_power !== null ? `, ${coma(o.rx_power)} dBm` : ''}`}><Box sx={{ height: 14, borderRadius: '3px', bgcolor: c, transition: 'background-color .4s' }} /></Tooltip> })}
              </Box>
              <Typography align="right" color="text.secondary"><b style={{ color: up ? undefined : '#EF4444' }}>{up}</b> de {x.onus.length}</Typography>
            </Box>) })}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, pt: 2 }}>{CLAVE.map(([c, t]) => <Typography key={t} variant="caption" color="text.secondary"><Box component="span" sx={{ display: 'inline-block', width: 11, height: 11, borderRadius: '3px', bgcolor: c, mr: .8 }} />{t}</Typography>)}</Box>
        </Card>
        <Card sx={{ p: 2.5, borderRadius: 3 }}>
          <Typography fontWeight={700} sx={{ fontSize: '0.95rem', mb: 1.5 }}>Último aviso por Telegram</Typography>
          {aviso ? <>
            <Box sx={{ bgcolor: '#17324a', color: '#eaf4ff', borderRadius: '4px 14px 14px 14px', p: 2, whiteSpace: 'pre-line', fontSize: '0.9rem', lineHeight: 1.6 }}>{aviso.texto}</Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.2 }}>{aviso.estado === 'enviado' ? 'Enviado al grupo del técnico' : aviso.estado === 'sin configurar' ? 'No se envió: falta configurar el bot' : aviso.estado === 'pendiente' ? 'Enviando' : `No se envió (${aviso.estado})`}</Typography>
          </> : <Typography color="text.secondary">Todavía no hay avisos.</Typography>}
        </Card>
      </Box>
    </Box>
  )
}
