export const priorityWeights={Urgent:90,'Christmas Gift':65,Express:40,Standard:15}

export function priorityScore(p,time,duration,weights=priorityWeights){
  const remaining=p.deadline-time
  const urgency=seconds=>Math.max(0,1-Math.max(0,seconds)/1800)
  return weights[p.priority]+30*urgency(remaining)+30*urgency(remaining-duration)
}

export function compareOrders(a,b){
  return b.rank-a.rank || a.p.deadline-b.p.deadline || a.p.created-b.p.created ||
    a.p.id.localeCompare(b.p.id,'en')
}
