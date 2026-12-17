import { network } from '../algorithms/roadGraph.js'
import { fleet, parcels, warehouses, routes } from '../data/fleet.js'
import { position } from '../utils/journey.js'
import { weatherAt, schedule } from '../utils/riskEngine.js'
import { impact } from '../utils/closureEngine.js'
import { recalculate } from '../utils/operations.js'

export const duration = Math.max(...fleet.map(v=>v.eta))
const depots = warehouses.map((w,i)=>({...w,id:'WH-0'+(i+1)}))
export function initial() {
  const vehicles = fleet.map(v=>({...v,...position(v,0),warehouse:depots[warehouses.indexOf(v.warehouse)],
    originalEta:v.eta,baseSpeed:v.speed,driven:0,remaining:v.assigned}))
  return recalculate({
    loadingShift:false,trackedPackage:null,vehicles, warehouses:depots,routes,selectedVehicle:null,followMode:false,
    packages:parcels.map((p,i)=>schedule(p,vehicles.find(v=>v.id===p.vehicleId),i)),
    simulationTime:0,simulationSpeed:1,isPlaying:true,anchor:performance.now(),
    weather:weatherAt(),activeDisruptions:[],history:[],baseline:null,picking:false,preview:null,
    sequence:0,toast:null,activityLogs:[],
  })
}

export function notify(s,text,severity='Recovered') {
  const toast = {text,time:s.simulationTime,severity}
  return {...s,toast,activityLogs:[toast,...s.activityLogs]}
}

function openIncident(s,event,changes={}) {
  const incident = {id:'INC-'+(s.sequence+1),start:s.simulationTime,active:true,severity:'High',...event}
  const next = recalculate({...s,...changes,sequence:s.sequence+1,baseline:s.baseline || s.deliveryStatistics,
    history:[incident,...s.history],activeDisruptions:[...s.activeDisruptions,incident]})
  return notify(next,incident.reason+' · '+next.deliveryStatistics.risk+' packages at risk',incident.severity)
}

export function resolve(s,match,text) {
  const resolved = s.activeDisruptions.filter(match)
  if (!resolved.length) return s
  const weather = resolved.some(e=>e.kind==='weather') ? weatherAt() : s.weather
  return notify(recalculate({...s,weather,activeDisruptions:s.activeDisruptions.filter(e=>!match(e)),
    history:s.history.map(e=>e.active && match(e)?{...e,active:false,end:s.simulationTime}:e)}),text)
}

export function changeWeather(s,intensity,fog=false) {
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

export function breakdown(s,id) {
  const v = s.vehicles.find(v=>v.id===id)
  if (!v?.remaining || v.broken) return s
  return openIncident(s,{kind:'breakdown',reason:id+' has broken down',vehicleId:id,vehicleIds:[id],
    severity:'Critical',count:v.remaining})
}

export function closeRoad(s,edge) {
  if (!edge || s.activeDisruptions.some(e=>e.segmentId===edge.segmentId || (edge.roadKey && e.roadKey===edge.roadKey))) return s
  const stops = impact(edge,s.vehicles)
  return openIncident(s,{kind:'closure',reason:'Road closed on '+edge.near+' route',severity:'Critical',
    coordinates:edge.coordinates,roadKey:edge.roadKey || network.geometry.get(edge.segmentId),segmentId:edge.segmentId,stops,vehicleIds:stops.map(p=>p.id),
    count:stops.reduce((n,p)=>n+p.count,0)}, {preview:null,picking:false})
}

export function rush(s,count,challenge=false) {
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

