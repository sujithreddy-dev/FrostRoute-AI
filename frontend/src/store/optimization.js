import { network, assumptions } from '../algorithms/roadGraph.js'
import { install, plan } from '../algorithms/routeOptimization.js'

const cleared={routeProposals:{},activeRouteComparison:null,algorithmMetrics:null,optimizationStatus:'Ready',replay:null}
export const routingDefaults={proposalLog:[],...cleared,roadNetwork:network,optimizationStrategy:'winter',routeVersion:0,
  selectedOptimizationVehicle:null,optimizationHistory:[],zones:{},penalties:assumptions,optimizationSequence:0}

export function invalidate(s) {
  return {...s,...cleared,routeVersion:s.routeVersion+1}
}

export function synchronize(prev,next) {
  if(prev.weather!==next.weather || prev.activeDisruptions!==next.activeDisruptions ||
    next.vehicles.some((v,i)=>v.remaining!==prev.vehicles[i].remaining || v.destination!==prev.vehicles[i].destination ||
    v.manualRisk!==prev.vehicles[i].manualRisk || v.baseSpeed!==prev.vehicles[i].baseSpeed)) return invalidate(next)
  return next
}

function focus(s,id) {
  const p=s.routeProposals[id]||null
  return {...s,selectedOptimizationVehicle:id,activeRouteComparison:p,algorithmMetrics:p?.result||null,replay:null}
}

function record(s,p,status) {
  const sequence=s.optimizationSequence+1
  const {result,...details}=p
  const excludedRoads=s.activeDisruptions.filter(e=>e.kind==='closure'&&p.closures?.includes(e.id))
    .map(e=>e.id+' ('+e.reason+')')
  const event={...details,excludedRoads,explored:result?.explored,coordinates:result?.coordinates,number:sequence,status,at:s.simulationTime}
  return {...s,optimizationSequence:sequence,optimizationHistory:[event,...s.optimizationHistory]}
}

function calculate(s,ids,results=ids.map(id=>plan(s,id))) {
  if(!ids.length) return {...s,...cleared,optimizationStatus:'No affected vehicles'}
  const routeProposals={...s.routeProposals}
  for(const result of results) routeProposals[result.id]=result
  const id=ids.includes(s.selectedOptimizationVehicle)?s.selectedOptimizationVehicle:ids[0]
  const proposalLog=[...s.proposalLog,...results.map(p=>({id:p.id,time:s.simulationTime,feasible:p.feasible,
    strategy:p.strategy,nodes:p.result?.explored??null,ms:p.result?.ms??null}))]
  return focus({...s,proposalLog,routeProposals,optimizationStatus:'Review proposals'},id)
}

function decide(s,ids,accept) {
  const proposals={...s.routeProposals}
  let next=s
  for(const id of ids) {
    const old=proposals[id]
    if(!old || old.version!==s.routeVersion || (accept && !old.feasible)) continue
    const p=accept?plan(next,id,false):old
    delete proposals[id]
    if(accept && !p.feasible) continue
    if(accept) next=install(next,p)
    next=record(next,p,accept?'Applied':'Rejected')
    const text=id+' · '+(accept?'Applied ':'Rejected ')+p.strategy+' route'
    next={...next,optimizationStatus:text,activityLogs:[{time:s.simulationTime,text},...next.activityLogs]}
  }
  if(next===s) return s
  const routeVersion=s.routeVersion+(accept?1:0)
  for(const id of Object.keys(proposals)) proposals[id]={...proposals[id],version:routeVersion}
  return focus({...next,routeVersion,routeProposals:proposals},s.selectedOptimizationVehicle)
}

export function routingActions(set,get,apply) {
  return {
    selectOptimization:id=>set(s=>focus(s,id)),
    setStrategy:optimizationStrategy=>set(s=>invalidate({...s,optimizationStrategy})),
    setZones:zones=>set(s=>invalidate({...s,zones})),
    receiveProposals:results=>set(s=>results.every(p=>p.version===s.routeVersion)
      ?calculate(s,results.map(p=>p.id),results):s),
    calculateRoute:id=>plan(get(),id),
    optimizeVehicle:id=>apply(s=>calculate(s,[id])),
    optimizeAffectedVehicles:()=>apply(s=>calculate(s,s.vehicles.filter(v=>v.affected && v.remaining).map(v=>v.id))),
    applyRoute:id=>apply(s=>decide(s,[id],true)),
    applyAll:()=>apply(s=>decide(s,Object.keys(s.routeProposals),true)),
    rejectRoute:id=>set(s=>decide(s,[id],false)),
    invalidateStaleProposals:()=>set(invalidate),
    resetOptimization:()=>set(cleared),
    clearOptimizationHistory:()=>set({optimizationHistory:[]}),
    setReplay:replay=>set({replay}),
  }
}
