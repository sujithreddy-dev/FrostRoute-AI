import OptimizeNotice from '../components/optimization/OptimizeNotice'
import { lazy, Suspense, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { PanelLeft, PanelRight, RotateCcw, ShieldCheck } from 'lucide-react'
import { useSim } from '../store/simulationStore'
import DashboardNavbar from '../components/dashboard/DashboardNavbar'
import SimulationControls from '../components/dashboard/SimulationControls'
import DisasterControls, { RoadPreview } from '../components/simulator/DisasterControls'
import RiskDashboard from '../components/simulator/RiskDashboard'
import './dashboard.css'
import './simulator.css'

const DeliveryMap = lazy(()=>import('../maps/DeliveryMap'))

function Toast() {
  const event = useSim(s=>s.toast)
  const [visible,setVisible] = useState(null)
  useEffect(()=>{
    setVisible(event)
    const timer = setTimeout(()=>setVisible(null),3200)
    return ()=>clearTimeout(timer)
  },[event])
  return visible && <motion.div role="status" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}
    className={'sim-toast glass '+visible.severity}>{visible.text}</motion.div>
}

export default function Simulator() {
  const [left,setLeft] = useState(()=>window.innerWidth>1090)
  const [right,setRight] = useState(()=>window.innerWidth>1090)
  const {resolveAll,reset,pick} = useSim.getState()
  const picking = useSim(s=>s.picking)
  const selected = useSim(s=>s.selectedVehicle)
  const incidents = useSim(s=>s.activeDisruptions.length)
  useEffect(()=>{
    const mobile = matchMedia('(max-width:1090px)')
    const sync = () => { setLeft(!mobile.matches); setRight(!mobile.matches) }
    mobile.addEventListener('change',sync)
    return ()=>mobile.removeEventListener('change',sync)
  },[])
  useEffect(()=>()=>{if(useSim.getState().picking) pick(false)},[pick])
  useEffect(()=>{
    if ((picking || selected) && window.innerWidth<=1090) { setLeft(false);setRight(false) }
  },[picking,selected])
  return <div className="ops simulation">
    <DashboardNavbar/>
    <main className="sim-layout">
      <div className="sim-bar">
        <button aria-pressed={left} onClick={()=>{setLeft(!left);if(innerWidth<=1090)setRight(false)}}><PanelLeft/>Scenarios</button>
        <h1>Winter Simulator</h1>
        <button disabled={!incidents} onClick={resolveAll}><ShieldCheck/>Resolve All Incidents</button>
        <button onClick={()=>{if(confirm('Reset all simulation progress?'))reset()}}><RotateCcw/>Reset Simulation</button>
        <button aria-pressed={right} onClick={()=>{setRight(!right);if(innerWidth<=1090)setLeft(false)}}><PanelRight/>Risk analysis</button>
      </div>
      <OptimizeNotice/>
      <div className="sim-work">
        {left && <aside><DisasterControls/></aside>}
        <section className="map-panel" aria-label="Winter operations map">
          <Suspense fallback={<div className="notice">Loading Shimla…</div>}><DeliveryMap/></Suspense>
          <RoadPreview/><Toast/><SimulationControls/>
        </section>
        {right && <aside className="risk-side"><RiskDashboard/></aside>}
      </div>
    </main>
  </div>
}
