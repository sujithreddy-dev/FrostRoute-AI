import { CloudSnow, Sun } from 'lucide-react'
import { useSim } from '../../store/simulationStore'

const presets = ['Clear','Light Snow','Moderate Snow','Heavy Snow','Blizzard']

export default function WeatherWidget() {
  const w = useSim(s => s.weather)
  const quality = useSim(s => s.quality)
  const {setQuality,setIntensity,fog} = useSim.getState()
  const Icon = w.intensity ? CloudSnow : Sun
  return <details className="weather glass">
    <summary><strong><Icon/>{w.temperature}°C · {w.sky} ▾</strong>
      <small>Simulated · {w.visibility} visibility</small></summary>
    <small>{w.location} · Roads: {w.roads}</small>
    <select aria-label="Simulated weather" value={w.sky} onChange={e => e.target.value==='Dense Fog'?fog():setIntensity(presets.indexOf(e.target.value)*25)}>
      <option>Dense Fog</option>{presets.map(s => <option key={s}>{s}</option>)}
    </select>
    <label>Intensity {w.intensity}%<input type="range" min="0" max="100" value={w.intensity} onChange={e => setIntensity(+e.target.value)}/></label>
    <label>Graphics<select value={quality} onChange={e => setQuality(e.target.value)}>
      {['Low','Medium','High'].map(q => <option key={q}>{q}</option>)}
    </select></label>
  </details>
}
