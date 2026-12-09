import React, { useState, useEffect, useRef } from "react";
import io from "socket.io-client";
import "./App.css";

const socket = io.connect(process.env.REACT_APP_SERVER_URL || "http://localhost:5000");
const initials = name => (name || "?").slice(0, 2).toUpperCase();

const avatarStyle = name => {
  const hash = Array.from(name || "?").reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 0);
  const hue = hash % 360;
  return { background: `linear-gradient(145deg,hsl(${hue} 48% 38%),hsl(${(hue+65)%360} 55% 25%))` };
};
const emojis = ["😀","😂","🥹","😍","😎","😭","🤔","🙌","👍","❤️","🔥","✨","🚀","🌙","⭐","👋","🎉","💜","👀","💯","🫶","🤝","💫","🌌"];
function App() {
  const [username, setUsername] = useState("");
  const [joined, setJoined] = useState(false);
  const [rooms, setRooms] = useState(() => {
    try { const value = JSON.parse(localStorage.getItem("chatRooms")); return Array.isArray(value) ? value.filter(x => typeof x === "string") : []; } catch { return []; }
  });
  const [room, setRoom] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([]);
  const [typing, setTyping] = useState("");
  const [members, setMembers] = useState([]);
  const [showMembers, setShowMembers] = useState(false);
  const [ready, setReady] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [reload, setReload] = useState(0);
  const sequence = useRef(0);
  const [connected, setConnected] = useState(socket.connected);
  const [modal, setModal] = useState(false);
  const [roomInput, setRoomInput] = useState("");
  const [sidebar, setSidebar] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const inputRef = useRef(null);
  const end = useRef(null);
  const timer = useRef(null);

  useEffect(() => { localStorage.setItem("chatRooms", JSON.stringify(rooms)); }, [rooms]);
  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => { setConnected(false); setTyping(""); setReady(false); setMembers([]); };
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    return () => { socket.off("connect", onConnect); socket.off("disconnect", onDisconnect); };
  }, []);
  useEffect(() => {
    if (!joined || !room || !connected) return;
    let alive = true;
    setReady(false); setHistoryError(""); setMembers([]);
    const merge = (list, incoming) => [...incoming, ...list.filter(m => !incoming.some(n => n._id && n._id === m._id))];
    const receive = data => { if (data.room === room) setMessages(list => list.some(m => m._id === data._id) ? list : [...list, data]); };
    const show = data => { if(data.room === room) setTyping(data.name); };
    const hide = data => { if(data.room === room) setTyping(""); };
    const presence = data => { if(data.room === room) setMembers(data.users); };
    socket.on("receive_message", receive);
    socket.on("display_typing", show);
    socket.on("hide_typing", hide);
    socket.on("room_members", presence);
    socket.timeout(15000).emit("join_room", { room, username }, (err, result) => {
      if (!alive) return;
      if(err || !result?.ok) { setHistoryError(result?.error || "Could not join cluster. Try again."); return; }
      setMessages(list => merge(list.filter(m => !m._id || !result.history.some(h => h._id === m._id)), result.history));
      setReady(true);
    });
    return () => {
      alive = false;
      clearTimeout(timer.current);
      if (socket.connected) socket.emit("leave_room");
      socket.off("receive_message", receive);
      socket.off("display_typing", show);
      socket.off("hide_typing", hide);
      socket.off("room_members", presence);
    };
  }, [joined, room, username, connected, reload]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);
  useEffect(() => {
    if (!modal) return;
    const escape = e => { if (e.key === "Escape") setModal(false); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [modal]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 2400);
    return () => clearTimeout(timeout);
  }, [notice]);
  function switchProfile() {
    clearTimeout(timer.current);
    if (room && socket.connected) socket.emit("stop_typing", { room });
    socket.disconnect();
    setJoined(false); setUsername(""); setRoom(""); setMessages([]); setDraft(""); setTyping(""); setEmojiOpen(false); setSidebar(false); setModal(false);
    socket.connect();
  }
  function removeRoom() {
    const remaining = rooms.filter(value => value !== room);
    setRooms(remaining);
    selectRoom(remaining[0] || "");
    if (socket.connected) socket.emit("leave_room");
    setNotice("Cluster removed from your saved list");
  }
  async function copyRoom() {
    try { await navigator.clipboard.writeText(room); setNotice("Room ID copied"); }
    catch { setNotice("Could not copy. Room ID: " + room); }
  }
  function insertEmoji(emoji) {
    const input = inputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const finish = input?.selectionEnd ?? start;
    changeDraft({ target: { value: draft.slice(0,start) + emoji + draft.slice(finish) } });
    setEmojiOpen(false);
    requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(start + emoji.length,start + emoji.length); });
  }
  function selectRoom(value) {
    if (value !== room) { setReady(false); setMembers([]); setShowMembers(false); setHistoryError(""); setMessages([]); setTyping(""); setDraft(""); setRoom(value); }
    setSidebar(false); setEmojiOpen(false);
  }
  function login(e) {
    e.preventDefault();
    if (!username.trim()) return;
    setUsername(username.trim()); setJoined(true);
    if (rooms.length) selectRoom(rooms[0]);
  }
  function addRoom(e) {
    e.preventDefault();
    const value = roomInput.trim();
    if (!value) return;
    setRooms(list => list.includes(value) ? list : [...list, value]);
    selectRoom(value); setModal(false); setRoomInput("");
  }
  function changeDraft(e) {
    const value = e.target.value;
    setDraft(value); clearTimeout(timer.current);
    if (!connected || !room || !ready) return;
    if (value.trim()) {
      socket.emit("typing", { room, username });
      timer.current = setTimeout(() => socket.emit("stop_typing", { room }), 1200);
    } else socket.emit("stop_typing", { room });
  }
  function send(e) {
    e.preventDefault();
    if (!draft.trim() || !room || !connected || !ready) return;
    const data = { room, author: username, message: draft.trim(), time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
    const localId = ++sequence.current;
    setMessages(list => [...list, {...data, localId, delivery:"Sending"}]);
    socket.timeout(15000).emit("send_message", data, (err, result) => {
      setMessages(list => list.map(m => m.localId !== localId ? m : err || !result?.ok ? {...m, delivery:err ? "Unconfirmed" : "Failed"} : {...result.message, delivery:"Sent"}));
    });
    socket.emit("stop_typing", { room });
    clearTimeout(timer.current);
    setDraft("");
  }

  const brand = <div className="brand"><span className="brand-mark">◎</span> sync<span>cluster.</span></div>;
  const status = <span className={"status " + (connected ? "online" : "")}><i />{connected ? "Connected" : "Reconnecting"}</span>;
  return (
    <main className="cosmos">
      {!joined ? <section className="landing">
        <div className="landing-art" aria-hidden="true">
          <div className="orbit orbit-one"><i /></div><div className="orbit orbit-two"><i /></div><div className="orbit orbit-three"><i /></div><div className="planet" />
          <span className="art-label">01 / THE SOCIAL UNIVERSE</span>
        </div>
        <div className="landing-content">{brand}<span className="eyebrow">YOUR SPACE. YOUR PEOPLE.</span>
          <h1>Find your<br/><em>orbit.</em></h1><p>Different people. Shared spaces. Instant connections. Start a conversation in your own little corner of the universe.</p>
          <form onSubmit={login}><label htmlFor="name">Display name</label><input id="name" value={username} onChange={e => setUsername(e.target.value)} placeholder="What should we call you?" maxLength={40} required/><button className="primary" type="submit">Enter the universe <span>↗</span></button></form>
          <footer>{status}<span>Real-time messaging</span></footer>
        </div>
      </section> : <section className="workspace">
        <aside className={"sidebar " + (sidebar ? "expanded" : "")}>{brand}<div className="side-label">YOUR CLUSTERS <button className="icon-btn" aria-label="Add room" onClick={() => setModal(true)}>+</button></div>
          <nav aria-label="Chat rooms">{rooms.map(value => <button key={value} className={"room " + (room === value ? "active" : "")} onClick={() => selectRoom(value)}><span className="room-icon">#</span><span>{value}</span>{room === value && <i />}</button>)}</nav>
          <button className="join-room" onClick={() => setModal(true)}>+ Join a cluster</button>
          <div className="profile"><span className="avatar" style={avatarStyle(username)}>{initials(username)}</span><div><strong>{username}</strong>{status}</div><button className="icon-btn profile-exit" title="Switch profile" aria-label="Switch profile" onClick={switchProfile}>↪</button></div>
        </aside>
        <section className="chat">
          <header className="chat-header"><button className="icon-btn mobile-menu" aria-label="Toggle rooms" onClick={() => setSidebar(v => !v)}>☰</button><div className="room-icon large">#</div><div><h2>{room || "Your universe"}</h2><small>{room ? members.length + " online" : "Choose a space to connect"}</small></div><div className="header-status">{status}</div>{room && <div className="room-actions"><button className="icon-btn" title="Room members" aria-label="Room members" aria-expanded={showMembers} onClick={() => setShowMembers(v => !v)}>♙</button><button type="button" className="icon-btn" title="Copy room ID" aria-label="Copy room ID" onClick={copyRoom}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button><button type="button" className="icon-btn" title="Remove saved cluster" aria-label="Remove saved cluster" onClick={removeRoom}>−</button></div>}</header>
          {room ? <>{showMembers && <div className="members-panel"><strong>IN YOUR ORBIT · {members.length}</strong>{members.map(u => <div key={u.id}><span className="avatar" style={avatarStyle(u.name)}>{initials(u.name)}</span>{u.name}{u.id === socket.id ? " (You)" : ""}</div>)}</div>}{historyError && <div className="history-error">{historyError} <button onClick={() => setReload(v => v+1)}>Try again</button></div>}<div className="messages" role="log" aria-label="Messages">
            <div className="room-intro"><span>✦</span><h3>Welcome to #{room}</h3><p>Every connection starts with a hello.</p></div>
            {messages.map((msg, i) => { const own = msg.author === username; return <div className={"message-row " + (own ? "own" : "")} key={msg._id || msg.localId || i}><span className="avatar" style={avatarStyle(msg.author)}>{initials(msg.author)}</span><div className="message-content"><div className="message-meta">{own ? "You" : msg.author}<time>{msg.time}</time>{msg.delivery && <small className={"delivery " + msg.delivery.toLowerCase()}>{msg.delivery}</small>}</div><div className="bubble">{msg.message}</div></div></div>; })}
            {typing && <div className="typing"><span>•••</span> {typing} is typing</div>}<div ref={end}/>
          </div><form className="composer" onSubmit={send}><div className="emoji-wrap"><button type="button" className="icon-btn emoji-toggle" aria-label="Choose emoji" aria-expanded={emojiOpen} disabled={!connected || !ready} onClick={() => setEmojiOpen(v => !v)}>☺</button>{emojiOpen && <div className="emoji-panel"><small>ADD A LITTLE STARDUST</small><div>{emojis.map(emoji => <button type="button" key={emoji} onClick={() => insertEmoji(emoji)}>{emoji}</button>)}</div></div>}</div><input ref={inputRef} maxLength={2000} aria-label="Message" value={draft} onChange={changeDraft} placeholder={"Message #" + room} disabled={!connected || !ready}/><button className="primary send" type="submit" disabled={!connected || !ready || !draft.trim()} aria-label="Send message"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/></svg></button></form></> : <div className="empty"><div className="empty-orb">◎</div><h2>Space is better together.</h2><p>Join a cluster to start your conversation.</p><button className="primary" onClick={() => setModal(true)}>Find a cluster ↗</button></div>}
        </section>
      </section>}
      {notice && <div className="toast" role="status">{notice}</div>}
      {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={e => e.stopPropagation()}><button className="icon-btn close" aria-label="Close" onClick={() => setModal(false)}>×</button><span className="eyebrow">NEW CONNECTION</span><h2 id="modal-title">Join a cluster</h2><p>Share the same room ID with a friend to chat together.</p><form onSubmit={addRoom}><label htmlFor="room-id">Room ID</label><input id="room-id" autoFocus value={roomInput} onChange={e => setRoomInput(e.target.value)} placeholder="e.g. 999 or stargazers" maxLength={60} required/><button className="primary" type="submit">Join cluster ↗</button></form></section></div>}
    </main>
  );
}
export default App;
