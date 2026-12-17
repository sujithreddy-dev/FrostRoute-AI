import AllocationPanel from '../components/allocation/AllocationPanel'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Plus, Search, Table2, LayoutGrid, Truck, Package, Timer, Warehouse, TriangleAlert, PackageCheck, Wrench, Gauge, ListFilter } from 'lucide-react'
import { motion } from 'framer-motion'
import DashboardNavbar from '../components/dashboard/DashboardNavbar'
import SimulationControls from '../components/dashboard/SimulationControls'
import Records,{vehicles,parcels} from '../components/management/Records'
import Details from '../components/management/Details'
import { useSim } from '../store/simulationStore'
import { matches,onTime,fleetMetrics,priorities,vehicleQuery,stamp } from '../utils/management'
import { levels } from '../utils/riskEngine'
import { downloadReport } from '../utils/csvExport'
import './dashboard.css'
import './management.css'

const vehicleStats=[['Total Vehicles',Truck],['Active Vehicles',Gauge],['Available Vehicles',Warehouse],['Broken Down',Wrench],['Vehicles At Risk',TriangleAlert],['Capacity Used',Package]]
const packageStats=[['Total Packages',Package],['Delivered',PackageCheck],['Loaded',Warehouse],['In Transit',Truck],['At Risk',TriangleAlert],['Critical',TriangleAlert],['Awaiting Dispatch',Warehouse],['On-Time Rate',Timer]]

function Summary({fleet,s}){
  const d=s.deliveryStatistics
  const values=fleet?fleetMetrics(s.vehicles):[d.total,d.delivered,d.loaded,d.transit,d.risk,d.critical,d.queued,onTime(s.packages)]
  return <section className="summaries">{(fleet?vehicleStats:packageStats).map(([label,Icon],i)=>
    <article key={label}><Icon/><span>{label}</span><strong>{values[i]}</strong></article>
  )}</section>
}

