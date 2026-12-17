import roads from './roads.json' with { type: 'json' }

// OSRM driving routes from OpenStreetMap contributors (ODbL), ordered by vehicle ID.
export const warehouses = ['Shimla Central Depot', 'Sanjauli Distribution Hub'].map(
  (name, i) => ({ name, coordinates: roads[i][0] }),
)

export const routes = roads.map(coordinates => {
  const distances = [0]
  for (let i = 1; i < coordinates.length; i++) {
    const [x, y] = coordinates[i - 1]
    const [lon, lat] = coordinates[i]
    distances.push(distances[i - 1] + Math.hypot((lon - x) * 95.3, (lat - y) * 111.2))
  }
  return { coordinates, distances, length: distances.at(-1) }
})

export const fleet = [
  ['Kufri', 'Asha Rana', 20, 35, 0],
  ['Dhalli', 'Ravi Sood', 15, 30, 1],
  ['Sanjauli', 'Neha Verma', 25, 40, 0],
  ['Kasumpti', 'Kabir Sen', 20, 32, 1],
  ['Boileauganj', 'Isha Thakur', 20, 38, 0],
].map(([destination, driver, assigned, speed, depot], i) => ({
  id: 'FR-0' + (i + 1), destination, driver, assigned, speed,
  type: depot ? 'Delivery Truck' : 'Delivery Van', capacity: depot ? 40 : 25,
  warehouse: warehouses[depot], route: routes[i], eta: routes[i].length * 3600 / speed,
  risk: 0,
}))

export const places = [
  ...fleet.map(v => ({ name: v.destination, coordinates: v.route.coordinates.at(-1) })),
  { name: 'Shimla', coordinates: [77.1666, 31.108] },
  { name: 'Chotta Shimla', coordinates: [77.185, 31.089] },
]

export const parcels = fleet.flatMap(v => Array.from({ length: v.assigned }, (_, i) => ({
  id: v.id + '-' + String(i + 1).padStart(3, '0'),
  vehicleId: v.id, destination: v.destination, status: 'In transit',
})))
