import { useEffect, useRef } from 'react'
import { toast } from 'react-toastify'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'

export function useWebSockets() {
  const { isAuthenticated, token } = useAuth()
  const qc = useQueryClient()
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    if (!isAuthenticated || !token) return

    let isMounted = true
    let reconnectTimer: number | undefined

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const wsUrl = `${protocol}//${window.location.host}/ws`
      const ws = new WebSocket(wsUrl, ['bearer', token])

      ws.onopen = () => {
        console.info('WebSocket connected')
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          qc.invalidateQueries()
          if (data.event === 'NEW_ALERT') {
            const isCritical = data.alert.severity === 'CRITICAL'
            const message = data.alert.message
            if (isCritical) {
              toast.error(message, { autoClose: 10000, theme: 'colored', toastId: message })
            } else {
              toast.warning(message, { autoClose: 8000, theme: 'colored', toastId: message })
            }
          } else if (data.event === 'PORT_UP') {
            toast.success(data.alert.message, { autoClose: 6000, theme: 'colored' })
          }
        } catch (e) {
          console.error('Error parsing WS message', e)
        }
      }

      ws.onclose = (event) => {
        if (isMounted && event.code !== 4401) {
          reconnectTimer = window.setTimeout(connect, 5000)
        }
      }

      wsRef.current = ws
    }

    connect()

    return () => {
      isMounted = false
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer)
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [isAuthenticated, token])
}
