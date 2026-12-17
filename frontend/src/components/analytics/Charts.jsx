import {useState} from 'react'
import {ResponsiveContainer,AreaChart,Area,CartesianGrid,XAxis,YAxis,Tooltip,BarChart,Bar,PieChart,Pie,Cell} from 'recharts'
import {clock} from '../../utils/journey'
import {format} from '../../../../shared/analytics/metrics'

const palette=['#22e4f7','#859dff','#ffc469','#ff7799','#58ddb2']
const names={delivered:'Delivered',transit:'In transit',queued:'Awaiting dispatch',risk:'At risk',loaded:'Loaded'}
const tip=<Tooltip contentStyle={{background:'#0b192e',border:'1px solid #31536e',borderRadius:8}} labelStyle={{color:'white'}}
  cursor={{fill:'#3a627733'}} formatter={value=>format(value)}/>
const axes={tick:{fill:'#96aec9',fontSize:11},axisLine:false,tickLine:false}

export function Delivery({data}){
  const [hidden,set]=useState([])
  const keys=['delivered','transit','queued','risk']
  return <section className="an-panel">
    <h2>Delivery performance <small>Packages · IST</small></h2>
    <div className="an-legend">{keys.map((k,i)=><button key={k} aria-pressed={!hidden.includes(k)} onClick={()=>
      set(hidden.includes(k)?hidden.filter(x=>x!==k):hidden.length<3?[...hidden,k]:hidden)}>
      <i style={{background:palette[i]}}/>{names[k]}</button>)}</div>
    <div className="an-chart"><ResponsiveContainer>
      <AreaChart data={data} margin={{top:14,right:20,bottom:0,left:0}}>
        <defs>{keys.map((k,i)=><linearGradient key={k} id={'fill-'+k} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={palette[i]} stopOpacity=".35"/><stop offset="100%" stopColor={palette[i]} stopOpacity=".02"/></linearGradient>)}</defs>
        <CartesianGrid vertical={false} stroke="#203550" strokeDasharray="3 5"/>
        <XAxis {...axes} dataKey="time" type="number" domain={['dataMin','dataMax']} tickFormatter={clock} minTickGap={36} tickMargin={10}/>
        <YAxis {...axes} allowDecimals={false} width={38}/>
        <Tooltip labelFormatter={clock} contentStyle={{background:'#091629',border:'1px solid #28415b'}}/>
        {keys.map((key,i)=><Area key={key} name={names[key]} dataKey={key} hide={hidden.includes(key)} type="stepAfter"
          animationDuration={300} dot={data.length<3} strokeWidth={2} stroke={palette[i]} fill={'url(#fill-'+key+')'}/>)}
      </AreaChart>
    </ResponsiveContainer></div>
    <small>{data.length} observations · At-risk packages overlap other series.</small>
  </section>
}

export function Distribution({m}){
  const rows=['delivered','transit','queued','loaded'].map((k,i)=>({name:names[k],value:m[k],color:palette[i===3?4:i]}))
  return <section className="an-panel">
    <h2>Package lifecycle</h2>
    <div className="an-donut"><ResponsiveContainer><PieChart>
      <Pie data={rows} dataKey="value" stroke="none" innerRadius="66%" outerRadius="94%" paddingAngle={2} animationDuration={450}>
        {rows.map(r=><Cell key={r.name} fill={r.color}/>)}
      </Pie>{tip}
    </PieChart></ResponsiveContainer><div><b>{m.total}</b>Packages</div></div>
    {rows.map(r=><div className="an-line" key={r.name}><i style={{background:r.color}}/>{r.name}<b>{r.value}</b></div>)}
    <small>{m.delayed} forecast late · {m.risk} at risk</small>
  </section>
}

export function Bars({data,keys,label,onPick}){
  if(!data.length)return <p>No applicable records yet.</p>
  return <>
    <div className="an-legend">{Object.entries(keys).map(([k,name],i)=><span key={k}><i style={{background:palette[i]}}/>{name}</span>)}</div>
    <div className="an-chart"><ResponsiveContainer>
      <BarChart data={data} barGap={3} margin={{top:10,right:6}}>
        <CartesianGrid vertical={false} stroke="#203550"/>
        <XAxis {...axes} dataKey={label} tickMargin={8}/><YAxis {...axes} width={44} tickFormatter={n=>format(n)}/>{tip}
        {Object.entries(keys).map(([key,name],i)=><Bar key={key} dataKey={key} name={name} fill={palette[i]} maxBarSize={42} radius={[4,4,0,0]}
          animationDuration={320} cursor={onPick?'pointer':'default'} onClick={onPick?(_,index)=>onPick(data[index].id):undefined}/>)}
      </BarChart>
    </ResponsiveContainer></div>
  </>
}

const groups={
  Packages:{assigned:'Assigned',delivered:'Delivered',remaining:'Remaining'},
  'Speed (km/h)':{speed:'Average speed'},'Distance (km)':{distance:'Travelled'},
  'Delay (min)':{delay:'Predicted delay'},'Risk score':{risk:'Current risk'},'Capacity (%)':{utilization:'Load utilization'}
}
export function Fleet({rows,open}){
  const [unit,set]=useState('Packages')
  return <section className="an-panel">
    <h2>Vehicle performance<select aria-label="Vehicle metric" value={unit} onChange={e=>set(e.target.value)}>
      {Object.keys(groups).map(k=><option key={k}>{k}</option>)}</select></h2>
    <Bars data={rows} label="id" keys={groups[unit]} onPick={open}/>
    <div className="an-legend">{rows.map(v=><button key={v.id} onClick={()=>open(v.id)}>{v.id} ↗</button>)}</div>
  </section>
}
