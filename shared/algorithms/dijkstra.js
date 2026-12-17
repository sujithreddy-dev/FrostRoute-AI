class MinHeap {
  items=[]
  push(item) {
    const a=this.items
    let i=a.length
    while(i>0){
      const parent=(i-1)>>1
      if(a[parent].cost<=item.cost) break
      a[i]=a[parent]
      i=parent
    }
    a[i]=item
  }
  pop(){
    const a=this.items, first=a[0], last=a.pop()
    if(a.length){
      let i=0
      while(2*i+1<a.length){
        let child=2*i+1
        if(child+1<a.length && a[child+1].cost<a[child].cost) child++
        if(a[child].cost>=last.cost) break
        a[i]=a[child]
        i=child
      }
      a[i]=last
    }
    return first
  }
}

export function dijkstra(graph,start,goal,evaluate,record=true) {
  const now=()=>globalThis.performance?.now()??Date.now()
  const begin=now(),queue=new MinHeap(),events=[]
  const best=new Map([[start,0]]),previous=new Map()
  let explored=0,evaluated=0,found=false
  queue.push({node:start,cost:0})
  while(queue.items.length){
    const {node,cost}=queue.pop()
    if(cost!==best.get(node)) continue
    explored++
    const candidates=[]
    if(record) events.push({node,candidates,cost})
    if(node===goal){found=true;break}
    for(const edge of graph.adj.get(node)||[]){
      evaluated++
      const step=evaluate(edge)
      if(!step) continue
      if(!Number.isFinite(step.cost)||step.cost<0) throw Error('Expected a finite non-negative road weight')
      const next=cost+step.cost
      const relaxed=next<(best.get(edge.to)??Infinity)
      if(record) candidates.push({edge,relaxed})
      if(!relaxed) continue
      best.set(edge.to,next)
      previous.set(edge.to,{node,edge,step})
      queue.push({node:edge.to,cost:next})
    }
  }
  const nodes=[],edges=[]
  let km=0,seconds=0
  if(found){
    let current=goal
    nodes.push(current)
    while(current!==start){
      const {node,edge,step}=previous.get(current)
      edges.push({...edge,...step})
      seconds+=step.seconds
      km+=step.km
      current=node
      nodes.push(node)
    }
    nodes.reverse()
    edges.reverse()
  }
  return {found,nodes,edges,edgeIds:edges.map(e=>e.id),coordinates:nodes.map(n=>graph.points[n]),
    km,seconds,cost:found?best.get(goal):null,explored,evaluated,events,ms:now()-begin}
}
