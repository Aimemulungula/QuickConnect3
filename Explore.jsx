import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function Explore({ API, token, me, socket }){
  const nav = useNavigate()
  const [status,setStatus] = useState('idle')
  const [matches,setMatches] = useState([])

  useEffect(()=>{
    if(!token) return
    fetch(API+'/api/matches',{ headers:{ Authorization:'Bearer '+token }})
      .then(r=>r.json()).then(d=>setMatches(d.matches||[]))
  },[token])

  useEffect(()=>{
    if(!socket) return
    const onPaired = ({ roomId, otherUser })=>{
      sessionStorage.setItem('qc_room', JSON.stringify({ roomId, otherUser }))
      nav('/call')
    }
    socket.on('queue:paired', onPaired)
    return ()=> socket.off('queue:paired', onPaired)
  },[socket])

  function start(){
    if(!socket) return alert('Login first')
    setStatus('queue')
    socket.emit('queue:join', { goal:'network' })
  }
  function stop(){
    if(!socket) return
    setStatus('idle')
    socket.emit('queue:leave')
  }

  return (
    <div className="grid" style={{gap:16}}>
      <div className="card">
        <h2>Start Networking</h2>
        <p>Join the queue to get paired for a 3–5 minute 1:1 video conversation.</p>
        {status==='idle' ? <button className="btn" onClick={start}>Start Networking</button>
                          : <button className="btn ghost" onClick={stop}>Leave Queue</button>}
      </div>

      <div className="grid grid3">
        {(matches||[]).slice(0,3).map(m=>(
          <div key={m.id} className="card">
            <div style={{fontWeight:600}}>{m.name}</div>
            <div style={{color:'#9aa0a6', fontSize:13}}>{m.role} • {m.company}</div>
            <div style={{marginTop:6, fontSize:14}}>Match {Math.round(m.score*100)}%</div>
            <div style={{marginTop:8}}>
              <button className="btn ghost" onClick={()=>{
                // direct quick call request: fake room
                sessionStorage.setItem('qc_room', JSON.stringify({ roomId:'ad-hoc-'+Date.now(), otherUser:m }))
                // ask user to mutually connect for chat unlock
                // server uses connect:mutual to create connectionId on demand
                window.location.href = '/call'
              }}>Quick Call</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
