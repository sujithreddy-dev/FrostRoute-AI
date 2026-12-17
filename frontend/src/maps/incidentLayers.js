import { Marker } from 'maplibre-gl'
import { nearestEdge, routeSegments } from '../utils/closureEngine'
import { useSim } from '../store/simulationStore'

export function bindIncidents(map) {
  const source = 'incident-paths'
  map.addSource(source,{type:'geojson',data:{type:'FeatureCollection',features:[]}})
  map.addLayer({id:'pickable',source:'trips',type:'line',layout:{visibility:'none'},
    paint:{'line-width':13,'line-color':'#22d3ee','line-opacity':0.42}})
  map.addLayer({id:source,source,type:'line',layout:{'line-cap':'round'},
    paint:{'line-dasharray':[2,1],'line-width':9,'line-color':['get','color']}})
  const pins = []
  const clear = () => { for(const m of pins.splice(0)) m.remove() }
  function marker(coords,icon,label,action) {
    const el = document.createElement('button')
    el.className='incident-pin'
    el.textContent=icon
    el.title=label
    el.setAttribute('aria-label',label)
    el.onclick=e=>{e.stopPropagation();action()}
    pins.push(new Marker({element:el,anchor:'bottom',offset:[0,-4]}).setLngLat(coords).addTo(map))
  }
  function refresh(s,prev={}) {
    if (s.picking!==prev.picking) map.setLayoutProperty('pickable','visibility',s.picking?'visible':'none')
    if (s.activeDisruptions===prev.activeDisruptions && s.preview===prev.preview) return
    clear()
    const features=[]
    for (const e of s.activeDisruptions) {
      if(e.kind==='closure') {
        features.push({type:'Feature',geometry:{type:'LineString',coordinates:e.coordinates},properties:{color:'#ef4444'}})
        marker(e.coordinates[0],'⛔',e.reason,()=>map.flyTo({center:e.coordinates[0],zoom:17,duration:800}))
      }
      if(e.kind==='breakdown') {
        const v=s.vehicles.find(v=>v.id===e.vehicleId)
        marker(v.coordinates,'⚠',e.reason,()=>s.select(v.id))
      }
    }
    if (s.preview) features.push({type:'Feature',geometry:{type:'LineString',coordinates:s.preview.coordinates},properties:{color:'#fde047'}})
    map.getSource(source).setData({type:'FeatureCollection',features})
  }
  const click = e=>{
    const s = useSim.getState()
    if(!s.picking) return
    const edge = nearestEdge(map,e.point,routeSegments(s.vehicles))
    if(!edge) return
    s.previewRoad(edge)
    const [a,b] = edge.coordinates
    const center = [(a[0]+b[0])/2,(a[1]+b[1])/2]
    const meters = Math.hypot((a[0]-b[0])*95300,(a[1]-b[1])*111200)
    const zoom = Math.min(19,Math.max(15,Math.log2(7800000/Math.max(1,meters))))
    map.flyTo({center,zoom,pitch:0,duration:850})
    map.once('moveend',()=>{
      if (useSim.getState().preview===edge) map.jumpTo({center,pitch:0})
    })
  }
  refresh(useSim.getState())
  const unsubscribe = useSim.subscribe(refresh)
  map.on('click',click)
  return ()=>{unsubscribe();clear();map.off('click',click)}
}
