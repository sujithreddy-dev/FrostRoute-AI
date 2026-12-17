import { Link } from 'react-router-dom'
import { useSim } from '../../store/simulationStore'

export default function OptimizeNotice() {
  const id=useSim(s=>s.vehicles.find(v=>v.blocked)?.id || s.vehicles.find(v=>v.affected)?.id)
  if(!id) return null
  return <div className="dispatch-alert">
    <span>Delivery disruption detected · Check alternative routes</span>
    <Link to="/optimization" onClick={()=>useSim.getState().selectOptimization(id)}>Optimize Now →</Link>
  </div>
}
