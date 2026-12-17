import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import AppLayout from './layouts/AppLayout'
import Placeholder from './pages/Placeholder'
import { routes } from './data/routes'
import './index.css'

const Management = lazy(() => import('./pages/Management'))
const Simulator = lazy(() => import('./pages/Simulator'))
const Optimization = lazy(() => import('./pages/Optimization'))
const Dashboard = lazy(() => import('./pages/Dashboard'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<Suspense fallback={<p>Loading fleet…</p>}><Dashboard /></Suspense>} />
        <Route path="/simulator" element={<Suspense fallback={<p>Loading simulator…</p>}><Simulator /></Suspense>} />
        <Route path="/winter-simulator" element={<Navigate to="/simulator" replace />} />
        <Route path="/optimization" element={<Suspense fallback={<p>Loading optimization…</p>}><Optimization /></Suspense>} />
        <Route path="/route-optimization" element={<Navigate to="/optimization" replace />} />
        {['fleet','fleet-management','packages','package-tracking'].map(path=>
          <Route key={path} path={'/'+path} element={<Suspense fallback={<p>Loading operations…</p>}>
            <Management key={path} fleet={path.startsWith('fleet')}/>
          </Suspense>}/>)}
        <Route element={<AppLayout />}>
          {routes.filter(route => ['/ai-insights','/analytics'].includes(route.path)).map(route => (
            <Route key={route.path} path={route.path}
              element={<Placeholder key={route.path} route={route} />} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
