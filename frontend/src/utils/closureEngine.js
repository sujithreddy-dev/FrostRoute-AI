import { network, segmentKey } from '../algorithms/roadGraph.js'
import { fleet } from '../data/fleet.js'

// Group identical OSRM edges in either direction, including repeated traversals.
export function routeSegments(vehicles) {
const segments = new Map()
for (const vehicle of vehicles) {
  const { coordinates, distances } = vehicle.route
  for (let i = 1; i < coordinates.length; i++) {
    const pair = coordinates.slice(i-1,i+1)
    const key = vehicle.route.keys?.[i-1] || network.geometry.get(segmentKey(...pair)) || segmentKey(...pair)
    if (distances[i] === distances[i-1]) continue
    if (!segments.has(key)) segments.set(key, {
      roadKey:key,segmentId:segmentKey(...pair), coordinates:pair, near:vehicle.destination, passes:[],
    })
    segments.get(key).passes.push({
      id:vehicle.id, start:distances[i-1], end:distances[i], index:i-1,
    })
  }
}

return segments
}
export const segments=routeSegments(fleet)
export function impact(segment,vehicles) {
  const affected = []
  for (const v of vehicles) {
    const km = v.route.length - v.distance
    const pass = segment.passes.find(p => p.id === v.id && p.end > km+1e-9)
    if (pass && (v.remaining||v.unloaded)) affected.push({id:v.id, count:v.remaining, stop:Math.max(km,pass.start-0.008)})
  }
  return affected
}

export function nearestEdge(map,point,edges=segments) {
  let best = 19, found
  for (const edge of edges.values()) {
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
