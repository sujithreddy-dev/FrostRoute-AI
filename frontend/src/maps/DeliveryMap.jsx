import { comparisonLayers } from './optimizationLayers'
import { useEffect, useRef, useState } from 'react'
import { Map as MapLibre, NavigationControl, LngLatBounds } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Scan, Route, Warehouse, LocateFixed } from 'lucide-react'
import VehicleDetails from '../components/dashboard/VehicleDetails'
import WeatherWidget from '../components/dashboard/WeatherWidget'
import { useSim } from '../store/simulationStore'
import { routes } from '../data/fleet'
import { style, terrain } from './mapStyle'
import { vehicleLayer } from './Vehicle3DLayer'
import { CameraModes, FollowHUD } from '../components/map/CameraModes'
import './winter.css'
import { bindIncidents } from './incidentLayers'
import { markers } from './vehicleMarkers'
import { addRoutes, routeLayers } from './routeLayers'

const bounds = new LngLatBounds()
for (const route of routes) for (const point of route.coordinates) bounds.extend(point)

function overview(map, duration = 800) {
  map.setPadding({ top:0, bottom:0, left:0, right:0 })
  const padding = { top:96, bottom:104, left:45, right:66 }
  map.easeTo({ ...map.cameraForBounds(bounds, { bearing: -20, padding }), pitch: 0, duration })
}

