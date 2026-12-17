import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { motion } from 'framer-motion'
import Brand from './Brand'

const links = [['Home', '/'], ['Live Fleet', '/fleet-management'], ['Simulator', '/simulator'], ['AI Insights', '/ai-insights']]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const Toggle = open ? X : Menu
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-white/10 bg-background/55 backdrop-blur-lg"
      onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
      <div className="wrap flex h-18 items-center justify-between lg:h-21">
        <Brand />
        <nav id="primary" aria-label="Main" className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col bg-background p-5 lg:static lg:flex lg:flex-row lg:gap-9 lg:bg-transparent lg:p-0`}>
          {links.map(([label, path]) => (
            <NavLink key={path} to={path} onClick={() => setOpen(false)}
              className="relative py-3 text-sm font-semibold transition-colors hover:text-primary aria-[current]:text-primary">
              {({ isActive }) => <>{label}{isActive && <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />}</>}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-xs font-semibold sm:gap-5 sm:text-sm">
          <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d39988] motion-safe:animate-pulse"/>Demo<span className="-ml-1 hidden min-[410px]:inline">Mode</span></span>
          <span className="grid size-9 place-items-center rounded-full border border-primary/40 bg-sky-950 text-primary">ZK</span>
          <button className="lg:hidden" aria-expanded={open} aria-controls="primary" aria-label="Toggle navigation" onClick={() => setOpen(!open)}><Toggle /></button>
        </div>
      </div>
    </header>
  )
}

