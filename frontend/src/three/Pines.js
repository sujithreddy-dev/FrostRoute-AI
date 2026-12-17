import * as T from 'three'
import { MercatorCoordinate } from 'maplibre-gl'

// Sparse deterministic stands, constrained to mapped woodland. Keep the
// instances in geographic space so camera movement never carries trees along.
export function pines() {
  const geometry = new T.ConeGeometry(1,1,7)
  geometry.rotateX(Math.PI/2)
  const stand = new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),600)
  stand.frustumCulled = false
  stand.count = 0
  const tree = new T.Object3D()
  const foliage = new T.Color(0x144451)
  const frost = new T.Color(0xe4f7ff)
  let lastCell = ''
  let nextCheck = 0
  let sites = []
  function sample(map,centerX,centerY) {
    const result = []
    for (let i=-6; i<=6; i++) for (let j=-6; j<=6; j++) {
      const a = centerX+i, b = centerY+j
      const coords = [(a+0.34*Math.sin(23*a+b))*16/95300,(b+0.34*Math.cos(43*b+a))*16/111200]
      const {x,y} = map.project(coords)
      if (x<0 || y<0 || x>map.getCanvas().clientWidth || y>map.getCanvas().clientHeight) continue
      const hits = map.queryRenderedFeatures([[x-5,y-5],[x+5,y+5]],{
        layers:['land','streets','buildings','water'],
      })
      if (!hits.length || hits.some(f => f.layer.id!=='land' || f.properties.class!=='wood')) continue
      result.push({ coords, height:6+2*Math.sin(a*b) })
    }
    return result
  }
  return { stand, update(map,origin,unit,state) {
    stand.visible = state.quality !== 'Low' && map.getZoom() >= 16
    if (!stand.visible) return
    const center = map.getCenter()
    const x = Math.round(center.lng*95300/16)
    const y = Math.round(center.lat*111200/16)
    const key = [x,y,Math.round(map.getBearing()/30),Math.floor(map.getZoom())].join('/')
    if (performance.now()>nextCheck && !map.isEasing() && key!==lastCell && map.isSourceLoaded('planet')) {
      sites = sample(map,x,y)
      lastCell = key
      nextCheck = performance.now()+800
    }
    stand.count = 0
    for (const {coords,height} of sites) {
      const p = MercatorCoordinate.fromLngLat(coords,map.queryTerrainElevation(coords) ?? 0)
      for (let i=0;i<3;i++) {
        const width = (0.27-0.05*i)*height
        tree.scale.set(width,width,height*0.57)
        tree.position.set((p.x-origin.x)/unit,(origin.y-p.y)/unit,p.z/unit+height*(0.34+i*0.21))
        tree.updateMatrix()
        stand.setMatrixAt(stand.count,tree.matrix)
        stand.setColorAt(stand.count++,i===2 && state.weather.intensity>=25 ? frost : foliage)
      }
    }
    stand.instanceMatrix.needsUpdate = true
    if (stand.instanceColor) stand.instanceColor.needsUpdate = true
  } }
}
