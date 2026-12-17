import { useEffect } from 'react'
import { useSim } from '../../store/simulationStore'

export default function AlgorithmVisualizer() {
  const replay=useSim(s=>s.replay)
  const result=useSim(s=>s.algorithmMetrics)
  const set=useSim(s=>s.setReplay)
  const total=result?.events.length||0
  useEffect(()=>{
    if(!replay?.playing) return
    const timer=setInterval(()=>{
      const current=useSim.getState().replay
      if(!current?.playing) return
      const cursor=Math.min(total,current.cursor+Math.ceil(total*current.speed/90))
      set({...current,cursor,playing:cursor<total})
    },120)
    return ()=>clearInterval(timer)
  },[total,set,replay?.playing,replay?.speed])
  if(!total) return null
  if(!replay) return <button onClick={()=>set({cursor:0,playing:false,speed:1})}>Visualize Algorithm</button>
  return <section className="replay">
    <h3>Search replay · {replay.cursor} / {total}</h3>
    <p>Dijkstra settles the cheapest reachable node, then tests outgoing roads. Blue shows explored roads, yellow the frontier and white pending nodes. Green shows the final path.</p>
    <progress value={replay.cursor} max={total}/>
    <div className="quantities">
      <button onClick={()=>set({...replay,playing:!replay.playing,cursor:replay.cursor===total?0:replay.cursor})}>{replay.playing?'Pause algorithm':'Play algorithm'}</button>
      <button disabled={replay.cursor===total} onClick={()=>set({...replay,playing:false,cursor:replay.cursor+1})}>Step forward</button>
    </div>
    <select aria-label="Search animation speed" value={replay.speed} onChange={e=>set({...replay,speed:+e.target.value})}>
      {[0.5,1,2,5].map(n=><option key={n} value={n}>{n}× search speed</option>)}
    </select>
    <button onClick={()=>set({...replay,playing:false,cursor:0})}>Reset visualization</button>
    <button onClick={()=>set(null)}>Close replay</button>
  </section>
}
