import React, { useEffect, useState } from 'react'

export default function Events({ API, token, me }){
  const [events,setEvents] = useState([])
  const [q,setQ] = useState('')
  const [note,setNote] = useState('')

  async function load(){
    const url = new URL(API+'/api/events/eventbrite')
    url.searchParams.set('lat','40.7128'); url.searchParams.set('lon','-74.0060')
    if(q) url.searchParams.set('q', q)
    const r = await fetch(url, { headers:{ Authorization: 'Bearer '+token }})
    const j = await r.json()
    setEvents(j.events || [])
    setNote(j.note || '')
  }
  useEffect(()=>{ if(token) load() },[token])

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <div style={{display:'flex', gap:8}}>
          <input className="input" placeholder="Search events…" value={q} onChange={e=>setQ(e.target.value)} />
          <button className="btn" onClick={load}>Search</button>
        </div>
        {note && <div style={{color:'#9aa0a6', fontSize:12, marginTop:8}}>{note}</div>}
      </div>

      <div className="grid grid2">
        {events.map(ev=>(
          <div key={ev.id} className="card">
            <div style={{fontWeight:600}}>{ev.title}</div>
            <div style={{color:'#9aa0a6', fontSize:13}}>{ev.venue} • {ev.address}</div>
            <div style={{marginTop:6}}>{new Date(ev.startsAt).toLocaleString()}</div>
            <div style={{marginTop:8}}><a className="btn" href={ev.url} target="_blank">RSVP on Eventbrite</a></div>
          </div>
        ))}
      </div>
    </div>
  )
}
