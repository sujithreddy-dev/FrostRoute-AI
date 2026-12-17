import { fleet } from '../data/fleet.js'

// Group identical OSRM edges in either direction, including repeated traversals.
export const segments = new Map()
for (const vehicle of fleet) {
  const { coordinates, distances } = vehicle.route
  for (let i = 1; i < coordinates.length; i++) {
    const pair = coordinates.slice(i-1,i+1)
    const key = pair.map(p => p.join(',')).sort().join('|')
    if (distances[i] === distances[i-1]) continue
    if (!segments.has(key)) segments.set(key, {
      segmentId:key, coordinates:pair, near:vehicle.destination, passes:[],
    })
    segments.get(key).passes.push({
      id:vehicle.id, start:distances[i-1], end:distances[i], index:i-1,
    })
  }
}

export function impact(segment,vehicles) {
  const affected = []
  for (const v of vehicles) {
    const km = v.route.length - v.distance
    const pass = segment.passes.find(p => p.id === v.id && p.end > km+1e-9)
    if (pass && v.remaining) affected.push({id:v.id, count:v.remaining, stop:Math.max(km,pass.start-0.008)})
  }
  return affected
}

export function nearestEdge(map,point) {
  let best = 19, found
  for (const edge of segments.values()) {
    // Ignore sub-vehicle-length snapping stubs at OSRM waypoints.
    if (edge.passes[0].end-edge.passes[0].start < 0.004) continue
    const [a,b] = edge.coordinates.map(c => map.project(c))
    const dx = b.x-a.x, dy = b.y-a.y
    const t = Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy || 1)))
    const distance = Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy)
    if (distance < best) { best = distance; found = edge }
  }
  return found
}

export function dhalliEdge() {
  const v = fleet.find(item => item.destination === 'Dhalli')
  return [...segments.values()].find(edge => edge.passes.some(p =>
    p.id === v.id && p.start >= v.route.length*0.8 && p.end-p.start > 0.012))
}
