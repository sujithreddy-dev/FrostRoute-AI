import {vehicleStatus} from '../utils/management.js'
import {clock} from '../utils/journey.js'

export const sum=(rows,fn)=>rows.reduce((n,row)=>n+fn(row),0)
export const mean=values=>values.length?sum(values,n=>n)/values.length:null
export const percent=(a,b)=>b?100*a/b:null
export const format=(n,unit='')=>Number.isFinite(n)?Number(n.toFixed(2))+unit:'N/A'
export const labels={
  total:'Total packages',delivered:'Successfully delivered',onTime:'On-time delivery rate',
  forecast:'Forecast on-time rate',risk:'At-risk packages',delay:'Average delivery delay',
  utilization:'Fleet utilization',incidents:'Active disruptions',distance:'Distance travelled',
  queued:'Awaiting dispatch',active:'Active vehicles',speed:'Average speed',
  predicted:'Predicted delay',remaining:'Remaining distance',completion:'Completion rate'
}
export const units={onTime:'%',forecast:'%',utilization:'%',completion:'%',distance:' km',remaining:' km',delay:' min',predicted:' min',speed:' km/h'}
export const matchesVehicle=(event,id)=>!id||event.vehicleIds?.includes(id)
export function lifecycle(records){
  const counts={delivered:0,transit:0,queued:0,loaded:0,risk:0}
  for(const p of records){
    if(p.actual!==null){counts.delivered++;continue}
    if(p.risk>=50)counts.risk++
    if(!p.vehicleId)counts.queued++
    else if(p.dispatchedAt==null)counts.loaded++
    else counts.transit++
  }
  return counts
}

export function fleet(s,id=''){
  return s.vehicles.filter(v=>!id||v.id===id).map(v=>{
    const distance=Math.max(0,(v.travelledKm||0)+v.route.length-v.distance)
    const hours=v.departedAt==null?0:Math.max(0,(v.remaining?s.simulationTime:v.eta)-v.departedAt)/3600
    const pending=s.packages.filter(p=>p.vehicleId===v.id&&p.actual===null)
    return {id:v.id,status:vehicleStatus(v),destination:v.destination,assigned:v.assigned,
      delivered:v.assigned-v.remaining,remaining:v.remaining,capacity:v.capacity,
      utilization:percent(v.remaining,v.capacity),speed:hours?distance/hours:null,hours,distance,
      risk:v.risk,delay:mean(pending.map(p=>p.delay).filter(Number.isFinite))}
  })
}

export function metrics(s,id=''){
  const records=s.packages.filter(p=>!id||p.vehicleId===id)
  const done=records.filter(p=>p.actual!==null)
  const pending=records.filter(p=>p.actual===null)
  const active=s.vehicles.filter(v=>v.remaining&&(!id||v.id===id))
  const rows=fleet(s,id)
  const total=records.length
  const onTime=done.filter(p=>p.actual<=p.deadline).length
  const forecast=onTime+pending.filter(p=>p.estimated!=null&&p.estimated<=p.deadline).length
  return {...lifecycle(records),total,completion:percent(done.length,total),onTime:percent(onTime,done.length),
    forecast:percent(forecast,total),late:done.length-onTime,delayed:pending.filter(p=>p.delay>0).length,
    priority:records.filter(p=>p.priority!=='Standard').length,
    delay:mean(done.map(p=>Math.max(0,p.actual-p.deadline)/60)),
    predicted:mean(pending.map(p=>p.delay).filter(Number.isFinite)),
    utilization:percent(sum(rows,v=>v.remaining),sum(rows,v=>v.capacity)),
    distance:sum(rows,v=>v.distance),hours:sum(rows,v=>v.hours),
    remaining:sum(active,v=>v.distance),speed:mean(rows.map(v=>v.speed).filter(Number.isFinite)),
    active:active.length,incidents:s.activeDisruptions.filter(e=>matchesVehicle(e,id)).length}
}

export const limit=360
export function sample(s){
  const groups={'':lifecycle(s.packages)}
  for(const v of s.vehicles)groups[v.id]=lifecycle(s.packages.filter(p=>p.vehicleId===v.id))
  return {time:s.simulationTime,groups}
}

export function record(prev,s){
  if(prev.resetCount!==s.resetCount)return [sample(s)]
  const log=prev.samples
  const last=log.at(-1)
  if(s.simulationTime-last.time<30&&s.routeVersion===prev.routeVersion&&
    s.activeDisruptions===prev.activeDisruptions&&s.optimizationSequence===prev.optimizationSequence&&
    s.allocationHistory===prev.allocationHistory&&s.proposalLog===prev.proposalLog&&
    s.deliveryStatistics.loaded===prev.deliveryStatistics.loaded&&s.isPlaying===prev.isPlaying&&
    s.deliveryStatistics.risk===prev.deliveryStatistics.risk)return log
  return [...log.slice(1-limit),sample(s)]
}

export function series(s,id='',start=0){
  const rows=s.samples.filter(r=>r.time>=start)
  if(rows.at(-1)?.time!==s.simulationTime)rows.push(sample(s))
  return rows.map(r=>({time:r.time,ist:clock(r.time),...r.groups[id]}))
}

export function scenario(s){
  if(s.scenarioName)return s.scenarioName
  if(s.activeDisruptions.length)return 'Winter Disruption'
  return s.loadingShift?'Depot loading':'Normal Operations'
}
