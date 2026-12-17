import { useRouteSearch } from '../hooks/useRouteSearch'
import { lazy, Suspense, useEffect, useState } from 'react'
import { PanelLeft, PanelRight, Network } from 'lucide-react'
import { useSim } from '../store/simulationStore'
import DashboardNavbar from '../components/dashboard/DashboardNavbar'
import SimulationControls from '../components/dashboard/SimulationControls'
import OptimizationControls from '../components/optimization/OptimizationControls'
import RouteComparison from '../components/optimization/RouteComparison'
import './dashboard.css'
import './simulator.css'
import './optimization.css'

const DeliveryMap=lazy(()=>import('../maps/DeliveryMap'))

function Metrics(){
  const graph=useSim(s=>s.roadNetwork)
  const result=useSim(s=>s.algorithmMetrics)
  const strategy=useSim(s=>s.optimizationStrategy)
  return <footer className="algorithm-stats">
    <b><Network size={16}/>Dijkstra</b>
    {graph && <span>{graph.adj.size.toLocaleString()} nodes · {graph.edges.size.toLocaleString()} edges</span>}
    {result && <>
      <span>{result.explored} explored · {result.evaluated} evaluated</span>
      <span>{result.ms.toFixed(2)} ms</span>
      <span>Cost {result.cost===null?'unreachable':result.cost.toFixed(2)+(strategy==='shortest'?' km':' s')}</span>
    </>}
  </footer>
}

export default function Optimization(){
  const job=useRouteSearch()
  const [left,setLeft]=useState(innerWidth>1090)
  const [right,setRight]=useState(innerWidth>1090)
  const following=useSim(s=>s.followMode)
  const id=useSim(s=>s.selectedOptimizationVehicle)
  useEffect(()=>{
    const s=useSim.getState()
    if(!id) s.selectOptimization((s.vehicles.find(v=>v.blocked)||s.vehicles.find(v=>v.affected)||s.vehicles[0]).id)
    s.select(null)
  },[id])
  useEffect(()=>{
    const mobile=matchMedia('(max-width:1090px)')
    const sync=()=>{setLeft(!mobile.matches);setRight(!mobile.matches)}
    mobile.addEventListener('change',sync)
    return ()=>mobile.removeEventListener('change',sync)
  },[])
  useEffect(()=>{
    if(following && innerWidth<=1090){setLeft(false);setRight(false)}
  },[following])
  function review(){ setRight(true);if(innerWidth<=1090)setLeft(false) }
  return <div className="ops simulation routing">
    <DashboardNavbar/>
    <main className="sim-layout">
      <div className="sim-bar">
        <button aria-pressed={left} onClick={()=>{setLeft(!left);if(innerWidth<=1090)setRight(false)}}><PanelLeft/>Vehicles</button>
        <h1>Route optimization</h1>
        {job.busy && <span role="status">Searching…</span>}
        <button aria-pressed={right} onClick={()=>right?setRight(false):review()}><PanelRight/>Comparison</button>
      </div>
      <div className="sim-work">
        {left && <aside><OptimizationControls review={review} job={job}/></aside>}
        <section className="map-panel" aria-label="Optimization map">
          <Suspense fallback={<div className="notice">Loading road network…</div>}><DeliveryMap optimization/></Suspense>
          <div className="route-key glass"><span>Active</span><span>Blocked</span><span>Original</span><span>Proposed</span><span>Travelled</span></div>
          <SimulationControls/>
        </section>
        {right && <aside className="risk-side"><RouteComparison/></aside>}
      </div>
      <Metrics/>
    </main>
  </div>
}
