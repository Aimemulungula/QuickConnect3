import React, { useEffect, useState } from 'react'

export default function Profile({ API, token, me, setMe }){
  const [name,setName] = useState(me?.name||'')
  const [role,setRole] = useState(me?.role||'')
  const [company,setCompany] = useState(me?.company||'')
  const [city,setCity] = useState(me?.city||'New York City')
  const [interests,setInterests] = useState((me?.interests||[]).join(', '))
  const [industries,setIndustries] = useState((me?.industries||[]).join(', '))
  const [goals,setGoals] = useState((me?.goals||[]).join(', '))

  useEffect(()=>{
    setName(me?.name||''); setRole(me?.role||''); setCompany(me?.company||''); setCity(me?.city||'New York City');
    setInterests((me?.interests||[]).join(', ')); setIndustries((me?.industries||[]).join(', ')); setGoals((me?.goals||[]).join(', '));
  },[me])

  async function save(){
    const body = { name, role, company, city, interests: interests.split(',').map(s=>s.trim()).filter(Boolean), industries: industries.split(',').map(s=>s.trim()).filter(Boolean), goals: goals.split(',').map(s=>s.trim()).filter(Boolean) }
    const r = await fetch(API+'/api/me',{ method:'PUT', headers:{ 'Content-Type':'application/json', Authorization:'Bearer '+token }, body: JSON.stringify(body) })
    if(r.ok){ alert('Saved!'); setMe({...me, ...body}) } else alert('Failed')
  }

  return (
    <div className="grid grid2">
      <div className="card">
        <h2>Profile</h2>
        <div className="grid" style={{gap:8}}>
          <input className="input" placeholder="Name" value={name} onChange={e=>setName(e.target.value)} />
          <input className="input" placeholder="Role" value={role} onChange={e=>setRole(e.target.value)} />
          <input className="input" placeholder="Company" value={company} onChange={e=>setCompany(e.target.value)} />
          <input className="input" placeholder="City" value={city} onChange={e=>setCity(e.target.value)} />
          <input className="input" placeholder="Interests (comma separated)" value={interests} onChange={e=>setInterests(e.target.value)} />
          <input className="input" placeholder="Industries (comma separated)" value={industries} onChange={e=>setIndustries(e.target.value)} />
          <input className="input" placeholder="Goals (comma separated)" value={goals} onChange={e=>setGoals(e.target.value)} />
          <button className="btn" onClick={save}>Save</button>
        </div>
      </div>
      <div className="card">
        <h3>LinkedIn</h3>
        <p>For beta, paste your LinkedIn URL in your profile bio field above or in your chat messages.</p>
        <div className="badge">Coming soon: OAuth</div>
      </div>
    </div>
  )
}
