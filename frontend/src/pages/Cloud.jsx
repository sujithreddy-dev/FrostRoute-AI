import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {configuration,sessionClient} from '../services/api'

function service(){
  try{
    const config=configuration(import.meta.env)
    return config.mode==='local'?{message:'Local mode · No cloud requests.'}:{client:sessionClient(config)}
  }catch{return {message:'Cloud configuration incomplete. Local demos remain available.'}}
}

export default function Cloud(){
  const [{client,message}]=useState(service)
  const [signed,sign]=useState(false)
  const [busy,setBusy]=useState(false)
  const [notice,show]=useState('')
  const [id,select]=useState('')
  const [record,setRecord]=useState(null)
  const [seconds,setTime]=useState(0)
  const pending=useRef(null)
  const started=useRef(false)
  async function run(action){
    setBusy(true);show('')
    try{await action()}
    catch{show('Request failed. Check sign-in and settings. Restore the latest version before changing a checkpoint.')}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    if(started.current||location.pathname!=='/auth/callback')return
    started.current=true
    if(!client){history.replaceState(null,'','/cloud');return}
    run(async()=>{await client.callback();sign(true)})
  },[client])
  function load(data){
    setRecord(data)
    select(data.id)
    setTime(Math.ceil(data.result.simulationTime||0))
    pending.current=null
  }
  function write(create){
    const intent=create?'create':[id,record.version,seconds].join('/')
    if(pending.current?.intent!==intent)pending.current={intent,key:crypto.randomUUID()}
    const key=pending.current.key
    run(async()=>{
      const change=create?await client.create(key):await client.checkpoint(id,record.version,seconds,key)
      select(change.id)
      load(await client.restore(change.id))
    })
  }
  return <main className="mx-auto max-w-2xl space-y-5 p-8 text-white">
    <Link to="/dashboard" className="text-cyan-300">← Local dashboard</Link>
    <h1 className="text-3xl font-bold">Cloud checkpoints</h1>
    <p>{message||'Separate server simulations. Saving advances the selected server shift. Local dashboard data stays on this device.'}</p>
    {client&&<fieldset disabled={busy} className="flex flex-wrap gap-3 disabled:opacity-50 [&_button]:cursor-pointer [&_button]:rounded-lg [&_button]:bg-cyan-900 [&_button]:p-3 [&_input]:border [&_input]:p-2">
      {!signed?<button onClick={()=>run(client.login)}>Sign in with Cognito</button>:<>
        <button onClick={()=>write(true)}>New server simulation</button>
        <button onClick={()=>run(client.logout)}>Sign out</button>
        <input aria-label="Simulation ID" placeholder="Simulation ID" value={id} maxLength={32} onChange={e=>{select(e.target.value);setRecord(null)}}/>
        <button disabled={!/^[a-f0-9]{32}$/.test(id)} onClick={()=>run(async()=>load(await client.restore(id)))}>Restore</button>
        {record&&<>
          <p>Version {record.version} · {record.result.packages.length} packages · {record.result.deliveryStatistics.delivered} delivered · {record.result.weather.sky}</p>
          <label>Shift seconds <input type="number" min={Math.ceil(record.result.simulationTime)} max={86400} value={seconds} onChange={e=>setTime(+e.target.value)}/></label>
          <button disabled={!Number.isInteger(seconds)||seconds<record.result.simulationTime||seconds>86400} onClick={()=>write(false)}>Save checkpoint</button>
        </>}
      </>}
    </fieldset>}
    <p role="status">{busy?'Working…':notice}</p>
  </main>
}