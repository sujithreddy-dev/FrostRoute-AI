import { useSim } from '../../store/simulationStore'
import { clock } from '../../utils/journey'
import { level } from '../../utils/riskEngine'

const minutes = seconds => Math.max(0,Math.ceil(seconds/60))+' min'
const arrival = value => value===null?'Blocked':clock(value)
const metrics = {total:'Total',delivered:'Delivered',loaded:'Loaded',transit:'In transit',queued:'Queued',risk:'At risk',critical:'Critical',
  incidents:'Incidents',delay:'Avg delay',forecast:'On time'}

function Comparison({before,now,reset}) {
  const base = before || now
  return <section>
    <h3>Before → Now</h3>
    <p>On time · {base.forecast}% → {now.forecast}%</p>
    <p>Avg speed · {base.averageSpeed.toFixed(1)} → {now.averageSpeed.toFixed(1)} km/h</p>
    <p>Last ETA · {arrival(base.finish)} → {arrival(now.finish)}</p>
    <p>Added delay · {now.finish===null || base.finish===null?'Awaiting recovery':minutes(now.finish-base.finish)}</p>
    <p>{now.affected} affected packages</p>
    <button onClick={reset}>Reset Comparison</button>
  </section>
}

export default function RiskDashboard() {
  const s = useSim()
  const stats = s.deliveryStatistics
  const affected = s.vehicles.filter(v=>v.affected)
  return <div className="analysis">
    <h2>Delivery risk</h2>
    <p>Simulated heuristic score · 0–100</p>
    <details><summary>How scoring works</summary>
      <p>Weather severity and remaining travel time raise exposure. Less than five minutes of buffer adds points. A missed deadline scores at least 50. A closure or breakdown scores 100. Queued gifts start at 75. Scores are not probabilities.</p>
      <p><span className="Low">Low 0–24</span> · <span className="Moderate">Moderate 25–49</span> · <span className="High">High 50–74</span> · <span className="Critical">Critical 75–100</span></p>
    </details>
    <div className="risk-grid">{Object.entries(metrics).map(([key,label])=>
      <div key={key}>{label}<strong className={key}>{key==='delay'?stats.delay===null?'—':stats.delay.toFixed(1)+'m':stats[key]+(key==='forecast'?'%':'')}</strong></div>)}</div>
    <small>Delay averages pending packages with reachable ETAs.</small>
    <section>
      <h3>Incident feed</h3>
      {s.activityLogs[0] && <p>{clock(s.activityLogs[0].time)} · {s.activityLogs[0].text}</p>}
      {!s.history.length && <p>No incidents this shift.</p>}
      <div className="incident-list">{s.history.map(e=><article key={e.id}>
        <b className={e.active?e.severity:'Low'}>{e.active?e.severity:'Resolved '+clock(e.end)}</b> · {clock(e.start)}
        <p>{e.reason}</p><small>{e.vehicleIds.join(', ') || 'Depot'} · {e.count} packages</small>
        {!e.active && <button onClick={()=>s.remove(e.id)}>Remove incident</button>}
      </article>)}</div>
    </section>
    <section><h3>Affected vehicles <b>{affected.length}</b></h3>
      {!affected.length && <p>No vehicles affected.</p>}
      {affected.map(v=><button className="risk-vehicle" key={v.id} onClick={()=>s.select(v.id)}>
        <strong>{v.id} · {v.destination} <span className={level(v.risk)}>{level(v.risk)} {v.risk}</span></strong>
        <span>{v.status} · {v.remaining} packages</span>
        <span>{v.baseSpeed} → {v.effectiveSpeed} km/h</span>
        <span>{clock(v.originalEta)} → {arrival(v.eta)}</span>
        <span>Delay · {v.eta===null?'Awaiting recovery':minutes(v.eta-v.originalEta)}</span>
        <small>{v.reason}</small>
      </button>)}
    </section>
    <details><summary>Critical packages ({stats.critical})</summary>
      <div className="incident-list">{s.packages.filter(p=>p.risk>=75).map(p=><article key={p.id}>
        <b>{p.id} · {p.priority}</b><p>{p.destination} · {p.vehicleId || p.warehouseId}</p>
        <p>Due {clock(p.deadline)} · {arrival(p.estimated)}</p><small>{p.explanation}</small>
      </article>)}</div>
    </details>
    <Comparison before={s.baseline} now={stats} reset={s.resetComparison}/>
  </div>
}
