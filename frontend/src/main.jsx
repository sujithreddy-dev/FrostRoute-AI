import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import AppLayout from './layouts/AppLayout'
import Placeholder from './pages/Placeholder'
import { routes } from './data/routes'
import './index.css'

const Simulator = lazy(() => import('./pages/Simulator'))
const Dashboard = lazy(() => import('./pages/Dashboard'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<Suspense fallback={<p>Loading fleet…</p>}><Dashboard /></Suspense>} />
        <Route path="/simulator" element={<Suspense fallback={<p>Loading simulator…</p>}><Simulator /></Suspense>} />
        <Route path="/winter-simulator" element={<Navigate to="/simulator" replace />} />
        <Route element={<AppLayout />}>
          {routes.filter(route => route.path !== '/' && route.path !== '/dashboard' && route.path !== '/winter-simulator').map(route => (
            <Route key={route.path} path={route.path}
              element={<Placeholder key={route.path} route={route} />} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
