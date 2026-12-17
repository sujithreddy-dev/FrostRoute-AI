import {changeWeather} from '../utils/simulation.js'
import {allocation,priority} from '../algorithms/allocationEngine.js'
import {strategies} from '../algorithms/vehicleScoring.js'
import {clock} from '../utils/journey.js'
import {mean,sum,format,matchesVehicle} from './metrics.js'

function clone(s){
  const {vehicles,packages,warehouses,weather,simulationTime,history,activeDisruptions,sequence,deliveryStatistics}=s
  return structuredClone({vehicles,packages,warehouses,weather,simulationTime,history,activeDisruptions,sequence,deliveryStatistics,activityLogs:[]})
}
export function weatherRows(s,id=''){
  return [0,25,50,75,100,-1].map(intensity=>{
    const state=changeWeather(clone(s),Math.max(intensity,0),intensity<0)
    const vehicles=state.vehicles.filter(v=>v.remaining&&(!id||v.id===id))
    const pending=state.packages.filter(p=>p.actual===null&&(!id||p.vehicleId===id))
    const moving=vehicles.filter(v=>v.eta!=null)
    return {weather:state.weather.sky,speed:mean(moving.map(v=>v.effectiveSpeed)),
      duration:mean(moving.map(v=>(v.eta-state.simulationTime)/60)),
      risk:pending.filter(p=>p.risk>=50).length,onTime:pending.filter(p=>p.estimated!=null&&p.estimated<=p.deadline).length,
      delay:mean(pending.map(p=>p.delay).filter(Number.isFinite))}
  })
}

export function strategyRows(s){
  const input=clone(s)
  return Object.keys(strategies).map(strategy=>{
    const {assignments,unassigned}=allocation(structuredClone(input),strategy).proposal
    return {strategy,assigned:assignments.length,priority:assignments.filter(priority).length,
      queued:unassigned.length,onTime:assignments.filter(a=>a.eta<=a.deadline).length}
  })
}

export function routing(s,id='',start=0){
  const match=p=>!id||p.id===id
  const proposals=s.proposalLog.filter(p=>match(p)&&p.time>=start)
  const history=s.optimizationHistory.filter(p=>match(p)&&p.at>=start)
  const applied=history.filter(p=>p.status==='Applied'&&p.feasible)
  const restored=applied.filter(p=>p.before.eta===null&&p.after.eta!=null)
  const comparable=applied.filter(p=>p.before.seconds!=null&&p.after.seconds!=null)
  const rows=history.map(p=>({vehicle:p.id,time:clock(p.at),status:p.status,strategy:p.strategy,
    before:p.before?.km??null,after:p.after?.km??null,
    change:p.status!=='Applied'?'Not applied':p.before.eta===null?'Access Restored':format(-p.saved,' s'),
    risk:p.status==='Applied'?p.after.risk-p.before.risk:null,nodes:p.explored??null,reason:p.reason}))
  const searched=proposals.filter(p=>p.nodes!=null)
  return {rows,proposals,applied:applied.map(p=>({id:p.id+' #'+p.number,before:p.before.km,after:p.after.km})),
    delta:comparable.length?sum(comparable,p=>p.delta):null,
    summary:{Proposals:proposals.length,Applied:applied.length,'Blocked routes avoided':restored.length,
      'Destinations restored':new Set(restored.map(p=>p.id)).size,
      'Nodes explored':searched.length?sum(searched,p=>p.nodes):null,
      'Mean search (ms)':mean(searched.map(p=>p.ms).filter(Number.isFinite))}}
}

export function allocations(s,id='',start=0){
  return s.allocationHistory.filter(h=>h.time>=start&&(!id||h.vehicles.includes(id))).map(h=>{
    const accepted=h.status==='Applied'
    return {id:h.id,time:clock(h.time),strategy:h.strategy,status:h.status,considered:h.considered,assigned:h.assigned,
      queued:h.remaining,priority:accepted?h.assignments.filter(priority).length:0,
      before:h.before.utilization,after:accepted?h.after.utilization:'N/A',
      capacity:h.unassigned.filter(a=>/capacity/i.test(a.reason)).length,
      incompatible:h.unassigned.filter(a=>/warehouse|compatible|destination/i.test(a.reason)).length,
      reasons:[...new Set(h.unassigned.map(a=>a.reason))].join(' '),
      decisions:h.assignments.map(a=>a.id+' / '+a.reason)}
  })
}

export function timeline(s,id='',start=0,type=''){
  const events=[]
  for(const e of s.history.filter(e=>matchesVehicle(e,id))){
    const kind=e.kind==='weather'?(/fog/i.test(e.reason)?'Fog':'Snowfall'):
      ({closure:'Road closure',rush:'Christmas Rush',breakdown:'Breakdown'})[e.kind]||e.kind
    const row={time:e.start,type:kind,vehicle:e.vehicleIds.join(', ')||'Depot',packages:e.count,severity:e.severity,
      status:e.active?'Active':'Resolved',seconds:e.end==null?null:e.end-e.start,detail:e.reason}
    events.push(row)
    if(e.end!=null)events.push({...row,time:e.end,type:'Recovery',detail:'Resolved '+e.id+' · '+kind})
  }
  for(const h of s.optimizationHistory.filter(p=>!id||p.id===id)){
    events.push({time:h.at,type:'Optimization',vehicle:h.id,packages:h.packages,severity:'Info',status:h.status,seconds:null,detail:h.reason})
  }
  return events.filter(e=>e.time>=start&&(!type||type===e.type)).sort((a,b)=>b.time-a.time)
    .map(e=>({...e,time:clock(e.time)}))
}
