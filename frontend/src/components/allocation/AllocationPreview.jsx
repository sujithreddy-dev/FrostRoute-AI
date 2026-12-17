import { useState } from 'react'
import { clock } from '../../utils/journey'
import { Badge } from '../management/Records'

function Comparison({before,after}){
  const labels={queued:'Queued',assigned:'Assigned',priority:'Priority assigned',utilization:'Available fleet load',
    onTime:'Forecast on time',late:'Forecast late'}
  return <>
    <div className="allocation-stats">
      {Object.entries(labels).map(([key,label])=><div key={key}>{label}<strong>{before[key]} → {after[key]}</strong></div>)}
    </div>
    <p>Remaining demand · {Object.keys(before.demand).map(id=>id+'  '+before.demand[id]+' → '+after.demand[id]).join('   /   ')}</p>
    <p>Forecast assumes immediate dispatch. Only pending packages with an ETA count toward on-time and late totals.</p>
  </>
}

function Results({rows,waiting=false}){
  if(!rows.length)return <p>{waiting?'No packages left in this queue.':'No compatible assignments.'}</p>
  return <div className="record-scroll plan-scroll">
    <table><thead><tr><th>Tracking ID</th><th>Priority</th><th>Destination</th>
      {!waiting&&<><th>Vehicle</th><th>ETA / deadline IST</th><th>Slots left</th><th>Risk</th></>}
      <th>Reason</th></tr></thead>
      <tbody>{rows.map(a=><tr key={a.id}>
        <td>{a.id}</td><td>{a.priority}</td><td>{a.destination}</td>
        {!waiting&&<><td>{a.vehicleId}</td><td>{clock(a.eta)} / {clock(a.deadline)}</td><td>{a.free}</td><td><Badge>{a.risk}</Badge></td></>}
        <td>{a.reason}</td>
      </tr>)}</tbody>
    </table>
  </div>
}

export function AllocationHistory({history}){
  return <details className="allocation-history"><summary>Allocation history · {history.length}</summary>
    {history.map(h=><details key={h.id}>
      <summary>{h.id} · {clock(h.time)} IST · {h.strategy} · {h.status}</summary>
      <p>{h.considered} considered · {h.assigned} assigned · {h.remaining} queued · {h.vehicles.join(', ')||'No vehicles'} · {h.status==='Applied'?h.after.utilization:h.before.utilization} utilized</p>
      {h.recovery&&<p>Depot recovery · {h.recovery}</p>}
      <p>{h.status==='Rejected'?'Rejected proposal':'Assignments'}</p>
      <Results rows={h.assignments}/><Results waiting rows={h.unassigned}/>
    </details>)}
  </details>
}

export default function AllocationPreview({s}){
  const [waiting,showWaiting]=useState(false)
  const p=s.proposal
  function apply(){
    if(!p.recovery||confirm('Unload '+p.recovery+' at its depot and apply the proposed assignments?'))s.applyAllocation()
  }
  return <section className="plan-preview">
    <h3>{p.recovery?'Unload '+p.recovery+' and replan the depot queue':'Allocation preview'} · {p.considered} packages</h3>
    <Comparison {...p}/>
    <div className="mg-tools">
      <button className="accent" disabled={!p.recovery&&!p.assignments.length} onClick={apply}>Apply Allocation</button>
      <button onClick={()=>s.generateAllocation(p.recovery)}>Recalculate</button>
      <button onClick={s.rejectAllocation}>Reject Plan</button>
      <button aria-pressed={waiting} onClick={()=>showWaiting(!waiting)}>{waiting?'View Assignments':'View Unassigned Packages'}</button>
    </div>
    <h3>{waiting?'Unassigned · '+p.unassigned.length:'Proposed assignments · '+p.assignments.length}</h3>
    {!p.considered&&<p>Queue empty. Add a package or start the Christmas Delivery Challenge.</p>}
    {waiting?<Results rows={p.unassigned} waiting/>:<Results rows={p.assignments}/>}
  </section>
}
