import {Fault,check,integer,digest,parse} from './validation.js'
import {create,mutate,preview} from './simulation.js'

const root='/simulations/{id}'
const read={
  [root]:s=>s,
  [root+'/vehicles']:s=>s.vehicles,
  [root+'/packages']:s=>s.packages,
  [root+'/analytics']:s=>s.deliveryStatistics,
  [root+'/incidents']:s=>s.activeDisruptions
}
const actions=new Set(['packages','incidents','optimize','allocate','apply-allocation'])
const now=()=>Math.floor(Date.now()/1000)

export function api(repository,{ttl=86400,clock=now,log=()=>{}}={}){
  async function request(event){
    const [method,path]=event.routeKey?.split(' ')||[]
    if(method==='GET'&&path==='/health')return [200,{status:'ok'}]
    const jwt=event.requestContext?.authorizer?.jwt
    const {sub,iss}=jwt?.claims||{}
    check(typeof sub==='string'&&sub.length&&typeof iss==='string'&&iss.length,'Authorization required',401)
    check(Array.isArray(jwt.scopes)&&jwt.scopes.includes('frostroute.simulate'),'Insufficient scope',403)
    const owner=digest([iss,sub])
    const creating=method==='POST'&&path==='/simulations'
    const action=method==='PUT'&&path===root?'checkpoint':path?.slice(root.length+1)
    const reading=method==='GET'&&Object.hasOwn(read,path)
    check(creating||reading||(method==='PUT'&&path===root)||
      (method==='POST'&&actions.has(action)&&path===root+'/'+action),'Route not found',404)
    const writing=!reading&&action!=='allocate'
    const {body,key}=parse(event)
    if(writing)check(typeof key==='string'&&/^[a-zA-Z0-9_-]{16,80}$/.test(key),'Provide an Idempotency-Key')
    const id=creating?digest([owner,key]).slice(0,32):event.pathParameters?.id
    check(typeof id==='string'&&/^[a-f0-9]{32}$/.test(id),'Missing or invalid simulation ID')
    const pk='SIM#'+id+'#'+owner
    const hash=digest([method,path,body])
    async function replay(){
      const receipt=await repository.receipt(pk,key)
      if(!receipt)return null
      check(receipt.expiresAt>clock(),'Session expired',410)
      check(hash===receipt.hash,'Idempotency key already used',409)
      return receipt.response
    }
    if(writing){
      const prior=await replay()
      if(prior)return prior
    }
    const previous=creating?null:await repository.load(pk)
    let state,result
    if(creating){
      check(integer(ttl,300,604800),'Invalid session configuration',500)
      state=create(id,body,clock()+ttl)
      result={expiresAt:state.expiresAt,analytics:state.deliveryStatistics}
    }else{
      check(previous,'Simulation not found',404)
      check(previous.expiresAt>clock(),'Session expired',410)
      const version=previous.version
      if(reading)return [200,{id,version,result:read[path](previous)}]
      check(integer(body.version,1,Number.MAX_SAFE_INTEGER),'Missing or invalid version')
      check(body.version===version,'Version conflict, reload simulation',409)
      if(action==='allocate')return [200,{id,version,result:preview(previous,body).proposal}]
      const change=mutate(previous,action,body)
      state=change.state
      result=change.result
    }
    const response=[creating||action==='packages'?201:200,{id,version:state.version,result}]
    try{
      await repository.commit(pk,previous,state,{key,hash,response,expiresAt:state.expiresAt})
    }catch(error){
      if(error.status===409){
        const prior=await replay()
        if(prior)return prior
      }
      throw error
    }
    return response
  }
  return async event=>{
    let statusCode,payload
    try{
      const [status,data]=await request(event)
      statusCode=status
      payload={data}
    }catch(error){
      statusCode=error instanceof Fault?error.status:503
      payload={error:{message:error instanceof Fault?error.message:'Service unavailable'}}
    }
    log({requestId:event.requestContext?.requestId,statusCode})
    return {statusCode,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify(payload)}
  }
}
