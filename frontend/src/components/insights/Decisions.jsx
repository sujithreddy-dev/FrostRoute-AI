import { Route, PackageCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { allocationText, routeText } from '../../../../shared/insights/engine'
import { clock } from '../../utils/journey'

export function Routes({items}){
  return <section className="ice-box">
    <h2><Route/>Route decisions</h2>
    {!items.length&&<p>No route proposals yet. <Link to="/optimization">Open optimization →</Link></p>}
    {items.map(p=><details key={p.number??p.id}>
      <summary>{p.id} · {p.status||'Proposed'} · {clock(p.at??p.time)} IST</summary>
      <p>{routeText(p)}</p>
      {p.after&&<div className="ice-delta">{['before','after'].map((key,i)=><div key={key}>
        <small>{i?'Optimized':'Original'}</small><strong>{p[key].km.toFixed(2)} km</strong>
        {clock(p[key].eta)} · risk {p[key].risk}/100
      </div>)}</div>}
    </details>)}
  </section>
}

export function Allocations({items}){
  return <section className="ice-box">
    <h2><PackageCheck/>Allocation decisions</h2>
    {!items.length&&<p>No allocation decisions yet. <Link to="/packages">Open Smart Allocation →</Link></p>}
    {items.map(h=><details key={h.id}>
      <summary>{h.id} · {h.status} · {clock(h.time)} IST</summary>
      <p>{allocationText(h)}</p>
      <div className="ice-delta">{['before','after'].map((key,i)=><div key={key}>
        <small>{i?'Plan forecast':'Before'}</small><strong>{h[key].assigned} assigned</strong>
        {h[key].queued} waiting · {h[key].free} slots
        <progress max={h[key].assigned+h[key].queued||1} value={h[key].assigned}/>
      </div>)}</div>
      <p>Only matching depots and destinations qualify. Priority and deadline pressure determine queue order alongside the chosen strategy.</p>
      <div className="parcel-reasons">{[...h.assignments,...h.unassigned].map(a=>
        <p key={a.id}><b>{a.id} · {a.priority} · {a.destination}</b><br/>Due {clock(a.deadline)} IST · {a.reason}</p>)}</div>
    </details>)}
  </section>
}
