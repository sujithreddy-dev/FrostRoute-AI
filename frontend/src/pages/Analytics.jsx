import {useMemo,useState} from 'react'
import {motion} from 'framer-motion'
import {Package,CheckCheck,Clock,ChartSpline,ShieldAlert,Timer,Truck,Siren,Route,Warehouse,GitCompare,CloudSnow} from 'lucide-react'
import {useSim} from '../store/simulationStore'
import DashboardNavbar from '../components/dashboard/DashboardNavbar'
import SimulationControls from '../components/dashboard/SimulationControls'
import Details from '../components/management/Details'
import {Delivery,Distribution,Fleet,Bars} from '../components/analytics/Charts'
import {Export,Comparison,Costs} from '../components/analytics/Controls'
import {metrics,fleet,series,labels,units,format,scenario,matchesVehicle} from '../../../shared/analytics/metrics'
import {comparison,restore,estimates} from '../../../shared/analytics/comparison'
import {allocations,routing,timeline,strategyRows,weatherRows} from '../../../shared/analytics/operations'
import {stamp} from '../utils/management'
import {analyze} from '../../../shared/insights/engine'
import './dashboard.css'
import './management.css'
import './analytics.css'

const icons=[Package,CheckCheck,Clock,ChartSpline,ShieldAlert,Timer,Truck,Siren,Route,Warehouse]
const actions={repair:'Repair vehicle',reopen:'Review road closure',optimize:'Optimize route',dispatch:'Review dispatch',allocate:'Review allocation',deadlines:'Check deadlines'}
function Table({cols,rows}){
  if(!rows.length)return <p>No matching records in this selection.</p>
  return <div className="an-scroll"><table><thead><tr>{Object.values(cols).map((label,i)=><th key={i}>{label}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i}>{Object.keys(cols).map(key=>
      <td key={key}>{typeof row[key]==='number'?format(row[key]):row[key]??'N/A'}</td>)}</tr>)}</tbody></table></div>
}

function reportData(s,id,range,type){
  const start=range?Math.max(0,s.simulationTime-range*60):0
  const m=metrics(s,id)
  const info=analyze(s)
  return {id,m,time:s.simulationTime,scenario:scenario(s),sky:s.weather.sky,range:range?'Last '+range+' min':'Full shift',
    summary:id?id+' · '+m.delivered+' of '+m.total+' delivered. '+m.risk+' at risk. Forecast '+format(m.forecast,'%')+' on time.':info.summary,
    recommendations:info.recommendations.filter(r=>!id||r.id===id).map(r=>({...r,suggestion:actions[r.action]})),
    active:s.activeDisruptions.filter(e=>matchesVehicle(e,id)),fleet:fleet(s,id),series:series(s,id,start),
    events:timeline(s,id,start,type),route:routing(s,id,start),allocations:allocations(s,id,start),
    strategies:strategyRows(s),weather:weatherRows(s,id)}
}

function Results({route,plans,strategies}){
  return <>
    <section className="an-panel">
      <h2>Dijkstra route performance</h2>
      <div className="an-values">{Object.entries(route.summary).map(([k,v])=><div key={k}>{k}<b>{format(v)}</b></div>)}</div>
      <Bars data={route.applied} label="id" keys={{before:'Original km',after:'Optimized km'}}/>
      <Table rows={route.rows} cols={{vehicle:'Vehicle',status:'Status',before:'Original km',after:'Plan km',change:'Time Δ',risk:'Risk Δ'}}/>
      <small>Signed changes use applied decisions only. Search statistics cover generated proposals.</small>
    </section>
    <section className="an-panel">
      <h2>Smart allocation</h2>
      <p>Hypothetical plans · identical current queue across the entire fleet</p>
      <Bars data={strategies} label="strategy" keys={{assigned:'Assigned',queued:'Remaining',priority:'Priority assigned'}}/>
      <Table rows={plans} cols={{id:'Plan',strategy:'Strategy',status:'Result',considered:'Considered',assigned:'Assigned',queued:'Queued',priority:'Priority',before:'Load before',after:'Load after'}}/>
      {plans.map(a=><details key={a.id}><summary>{a.id} · {a.capacity} capacity limits · {a.incompatible} route mismatches</summary>
        <p>{a.reasons}</p>{a.decisions.map(d=><p key={d}>{d}</p>)}</details>)}
      <small>Decision totals include all packages in matching plans. Load uses available vehicles.</small>
    </section>
  </>
}

