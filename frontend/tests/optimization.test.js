import test,{beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import { dijkstra } from '../src/algorithms/dijkstra.js'
import { network, distance, weight } from '../src/algorithms/roadGraph.js'
import { plan } from '../src/algorithms/routeOptimization.js'
import { searchFeatures } from '../src/maps/optimizationLayers.js'
import { useSim } from '../src/store/simulationStore.js'
import { sample } from '../src/utils/operations.js'
import { routeSegments, dhalliEdge } from '../src/utils/closureEngine.js'

const state=useSim.getState
const truck=()=>state().vehicles[1]
const id='FR-02'
const optimize=()=>{state().optimizeVehicle(id);return state().activeRouteComparison}
const accept=()=>state().applyRoute(id)
function drive(seconds){
  state().play()
  state().tick(state().anchor+seconds*1000/state().simulationSpeed)
  state().pause()
}
function stop(){
  state().preset('dhalli')
  drive(400)
  assert.equal(truck().status,'Blocked')
}

const arc=(from,to,km,base)=>({from,to,key:from+to,id:from+to,km,base,trucks:1,way:from+to})
const graph={points:{a:[0,0],b:[1,0],c:[2,0],d:[3,0]},adj:new Map([
  ['a',[arc('a','c',2,10),arc('a','b',1,40)]],['b',[arc('b','c',2,40)]],
])}
const solve=(options={},start='a',goal='c')=>dijkstra(graph,start,goal,e=>weight(e,{
  strategy:'fastest',weather:{factor:1},vehicle:{baseSpeed:40},closed:new Set(),...options,
}))
beforeEach(()=>{state().reset();state().pause()})

test('heap search relaxes a more expensive direct path',()=>{
  assert.deepEqual(solve().nodes,['a','b','c'])
  assert.equal(solve().cost,270)
})
test('closed physical edge excluded',()=>assert.deepEqual(solve({closed:new Set(['ab'])}).edgeIds,['ac']))
test('directed edges cannot be reversed',()=>assert.equal(solve({},'c','a').found,false))
test('disconnected destination has no finite-looking path',()=>{
  const result=solve({},'a','d')
  assert.equal(result.cost,null)
  assert.deepEqual(result.coordinates,[])
})
test('fastest and shortest use distinct units',()=>{
  assert.equal(solve({strategy:'shortest'}).cost,2)
  assert.equal(solve().km,3)
})
test('global weather applied once',()=>assert.equal(solve({weather:{factor:0.5}}).seconds,540))
test('local penalties can change the winter path',()=>{
  const options={strategy:'winter',zones:{bc:{hazard:4}}}
  assert.deepEqual(solve(options).edgeIds,['ac'])
  assert.equal(solve({...options,strategy:'fastest'}).cost,270)
})
test('application starts at live position after movement during preview',()=>{
  state().preset('dhalli');drive(25);const p=optimize()
  drive(14);const point=truck().coordinates
  assert.notDeepEqual(point,p.origin)
  accept()
  assert.deepEqual(truck().coordinates,point)
  assert.ok(truck().travelledKm>0)
})
test('delivered packages keep timestamps on other vehicle changes',()=>{
  stop();drive(350)
  const delivered=state().packages.filter(p=>p.actual!==null)
  assert.ok(delivered.length)
  optimize();accept()
  assert.deepEqual(state().packages.filter(p=>p.actual!==null),delivered)
})
test('preview preserves active route and stopped position',()=>{
  stop()
  const v=truck()
  assert.ok(optimize().feasible)
  assert.equal(truck(),v)
})
test('apply installs new geometry once',()=>{
  stop();const original=truck().route
  optimize();accept();accept()
  assert.notEqual(truck().route,original)
  assert.equal(truck().routeVersion,1)
  assert.equal(truck().blocked,false)
})
test('reject preserves journey',()=>{
  stop();const v=truck();optimize();state().rejectRoute(id)
  assert.equal(truck(),v)
  assert.equal(state().optimizationHistory[0].status,'Rejected')
})
test('multiple approach closures isolate the destination',()=>{
  state().preset('unreachable');state().pause()
  assert.equal(state().activeDisruptions.length,2)
  assert.equal(optimize().feasible,false)
  accept()
  assert.ok(truck().blocked)
})
test('breakdown invalidates proposals and holds the vehicle',()=>{
  stop();optimize();state().breakdown(id);accept()
  assert.equal(optimize().feasible,false)
  assert.deepEqual(sample(truck(),500).coordinates,truck().coordinates)
})
test('a weather change invalidates a proposal',()=>{
  stop();optimize();state().fog();accept()
  assert.equal(state().activeRouteComparison,null)
  assert.equal(state().optimizationHistory.length,0)
})
test('reset clears history, comparison and versions',()=>{
  stop();optimize();accept();state().reset()
  assert.deepEqual(state().routeProposals,{})
  assert.equal(state().optimizationHistory.length,0)
  assert.equal(state().routeVersion,0)
})
test('path follows only contiguous directed arcs, including temporary start',()=>{
  stop();const {result}=optimize()
  result.edges.forEach((e,i)=>{
    assert.equal(e.from,result.nodes[i])
    assert.equal(e.to,result.nodes[i+1])
    assert.ok(network.edges.has(e.id))
    assert.notEqual(e.key,state().activeDisruptions[0].roadKey)
    assert.ok(Math.abs(e.km-distance(result.coordinates[i],result.coordinates[i+1]))<1e-8)
  })
})
test('blocked ETA yields no numerical savings',()=>{
  stop();const p=optimize()
  assert.equal(p.before.eta,null);assert.equal(p.saved,null)
})
test('history records actual installed route and risk',()=>{
  stop();optimize();accept()
  const event=state().optimizationHistory[0]
  assert.deepEqual(event.coordinates,truck().route.coordinates)
  assert.equal(event.after.risk,truck().risk)
  assert.equal(event.before.risk,100)
})
test('truck traverses new route and reaches Dhalli',()=>{
  stop();const p=optimize();accept()
  drive(10);assert.notDeepEqual(truck().coordinates,p.origin)
  drive(2000);assert.equal(truck().status,'Delivered')
  assert.deepEqual(truck().coordinates,p.destination)
  assert.equal(state().deliveryStatistics.delivered,100)
})
test('replay reflects recorded frontier without advancing playback',()=>{
  stop();const p=optimize(),time=state().simulationTime
  const first=searchFeatures(p,network,1)
  assert.equal(first.features.filter(f=>f.properties.kind==='frontier').length,p.result.events[0].candidates.filter(c=>c.relaxed).length)
  assert.equal(p.result.events.length,p.result.explored)
  state().setReplay({cursor:2,playing:false,speed:1})
  assert.equal(state().simulationTime,time)
})
test('no invalid comparison numbers and unavailable network handled',()=>{
  stop();const p=optimize()
  for(const x of Object.values({...p.before,...p.after})) assert.ok(x===null||Number.isFinite(x))
  assert.equal(plan({...state(),roadNetwork:null},id).feasible,false)
  assert.equal(plan({...state(),vehicles:state().vehicles.map(v=>({...v,baseSpeed:0}))},id).feasible,false)
})
test('store synchronizes all feasible vehicles and skips breakdowns',()=>{
  state().preset('crisis');state().pause();state().optimizeAffectedVehicles();state().applyAll()
  assert.equal(state().vehicles[2].status,'Breakdown')
  assert.ok(state().optimizationHistory.length)
  state().vehicles.forEach((v,i)=>assert.equal(v.route,state().routes[i]))
})
test('reopening a road invalidates the old proposal',()=>{
  stop();optimize();state().clearRoads();accept()
  assert.equal(state().optimizationHistory.length,0)
  assert.equal(truck().blocked,false)
})
test('camera and weather survive optimization',()=>{
  state().setIntensity(75);state().track(id);optimize();accept()
  assert.equal(state().followMode,true)
  assert.equal(state().weather.intensity,75)
  assert.equal(state().selectedVehicle,id)
})
test('new route can be blocked and reopened again',()=>{
  stop();optimize();accept()
  const edge=[...routeSegments(state().vehicles).values()].find(e=>e.passes.some(p=>p.id===id&&p.start>0.3))
  state().closeRoad(edge);drive(2000)
  assert.equal(truck().status,'Blocked')
  state().clearRoads();drive(2000)
  assert.equal(truck().status,'Delivered')
})
test('completed vehicles and empty affected sets do not receive proposals',()=>{
  state().optimizeAffectedVehicles()
  assert.equal(state().optimizationStatus,'No affected vehicles')
  drive(2000)
  assert.equal(optimize().feasible,false)
})
test('negative costs rejected',()=>assert.throws(()=>dijkstra(graph,'a','b',()=>({cost:-1}))))
test('all original routes are directed paths through the extract',()=>{
  for(const ids of network.paths) for(let i=1;i<ids.length;i++)
    assert.ok(network.adj.get(ids[i-1]).some(e=>e.to===ids[i]))
  assert.ok(network.geometry.has(dhalliEdge().segmentId))
})
