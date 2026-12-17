import { assess,level } from '../utils/riskEngine.js'
import { clock } from '../utils/journey.js'

// Exact destination matching makes every permitted drop a zero-detour stop.
export const strategies={
  'Priority First':{speed:20,deadline:35,space:10,safety:20,route:15},
  'Fastest Delivery':{speed:70,deadline:10,space:5,safety:5,route:10},
  'Balanced Fleet':{speed:10,deadline:15,space:55,safety:10,route:10}
}

export function scoreVehicle(s,p,v,weights){
  const forecast=assess(p,v,s.weather,s.simulationTime)
  const duration=v.eta-s.simulationTime
  const free=v.capacity-v.remaining-1
  const detour=v.destination===p.destination?0:Infinity
  const features={
    speed:1/(1+duration/1800),
    deadline:Math.min(1,Math.max(0,(forecast.slack+300)/600)),
    space:free/v.capacity,
    safety:1-Math.max(v.risk,forecast.risk)/100,
    route:1/(1+detour)
  }
  const score=Object.entries(weights).reduce((n,[k,w])=>n+w*features[k],0)
  return {vehicleId:v.id,eta:v.eta,free,score,risk:level(forecast.risk),
    reason:v.warehouse.id+' direct route · '+detour+' km added · '+clock(v.eta)+' IST · '+
      Math.ceil(Math.abs(forecast.slack))+'s '+(forecast.slack<0?'late':'buffer')+' · '+free+' slots left · score '+score.toFixed(1)}
}
