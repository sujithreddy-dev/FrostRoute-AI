import { Link } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { Activity, Cpu, CloudSnow, ShieldAlert, Truck, ArrowUpRight, CheckCircle2 } from 'lucide-react'
import DashboardNavbar from '../components/dashboard/DashboardNavbar'
import SimulationControls from '../components/dashboard/SimulationControls'
import Assistant from '../components/insights/Assistant'
import Forecast from '../components/insights/Forecast'
import { Routes,Allocations } from '../components/insights/Decisions'
import { insights } from '../services/insights'
import { useSim } from '../store/simulationStore'
import { clock } from '../utils/journey'
import { level } from '../utils/riskEngine'
import './dashboard.css'
import './insights.css'

// Subscribe to changes in operations and risk, sampling routine movement every five simulation seconds.
function useSnapshot(){
  useSim(useShallow(s=>[s.resetCount,s.routeVersion,s.activeDisruptions,s.weather,s.routeProposals,
    s.optimizationHistory,s.allocationHistory,s.isPlaying,s.deliveryStatistics.loaded,s.deliveryStatistics.risk,
    s.deliveryStatistics.critical,Math.floor(s.simulationTime/5),...s.vehicles.map(v=>v.status+'-'+v.risk)]))
  return useSim.getState()
}

function Action({item}){
  const s=useSim.getState()
  const {action,id,incident}=item
  if(action==='repair'||action==='reopen'){
    const label=action==='repair'?'Repair '+id:'Reopen '+incident
    return <button className="ice-link" onClick={()=>{
      if(confirm(label+' in the live simulation?')){
        if(action==='repair')s.repair(id)
        else s.reopen(incident)
      }
    }}>{label}<ArrowUpRight/></button>
  }
  const actions={
    optimize:['Optimize route','/optimization'],deadlines:['Review deadlines','/packages?vehicle='+id],
    allocate:['Allocate packages','/packages#allocation'],dispatch:['Review dispatch','/packages#allocation']
  }
  const [label,path]=actions[action]
  return <Link className="ice-link" to={path} onClick={()=>{
    if(action==='optimize')s.selectOptimization(id)
  }}>{label}<ArrowUpRight/></Link>
}

function Overview({report}){
  const {stats:m}=report
  return <section className="ice-box ice-overview">
    <div className="forecast-ring" style={{'--arc':(m.forecast||0)*3.6+'deg'}}>
      <div><strong>{m.forecast==null?'—':m.forecast+'%'}</strong><span>On-time forecast</span></div>
    </div>
    <div>
      <h2><Activity/>Operational summary</h2>
      <p>{report.summary}</p>
      <div className="ice-kpis">{Object.entries({'Active vehicles':m.active,'Delivered':m.delivered,'At risk':m.risk,
        'Critical':m.critical,'Depot queue':m.queued,'Open slots':m.capacity}).map(([label,n])=>
        <div key={label}><strong>{n}</strong>{label}</div>)}</div>
    </div>
  </section>
}

export default function Insights(){
  const s=useSnapshot()
  const report=insights.report(s)
  const {cards,vehicles,recommendations}=report
  return <div className="ops insights">
    <DashboardNavbar/>
    <main>
      <div className="ice-heading">
        <div><div className="ice-title"><h1>AI Insights</h1><span><Cpu/>{insights.mode}</span></div>
          <p>Understand delivery disruptions and operational decisions across your fleet.</p>
        </div>
        <SimulationControls/>
      </div>
      <Overview report={report}/>
      <div className="ice-columns">
        <div className="ice-stack">
          <section className="ice-box">
            <h2><ShieldAlert/>Recommended actions <small>{recommendations.length}</small></h2>
            {!recommendations.length&&<p className="ice-clear"><CheckCircle2/> No urgent actions. Monitoring this shift.</p>}
            {recommendations.map(item=><article key={item.key} className="ice-action">
              <div><strong>{item.title}</strong> <small data-risk={item.severity}>{item.severity}</small>
                <p>{item.reason}</p><small>{item.impact}</small></div>
              <Action item={item}/>
            </article>)}
          </section>
          <section className="ice-box">
            <h2><Truck/>Fleet risk <small>{cards.length} affected</small></h2>
            <div className="ice-fleet">{vehicles.map(v=><Link key={v.id} to={'/packages?vehicle='+v.id} data-risk={level(v.risk)}>
              {v.id}<strong>{v.risk}<small>/100</small></strong>
              <progress max="100" value={v.risk}/>{v.destination}
            </Link>)}</div>
            {cards.map(v=><article key={v.id} className="ice-risk">
              <strong>{v.id} · {v.destination}</strong> <small data-risk={level(v.risk)}>Risk {v.risk}/100</small>
              <p>{v.speed} km/h · {v.remaining} affected packages</p>
              <p>Original ETA {clock(v.original)} → Updated {clock(v.eta)} IST</p>
              <p>{v.reason}</p><Action item={v}/>
            </article>)}
          </section>
          <Routes items={[...Object.values(s.routeProposals),...s.optimizationHistory]}/>
          <Allocations items={s.allocationHistory}/>
        </div>
        <div className="ice-stack">
          <Assistant key={s.resetCount}/>
          <Forecast key={s.resetCount+'-'+s.activeDisruptions.map(e=>e.id).join()} events={s.activeDisruptions}/>
          <section className="ice-box">
            <h2><CloudSnow/>Disruptions</h2>
            <p>{s.weather.sky} · {report.stats.slowdown}% modeled speed reduction</p>
            {s.activeDisruptions.map(e=><div className="ice-action" key={e.id}>
              <p>{e.id} · {e.reason}</p>
              {e.kind==='closure'&&<Action item={{action:'reopen',incident:e.id}}/>}
            </div>)}
            <Link className="ice-link" to="/simulator">Winter Simulator <ArrowUpRight/></Link>
          </section>
        </div>
      </div>
    </main>
  </div>
}
