import { stamp } from './management.js'

export function cell(value) {
  const text=String(value??'')
  const safe=typeof value==='string' && /^(?:[\t\r\n]|\s*[=+@-])/.test(text) ? "'"+text : text
  return '"'+safe.replaceAll('"','""')+'"'
}

export function report(rows,columns,seconds,date=new Date()) {
  const data=[['Exported UTC','Simulation IST',...columns.map(c=>c.label)],
    ...rows.map(row=>[date.toISOString(),stamp(seconds),...columns.map(c=>(c.csv||c.value)(row))])]
  return data.map(row=>row.map(cell).join(',')).join('\r\n')
}

export function downloadReport(name,rows,columns,seconds) {
  const blob=new Blob(['\uFEFF',report(rows,columns,seconds)],{type:'text/csv;charset=utf-8'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='FrostRoute-'+name+'-'+Math.floor(seconds)+'.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
