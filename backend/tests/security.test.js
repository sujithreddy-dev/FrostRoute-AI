import test from 'node:test'
import assert from 'node:assert/strict'
import {api} from '../src/api.js'
import {MemoryRepository} from '../src/repository.js'

const config={issuer:'https://example.invalid',clientId:'test-client',clock:()=>500}
const request=(changes={},body={})=>({
  routeKey:'POST /simulations',
  requestContext:{requestId:'unit',authorizer:{jwt:{scopes:['frostroute/simulate'],claims:{
    sub:'subject',iss:config.issuer,client_id:config.clientId,token_use:'access',iat:'400',exp:'600',...changes
  }}}},
  headers:{'content-type':'application/json','idempotency-key':'test-request-key-01'},
  body:JSON.stringify(body)
})
for(const [field,value] of Object.entries({iss:'wrong',sub:' ',exp:'500',iat:600,client_id:'another',token_use:'id'})){
  test('reject invalid '+field+' before accessing the repository',async()=>{
    const db=new MemoryRepository()
    const response=await api(db,config)(request({[field]:value}))
    assert.equal(response.statusCode,401)
    assert.equal(db.rows.size,0)
  })
}
test('missing auth configuration fails closed but health remains public',async()=>{
  for(const [db,options] of [[null,config],[new MemoryRepository(),{}]]){
    const call=api(db,options)
    assert.equal((await call(request())).statusCode,503)
    assert.equal((await call({routeKey:'GET /health'})).statusCode,200)
  }
})
test('reject nested and malformed bodies',async()=>{
  const call=api(new MemoryRepository(),config)
  assert.equal((await call(request({},[[[1]]]))).statusCode,400)
  assert.equal((await call(request({},{test:[[[[[[2]]]]]]}))).statusCode,400)
  assert.equal((await call({...request(),isBase64Encoded:true,body:'%'})).statusCode,400)
})
test('no claims, body or failure details logged',async()=>{
  const logs=[]
  const call=api({receipt:()=>{throw new Error('internal detail')}},{...config,log:e=>logs.push(e)})
  const response=await call(request())
  assert.deepEqual(logs,[{requestId:'unit',statusCode:503}])
  assert.deepEqual(JSON.parse(response.body),{error:{message:'Service unavailable'}})
})
test('a different subject cannot replay an allocation or read a checkpoint',async()=>{
  const db=new MemoryRepository(),call=api(db,config)
  const {id}=JSON.parse((await call(request({},{scenario:'christmas'}))).body).data
  const event={...request({sub:'another'},{version:1,proposalId:'guess'}),pathParameters:{id},
    routeKey:'POST /simulations/{id}/apply-allocation'}
  assert.equal((await call(event)).statusCode,404)
  const read={...event,routeKey:'GET /simulations/{id}',body:'{}'}
  assert.equal((await call(read)).statusCode,404)
  const restored=await call({...read,requestContext:request().requestContext})
  assert.equal(JSON.parse(restored.body).data.result.deliveryStatistics.queued,25)
})