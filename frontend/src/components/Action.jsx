import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, LayoutDashboard } from 'lucide-react'

const MotionLink = motion.create(Link)

export default function Action({ children, dashboard = false }) {
  return (
    <MotionLink to={dashboard ? '/dashboard' : '/simulator'} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}
      className={`inline-flex items-center justify-center gap-3 rounded-xl border px-6 py-4 text-sm font-extrabold transition-colors lg:text-base ${dashboard
        ? 'border-white/35 bg-slate-900/60 backdrop-blur hover:bg-slate-800'
        : 'border-primary bg-primary text-background hover:bg-cyan-200'}`}>
      {dashboard && <LayoutDashboard size={18} />}{children}{!dashboard && <ArrowRight size={20} />}
    </MotionLink>
  )
}
