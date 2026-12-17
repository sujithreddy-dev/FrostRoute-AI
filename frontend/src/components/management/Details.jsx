import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { X, MapPin, Navigation, Package, Route, Wrench } from 'lucide-react'
import { assignmentError, categories, priorities, localDate, stamp, stages, vehicleStatus, packageStatus, countdown, shiftStart } from '../../utils/management'
import { level } from '../../utils/riskEngine'
import { clock } from '../../utils/journey'
import { Badge } from './Records'

const Preview=lazy(()=>import('./VehiclePreview'))

function Fields({items}){
  return <dl>{Object.entries(items).map(([k,value])=><div key={k}><dt>{k}</dt><dd>{value}</dd></div>)}</dl>
}

function AddPackage({s,open}){
  const [error,setError]=useState('')
  const [deadline,setDeadline]=useState(()=>localDate(Math.ceil(s.simulationTime)+3600))
  function submit(e){
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    const seconds=(Date.parse(deadline+'Z')-shiftStart)/1000
    const result=s.addPackage({...data,deadline:seconds})
    if(result.error)setError(result.error)
    else open(result.id)
  }
  return <form onSubmit={submit}>
    <p>The package will wait at the warehouse until assigned. Current shift time is {stamp(s.simulationTime)}.</p>
    {[['category','Package category',categories],['warehouseId','Source warehouse',s.warehouses],
      ['destination','Destination',s.vehicles.map(v=>v.destination)],['priority','Priority',priorities]].map(([name,label,options])=>
      <label key={name}>{label}<select name={name} required defaultValue="">
        <option value="" disabled>Choose {label.toLowerCase()}</option>
        {options.map(o=><option key={o.id||o} value={o.id||o}>{o.name||o}</option>)}
      </select></label>)}
    <label>Delivery deadline (IST)<input type="datetime-local" required step="1" value={deadline}
      min={localDate(Math.ceil(s.simulationTime))} onChange={e=>setDeadline(e.target.value)}/></label>
    {error&&<p role="alert">{error}</p>}
    <button className="accent" type="submit">Create Package</button>
  </form>
}

function Assignment({p,s}){
  const [error,setError]=useState('')
  return <section>
    <h3>Assign package</h3>
    {s.vehicles.map(v=>{
      const reason=assignmentError(p,v)
      return <div className="assign" key={v.id}>
        <span>{v.id} · {v.destination}<small>{reason || (v.capacity-v.remaining)+' spaces available'}</small></span>
        <button disabled={!!reason} aria-label={'Assign to '+v.id} onClick={()=>setError(s.assignPackage(p.id,v.id).error||'')}>Assign</button>
      </div>
    })}
    {error&&<p role="alert">{error}</p>}
  </section>
}

function History({s,v,p}){
  const entries=s.activityLogs.filter(log=>{
    if(p && log.packageId) return log.packageId===p.id
    if(!v || (p && (p.assignedAt===null || log.time<p.assignedAt || (p.actual!==null && log.time>p.actual))))return false
    return log.vehicleId===v.id || log.text.includes(v.id) || log.vehicleIds?.includes(v.id)
  })
  return <section><h3>Activity history</h3>
    {!entries.length&&<p>No additional activity yet.</p>}
    {entries.map((log,i)=><p key={i}><time>{clock(log.time)}</time> {log.text}</p>)}
  </section>
}

