import { Marker, Popup } from 'maplibre-gl'
import { places } from '../data/fleet'
import { elapsed, useSim } from '../store/simulationStore'
import { modelZoom } from './Vehicle3DLayer'
import { sample } from '../utils/operations'
import { angleDelta } from '../utils/journey'

function button(label, className, html) {
  const el = document.createElement('button')
  el.className = className
  el.setAttribute('aria-label', label)
  el.innerHTML = html
  return el
}

export function markers(map) {
  const { vehicles, warehouses } = useSim.getState()
  const stops = [...places, ...warehouses].map((place, i) => {
    const depot = i >= places.length
    const el = button(place.name, depot ? 'depot' : 'place', depot
      ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 21V8L12 3l10 5v13H2Zm5 0V11h10v10M7 15h10M7 18h10"/></svg>'
      : '<span>' + place.name + '</span>')
    return new Marker({ element: el, anchor: depot ? 'bottom' : 'center' })
      .setLngLat(place.coordinates)
      .setPopup(new Popup({ offset: 16 }).setText(place.name + (depot ? ' · Simulated warehouse' : ' · Demo delivery area')))
      .addTo(map)
  })
  const pins = vehicles.map(v => {
    const el = button('Select ' + v.id, 'vehicle-pin', `<svg viewBox="0 0 32 32" width="30" height="30">
      <path fill="currentColor" d="M16 0l5 5H11z"/>
      <rect x="8" y="6" width="16" height="24" rx="4" fill="currentColor"/>
      <path fill="#082136" d="M10 10h12l-1 5H11zM10 26h4v2h-4zm8 0h4v2h-4z"/>
      <rect x="10" y="17" width="12" height="8" rx="1" fill="${v.type.endsWith('Truck') ? '#7dd3fc' : '#dffaff'}"/>
    </svg><span>${v.id}</span>`)
    el.onclick = () => useSim.getState().select(v.id)
    return new Marker({ element: el }).setLngLat(v.coordinates).addTo(map)
  })
  const frames = { positions:[], dt:0 }
  let frame, last = performance.now(), lost = false
  const offsets = [[0,0],[0,-54],[-52,18],[52,16],[-50,-40],[52,-40],[0,72],[-100,0],[100,0]]
  function render(now) {
    if (document.hidden || lost) return
    const s = useSim.getState()
    const time = elapsed(s,now)
    const dt = frames.dt = Math.min(0.1, (now-last)/1000)
    last = now
    const occupied = []
    const close = map.getZoom() >= modelZoom
    const order = s.vehicles.map((_,i) => i).sort((a,b) =>
      Number(s.vehicles[b].id === s.selectedVehicle) - Number(s.vehicles[a].id === s.selectedVehicle))
    for (const i of order) {
      const v = s.vehicles[i]
      const p = sample(v,time-s.simulationTime)
      const prev = frames.positions[i]
      p.travelled = ((v.travelledKm||0)+v.route.length-p.distance)*1000
      const angle = prev && prev.progress <= p.progress ? prev.heading : p.bearing
      p.heading = prev && !s.isPlaying && prev.progress === p.progress ? angle : angle + angleDelta(angle,p.bearing)*(1-Math.exp(-dt*9))
      frames.positions[i] = p
      const selected = s.selectedVehicle === v.id
      if (selected && s.followMode && !map.isEasing()) {
        const bearing = map.getBearing()
        const turn = angleDelta(bearing,p.heading)
        const center = map.getCenter()
        const offset = Math.hypot(center.lng-p.coordinates[0],center.lat-p.coordinates[1])
        const elevation = map.queryTerrainElevation(p.coordinates) ?? 0
        const mismatch = Math.abs(map.getCenterElevation()-elevation)>0.12
        if (offset>1e-8 || mismatch || Math.abs(turn)>0.1) {
          map.jumpTo({ center:p.coordinates, elevation, bearing:bearing+turn*(1-Math.exp(-dt*4)) })
        }
      }
      const pin = pins[i]
      const el = pin.getElement()
      const point = map.project(p.coordinates)
      const free = ([dx,dy]) => occupied.every(other =>
        Math.abs(point.x+dx-other.x)>49 || Math.abs(point.y+dy-other.y)>53)
      const [x,y] = close ? [0,0] : offsets.find(free) || [0,0]
      el.lastChild.hidden = s.followMode || (close && !free([0,0]))
      occupied.push({x:point.x+x,y:point.y+y})
      el.style.marginLeft = x+'px'
      el.style.marginTop = y+'px'
      if (!prev || prev.progress !== p.progress) pin.setLngLat(p.coordinates)
      el.classList.toggle('model-hit',close)
      el.classList.toggle('selected',selected)
      el.classList.toggle('done',!v.remaining)
      el.firstChild.style.transform = 'rotate('+(p.heading-map.getBearing())+'deg)'
    }
    places.forEach((place,i) => {
      const point = map.project(place.coordinates)
      const overlap = occupied.some(o => Math.abs(point.x-o.x)<72 && Math.abs(point.y-20-o.y)<44)
      stops[i].getElement().firstChild.hidden = overlap || s.followMode
      if (!overlap) occupied.push({x:point.x,y:point.y-20})
    })
    if (s.weather.intensity || (close && s.isPlaying)) map.triggerRepaint()
    frame = requestAnimationFrame(render)
  }
  const restart = () => { cancelAnimationFrame(frame); render(performance.now()) }
  const loss = () => { lost = true; cancelAnimationFrame(frame) }
  const restore = () => { lost = false; restart() }
  document.addEventListener('visibilitychange',restart)
  map.on('webglcontextlost',loss)
  map.on('webglcontextrestored',restore)
  restart()
  return {
    frames,
    showDepots: show => stops.slice(places.length).forEach(m => { m.getElement().hidden = !show }),
    destroy() {
      document.removeEventListener('visibilitychange',restart)
      map.off('webglcontextlost',loss)
      map.off('webglcontextrestored',restore)
      cancelAnimationFrame(frame)
      for (const marker of [...stops,...pins]) marker.remove()
    },
  }
}
