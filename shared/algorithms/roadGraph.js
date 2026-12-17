import data from '../data/roadNetwork.json' with { type: 'json' }

export function distance(a,b) {
  const rad = Math.PI/180
  const h = Math.sin((b[1]-a[1])*rad/2)**2 +
    Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((b[0]-a[0])*rad/2)**2
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)))
}

export const segmentKey = (a,b) => [String(a),String(b)].sort().join('|')
export const roadKey = (a,b) => a<b ? a+':'+b : b+':'+a
const speed = {motorway:65,trunk:50,primary:45,secondary:40,tertiary:35,residential:26,service:16,living_street:12}

export function buildGraph({points,ways,paths}) {
  const adj = new Map(), geometry = new Map(), edges = new Map()
  for(const key of Object.keys(points)) adj.set(Number(key),[])
  for(const [way,kind,direction,trucks,max,ids] of ways) {
    for(let i=1;i<ids.length;i++) {
      const a=ids[i-1], b=ids[i], km=distance(points[a],points[b])
      if(!km) continue
      const key=roadKey(a,b)
      geometry.set(segmentKey(points[a],points[b]),key)
      for(const [from,to,dir] of [[a,b,1],[b,a,-1]]) {
        if(direction && direction!==dir) continue
        const id=way+'/'+from+'>'+to
        const edge={id,from,to,key,way,kind,km,trucks,base:Math.min(max||80,speed[kind]||30)}
        if(!edges.has(id)) {
          adj.get(from).push(edge)
          edges.set(id,edge)
        }
      }
    }
  }
  return {points,paths,adj,edges,geometry}
}

export const network = buildGraph(data)
export const strategies = {
  winter:'Winter-Aware',fastest:'Fastest Route',shortest:'Shortest Route',
}
export const assumptions = {snow:80,hazard:100,traffic:35,risk:55}

export function weight(edge,options) {
  const {vehicle,weather,closed,strategy,zones={},penalties=assumptions}=options
  if(closed.has(edge.key) || (!edge.trucks && vehicle.type.includes('Truck'))) return null
  const local=zones[edge.way] || {}
  const speed=Math.min(vehicle.baseSpeed,edge.base)*weather.factor*(local.speedFactor??1)
  if(!(speed>0)) return null
  const seconds=edge.km*3600/speed
  let penalty=0
  for(const key of Object.keys(assumptions))
    penalty+=Math.max(0,local[key]||0)*Math.max(0,penalties[key]||0)*edge.km
  const cost=strategy==='shortest'?edge.km:seconds+(strategy==='winter'?penalty:0)
  return {cost,seconds,speed,km:edge.km,penalty}
}
