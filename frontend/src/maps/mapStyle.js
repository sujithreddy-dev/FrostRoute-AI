const layer = (id, sourceLayer, type, paint) => ({
  id, type, source: 'planet', 'source-layer': sourceLayer, paint,
})

export const style = {
  version: 8,
  sky: { 'sky-color': '#3e719f', 'horizon-color': '#bad5ec', 'fog-color': '#a5c2de',
    'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.65 },
  light: { anchor: 'map', color: '#c3e4ff', intensity: 0.46, position: [1.4, 220, 40] },
  sources: {
    planet: {
      type: 'vector', url: 'https://tiles.openfreemap.org/planet',
      attribution: '<a href="https://openfreemap.org/">OpenFreeMap</a> © <a href="https://openmaptiles.org/">OpenMapTiles</a> © <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers: [
    { id: 'night', type: 'background', paint: { 'background-color': '#172942' } },
    layer('land', 'landcover', 'fill', { 'fill-color': '#264759' }),
    layer('town', 'landuse', 'fill', { 'fill-color': '#324e69' }),
    layer('water', 'water', 'fill', { 'fill-color': '#095278' }),
    layer('shoulder', 'transportation', 'line', {
      'line-color': '#293e55',
      'line-width': ['interpolate',['linear'],['zoom'],10,1,14,4,18,20,21,120],
    }),
    layer('streets', 'transportation', 'line', {
      'line-color': ['match', ['get', 'class'], ['primary','trunk','secondary'], '#94b4cf', '#657f9b'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 3, 18, 16, 21, 108],
    }),
    { ...layer('buildings', 'building', 'fill-extrusion', {
      'fill-extrusion-color': ['interpolate',['linear'],['coalesce',['get','render_height'],5],0,'#809bb4',12,'#527392',40,'#3d5673'], 'fill-extrusion-opacity': 0.94,
      'fill-extrusion-height': ['coalesce', ['get','render_height'], 5],
    }), minzoom: 13.5 },
    { ...layer('roof', 'building', 'fill-extrusion', {
      'fill-extrusion-color': '#d7ecff', 'fill-extrusion-opacity': 0.65,
      'fill-extrusion-base': ['coalesce',['get','render_height'],5],
      'fill-extrusion-height': ['+',0.22,['coalesce',['get','render_height'],5]],
    }), minzoom: 15 },
  ],
}

export function terrain(map) {
  const dem = {
    type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 13,
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain © Mapzen</a>',
  }
  map.addSource('elevation', dem)
  map.addSource('shadows', { ...dem, maxzoom: 12 })
  map.addLayer({ id: 'relief', type: 'hillshade', source: 'shadows',
    paint: { 'hillshade-shadow-color': '#030914', 'hillshade-highlight-color': '#82adcd',
      'hillshade-exaggeration': 0.42 } }, 'shoulder')
  map.setTerrain({ source: 'elevation', exaggeration: 0.55 })
}
