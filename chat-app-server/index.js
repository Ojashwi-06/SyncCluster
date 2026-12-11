const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();
const Message = require('./models/Message');
const app = express();
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:3000').split(',').map(s => s.trim());
app.use(cors({ origin: origins }));
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: origins, methods: ['GET','POST'] } });
mongoose.set('bufferCommands', false);

app.get('/health', (_, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ database: mongoose.connection.readyState === 1 ? 'ready' : 'unavailable' }));
const valid = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const channel = room => 'cluster:' + room;
function members(room) {
  const ids = io.sockets.adapter.rooms.get(channel(room)) || new Set();
  const users = Array.from(ids, id => ({ id, name: io.sockets.sockets.get(id)?.data.username })).filter(u => u.name);
  io.to(channel(room)).emit('room_members', { room, users });
}
io.on('connection', socket => {
  const limits = new Map();
  function allowed(key, max, windowMs) {
    const now = Date.now();
    const previous = limits.get(key);
    const bucket = !previous || now - previous.start >= windowMs ? { start: now, count: 0 } : previous;
    bucket.count++;
    limits.set(key, bucket);
    return bucket.count <= max;
  }
  function leave() {
    const room = socket.data.room;
    if (!room) return;
    socket.to(channel(room)).emit('hide_typing', { room, id: socket.id });
    socket.leave(channel(room));
    socket.data.room = null;
    members(room);
  }
  socket.on('leave_room', leave);
  socket.on('join_room', async (data, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!allowed('join', 12, 10000)) return reply({ok:false,error:'Too many room requests. Try again shortly.'});
    if (!valid(data?.room,60) || !valid(data?.username,40)) return reply({ ok:false, error:'Invalid room or display name' });
    const room = data.room.trim();
    leave();
    socket.data.room = room; socket.data.username = data.username.trim();
    socket.join(channel(room)); members(room);
    try {
      const history = await Message.find({ room }).sort({ createdAt: -1, _id: -1 }).limit(200).lean();
      reply({ ok:true, room, history:history.reverse() });
    } catch (err) { console.error('History:',err.message); reply({ ok:false, room, error:'Could not load history. Try reconnecting.' }); }
  });
  socket.on('send_message', async (data, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!allowed('message', 15, 10000)) return reply({ok:false,error:'Too many messages. Slow down.'});
    const room = socket.data.room;
    if (!room || data?.room !== room || !valid(data?.message,2000)) return reply({ ok:false,error:'Invalid message or room' });
    try {
      const saved = await Message.create({ room, author:socket.data.username, message:data.message.trim(), time:valid(data.time,40)?data.time:new Date().toISOString() });
      const message = saved.toObject();
      socket.to(channel(room)).emit('receive_message',message);
      reply({ok:true,message});
    } catch(err) { console.error('Save:',err.message); reply({ok:false,error:'Message could not be saved'}); }
  });
  socket.on('typing', data => { if(allowed('typing', 30, 1000) && socket.data.room && data?.room === socket.data.room) socket.to(channel(data.room)).emit('display_typing',{room:data.room,id:socket.id,name:socket.data.username}); });
  socket.on('stop_typing', data => { if(socket.data.room && data?.room === socket.data.room) socket.to(channel(data.room)).emit('hide_typing',{room:data.room,id:socket.id}); });
  socket.on('disconnecting', leave);
});
const PORT = process.env.PORT || 5000;
async function start() {
  try {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required');
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    console.log('Connected to MongoDB');
    server.listen(PORT, () => console.log('Server listening on port '+PORT));
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
}
start();
