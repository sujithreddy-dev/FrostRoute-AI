import { motion } from 'framer-motion'
import { MapPin, ChevronDown } from 'lucide-react'
import Snowfall from '../animations/Snowfall'
import Action from './Action'

const rise = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55 } },
}

export default function Hero() {
  return (
    <section className="hero relative isolate flex items-center overflow-hidden">
      <img src="/images/shimla.webp" alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover object-[78%_center]" />
      <Snowfall />
      <motion.div className="wrap hero-copy" initial="hidden" animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.11 } } }}>
        <motion.h1 className="font-extrabold" variants={{ visible: { transition: { staggerChildren: 0.09 } } }}>
          <motion.span variants={rise}>Keep gifts </motion.span>
          <motion.span variants={rise}>moving through </motion.span>
          <motion.span variants={rise} className="text-primary">winter.</motion.span>
        </motion.h1>
        <motion.p variants={rise} className="mt-6 max-w-[48ch] text-base leading-relaxed font-medium text-slate-200 lg:text-lg 2xl:text-xl">
          Intelligent delivery routing that adapts to snowfall, road closures and festive demand across the Himalayas.
        </motion.p>
        <motion.div variants={rise} className="mt-8 flex flex-wrap gap-4">
          <Action>Launch Simulator</Action>
          <Action dashboard>View Dashboard</Action>
        </motion.div>
      </motion.div>
      <a href="#features" aria-label="Explore features" className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 rounded-full border border-white/30 p-2 hover:text-primary md:block"><ChevronDown size={18} /></a>
      <p className="absolute right-[6%] bottom-7 flex items-center gap-2 text-xs font-semibold drop-shadow-lg sm:text-sm">
        <MapPin size={17} className="text-primary"/>Shimla, Himachal Pradesh, India
      </p>
    </section>
  )
}
