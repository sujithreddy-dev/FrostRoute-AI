import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Bell, Menu, X } from 'lucide-react'
import Brand from '../Brand'
import { useSim } from '../../store/simulationStore'
import { clock } from '../../utils/journey'

const links = {
  dashboard: 'Dashboard', simulator: 'Simulator', fleet: 'Fleet',
  packages: 'Packages', optimization: 'Optimization',
  insights: 'AI Insights', analytics: 'Analytics',
}

export function Clock() {
  return <time>{useSim(s => clock(s.simulationTime))} IST</time>
}

function ActivityFeed() {
  const logs = useSim(s => s.activityLogs)
  return <section className="feed"><h2>Simulation activity</h2>
    {logs.slice(0,150).map(({ time, text }, i) => <p key={i}><time>{clock(time)}</time> {text}</p>)}
  </section>
}

export default function DashboardNavbar() {
  const [panel, setPanel] = useState('')
  const toggle = name => setPanel(panel === name ? '' : name)
  return (
    <header onKeyDown={e => { if (e.key === 'Escape') setPanel('') }}>
      <Brand />
      <nav className={panel === 'menu' ? 'expanded' : ''}>
        {Object.entries(links).map(([path, label]) =>
          <NavLink key={path} to={'/' + path} onClick={() => setPanel('')}>{label}</NavLink>)}
      </nav>
      <div className="ops-actions">
        <span className="demo"><i className="motion-safe:animate-pulse" />Demo Active</span>
        <Clock />
        <button aria-label="Simulation activity" aria-expanded={panel === 'logs'} onClick={() => toggle('logs')}><Bell/></button>
        {import.meta.env.VITE_APP_MODE==='cloud'
          ? <NavLink to="/cloud" className="avatar" aria-label="Cloud checkpoints">ZK</NavLink>
          : <b className="avatar">ZK</b>}
        <button className="nav-toggle" aria-label="Menu" onClick={() => toggle('menu')}>{panel === 'menu' ? <X/> : <Menu/>}</button>
      </div>
      {panel === 'logs' && <ActivityFeed />}
    </header>
  )
}
