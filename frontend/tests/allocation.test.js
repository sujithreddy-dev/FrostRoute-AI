import test,{beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {useSim} from '../src/store/simulationStore.js'
import {allocation,queued,dispatchable} from '../src/algorithms/allocationEngine.js'
import {strategies} from '../src/algorithms/vehicleScoring.js'
import {dhalliEdge} from '../src/utils/closureEngine.js'

const get=useSim.getState
const van=()=>get().vehicles[0]
const plan=()=>allocation(get()).proposal
const add=(fields={})=>get().addPackage({category:'Books',priority:'Standard',warehouseId:'WH-01',destination:'Kufri',deadline:5000,...fields}).id
function preview(){
  get().christmasChallenge()
  get().generateAllocation()
  return get().proposal
}
const commit=()=>{preview();get().applyAllocation()}
const drive=seconds=>get().tick(get().anchor+1000*seconds)
beforeEach(()=>get().holdShift())

test('priority categories determine equal deadline order',()=>{
  const ids=['Standard','Express','Christmas Gift','Urgent'].map(priority=>add({priority}))
  assert.deepEqual(plan().assignments.map(a=>a.id),ids.reverse())
})
test('deadline pressure promotes an expiring shipment',()=>{
  add({priority:'Express'})
  assert.equal(add({deadline:60}),plan().assignments[0].id)
})
test('full vehicle rejects a compatible package',()=>{
  add({destination:'Sanjauli'})
  assert.match(plan().unassigned[0].reason,/capacity/)
})
test('manual assignment removes eligibility and prevents duplicates',()=>{
  const id=add()
  get().assignPackage(id,'FR-01')
  assert.equal(plan().considered,0)
  assert.match(get().assignPackage(id,'FR-01').error,/assigned/)
})
test('broken van cannot load',()=>{
  add();get().breakdown('FR-01')
  assert.match(plan().unassigned[0].reason,/breakdown/)
})
test('moving vans cannot load',()=>{
  add();get().dispatchReady();drive(5)
  assert.match(plan().unassigned[0].reason,/left/)
})
test('warehouse mismatch blocks a transfer',()=>{
  add({warehouseId:'WH-02'})
  assert.match(plan().unassigned[0].reason,/Warehouse/)
})
test('unsupported route cannot receive a load',()=>{
  add()
  const s=get()
  const packages=s.packages.map(p=>queued(p)?{...p,destination:'Other'}:p)
  assert.match(allocation({...s,packages}).proposal.unassigned[0].reason,/compatible/)
})
test('closures block loading and dispatch until reopened',()=>{
  add({warehouseId:'WH-02',destination:'Dhalli'})
  get().closeRoad(dhalliEdge())
  assert.match(plan().unassigned[0].reason,/unreachable/)
  assert.equal(dispatchable(get().vehicles[1]),false)
  get().clearRoads()
  assert.equal(plan().assignments.length,1)
})
test('delivered parcels stay intact after another allocation',()=>{
  get().dispatchVehicle('FR-02');drive(1000)
  const delivered=get().packages.filter(p=>p.actual!==null)
  assert.equal(delivered.length,15)
  add();get().generateAllocation();get().applyAllocation()
  assert.deepEqual(get().packages.filter(p=>p.actual!==null),delivered)
})
test('preview preserves the live simulation',()=>{
  get().christmasChallenge()
  const state=get()
  const original=JSON.stringify([state.vehicles,state.packages,state.activityLogs])
  get().generateAllocation()
  assert.equal(JSON.stringify([get().vehicles,get().packages,get().activityLogs]),original)
})
test('apply updates records, forecasts and manifests',()=>{
  const p=preview()
  get().applyAllocation()
  for(const a of p.assignments){
    const record=get().packages.find(x=>x.id===a.id)
    assert.equal(record.vehicleId,a.vehicleId)
    assert.equal(record.estimated,a.eta)
  }
  assert.equal(van().remaining,25)
  assert.equal(get().deliveryStatistics.loaded,120)
  assert.equal(get().deliveryStatistics.transit,0)
  assert.equal(get().deliveryStatistics.queued,5)
})
test('reject leaves all loads intact',()=>{
  preview()
  const s=get()
  get().rejectAllocation()
  assert.equal(get().proposal,null)
  assert.equal(get().packages,s.packages)
  assert.equal(get().vehicles,s.vehicles)
  assert.equal(get().allocationHistory[0].assigned,0)
})
for(const [name,change] of Object.entries({weather:()=>get().setIntensity(75),closure:()=>get().closeRoad(dhalliEdge()),package:()=>add(),breakdown:()=>get().breakdown('FR-01')})){
  test(name+' change expires the entire proposal',()=>{
    preview();change()
    const packages=get().packages
    get().applyAllocation()
    assert.match(get().allocationMessage,/expired/)
    assert.equal(get().packages,packages)
  })
}
test('apply is idempotent',()=>{
  commit()
  get().applyAllocation()
  assert.equal(get().allocationHistory.length,1)
  assert.equal(van().remaining,25)
})
test('temporary reservations stop at the last slot',()=>{
  for(let i=0;i<10;i++)add()
  assert.deepEqual(plan().assignments.map(a=>a.free),[4,3,2,1,0])
  assert.equal(plan().unassigned.length,5)
})
test('play does not launch a blocked depot vehicle',()=>{
  get().closeRoad(dhalliEdge());get().play();drive(10)
  assert.equal(get().vehicles[1].driven,0)
  assert.ok(van().driven>0)
})
test('forecast follows active snowfall',()=>{
  add({deadline:2000})
  const normal=plan().assignments[0]
  get().setIntensity(75)
  const snow=plan().assignments[0]
  assert.ok(snow.eta>normal.eta)
  assert.equal(snow.risk,'Critical')
  assert.equal(plan().after.late,plan().before.late+1)
})
test('scoring selects faster or less loaded compatible vehicles',()=>{
  add()
  const s=get()
  const vehicles=s.vehicles.map((v,i)=>i===4?{...v,route:van().route,destination:'Kufri',capacity:40,eta:van().eta+60}:v)
  const choose=strategy=>allocation({...s,vehicles},strategy).proposal.assignments[0].vehicleId
  assert.equal(choose('Fastest Delivery'),'FR-01')
  assert.equal(choose('Balanced Fleet'),'FR-05')
})
test('empty demand is a no-op',()=>{
  get().generateAllocation();get().applyAllocation()
  assert.equal(get().allocationHistory.length,0)
  assert.equal(plan().considered,0)
})
test('challenge retains originals and appends unique festive parcels',()=>{
  const initial=get().packages.map(p=>[p.id,p.vehicleId])
  preview()
  assert.deepEqual(get().packages.slice(0,100).map(p=>[p.id,p.vehicleId]),initial)
  assert.equal(new Set(get().packages.map(p=>p.id)).size,125)
  assert.equal(get().packages.filter(queued).length,25)
  assert.equal(new Set(get().packages.filter(queued).map(p=>p.priority)).size,2)
})
test('all strategies respect available routes and capacity',()=>{
  preview()
  for(const strategy of Object.keys(strategies)){
    get().chooseAllocation(strategy);get().generateAllocation()
    assert.equal(get().proposal.assignments.length,20)
    assert.equal(get().proposal.strategy,strategy)
  }
})
test('selective dispatch holds peers until release',()=>{
  commit();get().dispatchVehicle('FR-01');drive(20)
  assert.ok(van().progress>0)
  assert.ok(get().vehicles.slice(1).every(v=>v.driven===0))
  assert.equal(get().packages.filter(p=>p.dispatchedAt!==null).length,25)
  get().dispatchReady();drive(10)
  assert.ok(get().vehicles.every(v=>v.progress>0))
})
test('roadside failure retains the load in place',()=>{
  get().dispatchReady();drive(10);get().breakdown('FR-01')
  const coords=van().coordinates
  get().generateAllocation('FR-01');drive(10)
  assert.equal(get().proposal,null)
  assert.deepEqual(van().coordinates,coords)
  assert.equal(get().packages.filter(p=>p.vehicleId==='FR-01'&&p.risk===100).length,20)
})
test('depot recovery stages unloading until confirmation and allows reload after repair',()=>{
  get().breakdown('FR-01');get().generateAllocation('FR-01')
  assert.equal(van().remaining,20)
  assert.equal(get().proposal.unassigned.length,20)
  get().applyAllocation()
  assert.equal(van().remaining,0)
  assert.equal(get().deliveryStatistics.queued,20)
  get().repair('FR-01');get().generateAllocation();get().applyAllocation()
  assert.equal(van().remaining,20)
})
test('compatible replacement receives only its remaining slots',()=>{
  get().breakdown('FR-01')
  const vehicles=get().vehicles.map((v,i)=>i===4?{...v,destination:'Kufri',route:van().route}:v)
  const {proposal}=allocation({...get(),vehicles},'Balanced Fleet','FR-01')
  assert.equal(proposal.assignments.length,5)
  assert.ok(proposal.assignments.every(a=>a.vehicleId==='FR-05'))
  assert.equal(proposal.unassigned.length,15)
})
test('history records actual counts and vehicles',()=>{
  commit()
  const h=get().allocationHistory[0]
  assert.deepEqual([h.considered,h.assigned,h.remaining,h.vehicles.length,h.after.utilization],[25,20,5,4,'77%'])
})
test('reset clears plans and history',()=>{
  commit();get().generateAllocation();get().reset()
  assert.equal(get().proposal,null)
  assert.deepEqual(get().allocationHistory,[])
  assert.equal(get().packages.length,100)
})
test('same input yields identical proposals',()=>{
  preview();assert.deepEqual(plan(),plan())
})
test('all assigned gifts complete without losing queued demand',()=>{
  commit();get().dispatchReady();drive(3600)
  const d=get().deliveryStatistics
  assert.deepEqual([d.total,d.delivered,d.queued],[125,120,5])
  assert.ok(!get().vehicles.some(dispatchable))
})
test('tampered proposal cannot partially apply',()=>{
  const p=preview()
  p.assignments.at(-1).vehicleId='FR-03'
  get().applyAllocation()
  assert.equal(get().deliveryStatistics.queued,25)
  assert.equal(get().allocationHistory.length,0)
})
