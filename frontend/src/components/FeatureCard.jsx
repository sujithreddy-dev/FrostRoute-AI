import { motion } from 'framer-motion'

export default function FeatureCard({ icon: Icon, title, description, index }) {
  return (
    <motion.article initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }} transition={{ delay: index * 0.07 }}
      whileHover={{ y: -4, transition: { delay: 0 } }}
      className="rounded-2xl border border-white/10 bg-surface/60 p-6 transition-colors hover:border-primary/40">
      <Icon aria-hidden className="mb-8 text-primary" size={30} />
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-3 leading-relaxed text-slate-300">{description}</p>
    </motion.article>
  )
}
