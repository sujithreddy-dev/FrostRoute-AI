import Action from './Action'

export default function CallToAction() {
  return (
    <section className="border-y border-white/10 bg-surface px-6 py-24 text-center">
      <h2>Ready to take on the storm?</h2>
      <p className="mt-5 mb-8 text-lg text-slate-300">Experience how intelligent routing keeps festive deliveries moving.</p>
      <Action>Launch Winter Simulator</Action>
    </section>
  )
}
