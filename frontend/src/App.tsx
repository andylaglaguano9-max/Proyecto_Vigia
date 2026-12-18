import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { Dashboard } from './pages/Dashboard'
import OLTsPage from './pages/OLTsPage'
import { ONUsPage } from './pages/ONUsPage'
import { AlertsPage } from './pages/AlertsPage'
import { ClientsPage } from './pages/ClientsPage'
import { PlansPage } from './pages/PlansPage'
import { UsersPage } from './pages/UsersPage'
import { HistoryPage } from './pages/HistoryPage'
import { ProfilePage } from './pages/ProfilePage'
import { LoginPage } from './pages/LoginPage'
import { EventsPage } from './pages/EventsPage'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import '@xyflow/react/dist/style.css'

import { TopologyPage } from './pages/TopologyPage'
import { PortsPage } from './pages/PortsPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="ports" element={<PortsPage />} />
            <Route path="topology" element={<TopologyPage />} />
            <Route path="olts" element={<OLTsPage />} />
            <Route path="onus" element={<ONUsPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route path="plans" element={<PlansPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <ToastContainer position="bottom-right" theme="dark" />
    </AuthProvider>
  )
}
