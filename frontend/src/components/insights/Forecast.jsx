import { useState } from 'react'
import { GitCompareArrows } from 'lucide-react'
import { whatIf } from '../../../../shared/insights/engine'
import { useSim } from '../../store/simulationStore'
import { clock } from '../../utils/journey'

function describe(s){
  const d=s.deliveryStatistics
  return {Weather:s.weather.sky,Disruptions:s.activeDisruptions.length,Packages:d.total,
    Queued:d.queued,'At risk':d.risk,Affected:d.affected,'Forecast on time':d.total?d.forecast+'%':'—',
    ...Object.fromEntries(s.vehicles.filter(v=>v.remaining).map(v=>[v.id+' ETA',clock(v.eta)]))}
}

export default function Forecast({events}){
  const [result,show]=useState(null)
  function compare(e){
    e.preventDefault()
    const select=e.currentTarget.elements.scenario
    const s=useSim.getState()
    const next=whatIf(s,select.value)
    show({name:select.selectedOptions[0].text,at:clock(s.simulationTime),before:describe(s),after:describe(next)})
  }
  return <section className="ice-box forecast-lab">
    <h2><GitCompareArrows/>What-If Analysis</h2>
    <p>Compare a simulated forecast with a snapshot of this shift.</p>
    <form onSubmit={compare}>
      <select name="scenario" aria-label="Scenario" onChange={()=>show(null)}>
        <option value="snow">Snowfall +25 points (max 100)</option>
        <option value="clear">Clear the weather</option>
        <option value="demand">Queue 25 festive packages</option>
        {events.filter(e=>['closure','breakdown'].includes(e.kind)).map(e=>
          <option key={e.id} value={e.id}>{e.kind==='closure'?'Reopen '+e.id+' · '+e.reason:'Repair '+e.vehicleId}</option>)}
      </select>
      <button>Compare</button>
    </form>
    {result&&<div className="scenario-result">
      <small>{result.name} · {result.at} IST</small>
      <table><thead><tr><th>Measure</th><th>Current</th><th>What if</th></tr></thead>
      <tbody>{Object.entries(result.before).map(([key,value])=><tr key={key}>
        <td>{key}</td><td>{value}</td><td className={value!==result.after[key]?'changed':''}>{result.after[key]}</td>
      </tr>)}</tbody></table>
    </div>}
  </section>
}
