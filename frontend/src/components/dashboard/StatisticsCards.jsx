import { motion } from 'framer-motion'
import { Package, Truck, PackageCheck, TriangleAlert, Timer } from 'lucide-react'
import { useSim } from '../../store/simulationStore'

const metrics = [
  ['total', 'Total Packages', Package, '#7dd3fc'],
  ['active', 'Active Vehicles', Truck, '#00e5ff'],
  ['delivered', 'Delivered', PackageCheck, '#22c55e'],
  ['risk', 'At Risk', TriangleAlert, '#f59e0b'],
  ['forecast', 'On-Time Forecast', Timer, '#a5b4fc'],
]

export default function StatisticsCards() {
  const stats = useSim(s => s.deliveryStatistics)
  return <section className="metrics">
    {metrics.map(([key, label, Icon, color]) =>
      <article key={key}><Icon style={{ color, background: color + '15' }}/>
        <div>{label}<motion.strong key={stats[key]} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
          {stats[key]}{key === 'forecast' && '%'}
        </motion.strong></div>
      </article>)}
  </section>
}
