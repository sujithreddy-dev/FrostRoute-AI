import {initial,rush,breakdown,closeRoad,changeWeather,resolve} from '../../shared/utils/simulation.js'
import {network,strategies as routing} from '../../shared/algorithms/roadGraph.js'
import {plan} from '../../shared/algorithms/routeOptimization.js'
import {allocation} from '../../shared/algorithms/allocationEngine.js'
import {strategies} from '../../shared/algorithms/vehicleScoring.js'
import {advance,recalculate} from '../../shared/utils/operations.js'
import {createRecord} from '../../shared/utils/management.js'
import {segments} from '../../shared/utils/closureEngine.js'
import {routes} from '../../shared/data/fleet.js'
import {check,fields,integer,digest} from './validation.js'

const ways=new Set([...network.edges.values()].map(edge=>edge.way))
const history=(entry,list)=>[entry,...list].slice(0,10)

// Only dynamic, authoritative fields cross the persistence boundary.
function snapshot(s){
  const {id,version,expiresAt,simulationTime,weather,sequence,activeDisruptions,warehouses,
    packages,deliveryStatistics,allocationHistory,optimizationHistory,zones}=s
  const vehicles=s.vehicles.map(({route,...vehicle})=>vehicle)
  return {id,version,expiresAt,simulationTime,weather,sequence,activeDisruptions,warehouses,
    packages,deliveryStatistics,allocationHistory,optimizationHistory,zones,vehicles}
}

function hydrate(state){
  return {...state,loadingShift:true,activityLogs:[],history:state.activeDisruptions,
    vehicles:state.vehicles.map((v,i)=>({...v,route:routes[i]})),
    routeVersion:state.version,roadNetwork:network,optimizationStrategy:'winter'}
}

export function create(id,body,expiresAt){
  fields(body,['scenario'])
  check(['standard','christmas'].includes(body.scenario??'standard'),'Unknown scenario')
  const s=body.scenario==='christmas'?rush(initial(),25,true):initial()
  return snapshot({...s,id,version:1,expiresAt,allocationHistory:[],optimizationHistory:[],zones:{}})
}

function incident(s,b){
  if(b.kind==='resolve'){
    fields(b,['version','kind','incidentId'])
    check(s.activeDisruptions.some(e=>e.id===b.incidentId),'Unknown incident',404)
    return resolve(s,e=>e.id===b.incidentId,'Resolved')
  }
  check(s.activeDisruptions.length<24,'Resolve an incident first',409)
  if(b.kind==='weather'){
    fields(b,['version','kind','intensity','fog'])
    check(integer(b.intensity,0,100)&&(b.fog===undefined||typeof b.fog==='boolean'),'Invalid weather')
    return changeWeather(s,b.intensity,b.fog)
  }
  if(b.kind==='breakdown'){
    fields(b,['version','kind','vehicleId'])
    check(s.vehicles.some(v=>v.id===b.vehicleId&&v.remaining&&!v.broken),'Vehicle unavailable',409)
    return breakdown(s,b.vehicleId)
  }
  if(b.kind==='closure'){
    fields(b,['version','kind','roadKey'])
    const edge=segments.get(b.roadKey)
    check(edge,'Unknown route segment')
    return closeRoad(s,edge)
  }
  check(false,'Unknown incident kind')
}

function checkpoint(s,b){
  fields(b,['version','simulationTime','hazards'])
  if(b.hazards!==undefined){
    check(Array.isArray(b.hazards)&&b.hazards.length<=20,'Maximum 20 hazard zones')
    const zones={}
    for(const h of b.hazards){
      fields(h,['way','hazard'])
      check(ways.has(h.way)&&integer(h.hazard,0,100),'Invalid hazard')
      zones[h.way]={hazard:h.hazard/100}
    }
    s={...s,zones}
  }
  if(b.simulationTime===undefined)return s
  check(integer(b.simulationTime,Math.ceil(s.simulationTime),86400),'Expected forward seconds within shift')
  return advance(s,b.simulationTime,0)
}

function optimize(s,b){
  fields(b,['version','vehicleId','strategy'])
  const strategy=b.strategy??'winter'
  check(typeof strategy==='string'&&Object.hasOwn(routing,strategy),'Unknown route strategy')
  check(s.vehicles.some(v=>v.id===b.vehicleId),'Unknown vehicle',404)
  const {result,...proposal}=plan({...s,optimizationStrategy:strategy},b.vehicleId,false)
  if(!result)return proposal
  const {edges,events,nodes,...metrics}=result
  return {...proposal,result:metrics}
}

export function preview(state,b){
  fields(b,['version','strategy','recovery'])
  const strategy=b.strategy??'Priority First'
  check(typeof strategy==='string'&&Object.hasOwn(strategies,strategy),'Unknown allocation strategy')
  check(b.recovery==null||state.vehicles.some(v=>v.id===b.recovery),'Unknown recovery vehicle')
  const result=allocation(hydrate(state),strategy,b.recovery)
  check(result,'Recovery unavailable',409)
  const {snapshot:internal,...proposal}=result.proposal
  return {next:result.next,proposal:{...proposal,proposalId:digest([state.id,state.version,proposal])}}
}

export function mutate(state,action,b){
  let s=hydrate(state),result
  switch(action){
    case 'checkpoint':
      s=checkpoint(s,b)
      result={simulationTime:s.simulationTime}
      break
    case 'packages':{
      fields(b,['version','category','priority','warehouseId','destination','deadline'])
      check(s.packages.length<200,'Session package limit reached',413)
      const p=createRecord(s,b)
      check(!p.error,p.error)
      s=recalculate({...s,packages:[...s.packages,p]})
      result=s.packages.at(-1)
      break
    }
    case 'incidents':{
      const next=incident(s,b)
      check(next!==s,'Incident already active or unchanged',409)
      s=next
      result=s.activeDisruptions
      break
    }
    case 'optimize':{
      result=optimize(s,b)
      const {id,strategy,feasible,reason,before,after}=result
      s.optimizationHistory=history({version:s.version,id,strategy,feasible,reason,before,after,
        seconds:result.result?.seconds,explored:result.result?.explored},s.optimizationHistory)
      break
    }
    case 'apply-allocation':{
      const {proposalId,...input}=b
      const {next,proposal}=preview(state,input)
      check(proposalId===proposal.proposalId,'Stale or invalid proposal',409)
      check(proposal.assignments.length||proposal.recovery,'No assignments',409)
      check(proposal.considered<=80,'Allocation exceeds 80-package limit',413)
      s=next
      const {strategy,recovery,assignments,after}=proposal
      result={proposalId,strategy,recovery,after,assignments:assignments.map(({id,vehicleId})=>({id,vehicleId}))}
      s.allocationHistory=history({...result,version:state.version+1},s.allocationHistory)
      break
    }
    default:check(false,'Route not found',404)
  }
  return {state:snapshot({...s,version:state.version+1}),result}
}
