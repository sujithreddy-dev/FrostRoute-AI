export const levels = ['Low','Moderate','High','Critical']
export const level = score => levels[Math.min(3,Math.floor(score/25))]

// Synthetic scenario assumptions, not road safety guidance.
export function weatherAt(intensity=0,fog=false) {
  const factors = [1,0.85,0.65,0.45,0.2]
  const x = Math.max(0,Math.min(100,intensity))/25
  const i = Math.min(3,Math.floor(x))
  const factor = factors[i]+(factors[i+1]-factors[i])*(x-i)
  return {location:'Shimla',temperature:4,intensity:x*25,fog,
    factor:fog ? 0.55 : factor,
    sky:fog ? 'Dense Fog' : ['Clear','Light Snow','Moderate Snow','Heavy Snow','Blizzard'][Math.ceil(x)],
    visibility:fog ? 'Poor' : ['Good','Good','Fair','Reduced','Poor'][Math.ceil(x)],
    roads:fog ? 'Low visibility' : x ? 'Snowy' : 'Normal'}
}

export const categories=['Christmas Gift','Electronics','Clothing','Household Items','Books','Decorations','Toys']
export const priorities = ['Standard','Express','Christmas Gift','Urgent']
export function schedule(parcel,v,index,time=0,gift=false) {
  const rank = gift ? 2 : index%4
  const deadline = Math.ceil(time+v.originalEta+[900,480,300,150][rank])
  return {...parcel,warehouseId:v.warehouse.id,category:rank===2?'Christmas Gift':categories[1+(index%6)],created:time,
    assignedAt:parcel.vehicleId?time:null,dispatchedAt:null,priority:priorities[rank],deadline,actual:null,
    estimated:null,delay:null,slack:null,risk:0,explanation:''}
}

export function assess(parcel,v,weather,time) {
  if (parcel.actual !== null) return parcel
  if (v && !v.remaining) {
    return {...parcel,status:'Delivered',estimated:v.eta,actual:v.eta,risk:0,explanation:'Delivered',
      delay:Math.max(0,(v.eta-parcel.deadline)/60),slack:parcel.deadline-v.eta}
  }
  const reasons = []
  if (!v) reasons.push('Queued at warehouse. Awaiting assignment.')
  if (v?.broken) reasons.push('Vehicle unavailable due to breakdown.')
  if (v?.blocked) reasons.push('Road closure detected ahead.')
  if (!v || !Number.isFinite(v.eta) || !v.effectiveSpeed) {
    return {...parcel,risk:v || time >= parcel.deadline ? 100 : 75,estimated:null,delay:null,
      slack:null,explanation:reasons.join(' ') || 'Awaiting recovery.'}
  }
  const slack = parcel.deadline-v.eta
  // Exposure grows with remaining driving minutes. Include lost buffer even after weather clears.
  const exposure = Math.min(1, v.distance/v.effectiveSpeed*60/20)
  const severity = 1-weather.factor
  let score = Math.round(severity*(40+35*exposure)+Math.max(0,1-slack/300)*20)
  if (severity) reasons.push(weather.sky+' reduced vehicle speed.')
  if (slack < 0) {
    score = Math.max(50,score,50+Math.ceil(-slack/30))
    reasons.push('Estimated arrival exceeds deadline by '+Math.ceil(-slack/60)+' min.')
  } else if (slack<180) reasons.push('Under three minutes of delivery buffer.')
  if (v.manualRisk) { score=Math.max(score,v.manualRisk); reasons.push('Manual risk adjustment.') }
  return {...parcel,estimated:v.eta,slack,delay:Math.max(0,-slack/60),risk:Math.min(100,score),
    explanation:reasons.join(' ') || 'Within delivery buffer.'}
}

export function summary(vehicles,records,incidents) {
  const pending = records.filter(p => p.actual === null)
  const queued = pending.filter(p => !p.vehicleId).length
  const active = vehicles.filter(v => v.remaining)
  const risk = pending.filter(p => p.risk>=50).length
  const arrivals = records.map(p => p.estimated)
  const delays = pending.filter(p => p.delay!==null)
  return {total:records.length, active:active.length, delivered:records.length-pending.length,
    loaded:pending.filter(p=>p.vehicleId&&p.dispatchedAt===null).length,
    transit:pending.filter(p=>p.vehicleId&&p.dispatchedAt!=null).length,queued,risk,critical:pending.filter(p=>p.risk>=75).length,
    incidents:incidents.length,forecast:Math.round(100*records.filter(p=>p.estimated!==null && p.estimated<=p.deadline).length/records.length),
    averageSpeed:active.reduce((n,v)=>n+v.effectiveSpeed,0)/(active.length||1),
    delay:delays.length ? delays.reduce((n,p)=>n+p.delay,0)/delays.length : pending.length ? null : 0,
    finish:arrivals.includes(null) ? null : Math.max(...arrivals),
    affected:pending.filter(p=>!p.vehicleId || p.risk>=50 || vehicles.some(v=>v.id===p.vehicleId && v.affected)).length}
}
