import { metrics,queued,ready } from '../algorithms/allocationEngine.js'
import { assignmentError,festive } from '../utils/management.js'
import { clock } from '../utils/journey.js'
import { level } from '../utils/riskEngine.js'
import { strategies } from '../algorithms/roadGraph.js'
import { changeWeather,resolve,rush } from '../utils/simulation.js'

export const questions=[
  'Why is FR-01 delayed?', 'Which vehicle has the highest risk?', 'How many packages are undelivered?',
  'Which roads are blocked?', 'Which vehicle has available capacity?', 'What is the current weather impact?',
  'How many Christmas gifts are at risk?', 'Why are packages waiting at the warehouse?',
  'Which deliveries need immediate attention?', 'What changed after optimization?'
]
const eta=t=>t==null?'blocked':clock(t)+' IST'
const join=items=>[...new Set(items)].join(', ')
const closures=s=>s.activeDisruptions.filter(e=>e.kind==='closure')
const ratio=n=>Math.round(100*n)

export function routeText(p){
  if(!p)return 'No route decision recorded this shift.'
  const name=p.id+' · '+(p.status||'Proposed')+' · '+strategies[p.strategy]
  const nodes=p.result?.explored??p.explored
  const exclusions=p.excludedRoads?.length?p.excludedRoads:p.closures
  const search=nodes==null?'':nodes+' nodes explored. '
  if(!p.feasible)return name+'. '+search+p.reason
  const distance=p.delta===0?'Distance unchanged':Math.abs(p.delta).toFixed(2)+' km '+(p.delta>0?'longer':'shorter')
  return name+'. '+p.reason+'. '+search+(exclusions.length?'Excluded '+join(exclusions)+'. ':'')+
    distance+'. ETA '+eta(p.before.eta)+' → '+eta(p.after.eta)+'. Remaining risk '+p.after.risk+'/100.'
}

export function allocationText(h){
  if(!h)return 'No allocation decision recorded this shift.'
  return h.id+' · '+h.strategy+' · '+h.status+'. '+h.assigned+' assigned, '+h.remaining+' queued. '+
    join(h.unassigned.map(a=>a.reason))
}

function queueReason(s,waiting){
  if(!waiting.length)return 'No packages are waiting at a warehouse.'
  const reasons=waiting.map(p=>{
    const routes=s.vehicles.filter(v=>v.destination===p.destination)
    if(!routes.length)return 'No matching destination.'
    const local=routes.filter(v=>v.warehouse.id===p.warehouseId)
    if(!local.length)return 'Warehouse mismatch.'
    return local.some(v=>!assignmentError(p,v))?'Compatible capacity available for review.':join(local.map(v=>assignmentError(p,v)))
  })
  return waiting.length+' queued. '+join(reasons)
}

export function explainVehicle(s,v){
  const parcels=s.packages.filter(p=>p.actual===null&&p.vehicleId===v.id)
  const late=parcels.filter(p=>p.delay>0).length
  const critical=parcels.filter(p=>p.risk>=75).length
  const deadline=parcels.reduce((t,p)=>Math.min(t,p.deadline),Infinity)
  const closure=closures(s).find(e=>e.stops.some(stop=>stop.id===v.id))
  const alternative=s.routeProposals?.[v.id]
  let action='deadlines',reason=v.reason||'Within delivery buffer.'
  if(v.broken){
    action='repair'
    reason='Breakdown. Deliveries are suspended until recovery.'
  }else if(v.blocked){
    action=alternative?.feasible===false&&closure?'reopen':'optimize'
    reason=(closure?.reason||'Road closure ahead')+'. '+(alternative?.feasible?
      'A permitted route was found with ETA '+eta(alternative.after.eta)+'.':
      alternative?'No permitted detour found.':'Check for a permitted detour.')
  }else if(late){
    reason=late+' forecast late. '+reason
  }else if(s.weather.factor<1&&v.remaining){
    reason=s.weather.sky+' reduces modeled speed by '+ratio(1-s.weather.factor)+'%. '+reason
  }else if(v.eta>v.originalEta+1){
    reason='Arrival is '+Math.ceil((v.eta-v.originalEta)/60)+' min behind the original ETA. '+reason
  }else if(ready(v)){
    action='dispatch'
    reason='At depot with '+v.remaining+' packages ready for dispatch.'
  }
  const affected=!!v.remaining&&(v.affected||late>0||v.risk>=50||v.eta>v.originalEta+1)
  return {id:v.id,destination:v.destination,speed:v.speed,original:v.originalEta,eta:v.eta,
    remaining:v.remaining,risk:v.risk,late,critical,affected,action,reason,deadline,incident:closure?.id}
}

