import test from 'node:test'
import assert from 'node:assert/strict'
import { fleet } from '../src/data/fleet.js'
import { angleDelta, position, nextTurn } from '../src/utils/journey.js'
import { useSim } from '../src/store/simulationStore.js'
import { vehicleFactory } from '../src/three/VehicleModelFactory.js'

test('distance is monotonic through acceleration, cruise and braking', () => {
  for (const v of fleet) {
    let previous = 0
    for (const time of [0,1,2,3,v.eta/2,v.eta-3,v.eta-1,v.eta,v.eta+1]) {
      const p = position(v,time)
      assert.ok(p.progress >= previous && p.progress <= 1)
      previous = p.progress
      if (time === 0 || time >= v.eta) assert.equal(p.speed,0)
    }
  }
  assert.equal(angleDelta(179,-179),2)
  assert.equal(angleDelta(-179,179),-2)
  assert.equal(nextTurn({segment:0, distance:0.1,route:{
    coordinates:[[0,0],[0,1],[1,1]],distances:[0,0.05,0.1],length:0.1,
  }}),'Right bend in 50 m')
})

test('operational weather preserves routes and package totals while updating exposure', () => {
  const {setIntensity,vehicles,deliveryStatistics} = useSim.getState()
  for (const [i,name] of ['Clear','Light Snow','Moderate Snow','Heavy Snow','Blizzard'].entries()) {
    setIntensity(i*25)
    const s = useSim.getState()
    assert.equal(s.weather.sky,name)
    assert.deepEqual(s.vehicles.map(v=>v.route),vehicles.map(v=>v.route))
    assert.equal(s.deliveryStatistics.total,deliveryStatistics.total)
    if (i===4) assert.ok(s.deliveryStatistics.critical>0)
  }
  useSim.getState().reset()
  assert.equal(useSim.getState().weather.intensity,0)
})

test('all wheel sets rotate with travelled distance and hold at rest', t => {
  globalThis.document = {createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})}
  t.after(()=>{delete globalThis.document})
  const create = vehicleFactory()
  for (const [index,v] of fleet.entries()) {
    const model = create(v.id,index)
    const wheels = model.root.children.filter(child => child.isGroup && child.children.length === 3)
    assert.equal(wheels.length,4)
    const sample = {speed:25,travelled:6}
    model.update(sample,true)
    const rotations = wheels.map(w => w.rotation.x)
    assert.ok(rotations.every(angle => angle < 0))
    model.update({...sample,speed:0},true)
    assert.deepEqual(wheels.map(w => w.rotation.x),rotations)
  }
})
