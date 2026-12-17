import { network } from './roadGraph.js'
import { plan } from './routeOptimization.js'

// The network is cached in this worker. Only clone shift inputs and results.
self.onmessage = ({data:{request,ids,snapshot}})=>{
  const state={...snapshot,roadNetwork:network}
  const results=ids.map(id=>plan(state,id))
  self.postMessage({request,results})
}
