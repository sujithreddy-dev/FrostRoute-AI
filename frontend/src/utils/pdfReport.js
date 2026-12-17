import {jsPDF} from 'jspdf'
import {autoTable} from 'jspdf-autotable'
import {format,labels,units} from '../../../shared/analytics/metrics.js'
import {stamp} from './management.js'

const navy='#091a32',ink='#15324b',teal='#007589',cyan='#32e4ff'
const clean=x=>String(x??'N/A').replaceAll('→',' to ').replaceAll('₹','INR ').replaceAll('—','-').replace(/[^\x20-\x7e\u00a0-\u00ff]/g,' ')
export function filename(date){
  return 'FrostRoute_AI_Report_'+date.toISOString().slice(0,16).replace('T','_').replace(':','-')+'.pdf'
}
export function buildPDF(view,date=new Date()){
  const doc=new jsPDF({unit:'pt',format:'a4',compress:true})
  const {m,fleet,events,route,allocations,weather,strategies,cost,inputs,series}=view
  doc.setProperties({title:'FrostRoute AI | Delivery Analytics',author:'Team ZeroKelvin'})
  let y=0,section=''
  function text(value,x,top,size=10,color=ink,bold=false){
    doc.setFont('helvetica',bold?'bold':'normal').setFontSize(size).setTextColor(color).text(clean(value),x,top)
  }
  function page(title){
    if(section)doc.addPage()
    section=title
    text(title,38,110,22,navy,true)
    y=133
  }
  function space(height){
    if(y+height>780)page(section+' / continued')
  }
  function paragraph(value){
    doc.setFont('helvetica','normal').setFontSize(10)
    const lines=doc.splitTextToSize(clean(value),512)
    for(const line of lines){space(15);text(line,38,y);y+=14}
    y+=7
  }
  function table(title,head,body){
    space(80)
    text(title,38,y,12,teal,true)
    y+=10
    if(!body.length){y+=12;paragraph('No records in this selection.');return}
    autoTable(doc,{head:[head],body:body.map(row=>row.map(clean)),startY:y,
      margin:{top:94,left:38,right:38,bottom:62},theme:'plain',rowPageBreak:'avoid',
      styles:{font:'helvetica',fontSize:9,cellPadding:6,textColor:ink,overflow:'linebreak'},
      headStyles:{fillColor:navy,textColor:'#ffffff',fontStyle:'bold'},
      alternateRowStyles:{fillColor:'#ecf5fa'}})
    y=doc.lastAutoTable.finalY+24
  }
  function bars(title,entries,total){
    space(40+entries.length*22)
    text(title,38,y,12,teal,true);y+=20
    for(const [name,value] of entries){
      text(name,38,y)
      doc.setFillColor('#e0edf5').rect(186,y-8,315,9,'F')
      if(total&&value)doc.setFillColor(teal).rect(186,y-8,315*value/total,9,'F')
      text(value,515,y,10,navy,true);y+=22
    }
    y+=9
  }
  page('Executive Summary')
  paragraph('Generated '+date.toISOString().slice(0,19).replace('T',' ')+' UTC  |  Simulation '+stamp(view.time))
  paragraph(view.scenario+'  /  '+view.sky+'  /  '+(view.id||'All vehicles')+'  /  '+view.range)
  paragraph(view.summary)
  table('Performance at capture',['Metric','Value'],Object.keys(labels).slice(0,10).map(k=>[labels[k],format(m[k],units[k])]))
  paragraph('Actual on-time rate and mean delay include completed deliveries only. Forecast counts packages delivered or predicted on time across the selected total. N/A means no valid observation.')
  page('Fleet Performance')
  paragraph('Current load '+format(m.utilization,'%')+'  /  Completed '+format(m.completion,'%')+'  /  Travelled '+format(m.distance,' km'))
  table('Vehicle manifest',['Vehicle','Destination','Status','Assigned','Delivered','Aboard','Risk'],fleet.map(v=>[v.id,v.destination,v.status,v.assigned,v.delivered,v.remaining,v.risk]))
  table('Journey measurements',['Vehicle','Avg km/h','Distance km','Predicted delay min','Utilization'],fleet.map(v=>[v.id,format(v.speed),format(v.distance),format(v.delay),format(v.utilization,'%')]))
  bars('Packages delivered by vehicle',fleet.map(v=>[v.id,v.delivered]),Math.max(0,...fleet.map(v=>v.assigned)))
  page('Delivery Analytics')
  bars('Package lifecycle',[['Delivered',m.delivered],['In transit',m.transit],['Awaiting dispatch',m.queued],['Loaded at depot',m.loaded]],m.total)
  paragraph(m.priority+' priority packages (above Standard). '+m.late+' delivered late. '+m.delayed+' pending with a late ETA. Risk and delay can overlap lifecycle counts.')
  table('Recorded shift samples / up to ten points',['Time IST','Delivered','Transit','Loaded','Queued','At risk'],
    series.filter((_,i)=>i===series.length-1||i%Math.ceil(series.length/9)===0).map(r=>[r.ist,r.delivered,r.transit,r.loaded,r.queued,r.risk]))
  page('Winter Disruption Analysis')
  paragraph('Hypothetical weather at capture. Durations and effective speed use reachable active journeys. Risk and predicted on-time counts cover pending packages.')
  table('Weather sensitivity',['Condition','km/h','Minutes','At risk','On time','Delay min'],weather.map(w=>[w.weather,format(w.speed),format(w.duration),w.risk,w.onTime,format(w.delay)]))
  table('Active incidents at capture',['Type','Vehicles','Affected','Cause'],view.active.map(e=>[e.kind,e.vehicleIds.join(', ')||'Depot',e.count,e.reason]))
  table('Filtered incident history',['IST','Event','Vehicle','Status','Duration s'],events.map(e=>[e.time,e.type,e.vehicle,e.status,format(e.seconds)]))
  page('Optimization Results')
  paragraph(Object.entries(route.summary).map(([k,v])=>k+' '+format(v)).join('  /  '))
  table('Dijkstra decisions / signed changes',['Vehicle','Decision','Before km','After km','Time change','Risk change'],route.rows.map(r=>[r.vehicle,r.status,format(r.before),format(r.after),r.change,format(r.risk)]))
  for(const r of route.rows)paragraph(r.vehicle+' / '+r.strategy+' / '+r.reason)
  table('Smart allocation decisions',['Plan','Strategy','Status','Considered','Assigned','Queued'],allocations.map(a=>[a.id,a.strategy,a.status,a.considered,a.assigned,a.queued]))
  for(const a of allocations)paragraph(a.id+' · '+a.priority+' priority assigned. '+(a.decisions[0]||'')+' '+a.reasons)
  table('Current queue / hypothetical fleet plans',['Strategy','Assigned','Priority','Queued','On time'],strategies.map(a=>[a.strategy,a.assigned,a.priority,a.queued,a.onTime]))
  page('Recommendations')
  table('Local decision engine',['Priority','Resource','Recommendation'],view.recommendations.map(r=>[r.severity,r.title,r.reason+' '+r.suggestion]))
  paragraph('Demonstration assumptions only. Fuel '+format(inputs.price,' INR/L')+', mileage '+format(inputs.mileage,' km/L')+', vehicle operation '+format(inputs.hourly,' INR/h')+', emissions '+format(inputs.factor,' kg CO2/L')+'.')
  table('Estimates / simulated journeys',['Measure','Estimate'],Object.entries(cost))
  paragraph('Simulation only. No live traffic, verified operating prices or measured emissions. Costs use elapsed vehicle-hours and distance since departure. Route deltas cover comparable applied plans only. Weather and strategy results are conditional forecasts. History is bounded to the latest 360 shift observations.')
  const count=doc.getNumberOfPages()
  for(let i=1;i<=count;i++){
    doc.setPage(i)
    doc.setFillColor(navy).rect(0,0,596,72,'F')
    text('FrostRoute AI',38,34,18,cyan,true)
    text('Team ZeroKelvin  /  Amazon Winter Hacks 2026',38,53,9,'#ffffff')
    text('DELIVERY ANALYTICS',438,40,10,'#ffffff',true)
    doc.setDrawColor('#c8dce9').line(38,794,557,794)
    text('SIMULATED OPERATIONS    /    '+stamp(view.time),38,812,9,teal)
    text(i+'  /  '+count,514,812,9,navy,true)
  }
  return doc
}
