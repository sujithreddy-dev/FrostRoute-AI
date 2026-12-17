import { level } from './riskEngine.js'
import { clock } from './journey.js'

import { categories, priorities } from './riskEngine.js'
export { categories, priorities }
export const shiftStart=Date.UTC(2026,11,17,9)
export const localDate=seconds=>new Date(shiftStart+seconds*1000).toISOString().slice(0,19)
export const stamp=seconds=>seconds==null?'—':localDate(seconds).replace('T',' ')+' IST'

export function atDepot(v) {
  return !v.travelledKm && !v.driven && v.departedAt==null && (v.remaining>0||v.unloaded===true) &&
    v.coordinates.every((n,i)=>n===v.warehouse.coordinates[i])
}

export function assignmentError(p,v) {
  if(!p || !v) return 'Unknown vehicle or package.'
  if(p.actual!==null) return 'Already delivered.'
  if(p.vehicleId || p.status!=='Queued') return 'Already assigned.'
  if(v.broken) return 'Vehicle breakdown.'
  if(v.blocked || !v.rate || !Number.isFinite(v.eta) || !v.distance) return 'Route unavailable.'
  if(!atDepot(v)) return 'Vehicle has left the depot.'
  if(v.warehouse.id!==p.warehouseId) return 'Different warehouse.'
  if(v.destination!==p.destination) return 'Different destination.'
  if(v.remaining>=v.capacity) return 'Vehicle at capacity.'
  return ''
}

export function createRecord(s,input) {
  const {category,priority,destination,warehouseId,deadline}=input
  if(!categories.includes(category)||!priorities.includes(priority)||
    !s.warehouses.some(w=>w.id===warehouseId)||!s.vehicles.some(v=>v.destination===destination))
    return {error:'Choose a supported category, priority, warehouse and destination.'}
  if(!Number.isFinite(deadline)||deadline<s.simulationTime || deadline>86400*365)
    return {error:'Choose a deadline between the current simulation time and one year from shift start.'}
  return {id:'ZK-'+String(s.packages.length+1).padStart(5,'0'),category,priority,destination,warehouseId,deadline,
    created:s.simulationTime,assignedAt:null,dispatchedAt:null,actual:null,vehicleId:null,status:'Queued'}
}

export function vehicleStatus(v) {
  if(!v.remaining&&!v.unloaded) return 'Completed'
  if(v.broken) return 'Breakdown'
  if(v.blocked) return 'Blocked'
  if(atDepot(v)) return 'Available'
  if(v.eta>v.originalEta+1) return 'Delayed'
  return 'In Transit'
}

export function packageStatus(p) {
  if(p.actual!==null) return 'Delivered'
  if(!p.vehicleId) return 'Awaiting Dispatch'
  if(p.estimated===null) return 'Blocked'
  if(p.delay>0) return 'Delayed'
  return p.dispatchedAt===null?'Assigned':'In Transit'
}

export const festive=p=>p.category==='Christmas Gift'||p.priority==='Christmas Gift'
export const delayed=(p,time)=>p.delay>0 || (p.actual===null && time>p.deadline)
export const onTime=records=>{
  const delivered=records.filter(p=>p.actual!==null)
  return delivered.length?Math.round(100*delivered.filter(p=>p.actual<=p.deadline).length/delivered.length)+'%':'N/A'
}
export function countdown(p,time) {
  if(p.actual!==null) return p.actual<=p.deadline?'On time':'Delivered late'
  const delta=Math.ceil(p.deadline-time), secs=Math.abs(delta)
  return Math.floor(secs/60)+'m '+String(secs%60).padStart(2,'0')+'s '+(delta<0?'overdue':'left')
}

export function tracking(s,p) {
  const v=s.vehicles.find(x=>x.id===p.vehicleId)
  const depot=s.warehouses.find(w=>w.id===p.warehouseId)
  if(!v) return {coordinates:depot.coordinates,label:depot.name,eta:'Awaiting dispatch'}
  if(p.actual!==null) return {coordinates:v.route.coordinates.at(-1),label:p.destination,eta:'Delivered '+clock(p.actual)+' IST'}
  return {coordinates:v.coordinates,label:v.id+' → '+p.destination,eta:clock(p.estimated),remaining:v.distance}
}

export function matches(row,f,time=0) {
  const vehicle=!!row.driver
  const status=vehicle?vehicleStatus(row):packageStatus(row)
  const text=(row.id+' '+(row.driver||'')).toLowerCase()
  return text.includes((f.search||'').trim().toLowerCase()) &&
    (!f.status||status===f.status) && (!f.risk||level(row.risk)===f.risk) &&
    (!f.vehicle||row.vehicleId===f.vehicle) && (!f.warehouse||row.warehouseId===f.warehouse) &&
    (!f.destination||row.destination===f.destination) && (!f.priority||row.priority===f.priority) &&
    (!f.festive||festive(row)) && (!f.delayed||delayed(row,time)) && (!f.unassigned||!row.vehicleId)
}

export const vehicleQuery=params=>params.get('vehicle')||params.get('vehicleId')||''

export function stages(p) {
  return [['Package Created',p.created],['Awaiting Dispatch',p.created],['Assigned to Vehicle',p.assignedAt],
    ['Out for Delivery',p.dispatchedAt],['In Transit',p.dispatchedAt],['Delivered',p.actual]]
}

export function fleetMetrics(vehicles) {
  const sum=key=>vehicles.reduce((n,v)=>n+v[key],0)
  return [vehicles.length,vehicles.filter(v=>v.remaining&&!v.broken&&!atDepot(v)).length,
    vehicles.filter(v=>vehicleStatus(v)==='Available').length,vehicles.filter(v=>v.broken).length,
    vehicles.filter(v=>v.remaining && v.risk>=50).length,Math.round(100*sum('remaining')/sum('capacity'))+'%']
}
