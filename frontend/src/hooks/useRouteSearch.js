import { useEffect, useRef, useState } from 'react'
import { useSim } from '../store/simulationStore'

export function useRouteSearch(){
  const worker=useRef(null)
  const sequence=useRef(0)
  const [busy,setBusy]=useState(false)
  const version=useSim(s=>s.routeVersion)
  const reset=useSim(s=>s.resetCount)

  useEffect(()=>()=>{
    sequence.current++
    worker.current?.terminate()
    worker.current=null
    setBusy(false)
  },[version,reset])

  function search(ids,done){
    const s=useSim.getState()
    s.select(null)
    const request=++sequence.current
    const snapshot={}
    for(const key of ['vehicles','packages','simulationTime','activeDisruptions','optimizationStrategy',
      'routeVersion','weather','zones','penalties']) snapshot[key]=s[key]
    const valid=()=>request===sequence.current && useSim.getState().routeVersion===version &&
      useSim.getState().resetCount===reset
    const fallback=()=>{
      if(!valid()) return
      worker.current?.terminate()
      worker.current=null
      if(ids.length===1) s.optimizeVehicle(ids[0])
      else s.optimizeAffectedVehicles()
      setBusy(false)
      done()
    }
    setBusy(true)
    try {
      worker.current ??= new Worker(new URL('../algorithms/routeWorker.js',import.meta.url),{type:'module'})
      worker.current.onmessage=({data})=>{
        if(!valid() || data.request!==request) return
        s.receiveProposals(data.results)
        setBusy(false)
        done()
      }
      worker.current.onerror=fallback
      worker.current.postMessage({request,ids,snapshot})
    } catch { fallback() }
  }
  return {search,busy}
}
