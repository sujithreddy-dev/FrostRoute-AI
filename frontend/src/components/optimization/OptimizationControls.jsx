import { useState } from 'react'
import { useSim } from '../../store/simulationStore'
import { strategies } from '../../algorithms/roadGraph'
import { level } from '../../utils/riskEngine'

const descriptions={
  winter:'Travel time plus local snow, risk, congestion and hazard penalties.',
  fastest:'Minimum estimated travel time at current effective speeds.',
  shortest:'Minimum geographic distance, regardless of speed.',
}

function Constraints({v,s}) {
  const [selected,setSelected]=useState('')
  const g=s.roadNetwork
  if(!g || !v) return null
  const ids=v.route.ids||g.paths[s.vehicles.indexOf(v)]
  const ways=new Map()
  for(let i=v.segment;i<ids.length-1;i++){
    const [a,b]=v.route.parents?.[i]||[ids[i],ids[i+1]]
    const e=g.adj.get(a)?.find(e=>e.to===b)
    if(e) ways.set(String(e.way),e.kind)
  }
  const way=ways.has(selected)?selected:ways.keys().next().value
  return <details>
    <summary>Local road constraints</summary>
    <p>Simulated penalties in seconds per km on a selected OSM way. Used by Winter-Aware only.</p>
    <select aria-label="Road" value={way} onChange={e=>setSelected(e.target.value)}>
      {[...ways].map(([id,kind])=><option key={id} value={id}>{kind} · {id}</option>)}
    </select>
    {Object.entries(s.penalties).map(([key,value])=><label key={key}>
      <input type="checkbox" checked={!!s.zones[way]?.[key]} onChange={e=>s.setZones({...s.zones,[way]:{...s.zones[way],[key]:+e.target.checked}})}/>
      {key} +{value} s/km
    </label>)}
    <button onClick={()=>s.setZones({})}>Clear local penalties</button>
  </details>
}

export default function OptimizationControls({review,job}) {
  const s=useSim()
  const id=s.selectedOptimizationVehicle
  const vehicle=s.vehicles.find(v=>v.id===id)
  const affected=s.vehicles.filter(v=>v.affected)
  const closures=s.activeDisruptions.filter(e=>e.kind==='closure')
  return <>
    <h2>Dispatch queue</h2>
    <p>{affected.length?affected.length+' affected vehicles':'No affected vehicles'}</p>
    {s.vehicles.map(v=><button className="dispatch-row" key={v.id} disabled={job.busy} aria-pressed={v.id===id}
      onClick={()=>{s.select(null);s.selectOptimization(v.id)}}>
      <b>{v.id} · {v.destination}</b><span className={level(v.risk)}>{v.risk}</span>
      <small>{v.status} · {v.remaining} pkgs {s.routeProposals[v.id]?'· Reviewed':''}</small>
    </button>)}
    <section><h3>Optimization strategy</h3>
      <select aria-label="Strategy" value={s.optimizationStrategy} onChange={e=>s.setStrategy(e.target.value)}>
        {Object.entries(strategies).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
      <p>{descriptions[s.optimizationStrategy]}</p>
      <button className="commit" disabled={job.busy || !vehicle?.remaining} onClick={()=>job.search([id],review)}>Optimize Selected Vehicle</button>
      <button disabled={job.busy || !affected.length} onClick={()=>job.search(affected.map(v=>v.id),review)}>Optimize All Affected Vehicles</button>
      <button disabled={!Object.values(s.routeProposals).some(p=>p.feasible)} onClick={s.applyAll}>Apply All Feasible Routes</button>
    </section>
    <button disabled={!vehicle?.remaining} onClick={()=>s.track(id)}>Follow {id} in 3D</button>
    <Constraints key={id} v={vehicle} s={s}/>
    <section><h3>Closed roads · {closures.length}</h3>
      {closures.map(c=><p key={c.id}>{c.id} · {c.reason}</p>)}
      <p>One-way, access and truck limits enforced where mapped.</p>
    </section>
    <section><h3>Start a fresh demo</h3>
      <button onClick={()=>confirm('Reset simulation progress and start this scenario?')&&s.preset('dhalli')}>Dhalli Road Emergency</button>
      <button onClick={()=>confirm('Reset simulation progress and start this scenario?')&&s.preset('unreachable')}>Unreachable destination</button>
    </section>
  </>
}
