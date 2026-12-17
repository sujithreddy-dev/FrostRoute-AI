export function position({ route, eta }, seconds) {
  // Integrate a trapezoidal velocity profile without changing the planned ETA.
  const t = Math.max(0, Math.min(seconds, eta))
  const ramp = Math.min(3, eta / 4)
  const edge = Math.min(t, eta - t)
  const speed = route.length * 3600 / (eta - ramp) * Math.min(1, edge / ramp)
  const start = edge * edge / (2 * ramp * (eta - ramp))
  const progress = edge >= ramp ? (t - ramp / 2) / (eta - ramp) : t < ramp ? start : 1 - start
  const km = route.length * progress
  const { coordinates, distances } = route
  let low = 0
  let high = distances.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (distances[middle] < km) low = middle
    else high = middle
  }
  const [x, y] = coordinates[low]
  const dx = coordinates[high][0] - x
  const dy = coordinates[high][1] - y
  const fraction = (km - distances[low]) / (distances[high] - distances[low] || 1)
  return {
    coordinates: [x + dx * fraction, y + dy * fraction],
    bearing: Math.atan2(dx * 0.856, dy) * 180 / Math.PI,
    speed: Math.round(speed), segment: low, distance: route.length - km, progress,
  }
}

// Fixed demo shift begins at 09:00 IST.
export function clock(seconds) {
  if (!Number.isFinite(seconds)) return 'Blocked'
  return new Date((32400 + seconds) * 1000).toISOString().slice(11, 19)
}

export const angleDelta = (a,b) => ((b - a + 540) % 360) - 180

export function nextTurn(v) {
  const { coordinates, distances, length } = v.route
  for (let i = v.segment + 1; i < coordinates.length - 1; i++) {
    const meters = Math.round((distances[i] - length + v.distance) * 1000)
    if (meters > 800) break
    const heading = j => Math.atan2((coordinates[j+1][0] - coordinates[j][0]) * 0.856,
      coordinates[j+1][1] - coordinates[j][1]) * 180 / Math.PI
    const turn = angleDelta(heading(i-1), heading(i))
    if (Math.abs(turn) >= 28) return (turn > 0 ? 'Right' : 'Left') + ' bend in ' + meters + ' m'
  }
}