export default function DeliveryMap({optimization=false}) {
  const container = useRef(null)
  const [api, setApi] = useState(null)
  const [error, setError] = useState('')
  const [flat, setFlat] = useState(false)
  const [paths, setPaths] = useState(true)
  const [depots, setDepots] = useState(true)
  const queuedDepot=useSim(s=>{
    const p=s.trackedPackage && s.packages.find(row=>row.id===s.trackedPackage)
    return p && !p.vehicleId ? s.warehouses.find(w=>w.id===p.warehouseId) : null
  })
  const selected = useSim(s => s.selectedVehicle)
  const resetCount = useSim(s => s.resetCount)
  const following = useSim(s => s.followMode)
  const { follow, select } = useSim.getState()

  const quality = useSim(s => s.quality)
  const picking = useSim(s=>s.picking)
  const fog = useSim(s=>s.weather.fog)
  const intensity = useSim(s => s.weather.intensity)
  const [mode, setMode] = useState('city')
  const city = (map, duration = 1000) => {
    const state=useSim.getState()
    const v = state.vehicles.find(v=>optimization && v.id===state.selectedOptimizationVehicle) || state.vehicles[0]
    map.flyTo({ center:v.coordinates, pitch:60, zoom:16.35, bearing:-20, duration,
      padding:{ top:0,bottom:0,left:0,right:0 } })
  }
  function choose(next) {
    if (next === 'follow') {
      useSim.getState().track(selected || (optimization && useSim.getState().selectedOptimizationVehicle) || 'FR-01')
      return
    }
    select(null)
    setMode(next)
    if (next === 'overview') {
      setPaths(true)
      setDepots(true)
      overview(api.map)
    } else city(api.map)
  }

  useEffect(() => {
    let map, pins, unsubscribe, disposed = false
    try {
      map = new MapLibre({
        container: container.current, center: [77.1734,31.1048],
        maxPitch:85, pixelRatio:Math.min(devicePixelRatio,1.5), zoom: 16.35, pitch: 60, bearing: -20, style,
      })
    } catch {
      setError('WebGL unavailable. Use a WebGL-enabled browser for the map. Fleet controls remain available.')
      return
    }
    const resize = new ResizeObserver(() => map.resize())
    resize.observe(container.current)
    map.addControl(new NavigationControl({ visualizePitch: true }))
    map.on('webglcontextlost', () => setError('Graphics interrupted · waiting for recovery'))
    map.on('webglcontextrestored', () => {
      setError('')
      if (pins && map.getLayer('winter-fleet')) {
        map.removeLayer('winter-fleet')
        map.addLayer(vehicleLayer(pins.frames))
      }
    })
    map.on('dragstart', () => {
      if (useSim.getState().followMode) select(null)
    })
    map.on('pitchend', () => {
      setFlat(map.getPitch() < 1)
      setMode(map.getPitch() < 1 ? 'overview' : 'city')
    })
    map.on('error', e => {
      if (disposed) return
      if (['elevation','shadows'].includes(e.sourceId) || e.error?.message?.includes('terrarium')) {
        if (map.getTerrain()) map.setTerrain(null)
        if (map.getLayer('relief')) map.removeLayer('relief')
        if (map.getSource('shadows')) map.removeSource('shadows')
        if (map.getSource('elevation')) map.removeSource('elevation')
        setError('Elevation unavailable · showing base map')
      } else setError('Some map tiles unavailable · check your connection')
    })
    map.on('style.load', () => {
      if (disposed) return
      if (map.getLayer('winter-fleet')) return
      unsubscribe?.()
      pins?.destroy()
      city(map,0)
      const removeRoutes = addRoutes(map,optimization)
      const removeIncidents = bindIncidents(map)
      const removeComparison=optimization?comparisonLayers(map):null
      unsubscribe = () => { removeComparison?.();removeRoutes();removeIncidents() }
      pins = markers(map)
      map.addLayer(vehicleLayer(pins.frames))
      setApi({ map, pins })
      try { terrain(map) } catch { setError('Elevation unavailable') }
    })
    return () => {
      disposed = true
      resize.disconnect()
      unsubscribe?.()
      pins?.destroy()
      map.remove()
    }
  }, [select])

  useEffect(() => {
    if (!api) return
    for (const layer of routeLayers) api.map.setLayoutProperty(layer, 'visibility', paths ? 'visible' : 'none')
    api.pins.showDepots(depots)
  }, [api, paths, depots])

  useEffect(() => {
    if (!api) return
    if (queuedDepot) {
      api.pins.showDepots(true)
      setDepots(true)
      api.map.flyTo({center:queuedDepot.coordinates,zoom:17,pitch:42,duration:900})
      return
    }
    if (!selected) {
      if (!api.map.isEasing()) api.map.setPadding({ top:0, bottom:0, left:0, right:0 })
      return
    }
    setMode('city')
    const v = useSim.getState().vehicles.find(v => v.id === selected)
    if (following) {
      api.map.flyTo({ center:v.coordinates, bearing:v.bearing, pitch:63, zoom:19.95, duration:1200,
        padding:{top:Math.round(api.map.getContainer().clientHeight*0.21),bottom:0,left:0,right:0} })
      return
    }
    const width = api.map.getContainer().clientWidth
    api.map.setPadding({ top:0, bottom: width < 620 ? 230 : 0, left: width >= 620 ? 180 : 0 })
    api.map.flyTo({ center: v.coordinates, zoom: 18.35, pitch:58, duration: 1050 })
  }, [api, selected, resetCount, following, queuedDepot])

  useEffect(() => {
    if (!api) return
    const {map} = api
    const ratio = Math.min(devicePixelRatio,{Low:1,Medium:1.5,High:2}[quality])
    if (ratio !== map.getPixelRatio()) map.setPixelRatio(ratio)
    const tint = (dark,light) => ['interpolate',['linear'],intensity,0,dark,100,light]
    map.setPaintProperty('land','fill-color',tint('#264759','#bfd6e5'))
    map.setPaintProperty('town','fill-color',tint('#324e69','#99afc8'))
    map.setPaintProperty('night','background-color',tint('#172942','#bacde3'))
    if (map.getLayer('relief')) map.setPaintProperty('relief','hillshade-exaggeration',0.42+intensity*0.003)
    map.setPaintProperty('roof','fill-extrusion-opacity',0.55 + intensity * 0.004)
    map.triggerRepaint()
  },[api,quality,intensity])

  useEffect(() => {
    if (api && resetCount) {
      const network = useSim.getState().activeDisruptions.some(e=>e.kind==='closure')
      setMode(network?'overview':'city')
      if(optimization) return
      if (network) overview(api.map)
      else city(api.map)
    }
  },[resetCount])

  useEffect(()=>{
    if (picking && api) choose('overview')
  },[picking,api])
  return <>
    <div className={picking?'geo picking':'geo'} ref={container}/>
    <div className="mist" style={{opacity:fog ? 0.96 : intensity/115}}/>
    {api && <CameraModes map={api.map} mode={following ? 'follow' : mode} choose={choose}/>}
    <WeatherWidget/>
    {following && <FollowHUD/>}
    {(!api || error) && <div className="notice" role="status">{error || 'Loading Shimla…'}</div>}
    {api && <div className="tools glass">
      <button aria-label="Toggle pitch" onClick={() => api.map.easeTo({ pitch: flat ? 60 : 0 })}>{flat ? '3D' : '2D'}</button>
      <button aria-label="Reset camera" onClick={() => { choose('overview') }}><Scan/></button>
      <button aria-label="Show routes" aria-pressed={paths} onClick={() => setPaths(!paths)}><Route/></button>
      <button aria-label="Show warehouses" aria-pressed={depots} onClick={() => setDepots(!depots)}><Warehouse/></button>
      <button aria-label="Track selection" disabled={!selected} aria-pressed={following} onClick={() => follow(!following)}><LocateFixed/></button>
    </div>}
    {queuedDepot && <section className="details glass">
      <h2>{useSim.getState().trackedPackage} · Awaiting dispatch</h2>
      <p>{queuedDepot.name}</p>
      <button className="pill" onClick={()=>select(null)}>Close</button>
    </section>}
    {!following && <VehicleDetails available={!!api}/>}
  </>
}
