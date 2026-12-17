import { Snowflake } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import Navigation from '../components/Navigation'

export default function AppLayout() {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[16rem_1fr]">
      <aside className="border-white/10 bg-surface/80 p-4 max-md:border-b md:border-r">
        <div className="flex items-center gap-2 px-3 py-5 text-xl font-bold">
          <Snowflake aria-hidden className="text-primary" /> FrostRoute AI
        </div>
        <Navigation />
      </aside>
      <main className="self-center p-7 md:p-14">
        <p className="mb-5 text-xs font-semibold uppercase tracking-widest text-primary">
          ZeroKelvin · Amazon Winter Hacks 2026
        </p>
        <Outlet />
      </main>
    </div>
  )
}
