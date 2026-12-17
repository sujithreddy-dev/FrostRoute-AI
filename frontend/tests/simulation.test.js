import test from 'node:test'
import assert from 'node:assert/strict'
import { useSim, duration } from '../src/store/simulationStore.js'
import { elapsed } from '../src/store/simulationStore.js'

const state = useSim.getState

test('all packages arrive exactly once, then reset restores the shift', () => {
  state().reset()
  const { packages: parcels, vehicles, anchor } = state()
  assert.equal(new Set(parcels.map(p => p.id)).size, 100)
  const ordered = vehicles.slice().sort((a,b) => a.eta - b.eta)
  let count = 0
  for (const vehicle of ordered) {
    state().tick(anchor + 1000 * vehicle.eta + 1)
    count += vehicle.assigned
    const s = state()
    assert.equal(s.deliveryStatistics.delivered, count)
    assert.equal(s.packages.filter(p => p.status === 'Delivered').length, count)
    assert.deepEqual(s.vehicles.find(v => v.id === vehicle.id).coordinates, vehicle.route.coordinates.at(-1))
  }
  state().tick(anchor + duration * 2000)
  assert.equal(state().deliveryStatistics.delivered, 100)
  assert.equal(state().isPlaying, false)
  state().reset()
  assert.deepEqual(state().vehicles, vehicles)
  assert.equal(state().deliveryStatistics.active, 5)
})

test('speed changes preserve the clock and pause freezes movement', () => {
  state().reset()
  state().pause()
  const time = state().simulationTime
  state().changeSpeed(10)
  assert.equal(elapsed(state(), state().anchor + 10000), time)
  state().play()
  assert.ok(Math.abs(elapsed(state(), state().anchor + 1000) - time - 10) < 1e-8)
  state().updateRisk('FR-01', 70)
  assert.equal(state().deliveryStatistics.risk, 20)
})

