import React, { useEffect, useMemo, useRef, useState } from 'react'

export default function Messages({ API, token, me, socket }){
  const [connections,setConnections] = useState([])
  const [activeId,setActiveId] = useState(null)
  const [text,setText] = useState('')
  const endRef = useRef(null)

  async function load(){
    const r = await fetch(API+'/api/connections', { headers:{ Authorization:'Bearer '+token }})
    const j = await r.json()
    setConnections(j.connections || [])
  }
  useEffect(()=>{ if(token) load() },[token])

  useEffect(()=>{
    if(!socket) return
    const handler = (msg)=>{ load() }
    socket.on('chat:new', handler)
    return ()=> socket.off('chat:new', handler)
  },[socket])

  useEffect(()=>{
    endRef.current?.scrollIntoView({ behavior:'smooth' })
  },[activeId, connections])

  const active = useMemo(()=> connections.find(c=>c.id===activeId) || connections[0], [connections, activeId])

  async function send(e){
    e.preventDefault()
    if(!text.trim() || !active) return
    socket.emit('chat:send', { connectionId: active.id, text })
    setConnections(prev => prev.map(c=> c.id===active.id ? { ...c, messages:[...c.messages, { sender_id: me.id, content:text }]} : c ))
    setText('')
  }

  return (
    <div className="grid" style={{gridTemplateColumns:'280px 1fr', gap:12}}>
      <div className="card" style={{padding:0}}>
        <div style={{padding:'10px 12px', borderBottom:'1px solid #222'}}>Connections</div>
        <div>
          {connections.map(c=>(
            <div key={c.id} className="row" style={{gap:8, padding:'10px 12px', cursor:'pointer', borderBottom:'1px solid #222', background: active?.id===c.id ? '#1a1b1f': 'transparent'}} onClick={()=>setActiveId(c.id)}>
              <div className="badge">{String(c.other?.name||'?')[0]}</div>
              <div>
                <div style={{fontWeight:600}}>{c.other?.name}</div>
                <div style={{fontSize:12, color:'#9aa0a6'}}>{c.other?.role} • {c.other?.company}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{display:'flex', flexDirection:'column', minHeight:420}}>
        {active ? (<>
          <div style={{borderBottom:'1px solid #222', padding:'10px 12px'}}><b>{active.other?.name}</b></div>
          <div style={{flex:1, overflowY:'auto', padding:12}}>
            {active.messages.map((m,i)=>(
              <div key={i} style={{display:'flex', justifyContent: m.sender_id===me.id?'flex-end':'flex-start', margin:'6px 0'}}>
                <div className="card" style={{background: m.sender_id===me.id ? '#264b99' : '#1a1b1f'}}>{m.content}</div>
              </div>
            ))}
            <div ref={endRef}/>
          </div>
          <form onSubmit={send} className="row" style={{gap:8}}>
            <input className="input" placeholder="Say hi…" value={text} onChange={e=>setText(e.target.value)} />
            <button className="btn">Send</button>
          </form>
        </>) : <div>No connections yet. Start Networking to meet people!</div>}
      </div>
    </div>
  )
}
