import { useState } from 'react'
import { Snowflake,CloudFog,Wind,Gift,Construction,Wrench } from 'lucide-react'
import { useSim } from '../../store/simulationStore'
import { impact } from '../../utils/closureEngine'
import { clock } from '../../utils/journey'

export function RoadPreview() {
  const picking = useSim(s=>s.picking)
  return picking ? <Selection/> : null
}

function Selection() {
  const {preview,vehicles,activeDisruptions,closeRoad,pick} = useSim()
  const affected = preview ? impact(preview,vehicles) : []
  const duplicate = preview && activeDisruptions.some(e=>e.segmentId===preview.segmentId)
  return <section className="road-preview glass">
    <b>{preview ? preview.near+' route' : 'Select a highlighted road on the map'}</b>
    {preview && <p>{affected.map(p=>p.id).join(', ')||'No approaching vehicles'} · {affected.reduce((n,p)=>n+p.count,0)} packages</p>}
    <div>{preview && <button disabled={!!duplicate} onClick={()=>closeRoad()}>{duplicate?'Already closed':'Confirm closure'}</button>}
      <button onClick={()=>pick(false)}>Cancel</button></div>
  </section>
}

export default function DisasterControls() {
  const s = useSim()
  const [id,setId] = useState('FR-01')
  const [count,setCount] = useState(25)
  const v = s.vehicles.find(v=>v.id===id)
  const roads = s.activeDisruptions.filter(e=>e.kind==='closure')
  return <div className="scenario">
    <h2>Disaster controls</h2>
    <section>
      <h3>Weather <b>{s.weather.intensity}% snow</b></h3>
      <input aria-label="Snow intensity" type="range" min="0" max="100" value={s.weather.intensity} onChange={e=>s.setIntensity(+e.target.value)}/>
      <p>{s.weather.sky} · {Math.round(s.weather.factor*100)}% of base speed</p>
      <button aria-pressed={s.weather.intensity===75} onClick={()=>s.setIntensity(75)}><Snowflake/>Heavy Snowfall</button>
      <button aria-pressed={s.weather.fog} onClick={s.fog}><CloudFog/>Dense Fog</button>
      <button aria-pressed={s.weather.intensity===100} onClick={()=>s.setIntensity(100)}><Wind/>Extreme Blizzard</button>
      <button disabled={s.weather.sky==='Clear'} onClick={()=>s.setIntensity(0)}>Clear Weather</button>
    </section>
    <section>
      <h3>Road closure <b>{roads.length} active</b></h3>
      <button onClick={()=>s.pick(!s.picking)}><Construction/>{s.picking?'Cancel road selection':'Block Road'}</button>
      {roads.map(e=><details key={e.id} open>
        <summary>{e.id} · {clock(e.start)}</summary><p>{e.reason} · {e.vehicleIds.join(', ') || 'No vehicles'} · {e.count} pkgs</p>
        <p>{e.coordinates[0].map(n=>n.toFixed(5)).join(', ')}</p>
        <button onClick={()=>s.reopen(e.id)}>Reopen Road</button>
      </details>)}
      {!!roads.length && <button onClick={s.clearRoads}>Clear all closures</button>}
    </section>
    <section>
      <h3>Vehicle breakdown</h3>
      <select aria-label="Affected vehicle" value={id} onChange={e=>setId(e.target.value)}>
        {s.vehicles.map(x=><option key={x.id} value={x.id}>{x.id} · {x.destination} · {x.remaining} pkgs</option>)}
      </select>
      <button disabled={!v.remaining} onClick={()=>v.broken?s.repair(id):s.breakdown(id)}><Wrench/>{v.broken?'Repair Vehicle':'Vehicle Breakdown'}</button>
    </section>
    <section>
      <h3>Christmas Rush</h3>
      <div className="quantities">{[10,25,50].map(n=><button key={n} aria-pressed={count===n} onClick={()=>setCount(n)}>+{n}</button>)}</div>
      <button onClick={()=>s.rush(count)}><Gift/>Add {count} gifts</button>
      <p>Departed vehicles cannot reload. Excess gifts queue at their depot.</p>
    </section>
    <section>
      <h3>Quick Demo Scenarios</h3>
      <p>Each preset starts a fresh 09:00 IST shift.</p>
      <button onClick={()=>confirm('Reset simulation progress and start this scenario?')&&s.preset('snow')}>Christmas Eve Snowstorm</button>
      <button onClick={()=>confirm('Reset simulation progress and start this scenario?')&&s.preset('dhalli')}>Dhalli Road Emergency</button>
      <button onClick={()=>confirm('Reset simulation progress and start this scenario?')&&s.preset('unreachable')}>Unreachable destination</button>
      <button onClick={()=>confirm('Reset simulation progress and start this scenario?')&&s.preset('crisis')}>Festive Delivery Crisis</button>
    </section>
    <p>Synthetic weather assumptions for demonstration only. No driving guidance.</p>
  </div>
}
