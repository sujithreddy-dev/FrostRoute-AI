import { ArrowUpRight } from 'lucide-react'
import Brand from './Brand'

export default function Footer() {
  return (
    <footer className="wrap flex flex-col items-center justify-between gap-6 py-10 text-sm lg:flex-row">
      <Brand />
      <p className="text-center text-slate-300">Built by Team ZeroKelvin · Amazon Winter Hacks 2026</p>
      <a className="flex items-center gap-1 hover:text-primary" href="https://github.com/sujithreddy-dev/FrostRoute-AI">
        GitHub <ArrowUpRight size={16}/>
      </a>
    </footer>
  )
}
