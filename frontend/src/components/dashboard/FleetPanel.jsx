import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Truck, Search, X, ArrowUpRight } from 'lucide-react'
import { useSim } from '../../store/simulationStore'
import { clock } from '../../utils/journey'

function VehicleCard({ v, selected, close }) {
  return <button className="vehicle-card" aria-pressed={selected}
    onClick={() => { useSim.getState().select(v.id); close() }}>
    <span><Truck/>{v.id}<em data-status={v.status}>{v.status}</em></span>
    <span>{v.destination} · {v.remaining}/{v.assigned} pkgs <small>{v.speed} km/h</small></span>
    <span><progress value={v.progress} max="1"/> <small>{v.unloaded?'Empty ·':v.remaining ? 'ETA' : 'Arrived'} {v.eta===null?'Blocked':clock(v.eta).slice(0,5)}</small></span>
  </button>
}

export default function FleetPanel({ open, close }) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const vehicles = useSim(s => s.vehicles)
  const selected = useSim(s => s.selectedVehicle)
  const matches = vehicles.filter(v => (filter === 'All' || filter === v.status) &&
    [v.id,v.driver,v.destination].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  return <>
    {open && <button className="scrim" aria-label="Dismiss fleet" onClick={close}/>}
    <aside className={'fleet ' + (open ? 'expanded' : '')}>
      <h2>Active Fleet ({vehicles.filter(v => v.remaining).length})
        <button aria-label="Close fleet" className="drawer-toggle" onClick={close}><X/></button>
      </h2>
      <div className="filters">
        <label><Search/><input aria-label="Search fleet" placeholder="Search fleet" value={search} onChange={e => setSearch(e.target.value)}/></label>
        <select aria-label="Status" value={filter} onChange={e => setFilter(e.target.value)}>
          {['All','At depot','In transit','Delivered','At risk','Blocked','Closure ahead','Breakdown'].map(f => <option key={f}>{f}</option>)}
        </select>
      </div>
      <div className="fleet-list">
        {matches.map(v => <VehicleCard key={v.id} v={v} selected={v.id === selected} close={close}/>)}
        {!matches.length && <p>No matching vehicles</p>}
      </div>
      <Link className="pill primary" to="/simulator">Open Winter Simulator<ArrowUpRight/></Link>
    </aside>
  </>
}
