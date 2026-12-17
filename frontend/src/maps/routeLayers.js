import { useSim } from '../store/simulationStore'

const colors = {
  'In transit': '#00e5ff', Delivered: '#22c55e', 'At risk': '#f59e0b',
  Breakdown:'#ef4444', 'Closure ahead':'#fb923c', Blocked: '#ef4444', Alternative: '#94a3b8',
}

function lines({ vehicles, selectedVehicle },optimization) {
  return { type: 'FeatureCollection', features: vehicles.map(v => ({
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: v.route.coordinates },
    properties: { color: optimization?'#00e5ff':v.status==='In transit' && v.affected ? '#fbbf24' : colors[v.status], opacity: !selectedVehicle || selectedVehicle === v.id ? 1 : 0.23 },
  })).sort((a,b) => a.properties.opacity - b.properties.opacity) }
}

export const routeLayers = ['casing', 'paths', 'arrows']

export function addRoutes(map,optimization) {
  map.addSource('trips', { type: 'geojson', data: lines(useSim.getState(),optimization) })
  for (const id of ['casing', 'paths']) {
    map.addLayer({ id, type: 'line', source: 'trips',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': id === 'paths' ? ['get','color'] : '#06101f',
        'line-width': id === 'paths' ? 3 : 6, 'line-opacity': ['get','opacity'] },
    })
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 24
  const ctx = canvas.getContext('2d')
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 4
  ctx.moveTo(6, 2)
  ctx.lineTo(17, 12)
  ctx.lineTo(6, 22)
  ctx.stroke()
  map.addImage('arrow', ctx.getImageData(0, 0, 24, 24), { pixelRatio: 2 })
  map.addLayer({ id: 'arrows', type: 'symbol', source: 'trips',
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 92, 'icon-image': 'arrow',
      'icon-rotation-alignment': 'map', 'icon-keep-upright': false },
    paint: { 'icon-opacity': ['get', 'opacity'] },
  })
  return useSim.subscribe((s, prev) => {
    if (s.routes!==prev.routes || s.selectedVehicle !== prev.selectedVehicle || s.vehicles.some((v,i) => v.affected !== prev.vehicles[i].affected || v.status !== prev.vehicles[i].status))
      map.getSource('trips').setData(lines(s,optimization))
  })
}
