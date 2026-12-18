import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { CustomThemeProvider } from './context/ThemeContext'
import './index.css'
import './i18n'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,         // 30s antes de refetch
      refetchInterval: 60_000,   // Refetch cada 60s (sync con el poller)
      retry: 2,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <CustomThemeProvider>
        <App />
      </CustomThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>,
)
