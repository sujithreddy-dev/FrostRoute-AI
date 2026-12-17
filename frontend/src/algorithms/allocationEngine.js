import { assignmentError,atDepot } from '../utils/management.js'
import { priorityScore,compareOrders } from './packagePriority.js'
import { scoreVehicle,strategies } from './vehicleScoring.js'
import { recalculate } from '../utils/operations.js'
import { remaining } from './routeOptimization.js'

export const ready=v=>atDepot(v)&&!v.broken&&!v.blocked&&v.rate>0&&v.distance>0&&Number.isFinite(v.eta)
export const dispatchable=v=>ready(v)&&v.remaining>0
export const queued=p=>p.actual===null&&!p.vehicleId
export const priority=p=>p.priority!=='Standard'
const sum=(rows,key)=>rows.reduce((n,v)=>n+v[key],0)

export function metrics(s){
  const available=s.vehicles.filter(ready)
  const capacity=sum(available,'capacity'),load=sum(available,'remaining')
  const pending=s.packages.filter(p=>p.actual===null)
  const waiting=pending.filter(queued)
  const assigned=pending.filter(p=>p.vehicleId)
  return {
    queued:waiting.length,priorityWaiting:waiting.filter(priority).length,
    available:available.filter(v=>v.remaining<v.capacity).length,free:capacity-load,
    ready:available.filter(dispatchable).length,assigned:assigned.length,priority:assigned.filter(priority).length,
    utilization:capacity?Math.round(100*load/capacity)+'%':'—',
    onTime:assigned.filter(p=>p.estimated!==null&&p.estimated<=p.deadline).length,
    late:assigned.filter(p=>p.estimated!==null&&p.estimated>p.deadline).length,
    demand:Object.fromEntries(s.warehouses.map(w=>[w.id,waiting.filter(p=>p.warehouseId===w.id).length]))
  }
}

function rejection(p,vehicles){
  const routes=vehicles.filter(v=>v.destination===p.destination)
  if(!routes.length)return 'No compatible delivery route.'
  const local=routes.filter(v=>v.warehouse.id===p.warehouseId)
  if(!local.length)return 'Warehouse mismatch. No transfer available.'
  return local.map(v=>v.id+' · '+(v.blocked?'Destination unreachable on current route.':assignmentError(p,v))).join(' ')
}

export function recoveryQueue(s,id){
  const broken=s.vehicles.find(v=>v.id===id)
  if(!broken?.broken||!atDepot(broken)||!broken.remaining)return null
  const packages=s.packages.map(p=>p.vehicleId===id&&p.actual===null?
    {...p,vehicleId:null,assignedAt:null,dispatchedAt:null,status:'Queued'}:p)
  const vehicles=s.vehicles.map(v=>v===broken?{...v,assigned:0,remaining:0,unloaded:true,held:true}:v)
  return recalculate({...s,vehicles,packages})
}

// Rebuild against the live snapshot at commit. No store references in the plan.
export function allocation(s,strategy='Priority First',recovery=null){
  if(new Set(s.packages.map(p=>p.id)).size!==s.packages.length)return null
  const base=recovery?recoveryQueue(s,recovery):s
  if(!base||!Object.hasOwn(strategies,strategy))return null
  const vehicles=base.vehicles.map(v=>({...v}))
  const orders=base.packages.filter(queued).map(p=>{
    const candidates=vehicles.filter(v=>!assignmentError(p,v))
    const duration=candidates.length?Math.min(...candidates.map(v=>v.eta))-s.simulationTime:0
    return {p,candidates,duration,rank:priorityScore(p,s.simulationTime,duration)}
  })
  orders.sort((a,b)=>(strategy==='Fastest Delivery'&&a.duration-b.duration)||compareOrders(a,b))
  const assignments=[],unassigned=[]
  for(const {p,candidates} of orders){
    const options=candidates.filter(v=>!assignmentError(p,v))
      .map(v=>scoreVehicle(s,p,v,strategies[strategy]))
    options.sort((a,b)=>(strategy==='Fastest Delivery'&&a.eta-b.eta)||b.score-a.score||a.vehicleId.localeCompare(b.vehicleId))
    const row={id:p.id,destination:p.destination,priority:p.priority,deadline:p.deadline}
    if(!options.length){
      unassigned.push({...row,reason:rejection(p,vehicles)})
      continue
    }
    const best=options[0]
    const v=vehicles.find(x=>x.id===best.vehicleId)
    v.remaining++
    v.assigned++
    v.unloaded=false
    assignments.push({...row,...best,reason:v.id+' selected from '+options.length+' eligible · '+best.reason})
  }
  const manifest=new Map(assignments.map(a=>[a.id,a.vehicleId]))
  const packages=base.packages.map(p=>manifest.has(p.id)?
    {...p,vehicleId:manifest.get(p.id),assignedAt:s.simulationTime,status:'In transit'}:p)
  const next=recalculate({...base,vehicles,packages})
  const snapshot=JSON.stringify([s.resetCount,s.routeVersion,s.simulationTime,s.weather,s.activeDisruptions,
    s.vehicles.map(v=>[v.id,v.remaining,v.capacity,v.assigned,v.eta,v.risk,v.held,v.broken,v.blocked,
      v.departedAt,v.routeVersion,v.destination,v.warehouse.id,remaining(v)]),s.packages])
  return {next,proposal:{strategy,recovery,time:s.simulationTime,snapshot,assignments,unassigned,
    before:metrics(s),after:metrics(next),considered:orders.length}}
}
