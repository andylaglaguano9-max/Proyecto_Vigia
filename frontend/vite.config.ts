import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En desarrollo (npm run dev) la API y el WebSocket se piden al backend en el puerto 8000.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  server: { proxy: { '/api': 'http://127.0.0.1:8000', '/ws': { target: 'ws://127.0.0.1:8000', ws: true } } },
})
