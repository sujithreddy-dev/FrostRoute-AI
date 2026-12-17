import { motion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/manrope/index.css'
import Navbar from '../components/Navbar'
import Hero from '../components/Hero'
import Features from '../components/Features'
import HowItWorks from '../components/HowItWorks'
import CallToAction from '../components/CallToAction'
import Footer from '../components/Footer'
import { pageTransition } from '../animations/page'
import './landing.css'

export default function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div className="landing" {...pageTransition}>
        <Navbar />
        <main>
          <Hero />
          <Features />
          <HowItWorks />
          <CallToAction />
        </main>
        <Footer />
      </motion.div>
    </MotionConfig>
  )
}

