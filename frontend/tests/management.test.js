import test,{beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {useSim} from '../src/store/simulationStore.js'
import {assignmentError, countdown, fleetMetrics, matches, onTime, packageStatus,
  stages, tracking, vehicleQuery, vehicleStatus} from '../src/utils/management.js'
import {cell, report} from '../src/utils/csvExport.js'
import {dhalliEdge} from '../src/utils/closureEngine.js'

const state=useSim.getState
const van=()=>state().vehicles[0]
const first=()=>state().packages[0]
const queued=()=>state().packages.at(-1)
const input={category:'Books',warehouseId:'WH-01',destination:'Kufri',priority:'Express',deadline:3600}
const add=(fields={})=>state().addPackage({...input,...fields})
const assign=(id=queued().id)=>state().assignPackage(id,'FR-01')
function drive(seconds){
  state().play()
  state().tick(state().anchor+seconds*1000)
  state().pause()
}
beforeEach(()=>state().holdShift())

test('five vehicles start at compatible depots',()=>{
  assert.equal(state().vehicles.length,5)
  assert.deepEqual(fleetMetrics(state().vehicles).slice(0,3),[5,0,5])
})
test('100 packages retain the original IDs and deterministic categories',()=>{
  assert.equal(state().packages.length,100)
  assert.equal(first().id,'FR-01-001')
  const categories=state().packages.map(p=>p.category)
  state().reset()
  assert.deepEqual(state().packages.map(p=>p.category),categories)
})
test('driver, vehicle and risk filters combine',()=>{
  assert.ok(matches(van(),{search:'asha',risk:'Low',status:'Available'}))
  assert.ok(matches(van(),{search:'fr-01'}))
  assert.ok(!matches(van(),{search:'Ravi'}))
})
test('package filters combine and exclude nonmatches',()=>{
  add()
  const filters={warehouse:'WH-01',destination:'Kufri',priority:'Express',unassigned:true,status:'Awaiting Dispatch',risk:'Critical'}
  assert.deepEqual(state().packages.filter(p=>matches(p,filters)),[queued()])
  assert.ok(!matches(queued(),{...filters,festive:true}))
  assert.ok(matches(queued(),{delayed:true},3700))
})
test('current and legacy deep links map to the correct package set',()=>{
  for(const key of ['vehicle','vehicleId']){
    const vehicle=vehicleQuery(new URLSearchParams(key+'=FR-02'))
    assert.equal(state().packages.filter(p=>matches(p,{vehicle})).length,15)
  }
})
test('manual and Christmas rush IDs are unique',()=>{
  add();state().rush(25);add()
  assert.equal(new Set(state().packages.map(p=>p.id)).size,127)
})
test('manual creation updates counts immediately and queues the parcel',()=>{
  add()
  assert.equal(state().deliveryStatistics.total,101)
  assert.equal(state().deliveryStatistics.queued,1)
  assert.equal(queued().vehicleId,null)
})
test('an overcapacity assignment is rejected atomically',()=>{
  for(let i=0;i<5;i++)assert.ok(assign(add().id).id)
  assert.match(assign(add().id).error,/capacity/)
  assert.equal(van().remaining,van().capacity)
  assert.equal(queued().vehicleId,null)
})
test('assigning twice never increments load twice',()=>{
  const {id}=add()
  assert.ok(assign(id).id)
  assert.match(assign(id).error,/Already assigned/)
  assert.equal(van().assigned,21)
  assert.equal(state().deliveryStatistics.queued,0)
})
test('pausing in transit does not permit loading',()=>{
  drive(8)
  assert.match(assign(add().id).error,/left the depot/)
})
test('breakdown changes status and prevents loading',()=>{
  state().breakdown('FR-01')
  assert.equal(vehicleStatus(van()),'Breakdown')
  assert.match(assign(add().id).error,/breakdown/)
})
test('repair restores travel after a breakdown',()=>{
  state().breakdown('FR-01');drive(20)
  assert.equal(van().progress,0)
  state().repair('FR-01');drive(20)
  assert.ok(van().progress>0)
})
test('delivery changes status, rate and destination tracking',()=>{
  assert.equal(onTime(state().packages),'N/A')
  drive(1800)
  assert.equal(packageStatus(first()),'Delivered')
  assert.equal(onTime(state().packages),'100%')
  assert.deepEqual(tracking(state(),first()).coordinates,van().route.coordinates.at(-1))
  assert.equal(vehicleStatus(van()),'Completed')
})
test('delivered parcels cannot be reassigned',()=>{
  drive(1800)
  assert.match(assign(first().id).error,/delivered/)
})
test('queued parcel stays at the warehouse as vehicles move',()=>{
  add();drive(10)
  assert.deepEqual(tracking(state(),queued()).coordinates,state().warehouses[0].coordinates)
  assert.notDeepEqual(van().coordinates,tracking(state(),queued()).coordinates)
})
test('countdown freezes on pause and advances with playback',()=>{
  add()
  const read=()=>countdown(queued(),state().simulationTime)
  const start=read()
  state().tick(state().anchor+60000)
  assert.equal(read(),start)
  drive(60)
  assert.equal(read(),'59m 00s left')
})
test('snow changes forecast, delays and ETA without changing observed rate',()=>{
  const original=first().estimated
  state().setIntensity(75)
  assert.ok(first().estimated>original)
  assert.ok(matches(first(),{delayed:true}))
  assert.equal(onTime(state().packages),'N/A')
})
test('rerouted parcel follows the live truck, including revised distance and ETA',()=>{
  state().closeRoad(dhalliEdge())
  drive(400)
  const pkg=()=>state().packages.find(p=>p.vehicleId==='FR-02')
  assert.equal(pkg().estimated,null)
  state().optimizeVehicle('FR-02');state().applyRoute('FR-02');drive(4)
  const v=state().vehicles[1],location=tracking(state(),pkg())
  assert.equal(location.remaining,v.distance)
  assert.deepEqual(location.coordinates,v.coordinates)
  assert.equal(pkg().estimated,v.eta)
  assert.ok(Number.isFinite(pkg().estimated))
})
test('filtered CSV contains just the selected records, simulation time and export date',()=>{
  const rows=state().packages.filter(p=>matches(p,{vehicle:'FR-02'}))
  const csv=report(rows,[{label:'Tracking ID',value:p=>p.id}],10,new Date(0))
  assert.equal(csv.split('\r\n').length,16)
  assert.match(csv,/FR-02-001/)
  assert.doesNotMatch(csv,/FR-01/)
  assert.match(csv,/09:00:10 IST/)
  assert.match(csv,/1970-01-01/)
})
test('reset discards manual additions, tracking selection and breakdowns',()=>{
  add();state().trackPackage(queued());state().breakdown('FR-01');state().reset()
  assert.equal(state().trackedPackage,null)
  assert.equal(state().packages.length,100)
  assert.equal(state().vehicles.length,5)
  assert.ok(!van().broken)
})
test('tracking and camera selection preserve shared operational state',()=>{
  drive(35)
  const s=state()
  state().trackPackage(first())
  assert.equal(state().selectedVehicle,'FR-01')
  state().track('FR-01')
  state().selectOptimization('FR-01')
  assert.equal(state().vehicles,s.vehicles)
  assert.equal(state().packages,s.packages)
  assert.equal(state().simulationTime,s.simulationTime)
})
test('assignment, departure, delay and delivery are logged once per transition',()=>{
  const {id}=add();assign(id);assign(id);drive(1);state().setIntensity(100)
  drive(10);drive(10);drive(10000)
  for(const term of [id+' created',id+' assigned','FR-01 departed',id+' forecast delayed','FR-01 reached'])
    assert.equal(state().activityLogs.filter(x=>x.text.includes(term)).length,1,term)
})
test('unsupported fields and past deadlines do not create records',()=>{
  drive(5)
  for(const invalid of [{category:''},{priority:''},{warehouseId:'invalid'},{destination:'Unknown'},{deadline:1},{deadline:NaN}])
    assert.ok(add(invalid).error)
  assert.equal(state().packages.length,100)
})
test('assignment checks warehouse, destination and closure',()=>{
  add({warehouseId:'WH-02'})
  assert.match(assign().error,/warehouse/)
  add({destination:'Dhalli'})
  assert.match(assign().error,/destination/)
  state().closeRoad(dhalliEdge())
  add({warehouseId:'WH-02',destination:'Dhalli'})
  assert.match(assignmentError(queued(),state().vehicles[1]),/unavailable/)
})
test('timeline marks only events that have occurred',()=>{
  add()
  const complete=()=>stages(queued()).filter(([,when])=>when!=null).length
  assert.equal(complete(),2)
  assign();assert.equal(complete(),3)
  drive(10);assert.equal(complete(),5)
  drive(2000);assert.equal(complete(),6)
})
test('CSV quotes delimiters and neutralizes formula prefixes',()=>{
  assert.equal(cell('x,"y"'),'"x,""y"""')
  for(const s of ['=A1',' +1','-2','@cmd','\t=1','\n=1'])assert.equal(cell(s)[1],"'")
  assert.equal(cell(-12),'"-12"')
})

