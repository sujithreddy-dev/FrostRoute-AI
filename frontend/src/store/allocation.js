import { allocation,dispatchable } from '../algorithms/allocationEngine.js'
import { atDepot } from '../utils/management.js'
import { recalculate } from '../utils/operations.js'
import { invalidate } from './optimization.js'

export const allocationDefaults={
  allocationStrategy:'Priority First',proposal:null,allocationHistory:[],allocationMessage:''
}

function record(s,proposal,status){
  const {snapshot,...plan}=proposal
  const id='AL-'+String(s.allocationHistory.length+1).padStart(3,'0')
  const applied=status==='Applied'
  const assigned=applied?plan.assignments.length:0
  const vehicles=[...new Set([plan.recovery,...plan.assignments.map(a=>a.vehicleId)].filter(Boolean))]
  const entry={...plan,id,status,assigned,vehicles,time:s.simulationTime,
    remaining:s.deliveryStatistics.queued}
  const text=id+' · '+(applied&&plan.recovery?'Unloaded '+plan.recovery+' · ':'')+status+' · '+assigned+' assigned · '+entry.remaining+' queued'
  const logs=applied?plan.assignments.map(a=>({time:entry.time,vehicleId:a.vehicleId,packageId:a.id,text:a.id+' assigned to '+a.vehicleId+' via '+id})):[]
  return {...s,proposal:null,allocationHistory:[entry,...s.allocationHistory],
    activityLogs:[{time:entry.time,text},...logs,...s.activityLogs],allocationMessage:text}
}

export function dispatch(s,id){
  const ids=s.vehicles.filter(v=>dispatchable(v)&&(!id||v.id===id)).map(v=>v.id)
  if(!ids.length)return {...s,allocationMessage:'No selected vehicle is ready.'}
  const vehicles=s.vehicles.map(v=>!atDepot(v)?v:ids.includes(v.id)?
    {...v,held:false,departedAt:s.simulationTime}:{...v,held:true})
  const logs=ids.map(vehicleId=>({time:s.simulationTime,vehicleId,text:vehicleId+' departed '+s.vehicles.find(v=>v.id===vehicleId).warehouse.name}))
  return recalculate({...s,vehicles,isPlaying:true,anchor:Math.max(performance.now(),s.anchor),
    allocationMessage:'Dispatched '+ids.join(', '),activityLogs:[...logs,...s.activityLogs]})
}

export function allocationActions(set,apply){
  return {
    chooseAllocation:allocationStrategy=>set({allocationStrategy,proposal:null,allocationMessage:''}),
    generateAllocation:(recovery=null)=>set(s=>{
      const result=allocation(s,s.allocationStrategy,recovery)
      return {proposal:result?.proposal??null,allocationMessage:result?'':'Check package IDs and recovery eligibility. Recovery requires a loaded broken vehicle at its depot.'}
    }),
    rejectAllocation:()=>set(s=>s.proposal?record(s,s.proposal,'Rejected'):s),
    applyAllocation:()=>apply(s=>{
      const p=s.proposal
      if(!p)return s
      const fresh=allocation(s,s.allocationStrategy,p.recovery)
      if(!fresh||JSON.stringify(fresh.proposal)!==JSON.stringify(p))
        return {...s,allocationMessage:'Plan expired. Recalculate before applying.'}
      if(!p.assignments.length&&!p.recovery)return {...s,allocationMessage:'No eligible assignments.'}
      return record(invalidate(fresh.next),p,'Applied')
    }),
    dispatchVehicle:id=>apply(s=>dispatch(s,id)),
    dispatchReady:()=>apply(s=>dispatch(s)),
  }
}
