// All settings here are public deployment outputs. Local mode makes no requests.
export function configuration(env={}){
  const mode=env.VITE_APP_MODE||env.VITE_EXECUTION_MODE||'local'
  if(mode==='local')return {mode}
  const {VITE_API_BASE_URL:base,VITE_AWS_REGION:region,VITE_COGNITO_CLIENT_ID:client,
    VITE_COGNITO_USER_POOL_ID:pool,VITE_COGNITO_DOMAIN:domain}=env
  if(mode!=='cloud'||region!=='ap-south-1'||!/^ap-south-1_[A-Za-z0-9]+$/.test(pool||'')||
    !/^[a-z0-9]{10,64}$/.test(client||'')||
    !/^https:\/\/[a-z0-9]+\.execute-api\.ap-south-1\.amazonaws\.com$/.test(base||'')||
    !/^https:\/\/[a-z0-9-]+\.auth\.ap-south-1\.amazoncognito\.com$/.test(domain||'')){
    throw new Error('Check the public Mumbai deployment settings.')
  }
  return {mode,base,client,pool,domain}
}

const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const random=()=>encode(crypto.getRandomValues(new Uint8Array(32)))
const key='frostroute.pkce.v1'
export function sessionClient(config,browser=window){
  if(config.mode!=='cloud')throw new Error('Cloud mode is disabled.')
  const {domain,client,base}=config
  const {origin}=browser.location
  const redirect=origin+'/auth/callback'
  let access,refresh,expiry
  async function post(path,data){
    return browser.fetch(domain+path,{method:'POST',body:new URLSearchParams(data),
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  }
  async function login(){
    const verifier=random(),state=random()
    const challenge=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))))
    browser.sessionStorage.setItem(key,JSON.stringify({state,verifier,at:Date.now()}))
    const params=new URLSearchParams({client_id:client,response_type:'code',scope:'openid frostroute/simulate',
      redirect_uri:redirect,state,code_challenge:challenge,code_challenge_method:'S256'})
    browser.location.assign(domain+'/oauth2/authorize?'+params)
  }
  async function callback(){
    const params=new URLSearchParams(browser.location.search)
    browser.history.replaceState(null,'','/cloud')
    const saved=browser.sessionStorage.getItem(key)
    browser.sessionStorage.removeItem(key)
    const attempt=JSON.parse(saved||'null')
    if(!attempt||attempt.state!==params.get('state')||!params.get('code')||Date.now()-attempt.at>600000)
      throw new Error('Restart sign-in.')
    const response=await post('/oauth2/token',{grant_type:'authorization_code',client_id:client,
      code:params.get('code'),code_verifier:attempt.verifier,redirect_uri:redirect})
    if(!response.ok)throw new Error('Sign-in failed.')
    const data=await response.json()
    if(!data.access_token||data.token_type!=='Bearer'||!(data.expires_in>0))throw new Error('Invalid response.')
    access=data.access_token
    refresh=data.refresh_token
    expiry=Date.now()+Math.min(data.expires_in,600)*1000
  }
  async function logout(){
    const token=refresh
    access=refresh=expiry=undefined
    browser.sessionStorage.removeItem(key)
    try{
      if(token)await post('/oauth2/revoke',{client_id:client,token})
    }finally{
      browser.location.assign(domain+'/logout?'+new URLSearchParams({client_id:client,logout_uri:origin+'/'}))
    }
  }
  async function request(method,id='',body,requestKey){
    if(!access||expiry<=Date.now())throw new Error('Sign in again.')
    if(id&&!/^[a-f0-9]{32}$/.test(id))throw new Error('Invalid session ID.')
    const headers={Authorization:'Bearer '+access}
    if(body){
      headers['Content-Type']='application/json'
      headers['Idempotency-Key']=requestKey
    }
    const response=await browser.fetch(base+'/simulations'+(id?'/'+id:''),{method,headers,
      body:JSON.stringify(body),redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)})
    if(!response.ok)throw new Error('Session request failed ('+response.status+').')
    return (await response.json()).data
  }
  return {login,callback,logout,create:key=>request('POST','',{scenario:'standard'},key),
    restore:id=>request('GET',id),checkpoint:(id,version,simulationTime,key)=>request('PUT',id,{version,simulationTime},key)}
}