export default function Analytics(){
  const samples=useSim(s=>s.samples)
  const history=useSim(s=>s.history)
  const decisions=useSim(s=>s.optimizationHistory)
  const [id,choose]=useState('')
  const [range,setRange]=useState(0)
  const [type,setType]=useState('')
  const [selected,open]=useState('')
  const [saved,setRows]=useState(()=>{try{return restore(localStorage)}catch{return []}})
  const [pair,setPair]=useState([])
  const [inputs,update]=useState({})
  const s=useSim.getState()
  const data=useMemo(()=>reportData(useSim.getState(),id,range,type),[samples,history,decisions,id,range,type])
  const {m,events,route}=data
  const changes=comparison(...pair)
  const cost=estimates(m,inputs,route.delta)
  const view={...data,saved,comparison:changes,cost,inputs:Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,+v>0&&+v<=1000000?+v:null]))}
  const record=s.vehicles.find(v=>v.id===selected)
  return <div className="ops management analytics">
    <DashboardNavbar/>
    <motion.main initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} transition={{duration:0.28}}>
      <div className="mg-head">
        <div><h1>Delivery Analytics</h1><p>Measure delivery performance, winter disruption impact and optimization outcomes.</p></div>
        <SimulationControls/>
      </div>
      <div className="an-context"><CloudSnow size={17}/>{data.sky} <span>{data.scenario}</span>
        <span>Simulated operational data · {stamp(data.time)}</span></div>
      <div className="an-controls">
        <select aria-label="Vehicle filter" value={id} onChange={e=>choose(e.target.value)}>
          <option value="">All vehicles</option>{s.vehicles.map(v=><option key={v.id}>{v.id}</option>)}</select>
        <select aria-label="Time range" value={range} onChange={e=>setRange(+e.target.value)}>
          <option value={0}>Full shift</option>{[5,15,30,60].map(n=><option key={n} value={n}>Last {n} min</option>)}</select>
        <button onClick={()=>document.getElementById('compare').scrollIntoView({behavior:'smooth'})}><GitCompare/>Compare Scenarios</button>
        <Export view={view}/>
      </div>
      <div className="an-stats">{Object.keys(labels).slice(0,10).map((key,i)=>{
        const Icon=icons[i]
        return <article key={key}><Icon/>{labels[key]}<strong>{format(m[key],units[key])}</strong></article>
      })}</div>
      <small>KPIs at capture · Actual delay includes all delivered packages. Forecast uses all selected packages. Time range filters recorded history.</small>
      <div className="an-grid lead"><Delivery data={data.series}/><Distribution m={m}/></div>
      <div className="an-grid">
        <Fleet rows={view.fleet} open={open}/>
        <section className="an-panel">
          <h2>Weather impact <small>Simulated forecast</small></h2>
          <Table rows={data.weather} cols={{weather:'Weather',speed:'km/h',duration:'Trip min',risk:'At risk',onTime:'On time',delay:'Delay min'}}/>
          <p>Mean effective speed and remaining time for reachable journeys. Counts cover pending packages. Delay uses available predictions.</p>
        </section>
        <Results route={route} plans={data.allocations} strategies={data.strategies}/>
      </div>
      <section className="an-panel">
        <h2>Incident timeline<select aria-label="Incident type" value={type} onChange={e=>setType(e.target.value)}>
          <option value="">All event types</option>{['Snowfall','Fog','Road closure','Breakdown','Christmas Rush','Optimization','Recovery'].map(t=><option key={t}>{t}</option>)}</select></h2>
        <Table rows={events} cols={{time:'IST',type:'Event',vehicle:'Vehicles',packages:'Packages',severity:'Severity',status:'Status',seconds:'Duration s',detail:'Description'}}/>
      </section>
      <Comparison {...{s,id,rows:saved,setRows,pair,setPair,changes,Table}}/>
      <Costs values={cost} inputs={inputs} update={update}/>
    </motion.main>
    {record&&<Details fleet record={record} s={s} open={open} close={()=>open('')}/>}
  </div>
}
