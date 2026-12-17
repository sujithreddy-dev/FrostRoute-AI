import test, {beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import { useSim } from '../src/store/simulationStore.js'
import { segments, dhalliEdge } from '../src/utils/closureEngine.js'
import { level, weatherAt } from '../src/utils/riskEngine.js'
import { sample } from '../src/utils/operations.js'

const state = useSim.getState
const van = () => state().vehicles[0]
const edge = () => [...segments.values()].find(e=>e.passes.some(p=>p.id==='FR-01' && p.start>0.5))
function drive(seconds) {
  state().play()
  state().tick(state().anchor+seconds*1000/state().simulationSpeed)
  state().pause()
}
beforeEach(()=>{ state().reset(); state().pause() })

test('heavy snowfall lowers effective speed and extends the ETA',()=>{
  const eta=van().eta
  state().setIntensity(75)
  assert.equal(state().vehicles[2].effectiveSpeed,18)
  assert.ok(van().eta>eta)
  const before=van().distance
  drive(60)
  assert.ok(Math.abs(before-van().distance-35*0.45/60)<0.025)
})
test('clear restores base speed but keeps elapsed delay',()=>{
  state().setIntensity(75);drive(80);state().setIntensity(0)
  assert.equal(van().effectiveSpeed,35)
  assert.ok(van().eta>van().originalEta)
})
test('multipliers interpolate without compounding',()=>{
  for(const n of [75,50,75,75]) state().setIntensity(n)
  assert.equal(van().effectiveSpeed,15.8)
  assert.ok(Math.abs(weatherAt(37.5).factor-0.75)<1e-8)
})
test('breakdown holds coordinates even between snapshots',()=>{
  state().breakdown('FR-01')
  const point=van().coordinates
  assert.equal(van().eta,null)
  assert.deepEqual(sample(van(),600).coordinates,point)
  drive(90)
  assert.deepEqual(van().coordinates,point)
})
test('repair resumes the existing journey',()=>{
  state().breakdown('FR-01');drive(90);state().repair('FR-01')
  const start=van().progress
  drive(12)
  assert.ok(van().progress>start)
})
test('a shared edge affects every approaching vehicle and cannot be blocked twice',()=>{
  const road=[...segments.values()].find(e=>new Set(e.passes.map(p=>p.id)).size>=2 && e.passes.every(p=>p.start>0.02))
  state().closeRoad(road);state().closeRoad(road)
  assert.equal(state().activeDisruptions.length,1)
  for(const {id} of road.passes) assert.ok(state().vehicles.find(v=>v.id===id).blocked)
})
test('closure behind a vehicle does not stop it',()=>{
  const road=edge()
  drive(150)
  state().closeRoad(road)
  assert.equal(van().blocked,false)
})
test('10x playback clamps before a closure even across a long frame',()=>{
  const road=edge()
  state().closeRoad(road);state().changeSpeed(10);drive(3000)
  assert.equal(van().status,'Blocked')
  assert.ok(van().route.length-van().distance<road.passes.find(p=>p.id==='FR-01').start)
  state().reopen(state().activeDisruptions[0].id)
  drive(2000)
  assert.equal(van().status,'Delivered')
})
test('delivered packages are excluded from active risk',()=>{
  drive(500);state().setIntensity(100)
  const delivered=state().packages.filter(p=>p.actual!==null)
  assert.equal(delivered.length,15)
  assert.ok(delivered.every(p=>p.risk===0))
  assert.ok(state().deliveryStatistics.risk<=85)
})
test('unreachable estimates are null and all numeric fields are finite',()=>{
  state().preset('crisis')
  for (const p of [...state().packages,...state().vehicles,state().deliveryStatistics])
    for (const x of Object.values(p)) if(typeof x==='number') assert.ok(Number.isFinite(x))
  assert.ok(state().packages.some(p=>p.estimated===null))
})
test('IDs remain unique under repeated demand',()=>{
  for (const n of [10,25,50,50]) state().rush(n)
  assert.equal(new Set(state().packages.map(p=>p.id)).size,235)
})
test('capacity is enforced and no reloading in transit',()=>{
  state().preset('crisis')
  assert.ok(state().vehicles.every(v=>v.assigned<=v.capacity))
  assert.ok(state().deliveryStatistics.queued>0)
  state().reset();drive(5);state().rush(50)
  assert.equal(state().deliveryStatistics.queued,50)
})
test('reset restores deadlines, positions and all 100 original packages',()=>{
  state().reset()
  const initial=state()
  state().preset('crisis');drive(30);state().reset()
  assert.deepEqual(state().packages,initial.packages)
  assert.deepEqual(state().vehicles,initial.vehicles)
  assert.equal(state().packages.length,100)
  assert.equal(state().simulationTime,0)
  assert.equal(state().activeDisruptions.length,0)
})
test('repair does not lift a road closure or clear weather',()=>{
  state().setIntensity(75);state().closeRoad(edge());state().breakdown('FR-01')
  state().repair('FR-01')
  assert.equal(van().eta,null)
  drive(500)
  assert.equal(van().effectiveSpeed,0)
  state().clearRoads()
  assert.equal(van().effectiveSpeed,15.8)
})
test('dashboard and simulator imports observe the same store',async()=>{
  const {useSim:other}=await import('../src/store/simulationStore.js')
  state().fog()
  assert.equal(other.getState().weather.sky,'Dense Fog')
  assert.equal(other.getState().vehicles[0].effectiveSpeed,19.3)
})
test('pause freezes clock and travel',()=>{
  const before=state()
  state().tick(before.anchor+999999)
  assert.equal(state().simulationTime,before.simulationTime)
  assert.deepEqual(van().coordinates,before.vehicles[0].coordinates)
})
test('risk boundaries, late deadlines and explanations',()=>{
  assert.deepEqual([0,24,25,49,50,74,75,100].map(level),['Low','Low','Moderate','Moderate','High','High','Critical','Critical'])
  state().preset('crisis')
  for (const p of state().packages) {
    assert.ok(p.risk>=0 && p.risk<=100 && p.explanation)
    if(p.estimated===null) assert.ok(p.risk>=75)
    if(p.estimated>p.deadline) assert.ok(p.risk>=50)
  }
})
test('additional incidents preserve the first baseline',()=>{
  state().fog()
  const baseline=state().baseline
  state().closeRoad(dhalliEdge());state().breakdown('FR-04')
  assert.equal(state().baseline,baseline)
  state().resetComparison()
  assert.equal(state().baseline,state().deliveryStatistics)
})
test('resolution preserves actual arrival times and real progress',()=>{
  drive(500)
  const history=state().packages.filter(p=>p.actual!==null)
  const progress=van().progress
  state().breakdown('FR-01');state().fog();drive(20);state().resolveAll()
  assert.equal(van().progress,progress)
  assert.deepEqual(state().packages.filter(p=>p.actual!==null),history)
})
test('demo presets start with repeatable conditions',()=>{
  for(const name of ['snow','dhalli','crisis']) {
    state().preset(name)
    const first=state()
    drive(120);state().preset(name)
    assert.deepEqual(state().deliveryStatistics,first.deliveryStatistics)
    assert.deepEqual(state().packages,first.packages)
    assert.deepEqual(state().activeDisruptions,first.activeDisruptions)
  }
})
