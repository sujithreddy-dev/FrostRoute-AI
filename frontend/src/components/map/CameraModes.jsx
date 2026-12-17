import { useEffect, useState } from 'react'
import { Map, Building2, Truck, Maximize2, Minimize2 } from 'lucide-react'
import { useSim } from '../../store/simulationStore'
import { clock, nextTurn } from '../../utils/journey'

const modes = [['overview','Overview',Map],['city','3D City',Building2],['follow','Follow Truck',Truck]]

export function CameraModes({map,mode,choose}) {
  const [expanded,setExpanded] = useState(false)
  const panel = map.getContainer().closest('.sim-layout') || map.getContainer().parentElement
  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === panel)
    const escape = e => { if (e.key === 'Escape') setExpanded(false) }
    document.addEventListener('fullscreenchange',sync)
    document.addEventListener('keydown',escape)
    return () => {
      document.removeEventListener('fullscreenchange',sync)
      document.removeEventListener('keydown',escape)
      panel.classList.remove('immersive')
    }
  },[panel])
  useEffect(() => {
    panel.classList.toggle('immersive',expanded)
    map.resize()
  },[expanded,map,panel])
  async function expand() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (expanded) setExpanded(false)
    else {
      try { await panel.requestFullscreen() }
      catch { setExpanded(true) }
    }
  }
  return <>
    <div className="modes glass">
      {modes.map(([key,label,Icon]) => <button key={key} aria-pressed={mode===key} onClick={() => choose(key)}><Icon/>{label}</button>)}
    </div>
    <button className="expand glass" onClick={expand}>{expanded ? <><Minimize2/>Exit fullscreen</> : <><Maximize2/>Expand Map</>}</button>
    {expanded && <div className="mini-brand"><img src="/mark.svg" width="32" alt=""/>FrostRoute AI</div>}
  </>
}

export function FollowHUD() {
  const v = useSim(s => s.vehicles.find(v => v.id===s.selectedVehicle))
  const playing = useSim(s => s.isPlaying)
  const { track, follow, vehicles } = useSim.getState()
  if (!v) return null
  return <>
    <div className="directions glass"><b>{v.id} → {v.destination}</b><small>{nextTurn(v)}</small></div>
    <div className="delivery glass">{v.remaining} packages · {playing || !v.remaining ? v.status : 'Paused'}<small>{Math.round(v.progress*100)}% complete</small></div>
    <div className="gauge glass">
      <div><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="35" pathLength="100"/>
        <circle cx="40" cy="40" r="35" pathLength="100" strokeDasharray={v.speed*1.55 + ' 100'}/></svg>
        <b>{v.speed}</b>km/h</div>
      ETA {clock(v.eta)}<small>{v.distance.toFixed(2)} km left</small>
    </div>
    <div className="switcher glass">
      <select aria-label="Switch vehicle" value={v.id} onChange={e => track(e.target.value)}>
        {vehicles.map(item => <option key={item.id}>{item.id}</option>)}
      </select>
      <button onClick={() => follow(false)}>Exit Follow Mode</button>
    </div>
  </>
}
