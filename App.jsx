import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom'
import io from 'socket.io-client'
import jwtDecode from 'jwt-decode'
import Explore from './Explore.jsx'
import Events from './Events.jsx'
import Messages from './Messages.jsx'
import Profile from './Profile.jsx'
import Auth from './Auth.jsx'
import VideoCall from './VideoCall.jsx'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8080'

export default function App(){
  const [token,setToken] = useState(localStorage.getItem('token')||'')
  const [me,setMe] = useState(null)
  const [socket,setSocket] = useState(null)
  const nav = useNavigate()
  const loc = useLocation()

  useEffect(()=>{
    if(token){
      fetch(API+'/api/me',{ headers:{ Authorization:'Bearer '+token }})
        .then(r=>r.json()).then(d=>setMe(d.user))
        .catch(()=>setMe(null))
      const s = io(API, { auth:{ token }})
      setSocket(s)
      return ()=> s.disconnect()
    } else {
      setMe(null)
      setSocket(null)
    }
  },[token])

  function logout(){ localStorage.removeItem('token'); setToken(''); nav('/auth') }

  const tabs = [
    { key:'explore', label:'QuickConnect', to:'/' }, // per your request, QuickConnect takes to Dashboard
    { key:'events', label:'Events', to:'/events' },
    { key:'messages', label:'Messages', to:'/messages' },
    { key:'profile', label:'Profile', to:'/profile' },
  ]

  return (
    <div>
      <nav className="nav">
        <div className="container row">
          <Link to="/" className="row" style={{gap:10}}><div className="badge">QC</div><b>QuickConnect</b></Link>
          <div className="grow" />
          <div className="row" style={{gap:8}}>
            {tabs.map(t=> (
              <Link key={t.key} to={t.to} className={'tab'+(loc.pathname===t.to ? ' active':'')}>{t.label}</Link>
            ))}
            {me ? (<button className="tab" onClick={logout}>Logout</button>) : (<Link to="/auth" className="tab">Login</Link>)}
          </div>
        </div>
      </nav>

      <div className="container" style={{paddingTop:16, paddingBottom:80}}>
        <Routes>
          <Route path="/" element={<Explore API={API} token={token} me={me} socket={socket} />} />
          <Route path="/events" element={<Events API={API} token={token} me={me} />} />
          <Route path="/messages" element={<Messages API={API} token={token} me={me} socket={socket} />} />
          <Route path="/profile" element={<Profile API={API} token={token} me={me} setMe={setMe} />} />
          <Route path="/auth" element={<Auth API={API} setToken={setToken} />} />
          <Route path="/call" element={<VideoCall API={API} token={token} me={me} socket={socket} />} />
        </Routes>
      </div>
    </div>
  )
}
