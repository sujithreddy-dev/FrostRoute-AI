import { allocationActions,allocationDefaults } from './allocation.js'
import { packageActions } from './packages.js'
import { routingDefaults, routingActions, synchronize } from './optimization.js'
import { network, segmentKey } from '../algorithms/roadGraph.js'
import { record,sample } from '../../../shared/analytics/metrics.js'
import { create } from 'zustand'
import {initial as seed,notify,resolve,changeWeather,breakdown,closeRoad,rush} from '../../../shared/utils/simulation.js'
import { dhalliEdge } from '../utils/closureEngine.js'
import { advance,recalculate } from '../utils/operations.js'
export {duration} from '../../../shared/utils/simulation.js'

function initial(){
  const shift={...allocationDefaults,...routingDefaults,...seed(),scenarioName:''}
  return {...shift,samples:[sample(shift)]}
}

export function elapsed(s,now=performance.now()) {
  return s.simulationTime+(s.isPlaying ? Math.max(0,now-s.anchor)*s.simulationSpeed/1000 : 0)
}

export const useSim = create((write,get)=>{
  const set=update=>write(prev=>{
    const patch=typeof update==='function'?update(prev):update
    if(patch===prev)return prev
    return {...patch,samples:record(prev,{...prev,...patch})}
  })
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
    christmasChallenge:()=>set(s=>({...rush(initial(),25,true),scenarioName:"Christmas Delivery Challenge",loadingShift:true,isPlaying:false,resetCount:s.resetCount+1})),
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
      next.scenarioName=({crisis:'Christmas Delivery Crisis',snow:'Christmas Eve Snowstorm',dhalli:'Dhalli Road Emergency',unreachable:'Unreachable destination'})[name]||''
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
