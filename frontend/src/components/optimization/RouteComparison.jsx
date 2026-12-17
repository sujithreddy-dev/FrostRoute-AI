import { useSim } from '../../store/simulationStore'
import { clock } from '../../utils/journey'
import { strategies } from '../../algorithms/roadGraph'
import AlgorithmVisualizer from './AlgorithmVisualizer'

function Comparison({p}) {
  if(!p.feasible) return <><h3 className="Critical">No Available Route</h3><p>{p.reason}</p></>
  const {before,after}=p
  const rows=[
    ['Remaining', 'km', n=>n.toFixed(2)+' km'],
    ['Duration','seconds',n=>Math.ceil(n/60)+' min'],
    ['ETA · IST','eta',clock],
    ['Risk / 100','risk',String],
    ['At risk','atRisk',String],
    ['On time','onTime',String],
  ]
  return <>
    <table><thead><tr><th>{p.id}</th><th>Original</th><th>Proposed</th></tr></thead>
      <tbody>{rows.map(([label,key,format])=>{
        const a=before[key], b=after[key]
        const good=a===null || (key==='onTime'?b>a:b<a)
        return <tr key={key}><td>{label}</td><td>{a===null?'Blocked':format(a)}</td>
          <td className={a===b?'':good?'Low':'High'}>{format(b)}</td></tr>
      })}</tbody>
    </table>
    <p>{p.packages} packages · {p.delta>=0?'+':''}{p.delta.toFixed(2)} km</p>
    <p>{p.saved===null?'Access restored · previous ETA unknown':(Math.abs(p.saved)/60).toFixed(1)+(p.saved<0?' min longer':' min saved')}</p>
    <section><h3>Routing decision</h3><p>{p.explanation}</p>
      {!!p.same.length && <p>Same path as {p.same.map(k=>strategies[k]).join(' and ')}.</p>}
    </section>
  </>
}

export default function RouteComparison() {
  const p=useSim(s=>s.activeRouteComparison)
  const history=useSim(s=>s.optimizationHistory)
  const status=useSim(s=>s.optimizationStatus)
  const {applyRoute,rejectRoute,resetOptimization,clearOptimizationHistory}=useSim.getState()
  return <>
    <h2>Route comparison</h2>
    {p ? <>
      <p>Preview at {clock(p.time||0)} IST · recalculated on apply</p>
      <Comparison p={p}/>
      <button className="commit" disabled={!p.feasible} onClick={()=>applyRoute(p.id)}>Apply Route</button>
      <button onClick={()=>rejectRoute(p.id)}>Reject Route</button>
      <AlgorithmVisualizer/>
    </> : <><p>{status}</p><p>Run a search to compare the remaining journey. Only approved routes change vehicle movement.</p></>}
    <button onClick={resetOptimization}>Reset Comparison</button>
    <section>
      <h3>Optimization history · {history.length}</h3>
      {history.map(h=><details key={h.number}>
        <summary>#{h.number} · {h.id} · {h.status}</summary>
        <p>{clock(h.at)} IST · {strategies[h.strategy]}</p>
        <Comparison p={h}/>
        {h.original && <p>{h.original.length} original points · {h.coordinates?.length||0} proposed points</p>}
      </details>)}
      {!!history.length && <button onClick={clearOptimizationHistory}>Clear history</button>}
    </section>
  </>
}