export default function Management({fleet}){
  const s=useSim()
  const [params,setParams]=useSearchParams()
  const [filters,setFilters]=useState({})
  const [grid,setGrid]=useState(false)
  const [expanded,setExpanded]=useState(false)
  const [selected,open]=useState(null)
  const [size,setSize]=useState(10)
  const [page,paginate]=useState(1)
  const [sort,changeSort]=useState({i:0,desc:false})
  const [scope,setScope]=useState('Filtered')
  const f={...filters,vehicle:fleet?'':vehicleQuery(params)}
  const data=fleet?s.vehicles:s.packages
  const columns=fleet?vehicles:parcels(s.warehouses,s.simulationTime)
  const value=columns[sort.i].value
  const rows=data.filter(r=>matches(r,f,s.simulationTime)).sort((a,b)=>{
    const x=value(a),y=value(b)
    if(x==null||y==null) return Number(x==null)-Number(y==null)
    return (sort.desc?-1:1)*(typeof x==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true}))
  })
  const record=data.find(r=>r.id===selected)
  const setSort=next=>{changeSort(next);paginate(1)}
  const update=(key,val)=>{
    paginate(1)
    if(key==='vehicle')setParams(val?{vehicle:val}:{},{replace:true})
    else setFilters({...filters,[key]:val})
  }
  const clear=()=>{setFilters({});setParams({},{replace:true});paginate(1)}
  const filter=(key,name,options)=><select aria-label={name} value={f[key]||''} onChange={e=>update(key,e.target.value)}>
    <option value="">All {name.toLowerCase()}</option>
    {options.map(x=><option key={x.id||x} value={x.id||x}>{x.name||x}</option>)}
  </select>
  function exportCSV(){
    const records=scope==='All'?data:scope==='Filtered'?rows:scope==='Delivered'?data.filter(p=>p.actual!==null):data.filter(p=>p.actual===null&&p.risk>=50)
    const extra=fleet?[{label:'Assigned',value:v=>v.assigned}]:[{label:'Actual delivery',value:p=>stamp(p.actual)}]
    downloadReport((fleet?'fleet':'packages')+'-'+scope,records,[...columns,...extra],s.simulationTime)
  }
  return <div className="ops management">
    <DashboardNavbar/>
    <main>
      <div className="mg-head"><div><h1>{fleet?'Fleet Management':'Package Tracking'}</h1>
        <p>{fleet?'Monitor vehicles, drivers, capacity and delivery performance across your winter delivery network.':'Track festive deliveries, deadlines and disruptions across the entire delivery network.'}</p></div>
        <SimulationControls/>
      </div>
      <Summary fleet={fleet} s={s}/>
      {!fleet&&<AllocationPanel s={s} clear={clear}/>}
      <motion.section className="registry" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}>
        <div className="mg-tools">
          <h2>{fleet?'Vehicle roster':'Delivery register'} <small>{rows.length} {rows.length===1?'result':'results'}</small></h2>
          {!fleet && <span className="forecast">Forecast {s.deliveryStatistics.forecast}% on time · Rate uses completed deliveries</span>}
          {fleet && <><button className="layout-choice" aria-pressed={!grid} onClick={()=>setGrid(false)}><Table2/>Table</button><button className="layout-choice" aria-pressed={grid} onClick={()=>setGrid(true)}><LayoutGrid/>Grid</button></>}
          <select aria-label="Export scope" value={scope} onChange={e=>setScope(e.target.value)}>
            {(fleet?['Filtered','All']:['Filtered','All','At-risk','Delivered']).map(x=><option key={x}>{x}</option>)}
          </select>
          <button onClick={exportCSV}><Download/>Export CSV</button>
          {!fleet && <button className="accent" onClick={()=>open('new')}><Plus/>Add Package</button>}
        </div>
        <div className="mg-tools filters-main">
          <label className="find"><Search/><input type="search" aria-label="Search" value={f.search||''} placeholder={fleet?'Vehicle ID or driver':'Tracking ID'} onChange={e=>update('search',e.target.value)}/></label>
          {!fleet&&filter('vehicle','Vehicles',s.vehicles.map(v=>v.id))}
          {filter('status','Statuses',fleet?['Available','In Transit','Delayed','Blocked','Breakdown','Completed']:['Assigned','In Transit','Delayed','Blocked','Awaiting Dispatch','Delivered'])}
          {filter('risk','Risk levels',levels)}
          <select aria-label="Sort by" value={sort.i} onChange={e=>setSort({i:+e.target.value,desc:false})}>
            {columns.map((c,i)=><option key={c.label} value={i}>Sort · {c.label}</option>)}
          </select>
          <button aria-label="Reverse order" onClick={()=>setSort({...sort,desc:!sort.desc})}>{sort.desc?'↓':'↑'}</button>
          {!fleet && <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><ListFilter/>More filters</button>}
          <button onClick={clear}>Clear Filters</button>
        </div>
        {!fleet&&<div className="mg-tools extras">
          {expanded&&<>{filter('warehouse','Warehouses',s.warehouses)}{filter('destination','Destinations',s.vehicles.map(v=>v.destination))}{filter('priority','Priorities',priorities)}</>}
          {[['festive','Festive Deliveries'],['delayed','Delayed only'],['unassigned','Unassigned only']].map(([k,label])=>
            <button key={k} aria-pressed={!!f[k]} onClick={()=>update(k,!f[k])}>{label}</button>)}
          <button title="Restart the shift with vehicles ready for loading" onClick={()=>{
            if(confirm('Reset all simulation progress and hold the five vehicles at their depots for loading?')){s.holdShift();clear()}
          }}>Reset &amp; hold at depot</button>
        </div>}
        <Records {...{columns,rows,sort,setSort,grid,open,page,paginate,size,clear}} setSize={n=>{setSize(n);paginate(1)}}/>
      </motion.section>
      <p className="mg-note">Simulated operations · Times in IST · {fleet?'Capacity uses remaining load.':'Use Reset & hold at depot before loading a new shift. Use Smart Allocate to dispatch ready vehicles.'}</p>
    </main>
    {(record||selected==='new')&&<Details key={selected} record={record} fleet={fleet} s={s} open={open} close={()=>open(null)}/>}
  </div>
}
