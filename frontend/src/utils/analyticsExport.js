import {downloadReport} from './csvExport.js'
import {labels,units,format} from '../../../shared/analytics/metrics.js'
import {stamp} from './management.js'

export function datasets(view){
  const {fleet,series,events,route,allocations,saved,comparison,id}=view
  return {
    'Fleet performance':fleet,
    'Delivery performance':series,
    'Incident history':events,
    'Route optimization history':route.rows,
    'Smart allocation history':allocations.map(({decisions,...row})=>({...row,decisions:decisions.join(' | ')})),
    'Analytics snapshots':saved.filter(r=>!id||r.scope===id).map(r=>({name:r.name,scope:r.scope,scenario:r.scenario,
      time:stamp(r.time),weather:r.weather,...Object.fromEntries(Object.keys(labels).map(k=>[labels[k],format(r.values[k],units[k])]))})),
    'Scenario comparisons':comparison
  }
}
export function columns(rows){
  return Object.keys(rows[0]||{}).map(key=>({label:key,value:r=>r[key]??'N/A'}))
}
export function exportCSV(view,kind){
  const rows=datasets(view)[kind]
  downloadReport(kind.replaceAll(' ','-'),rows,columns(rows),view.time)
}
