import test,{beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {api} from '../src/api.js'
import {MemoryRepository,writes} from '../src/repository.js'
import {DynamoRepository} from '../src/dynamodb.js'
import {dhalliEdge} from '../../shared/utils/closureEngine.js'
import {network} from '../../shared/algorithms/roadGraph.js'

let db,handler,id,n,time
const root='/simulations/{id}'
const sample={version:1,category:'Books',priority:'Urgent',destination:'Kufri',warehouseId:'WH-01',deadline:2000}
async function call(method,path,body={},options={}){
  const event={routeKey:method+' '+path,pathParameters:{id},body:JSON.stringify(body),
    requestContext:{authorizer:{jwt:{scopes:['frostroute/simulate'],claims:{token_use:'access',client_id:'demo-client',exp:999999,iat:900,sub:'guest',iss:'demo'}}}},
    headers:{'content-type':'application/json','idempotency-key':'test-request-key-'+(++n)},...options}
  const response=await handler(event)
  return {status:response.statusCode,...JSON.parse(response.body)}
}
const post=(action,b={version:1},options)=>call('POST',root+'/'+action,b,options)
const read=(suffix='')=>call('GET',root+suffix)
const create=(scenario='standard',options)=>call('POST','/simulations',{scenario},options)
beforeEach(async()=>{
  n=0;time=1000
  db=new MemoryRepository()
  handler=api(db,{issuer:'demo',clientId:'demo-client',clock:()=>time})
  id=(await create()).data.id
})
test('public health',async()=>{
  assert.equal((await call('GET','/health',{}, {requestContext:{}})).data.status,'ok')
})
test('sessions start independently with stable initial data',async()=>{
  const other=await create()
  assert.equal(other.status,201)
  assert.notEqual(other.data.id,id)
  assert.equal((await read()).data.result.packages.length,100)
  assert.equal((await read('/vehicles')).data.result.length,5)
  assert.equal((await read('/packages')).data.result.length,100)
  assert.equal((await read('/analytics')).data.result.loaded,100)
  assert.ok(!JSON.stringify([...db.rows.values()]).includes('distances'))
})
test('checkpoint persists simulated movement without client metrics',async()=>{
  const r=await call('PUT',root,{version:1,simulationTime:60})
  assert.equal(r.data.version,2)
  const state=(await read()).data.result
  assert.equal(state.simulationTime,60)
  assert.ok(state.vehicles[0].progress>0)
  assert.equal(state.deliveryStatistics.transit,100)
  assert.equal((await call('PUT',root,{version:2,simulationTime:4})).status,400)
})
test('package creation and stale versions',async()=>{
  assert.equal((await post('packages',sample)).status,201)
  assert.equal((await post('packages',sample)).status,409)
  assert.equal((await read('/analytics')).data.result.queued,1)
})
test('JWT context required, separate principals isolated',async()=>{
  assert.equal((await call('GET',root,{}, {requestContext:{}})).status,401)
  const other={requestContext:{authorizer:{jwt:{scopes:['frostroute/simulate'],claims:{token_use:'access',client_id:'demo-client',exp:999999,iat:900,iss:'demo',sub:'other'}}}}}
  assert.equal((await post('packages',sample,other)).status,404)
  assert.equal((await call('GET',root,{},other)).status,404)
})
test('missing ID and nonexistent session',async()=>{
  id=undefined
  assert.equal((await read()).status,400)
  id='a'.repeat(32)
  assert.equal((await read()).status,404)
})
test('validation rejects malformed, oversized and fabricated requests',async()=>{
  assert.equal((await post('packages',{}, {body:'{'})).status,400)
  assert.equal((await post('packages',{}, {body:'a'.repeat(17000)})).status,413)
  assert.equal((await post('packages',{...sample,deadline:-1})).status,400)
  assert.equal((await post('packages',sample,{headers:{'content-type':'application/json'}})).status,400)
  assert.equal((await call('PUT',root,{version:1,vehicles:[]})).status,400)
  assert.equal((await post('optimize',{version:1,vehicleId:'unknown'})).status,404)
  assert.equal((await post('allocate',{version:1,strategy:'invalid'})).status,400)
})
test('expiry is enforced before physical deletion',async()=>{
  time+=86401
  assert.equal((await read()).status,410)
})
test('duplicate requests replay exact results and reject key reuse',async()=>{
  const options={headers:{'idempotency-key':'duplicate-request','content-type':'application/json'}}
  const first=await create('standard',options)
  assert.deepEqual(await create('standard',options),first)
  const r=await post('packages',sample,options)
  assert.deepEqual(await post('packages',sample,options),r)
  assert.equal((await post('packages',{...sample,deadline:30},options)).status,409)
  assert.equal((await read('/packages')).data.result.length,101)
})
test('concurrent writers cannot overwrite the winner',async()=>{
  const results=await Promise.all([post('packages',sample),post('packages',sample)])
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409])
})
test('route metrics, closures, weather and hazard checkpoints',async()=>{
  const edge=dhalliEdge()
  const key=network.geometry.get(edge.segmentId)
  const way=[...network.edges.values()].find(e=>e.key===key).way
  assert.equal((await call('PUT',root,{version:1,hazards:[{way,hazard:80}]})).status,200)
  await post('incidents',{version:2,kind:'weather',intensity:75})
  await post('incidents',{version:3,kind:'closure',roadKey:key})
  const p=(await post('optimize',{version:4,vehicleId:'FR-02'})).data.result
  assert.ok(p.result.explored>0&&p.result.seconds>0)
  assert.equal(p.before.eta,null)
  assert.ok(p.after.eta>0)
  assert.ok(p.result.edgeIds.every(id=>network.edges.get(id)?.key!==key))
  assert.equal((await read()).data.result.optimizationHistory.length,1)
  assert.equal((await read('/incidents')).data.result.length,2)
})
test('breakdown, repair and stale allocation',async()=>{
  await post('packages',sample)
  const proposalId=(await post('allocate',{version:2})).data.result.proposalId
  await post('incidents',{version:2,kind:'breakdown',vehicleId:'FR-01'})
  assert.equal((await post('apply-allocation',{version:3,proposalId})).status,409)
  assert.equal((await post('allocate',{version:3})).data.result.unassigned.length,1)
  assert.equal((await post('incidents',{kind:'resolve',version:3,incidentId:'INC-1'})).data.result.length,0)
})
test('Christmas preview, capacity, atomic apply, history and duplicate prevention',async()=>{
  id=(await create('christmas')).data.id
  const p=(await post('allocate')).data.result
  assert.equal(p.assignments.length,20)
  assert.equal(p.unassigned.length,5)
  assert.equal((await read()).data.version,1)
  const body={version:1,proposalId:p.proposalId}
  assert.equal((await post('apply-allocation',{...body,assignments:[]})).status,400)
  assert.equal((await post('apply-allocation',body)).status,200)
  assert.equal((await post('apply-allocation',body)).status,409)
  const s=(await read()).data.result
  assert.ok(s.vehicles.every(v=>v.remaining<=v.capacity))
  assert.equal(s.allocationHistory.length,1)
  assert.equal(s.deliveryStatistics.queued,5)
})
test('failed commit preserves all records and hides internals',async()=>{
  db.commit=async()=>{throw new Error('sensitive')}
  const r=await post('packages',sample)
  assert.equal(r.status,503)
  assert.ok(!JSON.stringify(r).includes('sensitive'))
  assert.equal((await read()).data.version,1)
  assert.equal((await read('/packages')).data.result.length,100)
})
test('oversized items rejected before writing',async()=>{
  const s=(await read()).data.result
  assert.throws(()=>writes('pk',null,s,{key:'key',value:'x'.repeat(400000)}),{status:413})
})
test('DynamoDB adapter builds one conditional transaction with TTL and paginates reads',async()=>{
  const state=(await read()).data.result
  const sent=[]
  const repo=new DynamoRepository('Test',{send:async command=>{
    sent.push(command.input)
    if(command.input.TransactItems)return {}
    const rows=sent[0].TransactItems.map(x=>x.Put.Item).filter(item=>item.sk.startsWith('S#'))
    if(command.input.Key)return {Item:rows.find(r=>r.sk==='S#META')}
    return command.input.ExclusiveStartKey?{Items:rows.slice(3)}:{Items:rows.slice(0,3),LastEvaluatedKey:{sk:'cursor'}}
  }})
  await repo.commit('pk',null,state,{key:'abc'})
  assert.ok(sent[0].TransactItems.every(t=>t.Put.ConditionExpression&&t.Put.Item.expiresAt===87400))
  assert.deepEqual(await repo.load('pk'),state)
  await repo.commit('pk',state,{...state,version:2},{key:'def'})
  assert.equal(sent.at(-1).TransactItems.length,2)
  assert.equal(sent.at(-1).TransactItems[1].Put.ExpressionAttributeValues[':expected'],1)
})

test('missing scope denied even for a valid identity',async()=>{
  const requestContext={authorizer:{jwt:{claims:{token_use:'access',client_id:'demo-client',exp:999999,iat:900,sub:'guest',iss:'demo'},scopes:[]}}}
  assert.equal((await call('GET',root,{}, {requestContext})).status,403)
})
test('oversized allocation fails without changing queue or manifest',async()=>{
  for(let i=1;i<=81;i++)assert.equal((await post('packages',{...sample,version:i})).status,201)
  const p=(await post('allocate',{version:82})).data.result
  assert.equal(p.assignments.length,5)
  assert.equal((await post('apply-allocation',{version:82,proposalId:p.proposalId})).status,413)
  assert.equal((await read('/analytics')).data.result.queued,81)
  assert.equal((await read('/vehicles')).data.result[0].remaining,20)
})
test('mocked AWS conditional cancellation maps to a conflict',async()=>{
  const repo=new DynamoRepository('Test',{send:async()=>{
    throw Object.assign(new Error(),{name:'TransactionCanceledException',CancellationReasons:[{Code:'ConditionalCheckFailed'}]})
  }})
  const state=(await read()).data.result
  await assert.rejects(repo.commit('pk',state,{...state,version:2},{key:'abc'}),{status:409})
})
