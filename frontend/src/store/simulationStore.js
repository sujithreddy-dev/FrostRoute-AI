import { allocationActions,allocationDefaults } from './allocation.js'
import { packageActions } from './packages.js'
import { routingDefaults, routingActions, synchronize } from './optimization.js'
import { network, segmentKey } from '../algorithms/roadGraph.js'
import { create } from 'zustand'
import { fleet, parcels, warehouses, routes } from '../data/fleet.js'
import { position } from '../utils/journey.js'
import { weatherAt, schedule } from '../utils/riskEngine.js'
import { impact, dhalliEdge } from '../utils/closureEngine.js'
import { advance, recalculate } from '../utils/operations.js'

export const duration = Math.max(...fleet.map(v=>v.eta))
const depots = warehouses.map((w,i)=>({...w,id:'WH-0'+(i+1)}))
function initial() {
  const vehicles = fleet.map(v=>({...v,...position(v,0),warehouse:depots[warehouses.indexOf(v.warehouse)],
    originalEta:v.eta,baseSpeed:v.speed,driven:0,remaining:v.assigned}))
  return recalculate({
    loadingShift:false,...allocationDefaults,...routingDefaults,trackedPackage:null,vehicles, warehouses:depots,routes,selectedVehicle:null,followMode:false,
    packages:parcels.map((p,i)=>schedule(p,vehicles.find(v=>v.id===p.vehicleId),i)),
    simulationTime:0,simulationSpeed:1,isPlaying:true,anchor:performance.now(),
    weather:weatherAt(),activeDisruptions:[],history:[],baseline:null,picking:false,preview:null,
    sequence:0,toast:null,activityLogs:[],
  })
}

export function elapsed(s,now=performance.now()) {
  return s.simulationTime+(s.isPlaying ? Math.max(0,now-s.anchor)*s.simulationSpeed/1000 : 0)
}

function notify(s,text,severity='Recovered') {
  const toast = {text,time:s.simulationTime,severity}
  return {...s,toast,activityLogs:[toast,...s.activityLogs]}
}

function openIncident(s,event,changes={}) {
  const incident = {id:'INC-'+(s.sequence+1),start:s.simulationTime,active:true,severity:'High',...event}
  const next = recalculate({...s,...changes,sequence:s.sequence+1,baseline:s.baseline || s.deliveryStatistics,
    history:[incident,...s.history],activeDisruptions:[...s.activeDisruptions,incident]})
  return notify(next,incident.reason+' · '+next.deliveryStatistics.risk+' packages at risk',incident.severity)
}

function resolve(s,match,text) {
  const resolved = s.activeDisruptions.filter(match)
  if (!resolved.length) return s
  const weather = resolved.some(e=>e.kind==='weather') ? weatherAt() : s.weather
  return notify(recalculate({...s,weather,activeDisruptions:s.activeDisruptions.filter(e=>!match(e)),
    history:s.history.map(e=>e.active && match(e)?{...e,active:false,end:s.simulationTime}:e)}),text)
}

function changeWeather(s,intensity,fog=false) {
  const weather = weatherAt(intensity,fog)
  if (s.weather.intensity===weather.intensity && s.weather.fog===fog) return s
  // Keep a single incident when dragging within one weather band.
  if (weather.sky===s.weather.sky) return recalculate({...s,weather})
  const cleared = resolve(s,e=>e.kind==='weather','Normal weather restored')
  if (!intensity && !fog) return cleared
  const active = s.vehicles.filter(v=>v.remaining)
  const event = {kind:'weather',reason:weather.sky+' activated',severity:weather.sky==='Blizzard'?'Critical':'High',
    count:active.reduce((n,v)=>n+v.remaining,0),vehicleIds:active.map(v=>v.id)}
  const next = openIncident(cleared,event,{weather})
  const changes = next.vehicles.filter((v,i)=>v.remaining && v.effectiveSpeed!==s.vehicles[i].effectiveSpeed)
    .map(v=>({time:s.simulationTime,text:v.id+' adjusted to '+v.effectiveSpeed+' km/h · '+weather.sky}))
  return {...next,activityLogs:[next.toast,...changes,...next.activityLogs.slice(1)]}
}

function breakdown(s,id) {
  const v = s.vehicles.find(v=>v.id===id)
  if (!v?.remaining || v.broken) return s
  return openIncident(s,{kind:'breakdown',reason:id+' has broken down',vehicleId:id,vehicleIds:[id],
    severity:'Critical',count:v.remaining})
}

function closeRoad(s,edge) {
  if (!edge || s.activeDisruptions.some(e=>e.segmentId===edge.segmentId || (edge.roadKey && e.roadKey===edge.roadKey))) return s
  const stops = impact(edge,s.vehicles)
  return openIncident(s,{kind:'closure',reason:'Road closed on '+edge.near+' route',severity:'Critical',
    coordinates:edge.coordinates,roadKey:edge.roadKey || network.geometry.get(edge.segmentId),segmentId:edge.segmentId,stops,vehicleIds:stops.map(p=>p.id),
    count:stops.reduce((n,p)=>n+p.count,0)}, {preview:null,picking:false})
}

