import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { pageTransition } from '../animations/page'

export default function Placeholder({ route }) {
  const home = route.path === '/'
  return (
    <motion.section {...pageTransition}>
      <h1 className="text-4xl font-bold tracking-tight lg:text-6xl">
        {home ? 'FrostRoute AI' : route.label}
      </h1>
      <p className="mt-4 text-lg text-slate-300">
        {home ? 'Winter delivery optimization' : 'This feature is in development.'}
      </p>
      {home && (
        <Link to="/dashboard" className="mt-7 inline-block rounded-lg bg-primary px-5 py-3 font-semibold text-background hover:bg-secondary">
          Open dashboard
        </Link>
      )}
    </motion.section>
  )
}
