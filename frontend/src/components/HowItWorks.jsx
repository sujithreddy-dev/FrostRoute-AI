import { Radar, TriangleAlert, Waypoints, PackageCheck } from 'lucide-react'

const steps = [
  [Radar, 'Monitor Deliveries'],
  [TriangleAlert, 'Detect Disruptions'],
  [Waypoints, 'Optimize Routes'],
  [PackageCheck, 'Deliver Smarter'],
]

export default function HowItWorks() {
  return (
    <section className="wrap pb-24 lg:pb-32">
      <h2>How it works</h2>
      <ol className="mt-14 grid md:grid-cols-4">
        {steps.map(([Icon, label], index) => (
          <li key={label} className="step relative flex items-center gap-5 max-md:pb-10 md:flex-col">
            <span className="relative grid size-16 place-items-center rounded-full border border-primary/30 bg-surface text-primary">
              <Icon aria-hidden size={26} />
            </span>
            <div className="font-bold md:text-center">
              <span className="mb-1 block text-sm tracking-widest text-sky-300">0{index + 1}</span>
              {label}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
