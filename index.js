import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import fetch from 'node-fetch';

dotenv.config();
const PORT = process.env.PORT || 8080;
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret_change_me';
const EVENTBRITE_TOKEN = process.env.EVENTBRITE_TOKEN || '';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// ---- DB ----
const db = new Database('quickconnect.db');
db.exec((await (await import('node:fs/promises')).readFile(new URL('./schema.sql', import.meta.url))).toString());

// helpers
function toJson(v) {
  if (!v) return [];
  try { return JSON.parse(v); } catch { return []; }
}
function sign(user) {
  return jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
}
function authMiddleware(req,res,next){
  const hdr = req.headers.authorization || '';
  const token = hdr.startsWith('Bearer ') ? hdr.slice(7) : null;
  if(!token) return res.status(401).json({error:'Missing token'});
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch(e) {
    return res.status(401).json({error:'Invalid token'});
  }
}

// ---- Auth ----
app.post('/api/auth/signup', (req,res)=>{
  const { email, name, password } = req.body || {};
  if(!email || !name || !password) return res.status(400).json({error:'Missing fields'});
  const hash = bcrypt.hashSync(password, 10);
  try {
    const stmt = db.prepare('INSERT INTO users (email,name,password_hash) VALUES (?,?,?)');
    const info = stmt.run(email, name, hash);
    const user = db.prepare('SELECT id,email,name,role,company,city,interests,industries,goals FROM users WHERE id=?').get(info.lastInsertRowid);
    const token = sign(user);
    res.json({ token, user: { ...user, interests: toJson(user.interests), industries: toJson(user.industries), goals: toJson(user.goals) } });
  } catch(e) {
    if(String(e).includes('UNIQUE')) return res.status(409).json({error:'Email already in use'});
    return res.status(500).json({error:'Signup failed'});
  }
});

app.post('/api/auth/login', (req,res)=>{
  const { email, password } = req.body || {};
  const row = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if(!row) return res.status(401).json({error:'Invalid credentials'});
  if(!bcrypt.compareSync(password, row.password_hash)) return res.status(401).json({error:'Invalid credentials'});
  const user = { id: row.id, email: row.email, name: row.name, role: row.role, company: row.company, city: row.city, interests: row.interests, industries: row.industries, goals: row.goals };
  const token = sign(user);
  res.json({ token, user: { ...user, interests: toJson(user.interests), industries: toJson(user.industries), goals: toJson(user.goals) } });
});

// ---- Profile ----
app.get('/api/me', authMiddleware, (req,res)=>{
  const u = db.prepare('SELECT id,email,name,role,company,city,interests,industries,goals FROM users WHERE id=?').get(req.user.id);
  res.json({ user: { ...u, interests: toJson(u.interests), industries: toJson(u.industries), goals: toJson(u.goals) } });
});

app.put('/api/me', authMiddleware, (req,res)=>{
  const { name, role, company, city, interests, industries, goals } = req.body || {};
  db.prepare('UPDATE users SET name=?, role=?, company=?, city=?, interests=?, industries=?, goals=? WHERE id=?')
    .run(name||'', role||'', company||'', city||'', JSON.stringify(interests||[]), JSON.stringify(industries||[]), JSON.stringify(goals||[]), req.user.id);
  return res.json({ ok: true });
});

// ---- Events (Eventbrite proxy) ----
app.get('/api/events/eventbrite', authMiddleware, async (req,res)=>{
  try {
    if(!EVENTBRITE_TOKEN) return res.json({ events: [], note: 'EVENTBRITE_TOKEN not set' });
    const { lat='40.7128', lon='-74.0060', q='', radius='15mi' } = req.query;
    const url = new URL('https://www.eventbriteapi.com/v3/events/search/');
    if(q) url.searchParams.set('q', q);
    url.searchParams.set('location.latitude', lat);
    url.searchParams.set('location.longitude', lon);
    url.searchParams.set('expand','venue');
    url.searchParams.set('location.within', radius);
    const r = await fetch(url, { headers: { 'Authorization': 'Bearer ' + EVENTBRITE_TOKEN }});
    const j = await r.json();
    const events = (j.events||[]).map(e=>({ 
      id: e.id,
      title: e.name?.text,
      startsAt: e.start?.local,
      url: e.url,
      venue: e.venue?.name,
      address: e.venue?.address?.localized_address_display,
      is_free: e.is_free
    }));
    res.json({ events });
  } catch(err) {
    res.status(500).json({ error: 'Eventbrite fetch failed' });
  }
});

// ---- Matching Queue (very simple) ----
function jaccard(arrA, arrB){
  const A = new Set(arrA||[]), B = new Set(arrB||[]);
  const inter = [...A].filter(x=>B.has(x)).length;
  const union = new Set([...(arrA||[]), ...(arrB||[])]).size || 1;
  return inter/union;
}
function score(a,b){
  const interests = jaccard(a.interests, b.interests);
  const industries = jaccard(a.industries, b.industries);
  const goals = jaccard(a.goals, b.goals);
  let base = interests*0.6 + industries*0.25 + goals*0.15;
  if((a.city||'').includes('New') && (b.city||'').includes('New')) base += 0.05; // silly nudge
  return Math.min(1, base);
}

