import { NavLink } from 'react-router-dom'
import { routes } from '../data/routes'

export default function Navigation() {
  return (
    <nav aria-label="Main" className="grid grid-cols-2 gap-1 md:grid-cols-1">
      {routes.map(({ path, label, icon: Icon }) => (
        <NavLink key={path} to={path} end className={({ isActive }) =>
          `flex items-center gap-2 rounded-lg px-3 py-3 text-sm transition-colors ${isActive
            ? 'bg-primary/10 text-primary'
            : 'text-slate-300 hover:bg-white/5 hover:text-text'}`
        }>
          <Icon aria-hidden size={17} className="shrink-0" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
