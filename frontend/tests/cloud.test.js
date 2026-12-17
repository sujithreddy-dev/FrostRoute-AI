import test from 'node:test'
import assert from 'node:assert/strict'
import {configuration,sessionClient} from '../src/services/api.js'
const env={VITE_APP_MODE:'cloud',VITE_AWS_REGION:'ap-south-1',
  VITE_API_BASE_URL:'https://example.execute-api.ap-south-1.amazonaws.com',
  VITE_COGNITO_USER_POOL_ID:'ap-south-1_example',VITE_COGNITO_CLIENT_ID:'exampleclient',
  VITE_COGNITO_DOMAIN:'https://example.auth.ap-south-1.amazoncognito.com'}
function setup(){
  const values=new Map(),locations=[],requests=[]
  const browser={location:{origin:'http://localhost:5173',assign:url=>locations.push(new URL(url))},
    history:{replaceState:()=>{browser.location.search=''}},
    sessionStorage:{setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k),removeItem:k=>values.delete(k)},
    fetch:async(url,options)=>{
      requests.push({url,options})
      if(url.endsWith('/token'))return {ok:true,json:async()=>({access_token:'mock',refresh_token:'mock',token_type:'Bearer',expires_in:600})}
      return {ok:false,status:409}
    }}
  return {browser,locations,requests,values,client:sessionClient(configuration(env),browser)}
}
test('local default never constructs a network session',()=>{
  assert.equal(configuration().mode,'local')
  assert.throws(()=>sessionClient(configuration(),{}),/disabled/)
  assert.equal(configuration({...env,VITE_APP_MODE:'local'}).mode,'local')
})
test('missing and untrusted deployment outputs rejected',()=>{
  for(const name of Object.keys(env).slice(1))assert.throws(()=>configuration({...env,[name]:''}))
  assert.throws(()=>configuration({...env,VITE_API_BASE_URL:env.VITE_API_BASE_URL+'.invalid'}))
})
test('no network before explicit sign in and mismatched state rejected',async()=>{
  const {client,browser,requests}=setup()
  await assert.rejects(client.restore('a'.repeat(32)))
  await client.login()
  browser.location.search='?code=fake&state=invalid'
  await assert.rejects(client.callback())
  assert.equal(requests.length,0)
  assert.equal(browser.location.search,'')
})
test('PKCE verifier matches S256, retry keys are explicit and logout removes access',async()=>{
  const {client,browser,requests,locations,values}=setup()
  await client.login()
  const params=locations[0].searchParams
  assert.equal(params.get('code_challenge_method'),'S256')
  assert.equal(params.get('response_type'),'code')
  browser.location.search='?code=fake&state='+params.get('state')
  await client.callback()
  assert.equal(values.size,0)
  const verifier=requests[0].options.body.get('code_verifier')
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))
  assert.equal(Buffer.from(hash).toString('base64url'),params.get('code_challenge'))
  await assert.rejects(client.create('stable-test-request'),/409/)
  assert.equal(requests[1].options.headers['Idempotency-Key'],'stable-test-request')
  await client.logout()
  assert.ok(requests.at(-1).url.endsWith('/revoke'))
  assert.equal(locations.at(-1).pathname,'/logout')
  await assert.rejects(client.restore('a'.repeat(32)))
})