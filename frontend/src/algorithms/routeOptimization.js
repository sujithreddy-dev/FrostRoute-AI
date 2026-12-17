import { dijkstra } from './dijkstra.js'
import { distance, strategies, weight } from './roadGraph.js'
import { recalculate } from '../utils/operations.js'
import { clock } from '../utils/journey.js'

export const remaining = v => [v.coordinates,...v.route.coordinates.slice(v.segment+1)]

// The journey already projects onto this segment. Split only existing legal arcs.
function originGraph(g,v,index) {
  const ids=v.route.ids || g.paths[index], i=v.segment
  const [a,b]=v.route.parents?.[i] || [ids[i],ids[i+1]]
  const goal=ids.at(-1)
  for(const node of [a,b]) {
    if(distance(v.coordinates,g.points[node])<1e-10) return {graph:g,start:node,goal}
  }
  const start='current', arcs=[]
  for(const [from,to] of [[a,b],[b,a]]) {
    for(const edge of g.adj.get(from)||[]) {
      if(edge.to===to) arcs.push({...edge,from:start,parent:[from,to],km:distance(v.coordinates,g.points[to])})
    }
  }
  const points=Object.create(g.points)
  points[start]=v.coordinates
  return {graph:{points,adj:{get:id=>id===start?arcs:g.adj.get(id)}},start,goal}
}

function snapshot(s,v) {
  const records=s.packages.filter(p=>p.vehicleId===v.id && p.actual===null)
  return {km:v.distance,eta:v.eta,seconds:v.eta===null?null:Math.max(0,v.eta-s.simulationTime),
    risk:v.risk,atRisk:records.filter(p=>p.risk>=50).length,
    onTime:records.filter(p=>p.estimated!==null && p.estimated<=p.deadline).length}
}

function replacement(v,result,factor) {
  const distances=[0],times=[0]
  for(const edge of result.edges) {
    distances.push(distances.at(-1)+edge.km)
    // Store nominal seconds. The journey clock applies global weather once.
    times.push(times.at(-1)+edge.seconds*factor)
  }
  const route={coordinates:result.coordinates,ids:result.nodes,distances,times,length:distances.at(-1),
    keys:result.edges.map(e=>e.key),parents:result.edges.map(e=>e.parent||[e.from,e.to])}
  const travelled=(v.travelledKm||0)+v.route.length-v.distance
  return {...v,route,travelledKm:travelled,driven:0,distance:route.length,segment:0,
    past:[...(v.past||[]),...v.route.coordinates.slice(0,v.segment+1)],routeVersion:(v.routeVersion||0)+1}
}

export function install(s,proposal) {
  const vehicles=s.vehicles.map(v=>v.id===proposal.id?replacement(v,proposal.result,s.weather.factor):v)
  const activeDisruptions=s.activeDisruptions.map(e=>e.kind==='closure' ?
    {...e,stops:e.stops.filter(p=>p.id!==proposal.id)}:e)
  return recalculate({...s,vehicles,routes:vehicles.map(v=>v.route),activeDisruptions})
}

export function plan(s,id,record=true) {
  const index=s.vehicles.findIndex(v=>v.id===id)
  const v=s.vehicles[index], g=s.roadNetwork, strategy=s.optimizationStrategy
  const unavailable=reason=>({id,strategy,reason,version:s.routeVersion,feasible:false})
  if(!g?.adj?.size) return unavailable('Road network unavailable.')
  if(!v?.remaining || !v.distance) return unavailable('No remaining deliveries.')
  if(v.broken || !(v.baseSpeed>0) || !(s.weather.factor>0)) return unavailable('Vehicle unavailable. Repair or restore driving speed first.')
  const {graph,start,goal}=originGraph(g,v,index)
  const closures=s.activeDisruptions.filter(e=>e.kind==='closure')
  const closed=new Set(closures.map(e=>e.roadKey||g.geometry.get(e.segmentId)))
  const options={vehicle:v,closed,weather:s.weather,zones:s.zones,penalties:s.penalties}
  const results={}
  for(const name of record?Object.keys(strategies):[strategy]){
    const config={...options,strategy:name}
    results[name]=dijkstra(graph,start,goal,e=>weight(e,config),record && name===strategy)
  }
  const result=results[strategy]
  const reason=v.blocked?'Closure ahead':v.affected?v.reason:'Route review'
  const base={id,strategy,result,reason,origin:v.coordinates,destination:g.points[goal],
    original:remaining(v),before:snapshot(s,v),time:s.simulationTime,version:s.routeVersion,
    closures:closures.map(e=>e.id),packages:v.remaining}
  if(!result.found || !result.edges.length) return {...base,feasible:false,
    reason:'No permitted connection to '+v.destination+' remains in this extract. Check closures and vehicle access.'}
  const projected=install(s,base)
  const after=snapshot(projected,projected.vehicles[index])
  const delta=after.km-base.before.km
  const saved=base.before.seconds===null?null:base.before.seconds-after.seconds
  const same=Object.keys(results).filter(k=>k!==strategy && results[k].edgeIds.join()===result.edgeIds.join())
  const action=v.blocked?'Apply to restore access.':after.risk>v.risk || saved<0?'Review the trade-off before applying.':'Feasible for dispatch.'
  const explanation=[reason+'.',strategies[strategy]+' explored '+result.explored+' nodes.',
    closures.length?'Excluded '+base.closures.join(', ')+'.':'No closed roads.',
    (delta>=0?'Adds ':'Cuts ')+Math.abs(delta).toFixed(2)+' km. Arrival '+clock(after.eta)+' IST.',
    'Remaining risk '+after.risk+'/100.',action].join(' ')
  return {...base,after,saved,delta,same,feasible:true,explanation}
}
