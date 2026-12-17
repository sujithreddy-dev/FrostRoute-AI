import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { useSim } from '../../store/simulationStore'
import { clock } from '../../utils/journey'

export default function VehicleDetails({ available }) {
  const v = useSim(s => s.vehicles.find(v => v.id === s.selectedVehicle))
  const parcel = useSim(s=>s.packages.find(p=>p.id===s.trackedPackage && p.vehicleId===s.selectedVehicle))
  const following = useSim(s => s.followMode)
  const { select, follow } = useSim.getState()
  if (!v) return null
  return <section className="details glass">
    <h2>{v.id} · {v.destination}<button aria-label="Close" onClick={() => select(null)}><X/></button></h2>
    {parcel && <p>{parcel.id} · {parcel.actual===null?'To '+parcel.destination:'Delivered '+clock(parcel.actual)+' IST'}</p>}
    <p>{v.driver} · {v.type}</p>
    <p>{v.warehouse.name} → {v.destination}</p>
    <dl>
      <dt>Speed</dt><dd>{v.speed} km/h</dd>
      <dt>Remaining</dt><dd>{v.distance.toFixed(2)} km</dd>
      <dt>Assigned / delivered</dt><dd>{v.assigned} / {v.assigned - v.remaining}</dd>
      <dt>Route progress</dt><dd>{(100 * v.progress).toFixed(1)}%</dd>
      <dt>Arrival</dt><dd>{v.broken?'Awaiting recovery':v.blocked?'Blocked':clock(v.eta)+' IST'}</dd>
      <dt>Demo risk score</dt><dd>{v.risk}/100</dd>
    </dl>
    <div className="ops-actions">
      <button className="pill primary" disabled={!available} onClick={() => follow(!following)}>{following ? 'Stop following' : 'Follow Vehicle'}</button>
      <Link className="pill" to={'/packages?vehicle=' + v.id}>View Packages</Link>
    </div>
  </section>
}
