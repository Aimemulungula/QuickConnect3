import React, { useState } from 'react'

export default function Auth({ API, setToken }){
  const [mode,setMode] = useState('login')
  const [email,setEmail] = useState('')
  const [name,setName] = useState('')
  const [password,setPassword] = useState('')

  async function submit(e){
    e.preventDefault()
    const url = API + (mode==='login' ? '/api/auth/login' : '/api/auth/signup')
    const body = mode==='login' ? { email, password } : { email, name, password }
    const r = await fetch(url,{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)})
    const j = await r.json()
    if(r.ok){
      localStorage.setItem('token', j.token)
      setToken(j.token)
      window.location.href = '/'
    } else alert(j.error || 'Auth failed')
  }

  return (
    <div className="card" style={{maxWidth:480, margin:'40px auto'}}>
      <h2>{mode==='login' ? 'Log in' : 'Sign up'}</h2>
      <form onSubmit={submit} className="grid" style={{gap:12}}>
        <input className="input" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
        {mode==='signup' && <input className="input" placeholder="Full name" value={name} onChange={e=>setName(e.target.value)} />}
        <input className="input" type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} />
        <button className="btn">{mode==='login' ? 'Log in' : 'Create account'}</button>
      </form>
      <div style={{marginTop:8}}>
        {mode==='login' ? (<span>New here? <a href="#" onClick={()=>setMode('signup')}>Sign up</a></span>)
         : (<span>Have an account? <a href="#" onClick={()=>setMode('login')}>Log in</a></span>)}
      </div>
    </div>
  )
}
