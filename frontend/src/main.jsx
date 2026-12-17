import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import './index.css'

const Cloud = lazy(() => import('./pages/Cloud'))
const Analytics = lazy(() => import('./pages/Analytics'))

const Insights = lazy(() => import('./pages/Insights'))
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
        <Route path="/insights" element={<Suspense fallback={<p>Loading insights…</p>}><Insights /></Suspense>} />
        <Route path="/ai-insights" element={<Navigate to="/insights" replace />} />
        {['/cloud','/auth/callback'].map(path=><Route key={path} path={path} element={<Suspense fallback={<p>Loading…</p>}><Cloud/></Suspense>}/>)}
        <Route path="/analytics" element={<Suspense fallback={<p>Loading analytics…</p>}><Analytics /></Suspense>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
