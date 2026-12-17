import { useSyncExternalStore } from 'react'
const mobile=window.matchMedia('(max-width:800px)')
function subscribe(fn){mobile.addEventListener('change',fn);return ()=>mobile.removeEventListener('change',fn)}
const isMobile=()=>mobile.matches
import { ArrowUpDown, ChevronRight, ChevronLeft } from 'lucide-react'
import { level } from '../../utils/riskEngine'
import { clock } from '../../utils/journey'
import { stamp, vehicleStatus, packageStatus, countdown, festive } from '../../utils/management'

export function Badge({children,tone=children}){
  return <span className="badge" data-tone={tone}>{children}</span>
}

const risk={label:'Risk',value:r=>r.risk,render:r=><Badge tone={level(r.risk)}>{level(r.risk)} · {r.risk}</Badge>}
const status=fn=>({label:'Status',value:fn,render:r=><Badge>{fn(r)}</Badge>})
const eta=key=>({label:'ETA',value:r=>r[key],csv:r=>r[key]===null?(r.vehicleId===null?'Awaiting dispatch':'Blocked'):stamp(r[key]),
  render:r=>r.vehicleId===null?'—':clock(r[key])})

export const vehicles=[
  {label:'Vehicle ID',value:v=>v.id},
  {label:'Type',value:v=>v.type},
  {label:'Driver',value:v=>v.driver},
  {label:'Location',value:v=>v.coordinates.slice().reverse().map(n=>n.toFixed(4)).join(', ')},
  {label:'Destination',value:v=>v.destination},
  {label:'Speed',value:v=>v.speed,render:v=>v.speed+' km/h'},
  {label:'Load',value:v=>v.remaining},
  {label:'Capacity',value:v=>v.capacity},
  {label:'Progress',value:v=>Math.round(v.progress*100),render:v=><span className="completion"><progress max="1" value={v.progress}/>{Math.round(v.progress*100)}%</span>},
  eta('eta'),risk,status(vehicleStatus),
]

export function parcels(warehouses,time){
  return [
    {label:'Tracking ID',value:p=>p.id},
    {label:'Category',value:p=>p.category,render:p=><span className={festive(p)?'gift':''}>{p.category}</span>},
    {label:'Priority',value:p=>p.priority,render:p=><Badge>{p.priority}</Badge>},
    {label:'Warehouse',value:p=>warehouses.find(w=>w.id===p.warehouseId).name},
    {label:'Destination',value:p=>p.destination},
    {label:'Vehicle',value:p=>p.vehicleId||'Unassigned'},
    {label:'Deadline',value:p=>p.deadline,csv:p=>stamp(p.deadline),render:p=><>{clock(p.deadline)}
      <small className={p.actual===null&&p.deadline-time<600?'due':''}>{countdown(p,time)}</small></>},
    eta('estimated'),
    {label:'Delay',value:p=>p.delay,render:p=>p.delay===null?'—':Math.ceil(p.delay)+' min'},
    risk,status(packageStatus),
  ]
}

export default function Records({columns,rows,sort,setSort,grid,open,page,paginate,size,setSize,clear}){
  const compact=useSyncExternalStore(subscribe,isMobile)
  const pages=Math.max(1,Math.ceil(rows.length/size))
  const current=Math.min(page,pages)
  const start=(current-1)*size
  const toggle=i=>setSort({i,desc:sort.i===i&&!sort.desc})
  if(!rows.length) return <div className="empty">No results for these filters. <button onClick={clear}>Clear Filters</button></div>
  return <>
    <div className={'record-scroll '+(grid||compact?'cards':'')}>
      <table><thead><tr>
        {columns.map(({label},i)=><th key={label} aria-sort={sort.i===i?sort.desc?'descending':'ascending':'none'}>
          <button onClick={()=>toggle(i)}>{label}{sort.i===i?(sort.desc?' ↓':' ↑'):<ArrowUpDown size={12}/>}</button>
        </th>)}
        <th>Actions</th>
      </tr></thead>
      <tbody>{rows.slice(start,start+size).map(r=><tr key={r.id} onClick={()=>open(r.id)}>
        {columns.map(c=><td key={c.label} data-label={c.label}>{(c.render||c.value)(r)}</td>)}
        <td><button className="details-link" aria-label={'Details '+r.id}>Details <ChevronRight/></button></td>
      </tr>)}</tbody></table>
    </div>
    <footer>
      <span>{start+1}–{Math.min(start+size,rows.length)} of {rows.length} results</span>
      <label>Rows <select aria-label="Rows per page" value={size} onChange={e=>setSize(+e.target.value)}>
        {[5,10,25,50,100].map(n=><option key={n}>{n}</option>)}
      </select></label>
      <button aria-label="Previous page" disabled={current===1} onClick={()=>paginate(current-1)}><ChevronLeft/></button>
      {current} / {pages}
      <button aria-label="Next page" disabled={current===pages} onClick={()=>paginate(current+1)}><ChevronRight/></button>
    </footer>
  </>
}