export function analyze(s){
  const d=s.deliveryStatistics
  const m=metrics(s)
  const waiting=s.packages.filter(queued)
  const vehicles=s.vehicles.map(v=>explainVehicle(s,v))
  const cards=vehicles.filter(v=>v.affected).sort((a,b)=>b.risk-a.risk||a.deadline-b.deadline)
  const demand=queueReason(s,waiting)
  const recommendations=cards.map(v=>({
    key:v.id,title:v.id+' · '+v.destination,action:v.action,id:v.id,incident:v.incident,
    severity:level(v.risk),score:v.risk,deadline:v.deadline,reason:v.reason,
    impact:v.remaining+' aboard · '+v.critical+' critical · '+(v.eta==null?'ETA unavailable':v.late+' forecast late')
  }))
  for(const v of vehicles.filter(v=>!v.remaining&&v.action==='repair')){
    recommendations.push({key:v.id,title:v.id+' · '+v.destination,action:'repair',id:v.id,
      severity:'Moderate',score:25,deadline:Infinity,reason:'Unloaded vehicle awaiting repair.',impact:'Unavailable for loading'})
  }
  if(waiting.length){
    const score=Math.max(...waiting.map(p=>p.risk))
    recommendations.push({key:'queue',title:'Warehouse queue',action:'allocate',severity:level(score),
      score,deadline:Math.min(...waiting.map(p=>p.deadline)),reason:demand,
      impact:join(waiting.map(p=>p.warehouseId))+' · '+m.priorityWaiting+' priority · '+m.free+' open slots'})
  }
  const idle=s.vehicles.filter(v=>ready(v)&&v.remaining&&!cards.some(c=>c.id===v.id))
  if(idle.length)recommendations.push({key:'dispatch',title:'Vehicles at depot',action:'dispatch',severity:'Low',
    score:0,deadline:Infinity,reason:join(idle.map(v=>v.id))+' ready to leave.',
    impact:idle.reduce((sum,v)=>sum+v.remaining,0)+' loaded packages'})
  recommendations.sort((a,b)=>b.score-a.score||a.deadline-b.deadline||a.key.localeCompare(b.key))
  const stats={active:d.active,delivered:d.delivered,total:d.total,risk:d.risk,critical:d.critical,
    disruptions:s.activeDisruptions.length,queued:m.queued,capacity:m.free,forecast:d.total?d.forecast:null,
    weather:s.weather.sky,slowdown:ratio(1-s.weather.factor)}
  const summary=stats.weather+' · '+stats.active+' active vehicles and '+stats.disruptions+' active disruptions. '+
    stats.delivered+' of '+stats.total+' delivered. '+stats.risk+' at risk, including '+stats.critical+' critical. '+
    stats.queued+' waiting at depots with '+stats.capacity+' loadable slots. '+
    (stats.forecast===null?'No delivery forecast yet.':stats.forecast+'% forecast on time.')
  return {summary,stats,vehicles,cards,recommendations,demand}
}

export function answer(s,question){
  const q=question.trim().toLowerCase()
  const unsupported='Unsupported question. Try “Which vehicle has the highest risk?” or “Which roads are blocked?”'
  if(/tomorrow|yesterday|next week|next month/.test(q))return unsupported
  const {stats,vehicles,demand}=analyze(s)
  const active=vehicles.filter(v=>v.remaining)
  const id=q.match(/\bfr[- ]?(\d+)\b/)
  if(id){
    const v=vehicles.find(v=>v.id==='FR-'+id[1].padStart(2,'0'))
    if(!v)return 'Unknown vehicle. Available IDs: '+(join(vehicles.map(v=>v.id))||'none')+'.'
    if(/capacity|free slots|loading space/.test(q)){
      const van=s.vehicles.find(item=>item.id===v.id)
      return v.id+' · '+(ready(van)?van.capacity-van.remaining:0)+' loadable slots at the depot.'
    }
    if(/delay|late|risk|status|eta|speed/.test(q))return v.id+' · '+v.destination+'. '+(!v.remaining?'Journey complete.':
      v.reason+' ETA '+eta(v.eta)+'. Risk '+v.risk+'/100. '+v.speed+' km/h.')
  }
  if(/highest risk|riskiest|most at risk/.test(q)){
    if(!active.length)return 'No active vehicles.'
    const max=Math.max(...active.map(v=>v.risk))
    return join(active.filter(v=>v.risk===max).map(v=>v.id))+' · highest risk '+max+'/100.'
  }
  if(/undelivered|packages left|still pending/.test(q))return (stats.total-stats.delivered)+' undelivered, including '+stats.queued+' queued.'
  if(/blocked road|road.*(block|clos)|closure/.test(q))return join(closures(s).map(e=>e.id+' · '+e.reason))||'No active road closures.'
  if(/capacity|free slots|loading space/.test(q)){
    return join(s.vehicles.filter(v=>ready(v)&&v.remaining<v.capacity).map(v=>v.id+' · '+(v.capacity-v.remaining)+' slots at '+v.warehouse.id))||'No vehicle has loadable capacity at a depot.'
  }
  if(/weather|snowfall/.test(q))return stats.weather+' · '+stats.slowdown+'% modeled speed reduction. '+stats.risk+' packages at risk across all causes.'
  if(/gift|christmas/.test(q)&&/risk|critical/.test(q))return s.packages.filter(p=>p.actual===null&&festive(p)&&p.risk>=(q.includes('critical')?75:50)).length+' festive deliveries '+(q.includes('critical')?'critical.':'at risk.')
  if(/warehouse|queue|packages waiting/.test(q))return demand
  if(/immediate attention|critical deliveries/.test(q)){
    const urgent=s.packages.filter(p=>p.actual===null&&p.risk>=75).sort((a,b)=>a.deadline-b.deadline)
    return urgent.length?urgent.length+' critical. Earliest deadlines: '+join(urgent.slice(0,5).map(p=>p.id+' · '+eta(p.deadline))):'No critical deliveries.'
  }
  if(/optimi[sz]|route change/.test(q))return routeText(s.optimizationHistory.find(p=>p.status==='Applied')||s.optimizationHistory[0])
  return unsupported
}

export function whatIf(s,scenario){
  // Exclude store methods, map geometry indexes and UI state from the clone.
  const {vehicles,packages,activeDisruptions,history,weather,simulationTime,sequence,deliveryStatistics}=s
  const copy=structuredClone({vehicles,packages,activeDisruptions,history,weather,simulationTime,sequence,deliveryStatistics,activityLogs:[]})
  if(scenario==='snow')return changeWeather(copy,Math.min(100,weather.intensity+25))
  if(scenario==='clear')return changeWeather(copy,0)
  if(scenario==='demand')return vehicles.length?rush(copy,25,true):copy
  return resolve(copy,e=>e.id===scenario&&['closure','breakdown'].includes(e.kind),'Forecast')
}
