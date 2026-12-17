import {metrics,labels,units,scenario,format} from './metrics.js'
import {stamp} from '../utils/management.js'

export const storageKey='frostroute.analytics.v1'
export function capture(s,name,id=''){
  return Object.freeze({name:name.trim(),time:s.simulationTime,scope:id||'Fleet',scenario:scenario(s),
    weather:s.weather.sky,values:Object.freeze(metrics(s,id))})
}
export function restore(storage){
  try{
    const rows=JSON.parse(storage.getItem(storageKey))
    return rows.filter(r=>typeof r.name==='string'&&typeof r.scope==='string'&&Number.isFinite(r.time)&&
      Object.keys(labels).every(k=>r.values[k]===null||Number.isFinite(r.values[k]))).slice(0,12)
  }catch{return []}
}
export function persist(storage,rows){
  if(rows.length)storage.setItem(storageKey,JSON.stringify(rows))
  else storage.removeItem(storageKey)
}
export function comparison(a,b){
  if(!a||!b)return []
  return Object.entries(labels).map(([key,label])=>{
    const x=a.values[key],y=b.values[key]
    return {metric:label,from:a.name,start:stamp(a.time),before:format(x,units[key]),to:b.name,end:stamp(b.time),
      after:format(y,units[key]),change:format(x&&Number.isFinite(y)?100*(y-x)/x:null,'%')}
  })
}

export function estimates(m,inputs,delta=null){
  const valid=x=>Number.isFinite(+x)&&+x>0&&+x<=1000000
  const fuel=valid(inputs.mileage)?m.distance/+inputs.mileage:null
  const fuelCost=fuel!=null&&valid(inputs.price)?fuel*inputs.price:null
  const operating=valid(inputs.hourly)?m.hours*inputs.hourly:null
  const total=operating!=null&&fuelCost!=null?operating+fuelCost:null
  const factor=valid(inputs.factor)?+inputs.factor:null
  return {'Fuel used':format(fuel,' L'),'Fuel cost':format(fuelCost,' INR'),'Operating cost':format(operating,' INR'),
    'Total cost':format(total,' INR'),'Per delivery':format(m.delivered&&total!=null?total/m.delivered:null,' INR'),
    'Estimated CO2':format(factor&&fuel!=null?fuel*factor:null,' kg'),
    'Comparable route difference':format(delta,' km'),
    'Route CO2 difference':format(factor&&fuel!=null&&delta!=null?delta/inputs.mileage*factor:null,' kg')}
}
