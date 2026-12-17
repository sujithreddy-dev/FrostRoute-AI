import { Route, CloudSnow, Truck, BrainCircuit } from 'lucide-react'
import FeatureCard from './FeatureCard'

const features = [
  [Route, 'Intelligent Rerouting', 'Discover alternative routes when roads become inaccessible.'],
  [CloudSnow, 'Winter Simulation', 'Simulate snowfall, fog and road closures.'],
  [Truck, 'Live Fleet Tracking', 'Monitor simulated delivery vehicles across mountain terrain.'],
  [BrainCircuit, 'AI-Powered Insights', 'Understand delivery risks and routing decisions.'],
]

export default function Features() {
  return (
    <section id="features" className="wrap py-24 lg:py-32">
      <h2>Built for unpredictable winters.</h2>
      <div className="mt-12 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {features.map(([icon, title, description], index) => (
          <FeatureCard key={title} {...{ icon, title, description, index }} />
        ))}
      </div>
    </section>
  )
}
