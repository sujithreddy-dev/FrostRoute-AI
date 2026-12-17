import {check,bytes} from './validation.js'

// Append-only package IDs keep page keys stable. Other collections have fixed keys.
export function encode(state){
  const {vehicles,packages,warehouses,activeDisruptions,deliveryStatistics,
    optimizationHistory,allocationHistory,...meta}=state
  const rows=new Map()
  const put=(key,value)=>rows.set('S#'+key,JSON.stringify(value))
  put('META',meta)
  put('ANALYTICS',deliveryStatistics)
  put('WAREHOUSES',warehouses)
  put('INCIDENTS',activeDisruptions)
  put('OPTIMIZATION',optimizationHistory)
  put('ALLOCATION',allocationHistory)
  vehicles.forEach(v=>put('VEHICLE#'+v.id,v))
  for(let i=0;i<packages.length;i+=20)put('PACKAGES#'+String(i).padStart(4,'0'),packages.slice(i,i+20))
  return rows
}

export function decode(rows){
  const values=Object.fromEntries(rows.map(r=>[r.sk.slice(2),JSON.parse(r.payload)]))
  const group=prefix=>Object.keys(values).filter(k=>k.startsWith(prefix)).sort().map(k=>values[k])
  return {...values.META,vehicles:group('VEHICLE#'),packages:group('PACKAGES#').flat(),
    warehouses:values.WAREHOUSES,activeDisruptions:values.INCIDENTS,deliveryStatistics:values.ANALYTICS,
    allocationHistory:values.ALLOCATION,optimizationHistory:values.OPTIMIZATION}
}

export function writes(pk,previous,state,receipt){
  const {version,expiresAt}=state
  const old=previous?encode(previous):new Map()
  const items=[{pk,sk:'R#'+receipt.key,expiresAt,payload:JSON.stringify(receipt)}]
  for(const [sk,payload] of encode(state)){
    if(old.get(sk)!==payload)items.push({pk,sk,version,expiresAt,payload})
  }
  check(items.length<=100&&items.every(item=>bytes(item)<380000)&&bytes(items)<3500000,
    'Checkpoint exceeds transaction budget',413)
  return items
}

export class MemoryRepository {
  rows=new Map()
  async receipt(pk,key){
    const row=this.rows.get(pk+'#R#'+key)
    return row&&JSON.parse(row.payload)
  }
  async load(pk){
    const rows=[...this.rows.values()].filter(r=>r.pk===pk&&r.sk.startsWith('S#'))
    return rows.length?decode(rows):null
  }
  async commit(pk,previous,state,receipt){
    const current=this.rows.get(pk+'#S#META')
    check(current?.version===previous?.version&&!this.rows.has(pk+'#R#'+receipt.key),'Concurrent update',409)
    const items=writes(pk,previous,state,receipt)
    for(const item of items)this.rows.set(pk+'#'+item.sk,item)
  }
}
