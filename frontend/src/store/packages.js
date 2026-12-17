import { assignmentError,createRecord } from '../utils/management.js'
import { recalculate } from '../utils/operations.js'
import { invalidate } from './optimization.js'

export function packageActions(apply){
  function transact(build) {
    let result
    apply(s=>{
      const action=build(s)
      if(action.error){result=action;return s}
      const {record,vehicles=s.vehicles,text}=action
      result={id:record.id}
      const records=action.vehicles?s.packages.map(p=>p.id===record.id?record:p):[...s.packages,record]
      const entry={text,time:s.simulationTime,packageId:record.id,vehicleId:record.vehicleId}
      return invalidate(recalculate({...s,vehicles,packages:records,activityLogs:[entry,...s.activityLogs]}))
    })
    return result
  }
  return {
    addPackage:input=>transact(s=>{
      const record=createRecord(s,input)
      if(record.error) return record
      return {record,text:record.id+' created · awaiting dispatch at '+record.warehouseId}
    }),
    assignPackage:(packageId,vehicleId)=>transact(s=>{
      const p=s.packages.find(item=>item.id===packageId)
      const v=s.vehicles.find(item=>item.id===vehicleId)
      const error=assignmentError(p,v)
      if(error) return {error}
      return {record:{...p,vehicleId,assignedAt:s.simulationTime,status:'In transit'},
        vehicles:s.vehicles.map(item=>item===v?{...v,unloaded:false,remaining:v.remaining+1,assigned:v.assigned+1}:item),
        text:p.id+' assigned to '+vehicleId}
    }),
  }
}
