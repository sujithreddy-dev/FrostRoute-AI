import { position } from './journey.js'
import { assess, summary } from './riskEngine.js'

// A vehicle accumulates seconds of normal driving. A disruption changes only
// future increments, so the renderer and the store can sample the same path.
export function sample(v,delta) {
  const driven = Math.min(v.limit,v.driven+(v.held?0:Math.max(0,delta))*v.rate)
  if(v.route.times) {
    const {times,distances,coordinates,length}=v.route
    let low=0,high=times.length-1
    while(high-low>1){
      const mid=(low+high)>>1
      if(times[mid]<=driven) low=mid
      else high=mid
    }
    const duration=times[high]-times[low]
    const t=Math.min(1,(driven-times[low])/duration)
    const [x,y]=coordinates[low]
    const dx=coordinates[high][0]-x,dy=coordinates[high][1]-y
    const km=distances[high]-distances[low]
    const distance=t===1?0:length-distances[low]-t*km
    return {driven,coordinates:t===1?coordinates[high]:[x+t*dx,y+t*dy],segment:low,distance,
      bearing:Math.atan2(dx*0.856,dy)*180/Math.PI,progress:1-distance/(length+v.travelledKm),
      speed:driven>=v.limit?0:+(km*3600/duration*v.rate).toFixed(1)}
  }
  const p = position({route:v.route,eta:v.originalEta},driven)
  const stopped = driven>=v.limit || !v.rate
  return {...p,driven,speed:stopped ? 0 : +(v.baseSpeed*v.rate*Math.min(1,driven/3,(v.originalEta-driven)/3)).toFixed(1)}
}

function limitAt(v,km) {
  if(v.route.times) {
    const {times,distances}=v.route
    const i=Math.max(1,distances.findIndex(d=>d>=km))
    return times[i-1]+(times[i]-times[i-1])*(km-distances[i-1])/(distances[i]-distances[i-1])
  }
  const ramp = Math.min(3,v.originalEta/4)
  const cruise = km/v.route.length*(v.originalEta-ramp)
  if (cruise<ramp/2) return Math.sqrt(2*ramp*cruise)
  if (cruise>v.originalEta-1.5*ramp)
    return v.originalEta-Math.sqrt(Math.max(0,2*ramp*(v.originalEta-ramp-cruise)))
  return cruise+ramp/2
}

export function recalculate(state) {
  const {weather,simulationTime:time,activeDisruptions:events} = state
  const vehicles = state.vehicles.map(v=>{
    if (!v.remaining&&!v.unloaded) return v
    const broken = events.some(e=>e.kind==='breakdown' && e.vehicleId===v.id)
    const stops = events.filter(e=>e.kind==='closure').flatMap(e=>e.stops).filter(p=>p.id===v.id)
    const end = v.route.times?.at(-1) ?? v.originalEta
    const limit = Math.max(v.driven,Math.min(end,...stops.map(p=>limitAt(v,p.stop))))
    const blocked = stops.length>0
    const rate = broken || v.driven>=limit ? 0 : weather.factor
    const eta = blocked || !rate ? null : time+(end-v.driven)/rate
    const status = broken ? 'Breakdown' : blocked ? rate ? 'Closure ahead' : 'Blocked' : 'In transit'
    const next = {...v,broken,blocked,limit,rate,eta,status,effectiveSpeed:+(v.baseSpeed*rate).toFixed(1),
      affected:broken || blocked || weather.factor<1}
    const current=sample(next,0)
    return {...next,...current,speed:v.held?0:current.speed,
      status:!broken&&!blocked&&v.departedAt==null&&!v.driven&&!v.travelledKm?'At depot':status,
      effectiveSpeed:v.route.times?current.speed:next.effectiveSpeed}
  })
  const byId = new Map(vehicles.map(v=>[v.id,v]))
  const changes=[]
  const records = state.packages.map(p=>{
    const v=byId.get(p.vehicleId)
    const dispatched=p.dispatchedAt===null && v?.departedAt!=null ? {...p,dispatchedAt:v.departedAt}:p
    const next=assess(dispatched,v,weather,time)
    if(next.delay>0 && !(p.delay>0) && next.actual===null)
      changes.push({time,packageId:p.id,vehicleId:p.vehicleId,text:p.id+' forecast delayed on '+p.vehicleId})
    return next
  })
  for (const v of vehicles) {
    if (!v.remaining) continue
    const worst = records.filter(p=>p.vehicleId===v.id).reduce((a,b)=>a.risk>b.risk?a:b)
    v.risk = worst.risk
    v.reason = worst.explanation
    if (v.risk>=50 && v.status==='In transit') v.status='At risk'
    v.affected ||= v.risk>=50
  }
  return {...state,vehicles,packages:records,activityLogs:changes.length?[...changes,...(state.activityLogs||[])]:state.activityLogs,deliveryStatistics:summary(vehicles,records,events)}
}

export function advance(s,time,anchor) {
  const arrivals = []
  const vehicles = s.vehicles.map(v=>{
    if (!v.remaining||v.held||(s.loadingShift&&v.departedAt==null&&v.blocked)) return v
    const p = sample(v,time-s.simulationTime)
    if(v.departedAt==null && p.driven>0) {
      p.departedAt=s.simulationTime
      arrivals.push({time:p.departedAt,vehicleId:v.id,text:v.id+' departed '+v.warehouse.name})
    }
    if (p.progress<1 && (v.eta===null || time<v.eta)) return {...v,...p}
    arrivals.push({time:v.eta,text:v.id+' reached '+v.destination+' · '+v.assigned+' packages delivered'})
    return {...v,...p,...sample(v,v.limit/v.rate),remaining:0,speed:0,effectiveSpeed:0,
      affected:false,risk:0,status:'Delivered',reason:'Delivered'}
  })
  const playing = vehicles.some(v=>v.remaining&&!v.held)
  const logs = arrivals.sort((a,b)=>b.time-a.time)
  const result = recalculate({...s,vehicles,anchor,isPlaying:playing,
    simulationTime:playing ? time : Math.max(s.simulationTime,...vehicles.filter(v=>!v.remaining&&!v.unloaded).map(v=>v.eta)),
    activityLogs:logs.length ? [...logs,...s.activityLogs] : s.activityLogs})
  for (const v of result.vehicles) {
    if (v.status==='Blocked' && s.vehicles.find(x=>x.id===v.id).status!=='Blocked') {
      result.toast={time,text:v.id+' is awaiting road clearance.',severity:'Critical'}
      result.activityLogs=[result.toast,...result.activityLogs]
    }
  }
  return result
}
