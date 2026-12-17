import { useState } from 'react'
import { Network, Snowflake, Send } from 'lucide-react'
import { dispatchable,metrics,queued } from '../../algorithms/allocationEngine'
import { strategies } from '../../algorithms/vehicleScoring'
import { assignmentError,atDepot } from '../../utils/management'
import AllocationPreview,{ AllocationHistory } from './AllocationPreview'
import './allocation.css'

function DispatchControls({s,reset}){
  const [id,select]=useState('')
  const ready=s.vehicles.filter(dispatchable)
  const selected=ready.find(v=>v.id===id)||ready[0]
  return <section className="dispatch">
    <h3>Dispatch · {ready.length} ready</h3>
    <div className="mg-tools">
      <button onClick={()=>reset(false)}>Hold at Depot</button>
      <select aria-label="Dispatch vehicle" value={selected?.id||''} onChange={e=>select(e.target.value)}>
        {!selected&&<option value="">None ready</option>}
        {ready.map(v=><option key={v.id} value={v.id}>{v.id} · {v.destination} · {v.remaining}/{v.capacity}</option>)}
      </select>
      <button disabled={!selected} onClick={()=>s.dispatchVehicle(selected.id)}>Dispatch Selected Vehicle</button>
      <button disabled={!selected} onClick={s.dispatchReady}><Send/>Dispatch All Ready Vehicles</button>
    </div>
    <p>Hold starts a fresh shift. Completed vehicles stay at their destination until the next shift.</p>
    {s.vehicles.filter(v=>v.broken).map(v=><div key={v.id} className="mg-tools">
      <span>{v.id} · {v.remaining} aboard · {atDepot(v)?'Repair here or unload for recovery.':'Critical delay. Repair in place. Roadside transfers unavailable.'}</span>
      {atDepot(v)&&!!v.remaining&&<button onClick={()=>s.generateAllocation(v.id)}>Preview depot recovery</button>}
      <button onClick={()=>s.repair(v.id)}>Repair {v.id}</button>
    </div>)}
  </section>
}

// Direct routes form disjoint warehouse/destination groups. Count slots once per group.
function assignable(s){
  const slots=new Map(s.vehicles.map(v=>[v.id,v.capacity-v.remaining]))
  return s.packages.filter(queued).filter(p=>{
    const v=s.vehicles.find(v=>slots.get(v.id)>0&&!assignmentError(p,v))
    if(!v)return false
    slots.set(v.id,slots.get(v.id)-1)
    return true
  }).length
}

export default function AllocationPanel({s,clear}){
  const [expanded,toggle]=useState(!!s.proposal||s.loadingShift)
  const m=metrics(s)
  const count=assignable(s)
  const open=expanded
  function reset(challenge){
    if(!confirm('Reset all simulation progress and hold vehicles at their depots'+(challenge?' with 25 additional festive packages':'')+'?'))return
    if(challenge)s.christmasChallenge()
    else s.holdShift()
    clear()
    toggle(true)
  }
  return <section className="registry allocation" id="allocation">
    <div className="mg-tools">
      <h2><Network/> Smart Allocation <small>{m.queued} queued · {m.ready} ready to dispatch</small></h2>
      <button onClick={()=>reset(true)}><Snowflake/>Christmas Delivery Challenge</button>
      {open&&<button onClick={()=>toggle(false)}>Collapse</button>}
      <button className="accent" aria-expanded={open} onClick={()=>{toggle(true);if(!s.proposal)s.generateAllocation();else document.querySelector(".plan-preview")?.scrollIntoView()}}>Smart Allocate</button>
    </div>
    {open&&<div className="allocation-body">
      <div className="allocation-stats">
        {Object.entries({'Queued':m.queued,'Available vehicles':m.available,'Free slots':m.free,'Priority waiting':m.priorityWaiting,
          Assignable:count,Unassignable:m.queued-count}).map(([label,n])=><div key={label}>{label}<strong>{n}</strong></div>)}
      </div>
      <p>Warehouse queues · {Object.entries(m.demand).map(([id,n])=>id+'  '+n).join('   /   ')}</p>
      <div className="mg-tools">
        <select aria-label="Allocation strategy" value={s.allocationStrategy} onChange={e=>s.chooseAllocation(e.target.value)}>
          {Object.keys(strategies).map(name=><option key={name}>{name}</option>)}
        </select>
        <button className="accent" onClick={()=>s.generateAllocation()}>Generate Allocation Plan</button>
        <span>Deterministic greedy optimization · direct routes only</span>
      </div>
      {s.isPlaying&&<p>Pause the simulation before applying a plan. Time changes expire previews.</p>}
      {s.allocationMessage&&<p role="status">{s.allocationMessage}</p>}
      {s.proposal&&<AllocationPreview key={s.proposal.recovery||'normal'} s={s}/>}
      <DispatchControls s={s} reset={reset}/>
      <AllocationHistory history={s.allocationHistory}/>
    </div>}
  </section>
}
