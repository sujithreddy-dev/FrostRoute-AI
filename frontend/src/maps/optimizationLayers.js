import maplibregl from 'maplibre-gl'
import { useSim } from '../store/simulationStore.js'
import { remaining } from '../algorithms/routeOptimization.js'

const collection = features=>({type:'FeatureCollection',features})
const feature = (type,coordinates,kind)=>({type:'Feature',properties:{kind},geometry:{type,coordinates}})
const line = (points,kind)=>feature('LineString',points,kind)
const dot = (point,kind)=>feature('Point',point,kind)

export function searchFeatures(p,graph,count) {
  const events=p.result.events
  const point=id=>id==='current'?p.origin:graph.points[id]
  const visited=new Set(),frontier=new Set([events[0]?.node])
  const roads=[],dots=[]
  for(const {node,candidates} of events.slice(0,count)){
    visited.add(node)
    frontier.delete(node)
    for(const {edge,relaxed} of candidates){
      if(relaxed) frontier.add(edge.to)
      if(relaxed || !visited.has(edge.to)) roads.push(line([point(node),point(edge.to)],'explored'))
    }
  }
  for(const id of frontier) if(point(id)) dots.push(dot(point(id),'frontier'))
  const stride=Math.max(1,Math.ceil(events.length/1200))
  for(let i=0;i<events.length;i+=stride){
    const id=events[i].node
    if(!frontier.has(id)) dots.push(dot(point(id),visited.has(id)?'visited':'unvisited'))
  }
  return collection([...roads.filter((_,i)=>i%stride===0),...dots])
}

export function comparisonLayers(map) {
  const add=id=>map.addSource(id,{type:'geojson',data:collection([])})
  add('search')
  add('comparison')
  const layer=(id,source,kind,color,width,extra={})=>map.addLayer({
    id,type:'line',source,filter:['==','kind',kind],
    paint:{'line-color':color,'line-width':width,...extra}
  },'incident-paths')
  layer('visited-roads','search','explored','#369bff',2)
  layer('past','comparison','past','#94a3b8',6)
  layer('dispatch','comparison','active','#00e5ff',3)
  layer('original','comparison','original','#ffb43c',6,{'line-dasharray':[2,1]})
  layer('halo','comparison','proposal','#4dff94',13,{'line-blur':8,'line-opacity':0.55})
  layer('alternative','comparison','proposal','#39ff95',4)
  for(const source of ['search','comparison']) map.addLayer({
    id:source+'-dots',source,type:'circle',filter:['==','$type','Point'],
    paint:{'circle-radius':['match',['get','kind'],'frontier',5,'start',7,'goal',7,2],
      'circle-color':['match',['get','kind'],'visited','#309aff','frontier','#ffe647','start','#00e5ff','goal','#53ff9b','#ffffff'],
      'circle-stroke-width':1,'circle-stroke-color':'#071529'}
  })
  let timer
  function render(s,prev={}) {
    const id=s.selectedOptimizationVehicle
    const v=s.vehicles.find(x=>x.id===id)
    if(!v) {
      if(prev.selectedOptimizationVehicle){
        clearInterval(timer)
        map.getSource('comparison').setData(collection([]))
        map.getSource('search').setData(collection([]))
      }
      return
    }
    const p=s.activeRouteComparison
    const replay=s.replay
    const changed=p!==prev.activeRouteComparison || id!==prev.selectedOptimizationVehicle || s.routes!==prev.routes
    const progress=!p && v.segment!==prev.vehicles?.find(item=>item.id===id)?.segment
    if(!changed && !progress && replay===prev.replay) return
    clearInterval(timer)
    const original=p?.original || remaining(v)
    const proposed=p?.result?.coordinates||[]
    if(changed || (replay && !prev.replay) || (!replay && prev.replay)){
      const bounds=new maplibregl.LngLatBounds()
      for(const point of [...original,...proposed]) bounds.extend(point)
      if(replay && p?.result) for(const event of p.result.events) {
        const point=s.roadNetwork.points[event.node]
        if(point) bounds.extend(point)
      }
      if(!s.followMode && !s.selectedVehicle) map.fitBounds(bounds,{pitch:0,bearing:0,maxZoom:17,
        padding:{top:118,bottom:128,left:42,right:62},duration:800})
    }
    const base=[dot(original[0],'start'),dot(original.at(-1),'goal')]
    if(v.segment || v.past?.length) base.push(line([...(v.past||[]),...v.route.coordinates.slice(0,v.segment+1),v.coordinates],'past'))
    if(!p && !v.blocked && v.remaining) base.push(line(original,'active'))
    if(p || v.blocked || (v.affected && !v.routeVersion)) base.push(line(original,'original'))
    map.getSource('search').setData(replay && p?.result ? searchFeatures(p,s.roadNetwork,replay.cursor):collection([]))
    const draw=count=>map.getSource('comparison')?.setData(collection(count>=2?[...base,line(proposed.slice(0,count),'proposal')]:base))
    if(replay && replay.cursor<p.result.events.length) draw(0)
    else if(proposed.length && changed && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      let count=1
      draw(0)
      timer=setInterval(()=>{
        count+=Math.ceil(proposed.length/20)
        draw(count)
        if(count>=proposed.length) clearInterval(timer)
      },35)
    } else draw(proposed.length)
  }
  render(useSim.getState())
  const unsubscribe=useSim.subscribe(render)
  return ()=>{unsubscribe();clearInterval(timer)}
}
