import OptimizeNotice from '../components/optimization/OptimizeNotice'
import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { RotateCcw, ArrowUpRight, Truck } from 'lucide-react'
import { useSim } from '../store/simulationStore'
import DashboardNavbar, { Clock } from '../components/dashboard/DashboardNavbar'
import StatisticsCards from '../components/dashboard/StatisticsCards'
import FleetPanel from '../components/dashboard/FleetPanel'
import SimulationControls from '../components/dashboard/SimulationControls'
import './dashboard.css'

const DeliveryMap = lazy(() => import('../maps/DeliveryMap'))

export default function Dashboard() {
  const [drawer, setDrawer] = useState(false)
  return (
    <div className="ops">
      <DashboardNavbar />
      <main>
        <div className="ops-heading">
          <div><h1>Live Fleet</h1><p>Shimla, Himachal Pradesh • Winter Delivery Operations</p></div>
          <div className="ops-actions">
            <small>Simulated · 17 Dec 2026<br/><Clock /></small>
            <button className="pill" onClick={()=>{if(confirm('Reset all simulation progress?'))useSim.getState().reset()}}><RotateCcw/>Reset Simulation</button>
            <Link className="pill primary" to="/simulator">Open Simulator<ArrowUpRight/></Link>
          </div>
        </div>
        <OptimizeNotice/><StatisticsCards />
        <button className="pill drawer-toggle" onClick={() => setDrawer(true)}><Truck/>View fleet</button>
        <div className="workspace">
          <section className="map-panel" aria-label="Delivery map">
            <Suspense fallback={<div className="notice">Loading map…</div>}><DeliveryMap /></Suspense>
            <SimulationControls />
          </section>
          <FleetPanel open={drawer} close={() => setDrawer(false)} />
        </div>
      </main>
    </div>
  )
}
