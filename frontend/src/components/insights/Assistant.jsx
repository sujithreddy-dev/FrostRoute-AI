import { useState } from 'react'
import { MessageSquareText, ArrowUp, ChevronDown } from 'lucide-react'
import { questions } from '../../../../shared/insights/engine'
import { insights } from '../../services/insights'
import { useSim } from '../../store/simulationStore'
import { clock } from '../../utils/journey'

export default function Assistant(){
  const [input,setInput]=useState('')
  const [reply,setReply]=useState(null)
  const [all,expand]=useState(false)
  function ask(q){
    const s=useSim.getState()
    if(!q.trim())return
    setReply({question:q,text:insights.answer(s,q),at:clock(s.simulationTime)})
    setInput('')
  }
  return <section className="ice-box assistant">
    <h2><MessageSquareText/>FrostRoute Assistant</h2>
    <p>Local rule-based assistant · answers use the current shift.</p>
    <form onSubmit={e=>{e.preventDefault();ask(input)}}>
      <input aria-label="Ask FrostRoute" placeholder="Ask about a vehicle or delivery…" value={input} maxLength={180} onChange={e=>setInput(e.target.value)}/>
      <button aria-label="Ask" disabled={!input.trim()}><ArrowUp/></button>
    </form>
    {reply&&<div className="answer" role="status"><small>{reply.at} IST · {reply.question}</small><p>{reply.text}</p></div>}
    <div className="suggestions">{questions.slice(0,all?questions.length:4).map(q=><button key={q} onClick={()=>ask(q)}>{q}</button>)}</div>
    <button className="ice-link" aria-expanded={all} onClick={()=>expand(!all)}>{all?'Show fewer':'All questions'}<ChevronDown/></button>
  </section>
}
