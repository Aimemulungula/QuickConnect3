import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const iceServers = [{ urls:'stun:stun1.l.google.com:19302' }, { urls:'stun:stun2.l.google.com:19302' }]

export default function VideoCall({ API, token, me, socket }){
  const nav = useNavigate()
  const [other,setOther] = useState(null)
  const [timeLeft,setTimeLeft] = useState(180)
  const pcRef = useRef(null)
  const localRef = useRef(null)
  const remoteRef = useRef(null)
  const roomRef = useRef(null)

  useEffect(()=>{
    const data = JSON.parse(sessionStorage.getItem('qc_room')||'{}')
    if(!data.roomId || !data.otherUser) { nav('/'); return }
    roomRef.current = data.roomId
    setOther(data.otherUser)
  },[])

  useEffect(()=>{
    if(!socket || !other) return
    let interval
    async function start(){
      const pc = new RTCPeerConnection({ iceServers })
      pcRef.current = pc
      pc.ontrack = (ev)=>{ remoteRef.current.srcObject = ev.streams[0] }
      pc.onicecandidate = (ev)=>{
        if(ev.candidate) socket.emit('rtc:ice',{ roomId: roomRef.current, candidate: ev.candidate, toUserId: other.id })
      }
      const ms = await navigator.mediaDevices.getUserMedia({ video:true, audio:true })
      localRef.current.srcObject = ms
      ms.getTracks().forEach(t=> pc.addTrack(t, ms))

      // caller initiates
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      socket.emit('rtc:offer', { roomId: roomRef.current, offer, toUserId: other.id })
    }
    start()

    const onOffer = async ({ roomId, offer, fromUserId })=>{
      if(fromUserId !== other.id) return
      const pc = new RTCPeerConnection({ iceServers })
      pcRef.current = pc
      pc.ontrack = (ev)=>{ remoteRef.current.srcObject = ev.streams[0] }
      pc.onicecandidate = (ev)=>{
        if(ev.candidate) socket.emit('rtc:ice',{ roomId, candidate: ev.candidate, toUserId: fromUserId })
      }
      const ms = await navigator.mediaDevices.getUserMedia({ video:true, audio:true })
      localRef.current.srcObject = ms
      ms.getTracks().forEach(t=> pc.addTrack(t, ms))
      await pc.setRemoteDescription(offer)
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      socket.emit('rtc:answer', { roomId, answer, toUserId: fromUserId })
    }
    const onAnswer = async ({ roomId, answer, fromUserId })=>{
      if(fromUserId !== other.id) return
      await pcRef.current.setRemoteDescription(answer)
    }
    const onIce = async ({ roomId, candidate, fromUserId })=>{
      if(fromUserId !== other.id) return
      try{ await pcRef.current.addIceCandidate(candidate) }catch{}
    }

    socket.on('rtc:offer', onOffer)
    socket.on('rtc:answer', onAnswer)
    socket.on('rtc:ice', onIce)

    interval = setInterval(()=> setTimeLeft(t=> Math.max(0,t-1)), 1000)

    return ()=>{
      socket.off('rtc:offer', onOffer)
      socket.off('rtc:answer', onAnswer)
      socket.off('rtc:ice', onIce)
      clearInterval(interval)
      pcRef.current?.getSenders().forEach(s=>s.track?.stop())
      pcRef.current?.close()
    }
  },[socket, other])

  useEffect(()=>{
    if(timeLeft===0){ nav('/') }
  },[timeLeft])

  if(!other) return null
  const min = String(Math.floor(timeLeft/60))
  const sec = String(timeLeft%60).padStart(2,'0')

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <div className="row" style={{justifyContent:'space-between'}}>
          <div><b>{other.name}</b> • <span style={{color:'#9aa0a6',fontSize:13}}>{other.role} • {other.company}</span></div>
          <div className="badge">⏱ {min}:{sec}</div>
        </div>
        <div className="grid grid2" style={{marginTop:12, height:360}}>
          <video ref={remoteRef} autoPlay playsInline style={{width:'100%', height:'100%', background:'#222', borderRadius:12}} />
          <video ref={localRef} autoPlay muted playsInline style={{width:'100%', height:'100%', background:'#1a1a1a', borderRadius:12}} />
        </div>
        <div className="row" style={{marginTop:12, justifyContent:'flex-end', gap:8}}>
          <button className="btn ghost" onClick={()=> setTimeLeft(t=> Math.min(360, t+120))}>Extend +2:00</button>
          <button className="btn" onClick={()=>{
            // create mutual connection for chat
            socket.emit('connect:mutual', { otherUserId: other.id })
            alert('Connection saved! Head to Messages to chat.')
            nav('/messages')
          }}>Connect</button>
        </div>
      </div>
    </div>
  )
}