// Return recommended matches
app.get('/api/matches', authMiddleware, (req,res)=>{
  const me = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  const others = db.prepare('SELECT id,email,name,role,company,city,interests,industries,goals FROM users WHERE id!=? LIMIT 50').all(req.user.id);
  const withScore = others.map(o=>({ 
    ...o, interests: toJson(o.interests), industries: toJson(o.industries), goals: toJson(o.goals),
    score: score(me, { ...o, interests: toJson(o.interests), industries: toJson(o.industries), goals: toJson(o.goals) })
  })).sort((a,b)=>b.score-a.score);
  res.json({ matches: withScore });
});

// ---- HTTP server + sockets ----
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true, credentials: true } });

// Map userId -> socket id (online presence)
const online = new Map();
// For pairing rooms waiting
const waiting = new Set();

io.use((socket, next)=>{
  try {
    const token = socket.handshake.auth?.token;
    if(!token) return next(new Error('no token'));
    const user = jwt.verify(token, JWT_SECRET);
    socket.user = user;
    next();
  } catch(e){
    next(new Error('bad token'));
  }
});

io.on('connection', (socket)=>{
  const { id, name } = socket.user;
  online.set(id, socket.id);
  socket.join('user:'+id);

  socket.on('disconnect', ()=>{
    online.delete(id);
    waiting.delete(id);
  });

  // Queue to be matched
  socket.on('queue:join', ({goal=''})=>{
    // add to queue table
    db.prepare('INSERT INTO queue (user_id, goal) VALUES (?, ?)').run(id, goal);
    waiting.add(id);
    tryMatch();
  });
  socket.on('queue:leave', ()=>{
    db.prepare('DELETE FROM queue WHERE user_id=?').run(id);
    waiting.delete(id);
  });

  // Chat send
  socket.on('chat:send', ({ connectionId, text })=>{
    const msg = db.prepare('INSERT INTO messages (connection_id, sender_id, content) VALUES (?,?,?)').run(connectionId, id, text);
    const row = db.prepare('SELECT user_a, user_b FROM connections WHERE id=?').get(connectionId);
    const otherId = row.user_a === id ? row.user_b : row.user_a;
    io.to('user:'+otherId).emit('chat:new', { connectionId, from: id, text, id: msg.lastInsertRowid, created_at: new Date().toISOString() });
  });

  // WebRTC signaling
  socket.on('rtc:offer', ({ roomId, offer, toUserId })=>{
    io.to('user:'+toUserId).emit('rtc:offer', { roomId, offer, fromUserId: id });
  });
  socket.on('rtc:answer', ({ roomId, answer, toUserId })=>{
    io.to('user:'+toUserId).emit('rtc:answer', { roomId, answer, fromUserId: id });
  });
  socket.on('rtc:ice', ({ roomId, candidate, toUserId })=>{
    io.to('user:'+toUserId).emit('rtc:ice', { roomId, candidate, fromUserId: id });
  });

  // Create connection after mutual connect
  socket.on('connect:mutual', ({ otherUserId })=>{
    const a = Math.min(id, otherUserId);
    const b = Math.max(id, otherUserId);
    const row = db.prepare('SELECT id FROM connections WHERE user_a=? AND user_b=?').get(a,b);
    if(row) {
      socket.emit('connect:ready', { connectionId: row.id });
    } else {
      const ins = db.prepare('INSERT INTO connections (user_a,user_b) VALUES (?,?)').run(a,b);
      io.to('user:'+id).emit('connect:ready', { connectionId: ins.lastInsertRowid });
      io.to('user:'+otherUserId).emit('connect:ready', { connectionId: ins.lastInsertRowid });
    }
  });
});

function tryMatch(){
  // try to match any two waiting users with best score
  const ids = [...waiting];
  if(ids.length < 2) return;
  const users = ids.map(uid => db.prepare('SELECT * FROM users WHERE id=?').get(uid));
  let best = null;
  for(let i=0;i<users.length;i++){
    for(let j=i+1;j<users.length;j++){
      const s = score(users[i], users[j]);
      if(!best || s>best.s){ best = { a: users[i], b: users[j], s }; }
    }
  }
  if(best){
    waiting.delete(best.a.id);
    waiting.delete(best.b.id);
    db.prepare('DELETE FROM queue WHERE user_id=?').run(best.a.id);
    db.prepare('DELETE FROM queue WHERE user_id=?').run(best.b.id);
    const roomId = 'room:'+Date.now()+':'+best.a.id+':'+best.b.id;
    // Notify both users to start video with each other
    io.to('user:'+best.a.id).emit('queue:paired', { roomId, otherUser: sanitize(best.b) });
    io.to('user:'+best.b.id).emit('queue:paired', { roomId, otherUser: sanitize(best.a) });
  }
}

function sanitize(u){
  return { id: u.id, name: u.name, email: u.email, role: u.role, company: u.company, city: u.city, 
    interests: toJson(u.interests), industries: toJson(u.industries), goals: toJson(u.goals) };
}

// List my connections & messages
app.get('/api/connections', authMiddleware, (req,res)=>{
  const rows = db.prepare('SELECT * FROM connections WHERE user_a=? OR user_b=?').all(req.user.id, req.user.id);
  const out = rows.map(r=>{
    const otherId = r.user_a === req.user.id ? r.user_b : r.user_a;
    const other = db.prepare('SELECT id,name,role,company FROM users WHERE id=?').get(otherId);
    const messages = db.prepare('SELECT id, sender_id, content, created_at FROM messages WHERE connection_id=? ORDER BY id ASC').all(r.id);
    return { id: r.id, other, messages };
  });
  res.json({ connections: out });
});

server.listen(PORT, ()=>{
  console.log('QuickConnect server running on port', PORT);
});
