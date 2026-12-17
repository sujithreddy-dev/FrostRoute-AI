import * as T from 'three'
import { MercatorCoordinate } from 'maplibre-gl'
import { vehicleFactory } from '../three/VehicleModelFactory'
import { pines } from '../three/Pines'
import { snowfall } from '../three/SnowParticleSystem'
import { useSim } from '../store/simulationStore'

export const modelZoom = 15.8

export function vehicleLayer(frames) {
  let map, renderer, models, snow
  const scene = new T.Scene()
  const forest = new T.Scene()
  const trees = pines()
  forest.add(trees.stand,new T.HemisphereLight(0xf1faff,0x7390ba,2.8))
  const camera = new T.Camera()
  const matrix = new T.Matrix4()
  const vector = new T.Vector3()
  const altitude = point => map.queryTerrainElevation(point) ?? 0
  return {
    id:'winter-fleet', type:'custom', renderingMode:'3d',
    onAdd(host,gl) {
      map = host
      renderer = new T.WebGLRenderer({ canvas:map.getCanvas(), context:gl })
      renderer.autoClear = false
      const factory = vehicleFactory()
      models = useSim.getState().vehicles.map((v,i) => factory(v.id,i))
      const sun = new T.DirectionalLight(0xfff1d8,2.25)
      sun.position.set(-5,-4,9)
      scene.add(sun,new T.HemisphereLight(0xe7f6ff,0x6891af,1.9),...models.map(m => m.root))
      snow = snowfall()
    },
    render(gl,args) {
      const state = useSim.getState()
      const zoom = map.getZoom()
      if (zoom < modelZoom && !state.weather.intensity) return
      renderer.resetState()
      renderer.setViewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
      if (zoom >= modelZoom) {
        // Subtract a nearby origin in double precision before uploading to WebGL.
        const origin = MercatorCoordinate.fromLngLat(map.getCenter())
        const unit = origin.meterInMercatorCoordinateUnits()
        matrix.makeTranslation(origin.x,origin.y,0).scale(vector.set(unit,-unit,unit))
        camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(matrix)
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        trees.update(map,origin,unit,state)
        if (trees.stand.visible && trees.stand.count) renderer.render(forest,camera)
        models.forEach(({root,update},i) => {
          const p = frames.positions[i]
          const [x,y] = p.coordinates
          const elevation = altitude(p.coordinates)
          const point = MercatorCoordinate.fromLngLat(p.coordinates,elevation)
          root.position.set((point.x-origin.x)/unit,(origin.y-point.y)/unit,point.z/unit+0.06)
          const angle = T.MathUtils.degToRad(p.heading)
          const ahead = [x+Math.sin(angle)*3/95300,y+Math.cos(angle)*3/111200]
          const slope = (altitude(ahead)-elevation)/3
          root.rotation.set(Math.atan(T.MathUtils.clamp(slope,-0.4,0.4)),0,-angle,'ZXY')
          root.scale.setScalar(T.MathUtils.clamp(2 ** (17.7-zoom),1,2.6))
          update(p,zoom >= 17.5)
        })
        // Keep the small models legible where coarse DEM ridges intersect a road.
        renderer.clearDepth()
        renderer.render(scene,camera)
      }
      snow.draw(renderer,map,state,frames.dt)
      renderer.resetState()
    },
    onRemove() {
      const resources = new Set()
      for (const group of [scene,forest,snow.scene]) group.traverse(obj => {
        if (obj.isInstancedMesh) resources.add(obj)
        if (obj.geometry) resources.add(obj.geometry)
        if (obj.material) resources.add(obj.material)
        if (obj.material?.map) resources.add(obj.material.map)
      })
      for (const item of resources) item.dispose()
      renderer.dispose()
    },
  }
}