function Vehicle({v,s}){
  const incidents=s.activeDisruptions.filter(e=>e.kind==='closure'?e.stops.some(stop=>stop.id===v.id):e.vehicleIds.includes(v.id))
  return <>
    <Suspense fallback={<p>Loading 3D preview…</p>}><Preview id={v.id} index={s.vehicles.indexOf(v)}/></Suspense>
    <div className="drawer-actions">
      <Link to="/dashboard" onClick={()=>s.select(v.id)}><MapPin/>Track on Map</Link>
      <Link to="/dashboard" onClick={()=>s.track(v.id)}><Navigation/>Follow Vehicle</Link>
      <Link to={'/packages?vehicle='+v.id}><Package/>View Packages</Link>
      <Link to="/optimization" onClick={()=>s.selectOptimization(v.id)}><Route/>View Route</Link>
      <button disabled={!v.remaining&&!v.broken} onClick={()=>{
        if(v.broken)s.repair(v.id)
        else if(confirm('Simulate breakdown for '+v.id+'? Its '+v.remaining+' remaining packages will be interrupted.'))s.breakdown(v.id)
      }}><Wrench/>{v.broken?'Repair Vehicle':'Simulate Breakdown'}</button>
    </div>
    <Fields items={{
      'Vehicle type':v.type,Driver:v.driver,Warehouse:v.warehouse.name,Destination:v.destination,
      'Latitude, longitude':v.coordinates.slice().reverse().map(n=>n.toFixed(6)).join(', '),
      'Current / base speed':v.speed+' / '+v.baseSpeed+' km/h',
      'Total journey':((v.travelledKm||0)+v.route.length).toFixed(2)+' km',Remaining:v.distance.toFixed(2)+' km',
      'Route progress':(v.progress*100).toFixed(1)+'%',Arrival:v.eta===null?'Blocked':stamp(v.eta),
      'Assigned packages':v.assigned,Delivered:v.assigned-v.remaining,'Load / capacity':v.remaining+' / '+v.capacity,
      'Risk score':<Badge tone={level(v.risk)}>{level(v.risk)} · {v.risk}/100</Badge>
    }}/>
    <p>{v.reason}</p>
    <section><h3>Active incidents</h3>{incidents.length?incidents.map(e=><p key={e.id}>{clock(e.start)} · {e.reason}</p>):<p>No active incidents.</p>}</section>
    <History s={s} v={v}/>
  </>
}

function Parcel({p,s}){
  const v=s.vehicles.find(item=>item.id===p.vehicleId)
  const notices=p.actual===null?[v&&s.weather.factor<1&&'Weather Delay',v?.blocked&&'Road Closure',v?.broken&&'Vehicle Breakdown',p.risk>=50&&'Delivery Risk'].filter(Boolean):[]
  return <>
    <div className="drawer-actions">
      <Link className="accent" to="/dashboard" onClick={()=>s.trackPackage(p)}><MapPin/>Track Package</Link>
      {v&&p.actual===null&&<Link to="/dashboard" onClick={()=>s.track(v.id)}><Navigation/>Follow Vehicle</Link>}
    </div>
    <div className="alerts">{notices.map(n=><Badge key={n} tone="High">{n}</Badge>)}</div>
    <Fields items={{
      Category:p.category,Priority:<Badge>{p.priority}</Badge>,Warehouse:s.warehouses.find(w=>w.id===p.warehouseId).name,
      Destination:p.destination,Vehicle:p.vehicleId||'Unassigned',Deadline:stamp(p.deadline),
      'Time remaining':countdown(p,s.simulationTime),ETA:p.estimated===null?(v?'Blocked':'Awaiting dispatch'):stamp(p.estimated),
      'Actual delivery':stamp(p.actual),'Delay':p.delay===null?'Unknown':Math.ceil(p.delay)+' min',
      'Risk score':<Badge tone={level(p.risk)}>{level(p.risk)} · {p.risk}/100</Badge>
    }}/>
    <p>{p.explanation}</p>
    {!p.vehicleId&&<Assignment p={p} s={s}/>}
    <section><h3>Delivery timeline</h3>
      <ol>{stages(p).map(([label,time])=><li key={label} className={time!=null?'reached':''}>{label}<time>{time==null?'Pending':clock(time)}</time></li>)}</ol>
    </section>
    <History s={s} p={p} v={v}/>
  </>
}

export default function Details({fleet,record,s,open,close}){
  const ref=useRef(null)
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} className="mg-drawer" aria-label={record?.id||'Add Package'} onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget && e.clientX<ref.current.getBoundingClientRect().left)close()}}>
    <div className="drawer-title">
      <h2>{record?.id||'Add Package'}</h2>
      {record&&<Badge>{fleet?vehicleStatus(record):packageStatus(record)}</Badge>}
      <button aria-label="Close details" onClick={close}><X/></button>
    </div>
    {!record?<AddPackage s={s} open={open}/>:fleet?<Vehicle v={record} s={s}/>:<Parcel p={record} s={s}/>}
  </dialog>
}
