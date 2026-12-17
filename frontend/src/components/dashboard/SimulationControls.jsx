import { useEffect } from 'react'
import { Play, Pause, RotateCcw } from 'lucide-react'
import { useSim } from '../../store/simulationStore'
import { Clock } from './DashboardNavbar'

export default function SimulationControls() {
  const playing = useSim(s => s.isPlaying)
  const speed = useSim(s => s.simulationSpeed)
  const done = useSim(s => !s.deliveryStatistics.active)
  const progress = useSim(s => s.vehicles.reduce((sum,v)=>sum+v.progress,0)/s.vehicles.length)
  useEffect(() => {
    const update = () => useSim.getState().tick()
    update()
    const id = setInterval(update,250)
    return () => clearInterval(id)
  },[])
  const { pause, play, reset, changeSpeed } = useSim.getState()
  return <section className="timeline glass" aria-label="Simulation controls">
    <button aria-label={playing ? 'Pause' : 'Play'} disabled={done} onClick={playing ? pause : play}>
      {playing ? <Pause/> : <Play/>}
    </button>
    <button aria-label="Reset" onClick={()=>{if(confirm('Reset all simulation progress?'))reset()}}><RotateCcw/></button>
    {[1,2,5,10].map(x => <button key={x} onClick={() => changeSpeed(x)} aria-pressed={speed === x}>{x}×</button>)}
    <Clock/><progress value={progress} max={1} aria-label="Average route progress"/>
  </section>
}
