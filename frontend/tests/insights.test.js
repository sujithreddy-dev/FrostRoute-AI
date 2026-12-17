import test,{beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import { useSim } from '../src/store/simulationStore.js'
import { analyze,answer,questions,whatIf,allocationText,routeText } from '../../shared/insights/engine.js'
import { insights,contextFor,BedrockInsightsProvider } from '../src/services/insights.js'
import { dhalliEdge } from '../src/utils/closureEngine.js'

const get=useSim.getState
const report=()=>analyze(get())
beforeEach(()=>get().holdShift())

test('summary counts match actual demand, spare slots and initial forecast',()=>{
  get().christmasChallenge()
  const {stats,summary}=report()
  assert.equal(stats.active,5)
  assert.equal(stats.capacity,55)
  assert.equal(stats.queued,25)
  assert.equal(stats.forecast,80)
  assert.match(summary,/0 of 125 delivered/)
})
test('vehicle risk is derived from the package forecast',()=>{
  get().setIntensity(75)
  const v=get().vehicles[0],card=report().cards.find(c=>c.id===v.id)
  assert.equal(card.risk,v.risk)
  assert.equal(card.eta,v.eta)
  assert.match(card.reason,/Heavy Snow/)
  assert.equal(card.action,'deadlines')
})
test('repair is recommended and removed on recovery',()=>{
  get().breakdown('FR-03')
  assert.equal(report().recommendations[0].action,'repair')
  assert.match(answer(get(),questions[8]),/25 critical/)
  get().repair('FR-03')
  assert.equal(report().cards.length,0)
})
test('closure suggests optimization and explains an actual alternative',()=>{
  get().closeRoad(dhalliEdge())
  assert.equal(report().cards.find(c=>c.id==='FR-02').action,'optimize')
  get().optimizeVehicle('FR-02')
  assert.match(answer(get(),'Why is FR-02 delayed?'),/permitted route/)
  get().applyRoute('FR-02')
  const record=get().optimizationHistory[0]
  assert.ok(record.explored>0)
  assert.match(routeText(record),/INC-1/)
  assert.match(answer(get(),questions[9]),/nodes explored/)
  assert.ok(!report().recommendations.some(r=>r.action==='optimize'&&r.id==='FR-02'))
})
test('unreachable closure identifies road to reopen',()=>{
  get().preset('unreachable');get().pause();get().optimizeVehicle('FR-02')
  const card=report().cards.find(c=>c.id==='FR-02')
  assert.equal(card.action,'reopen')
  assert.ok(card.incident)
})
test('allocation decision reports actual assignments and capacity refusal',()=>{
  get().christmasChallenge();get().generateAllocation();get().applyAllocation()
  const text=allocationText(get().allocationHistory[0])
  assert.match(text,/20 assigned, 5 queued/)
  assert.match(text,/capacity/)
  assert.match(answer(get(),questions[7]),/capacity/)
})
test('all suggested questions and fleet IDs resolve against the shift',()=>{
  get().christmasChallenge()
  for(const q of questions)assert.doesNotMatch(answer(get(),q),/Unsupported/)
  for(const v of get().vehicles)assert.ok(answer(get(),'Why is '+v.id+' delayed?').includes(v.destination))
  assert.match(answer(get(),questions[2]),/125 undelivered/)
  assert.match(answer(get(),questions[6]),/25 festive/)
  assert.match(answer(get(),questions[4]),/FR-01/)
})
test('unknown vehicle and unsupported prompts give honest guidance',()=>{
  assert.match(answer(get(),'Why is FR-99 delayed?'),/Unknown vehicle/)
  assert.match(answer(get(),'Order dinner'),/Unsupported/)
  assert.match(answer(get(),'Weather tomorrow?'),/Unsupported/)
  assert.match(answer(get(),'FR-01 available capacity?'),/5 loadable/)
})
test('what-if scenarios leave live records intact',()=>{
  get().breakdown('FR-01');get().closeRoad(dhalliEdge())
  const s=get()
  const original=JSON.stringify(s)
  assert.equal(whatIf(s,'INC-1').vehicles[0].broken,false)
  assert.equal(whatIf(s,'INC-2').vehicles[1].blocked,false)
  assert.equal(whatIf(s,'demand').deliveryStatistics.queued,25)
  assert.equal(JSON.stringify(get()),original)
})
test('snow changes forecast and clearing it restores baseline ETA',()=>{
  const s=get(),snow=whatIf(s,'snow')
  assert.ok(snow.vehicles[0].eta>s.vehicles[0].eta)
  assert.equal(whatIf(snow,'clear').vehicles[0].eta,s.vehicles[0].eta)
})
test('overlapping events produce one recommendation per affected vehicle',()=>{
  get().setIntensity(75);get().closeRoad(dhalliEdge());get().breakdown('FR-02')
  const rows=report().recommendations.filter(r=>r.id==='FR-02')
  assert.equal(rows.length,1)
  assert.equal(rows[0].action,'repair')
  get().resolveAll()
  assert.equal(report().cards.length,0)
})
test('provider falls back on network error or missing backend',async()=>{
  const local=await insights.explain(get())
  for(const client of [undefined,{post:async()=>{throw new Error('offline')}}]){
    assert.deepEqual(await new BedrockInsightsProvider(client).explain(get()),local)
  }
})
test('provider context excludes identifying data and raw records',()=>{
  get().breakdown('FR-02')
  const context=JSON.stringify(contextFor(get()))
  assert.doesNotMatch(context,/driver|coordinates|warehouseId|FR-02-001/)
  for(const v of get().vehicles)assert.ok(!context.includes(v.driver))
})
test('empty fleet has no forecast or top vehicle',()=>{
  const empty={...get(),vehicles:[],packages:[],deliveryStatistics:{total:0,active:0,risk:0,delivered:0,critical:0}}
  assert.equal(analyze(empty).stats.forecast,null)
  assert.match(answer(empty,questions[1]),/No active/)
  assert.equal(analyze(empty).recommendations.length,0)
})
test('new shift clears stale explanations',()=>{
  get().christmasChallenge();get().generateAllocation();get().applyAllocation();get().holdShift()
  assert.equal(get().allocationHistory.length,0)
  assert.equal(report().stats.queued,0)
  assert.equal(report().cards.length,0)
})
