import test,{beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {useSim} from '../src/store/simulationStore.js'
import {metrics,limit,record,sample,series,fleet} from '../../shared/analytics/metrics.js'
import {estimates,capture,comparison,restore,persist} from '../../shared/analytics/comparison.js'
import {weatherRows,strategyRows,timeline,routing,allocations} from '../../shared/analytics/operations.js'
import {dhalliEdge} from '../src/utils/closureEngine.js'
import {datasets,columns} from '../src/utils/analyticsExport.js'
import {report} from '../src/utils/csvExport.js'
import {buildPDF,filename} from '../src/utils/pdfReport.js'

const get=useSim.getState
beforeEach(()=>get().holdShift())
const drive=t=>{get().play();get().tick(get().anchor+t*1000);get().pause()}
function challenge(){
  get().christmasChallenge();get().generateAllocation();get().applyAllocation()
}
function closure(){
  get().closeRoad(dhalliEdge());get().optimizeVehicle('FR-02')
}
test('seed and challenge totals',()=>{
  assert.equal(metrics(get()).total,100)
  challenge()
  assert.equal(metrics(get()).total,125)
  assert.equal(metrics(get(),'FR-01').total,25)
})
test('completion only counts delivered packages',()=>{
  assert.equal(metrics(get()).completion,0)
  drive(5000)
  assert.equal(metrics(get()).completion,100)
})
test('on-time metric unavailable until arrival',()=>{
  assert.equal(metrics(get()).onTime,null)
  drive(5000)
  assert.equal(metrics(get()).onTime,100)
})
test('forecast includes queued demand in denominator',()=>{
  get().christmasChallenge()
  assert.equal(metrics(get()).forecast,80)
  get().generateAllocation();get().applyAllocation()
  assert.equal(metrics(get()).forecast,96)
})
test('lifecycle buckets are exclusive during partial dispatch',()=>{
  challenge();get().dispatchVehicle('FR-02');get().tick(get().anchor+1000)
  const m=metrics(get())
  assert.equal(m.delivered+m.loaded+m.transit+m.queued,m.total)
  assert.equal(m.transit,20)
  assert.equal(m.loaded,100)
})
test('fleet load is weighted by capacity',()=>{
  assert.equal(metrics(get()).utilization,10000/155)
  assert.equal(metrics(get(),'FR-03').utilization,100)
})
test('mean actual delay includes zero delay deliveries',()=>{
  const packages=[{actual:100,deadline:160},{actual:280,deadline:160}]
  assert.equal(metrics({...get(),packages}).delay,1)
  assert.equal(metrics({...get(),packages}).onTime,50)
})
test('six weather forecasts do not change live state',()=>{
  const s=get(),copy=JSON.stringify(s.packages)
  const rows=weatherRows(s)
  assert.equal(rows.length,6)
  assert.ok(rows[0].speed>rows[4].speed)
  assert.equal(JSON.stringify(s.packages),copy)
  assert.equal(s.weather.sky,'Clear')
})
test('saved values do not follow later demand',()=>{
  const a=capture(get(),'Normal')
  challenge()
  assert.equal(a.values.total,100)
  assert.throws(()=>{a.values.total=0},TypeError)
})
test('zero baseline produces N/A',()=>{
  const a=capture(get(),'A')
  drive(5000)
  const rows=comparison(a,capture(get(),'B'))
  assert.equal(rows.find(r=>r.metric==='Successfully delivered').change,'N/A')
})
test('storage round trip and explicit cleanup',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  const rows=[capture(get(),'Baseline')]
  persist(storage,rows);assert.deepEqual(restore(storage),rows)
  persist(storage,[]);assert.deepEqual(restore(storage),[])
})
test('proposal search metrics survive acceptance',()=>{
  closure()
  const result=get().routeProposals['FR-02'].result
  get().applyRoute('FR-02')
  const r=routing(get())
  assert.equal(r.summary.Proposals,1)
  assert.equal(r.summary.Applied,1)
  assert.equal(r.summary['Nodes explored'],result.explored)
  assert.equal(r.summary['Mean search (ms)'],result.ms)
})
test('restoring reachability is not time or emissions savings',()=>{
  closure();get().applyRoute('FR-02')
  const r=routing(get())
  assert.equal(r.rows[0].change,'Access Restored')
  assert.equal(r.delta,null)
})
test('rejected and pending proposals do not count as applied',()=>{
  closure()
  assert.equal(routing(get()).summary.Applied,0)
  get().rejectRoute('FR-02')
  assert.equal(routing(get()).summary.Applied,0)
  assert.equal(routing(get()).rows[0].risk,null)
})
test('allocated priority packages and restrictions',()=>{
  challenge()
  const [a]=allocations(get())
  assert.deepEqual([a.assigned,a.priority,a.queued,a.capacity],[20,20,5,5])
})
test('all strategy forecasts use identical original input',()=>{
  get().christmasChallenge()
  assert.deepEqual(strategyRows(get()).map(r=>r.assigned),[20,20,20])
  assert.equal(metrics(get()).queued,25)
})
test('cost inputs and per delivery validation',()=>{
  const m={distance:60,hours:2,delivered:0}
  assert.equal(estimates(m,{price:90,mileage:0,hourly:50})['Total cost'],'N/A')
  const result=estimates(m,{price:90,mileage:15,hourly:50})
  assert.equal(result['Total cost'],'460 INR')
  assert.equal(result['Per delivery'],'N/A')
})
test('environmental estimates require valid mileage and factor',()=>{
  const m={distance:50}
  assert.equal(estimates(m,{mileage:10,factor:-1})['Estimated CO2'],'N/A')
  const c=estimates(m,{mileage:10,factor:2},-5)
  assert.equal(c['Estimated CO2'],'10 kg')
  assert.equal(c['Route CO2 difference'],'-1 kg')
})
test('filtered fleet CSV and spreadsheet injection protection',()=>{
  const s=get(),rows=datasets({fleet:fleet(s,'FR-02'),allocations:[],route:{rows:[]},saved:[]})['Fleet performance']
  const csv=report(rows,columns(rows),0)
  assert.match(csv,/FR-02/)
  assert.doesNotMatch(csv,/FR-01/)
  const bad=[{name:'=SUM(1)'}]
  assert.match(report(bad,columns(bad),0),/'=SUM/)
})
test('reset starts a new time series and proposal history',()=>{
  closure();drive(90)
  assert.ok(get().samples.length>1)
  get().reset()
  assert.equal(get().samples.length,1)
  assert.equal(get().proposalLog.length,0)
})
test('empty data avoids invalid numbers',()=>{
  const m=metrics({...get(),vehicles:[],packages:[]})
  assert.ok(Object.values(m).every(v=>v===null||Number.isFinite(v)))
})
test('samples are bounded and preserve latest measurement',()=>{
  let s=get()
  for(let n=1;n<=limit+20;n++){
    const next={...s,simulationTime:n*30}
    next.samples=record(s,next);s=next
  }
  assert.equal(s.samples.length,limit)
  assert.deepEqual(s.samples.at(-1),sample(s))
  assert.ok(series(s,'FR-03',s.simulationTime-60).length<=3)
})
test('incident filters and measured recovery durations',()=>{
  get().breakdown('FR-03');drive(30);get().repair('FR-03')
  assert.equal(timeline(get(),'FR-01').length,0)
  assert.equal(timeline(get(),'FR-03',0,'Recovery')[0].seconds,30)
})
test('six page A4 document and UTC filename',()=>{
  challenge()
  const s=get(),m=metrics(s)
  const doc=buildPDF({m,summary:'Test',fleet:fleet(s),time:0,range:'Full shift',scenario:'Challenge',sky:'Clear',
    weather:weatherRows(s),active:s.activeDisruptions,events:timeline(s),route:routing(s),allocations:allocations(s),
    strategies:strategyRows(s),series:series(s),cost:estimates(m,{}),inputs:{},recommendations:[]})
  assert.equal(doc.getNumberOfPages(),6)
  assert.match(doc.output(),/^%PDF-/)
  assert.equal(filename(new Date('2026-12-17T12:10:00Z')),'FrostRoute_AI_Report_2026-12-17_12-10.pdf')
})