function rush(s,count,challenge=false) {
  if (![10,25,50].includes(count)) return s
  const vehicles = s.vehicles.map(v=>({...v}))
  const records = [...s.packages]
  const ids = new Set()
  for (let i=0;i<count;i++) {
    const v = vehicles[i%vehicles.length]
    const load = !challenge && !v.blocked && v.departedAt==null && !v.travelledKm && v.driven===0 && v.remaining && !v.broken && v.assigned<v.capacity
    if (load) { v.assigned++; v.remaining++; ids.add(v.id) }
    const gift=schedule({id:'GIFT-'+(records.length+1),vehicleId:load?v.id:null,
      destination:v.destination,status:load?'In transit':'Queued'},v,i,s.simulationTime,true)
    if(challenge && i%3===0) gift.priority="Urgent"
    records.push(gift)
  }
  return openIncident(s,{kind:'rush',count,vehicleIds:[...ids],severity:'Moderate',
    reason:'Christmas rush · '+count+' gifts added'}, {vehicles,packages:records})
}

export const useSim = create((set,get)=>{
  // Settle elapsed travel at the OLD speed before any operational change.
  const apply = action => set(s=>{
    const now = Math.max(performance.now(),s.anchor)
    const current = s.isPlaying ? synchronize(s,advance(s,elapsed(s,now),now)) : s
    const next = action(current)
    return current.routeVersion!==next.routeVersion ? next : synchronize(current,next)
  })
  return {
    ...allocationActions(set,apply),...packageActions(apply),...initial(),...routingActions(set,get,apply),resetCount:0,quality:'Medium',
    setQuality:quality=>set({quality}),
    tick:(now=performance.now())=>{if(get().isPlaying) set(s=>synchronize(s,advance(s,elapsed(s,now),Math.max(now,s.anchor))))},
    play:()=>{if(!get().isPlaying && get().deliveryStatistics.active)
      set(s=>notify({...s,anchor:performance.now(),isPlaying:true},'Simulation resumed','Playback'))},
    pause:()=>{if(get().isPlaying) apply(s=>notify({...s,isPlaying:false},'Simulation paused','Playback'))},
    changeSpeed:simulationSpeed=>apply(s=>notify({...s,simulationSpeed},'Speed changed to '+simulationSpeed+'×','Playback')),
    christmasChallenge:()=>set(s=>({...rush(initial(),25,true),loadingShift:true,isPlaying:false,resetCount:s.resetCount+1})),
    holdShift:()=>set(s=>({...initial(),loadingShift:true,isPlaying:false,resetCount:s.resetCount+1})),
    trackPackage:p=>set({trackedPackage:p.id,selectedVehicle:p.vehicleId,followMode:false}),
    reset:()=>set(s=>({...initial(),resetCount:s.resetCount+1})),
    log:text=>set(s=>notify(s,text)),
    select:selectedVehicle=>set({trackedPackage:null,selectedVehicle,followMode:false}),
    track:selectedVehicle=>set({trackedPackage:null,selectedVehicle,followMode:true}),
    follow:followMode=>set({followMode}),
    updateRisk:(id,risk)=>apply(s=>recalculate({...s,vehicles:s.vehicles.map(v=>v.id===id?{...v,manualRisk:risk}:v)})),
    setIntensity:intensity=>apply(s=>changeWeather(s,intensity)),
    fog:()=>apply(s=>changeWeather(s,0,true)),
    breakdown:id=>apply(s=>breakdown(s,id)),
    repair:id=>apply(s=>resolve(s,e=>e.vehicleId===id,id+' repaired')),
    pick:picking=>set({picking,preview:null,followMode:false,selectedVehicle:null}),
    previewRoad:preview=>set({preview}),
    closeRoad:edge=>apply(s=>closeRoad(s,edge || s.preview)),
    reopen:id=>apply(s=>resolve(s,e=>e.id===id,'Road reopened')),
    clearRoads:()=>apply(s=>resolve(s,e=>e.kind==='closure','All roads reopened')),
    rush:count=>apply(s=>rush(s,count)),
    resolveAll:()=>apply(s=>({...resolve(s,()=>true,'Incidents resolved · demand retained'),picking:false,preview:null})),
    remove:id=>set(s=>({history:s.history.filter(e=>e.id!==id || e.active)})),
    resetComparison:()=>set(s=>({baseline:s.activeDisruptions.length?s.deliveryStatistics:null})),
    preset:name=>set(s=>{
      let next = initial()
      if(name==='unreachable') {
        const v=next.vehicles[1], ids=network.paths[1], goal=ids.at(-1)
        for(const e of network.adj.get(goal)){
          const pair=[network.points[goal],network.points[e.to]]
          const passes=e.to===ids.at(-2)?[{id:v.id,start:v.route.distances.at(-2),end:v.route.length}]:[]
          next=closeRoad(next,{coordinates:pair,segmentId:segmentKey(...pair),near:v.destination,passes})
        }
        return {...next,resetCount:s.resetCount+1}
      }
      if(name!=='dhalli') next = changeWeather(next,75)
      if(name==='crisis') next = breakdown(next,'FR-03')
      if(name!=='snow') next = closeRoad(next,dhalliEdge())
      if(name==='crisis') next = rush(next,25)
      return {...next,resetCount:s.resetCount+1}
    }),
  }
})
