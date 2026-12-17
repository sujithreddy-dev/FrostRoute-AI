import {useState} from 'react'
import {FileDown,Download,Save} from 'lucide-react'
import {datasets,exportCSV} from '../../utils/analyticsExport'
import {stamp} from '../../utils/management'
import {capture,persist} from '../../../../shared/analytics/comparison'

export function Export({view}){
  const [kind,select]=useState('Fleet performance')
  const [busy,setBusy]=useState(false)
  const [error,fail]=useState('')
  async function pdf(){
    setBusy(true);fail('')
    try{
      const now=new Date()
      const {buildPDF,filename}=await import('../../utils/pdfReport')
      buildPDF(view,now).save(filename(now))
    }catch{fail('Report export failed. Please try again.')}
    finally{setBusy(false)}
  }
  const rows=datasets(view)
  return <>
    <select aria-label="CSV dataset" value={kind} onChange={e=>select(e.target.value)}>
      {Object.keys(rows).map(k=><option key={k}>{k}</option>)}
    </select>
    <button disabled={!rows[kind].length} title={rows[kind].length?'Download selected data':'No matching records'} onClick={()=>exportCSV(view,kind)}><Download/>Export CSV</button>
    <button className="an-primary" disabled={busy} onClick={pdf}><FileDown/>{busy?'Preparing PDF…':'Export PDF'}</button>
    {error&&<span role="alert">{error}</span>}
  </>
}

const suggestions=['Normal Operations','Winter Disruption','After Optimization']
export function Comparison({s,id,rows,setRows,pair,setPair,changes,Table}){
  const [name,setName]=useState(suggestions[rows.length]||'')
  const [error,fail]=useState('')
  function update(next){
    try{persist(localStorage,next);fail('')}
    catch{fail('Storage unavailable. Changes are held in this tab only.')}
    setRows(next);setPair([])
  }
  function save(){
    if(!name.trim()||rows.some(r=>r.name===name.trim()))return fail('Use a unique snapshot name.')
    update([...rows,capture(s,name,id)])
    setName(suggestions[rows.length+1]||'')
  }
  function rename(r){
    const value=prompt('Rename snapshot',r.name)?.trim()
    if(!value||value===r.name)return
    if(value.length>50||rows.some(x=>x.name===value))return fail('Use a unique name up to 50 characters.')
    update(rows.map(x=>x===r?{...x,name:value}:x))
  }
  const [a,b]=pair
  return <section id="compare" className="an-panel">
    <h2>Scenario comparison <small>{rows.length} / 12 saved locally</small></h2>
    <div className="an-controls">
      <input aria-label="Snapshot name" list="scenario-names" maxLength={50} value={name} onChange={e=>setName(e.target.value)} placeholder="Name this snapshot"/>
      <datalist id="scenario-names">{suggestions.map(k=><option key={k}>{k}</option>)}</datalist>
      <button className="an-primary" disabled={rows.length>=12} onClick={save}><Save/>Save Current Snapshot</button>
      <button disabled={rows.length<2} onClick={()=>setPair([rows[0],rows.at(-1)])}>Compare Snapshots</button>
      <button disabled={!pair.length} onClick={()=>setPair([])}>Clear Comparison</button>
      <button disabled={!rows.length} onClick={()=>{if(confirm('Delete every saved snapshot?')){update([]);setName(suggestions[0])}}}>Clear Saved Snapshots</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    {rows.map(r=><div key={r.name} className="an-saved"><strong>{r.name}</strong>
      <span>{r.scope} · {stamp(r.time)} · {r.weather} · {r.values.total} packages</span>
      <button onClick={()=>rename(r)}>Rename Snapshot</button>
      <button onClick={()=>{if(confirm('Delete '+r.name+'?'))update(rows.filter(x=>x!==r))}}>Delete Snapshot</button>
    </div>)}
    {a&&b&&<>
      <div className="an-controls">{pair.map((r,i)=><select key={i} aria-label={i?'Comparison':'Baseline'} value={r.name}
        onChange={e=>setPair(pair.map((x,j)=>i===j?rows.find(y=>y.name===e.target.value):x))}>
        {rows.map(x=><option key={x.name} disabled={x===pair[1-i]}>{x.name}</option>)}</select>)}</div>
      {(a.time!==b.time||a.values.total!==b.values.total||a.scope!==b.scope)&&<p className="an-warn">Different simulation times, package totals or fleet scopes. Relative changes are descriptive only.</p>}
      <Table rows={changes} cols={{metric:'Measure',before:a.name,after:b.name,change:'Relative change'}}/>
    </>}
  </section>
}

export function Costs({values,inputs,update}){
  return <section className="an-panel">
    <h2>Cost &amp; environmental estimates</h2>
    <p>Optional demonstration assumptions. Enter positive values to calculate estimates. Time includes stops after departure.</p>
    <div className="an-controls">{Object.entries({price:'Fuel · INR/L',mileage:'Mileage · km/L',hourly:'Operation · INR/h',factor:'Emissions · kg CO₂/L'}).map(([k,label])=>
      <label key={k}>{label}<input type="number" placeholder="Not set" min="0.001" max="1000000" step="any" value={inputs[k]??''}
        onChange={e=>update({...inputs,[k]:e.target.value})}/></label>)}</div>
    <div className="an-values">{Object.entries(values).map(([k,v])=><div key={k}>{k}<b>{v}</b></div>)}</div>
    <small>Route differences reflect applied routes with comparable travel times. Negative values indicate shorter alternatives.</small>
  </section>
}
