import React, { useState, useEffect, useRef } from "react";
import io from "socket.io-client";
import "./App.css";

const socket = io.connect(process.env.REACT_APP_SERVER_URL || "http://localhost:5000");
const initials = name => (name || "?").slice(0, 2).toUpperCase();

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
  const [connected, setConnected] = useState(socket.connected);
  const [modal, setModal] = useState(false);
  const [roomInput, setRoomInput] = useState("");
  const [sidebar, setSidebar] = useState(false);
  const end = useRef(null);
  const timer = useRef(null);

  useEffect(() => { localStorage.setItem("chatRooms", JSON.stringify(rooms)); }, [rooms]);
  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => { setConnected(false); setTyping(""); };
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    return () => { socket.off("connect", onConnect); socket.off("disconnect", onDisconnect); };
  }, []);
  useEffect(() => {
    if (!joined || !room || !connected) return;
    const receive = data => { if (data.room === room) setMessages(list => [...list, data]); };
    const history = data => { if (Array.isArray(data)) setMessages(data.filter(item => item.room === room)); };
    const show = name => setTyping(name);
    const hide = () => setTyping("");
    socket.on("receive_message", receive);
    socket.on("load_history", history);
    socket.on("display_typing", show);
    socket.on("hide_typing", hide);
    socket.emit("join_room", { room, username });
    return () => {
      clearTimeout(timer.current);
      socket.emit("stop_typing", { room });
      socket.off("receive_message", receive);
      socket.off("load_history", history);
      socket.off("display_typing", show);
      socket.off("hide_typing", hide);
    };
  }, [joined, room, username, connected]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);
  useEffect(() => {
    if (!modal) return;
    const escape = e => { if (e.key === "Escape") setModal(false); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [modal]);

  function selectRoom(value) {
    if (value !== room) { setMessages([]); setTyping(""); setDraft(""); setRoom(value); }
    setSidebar(false);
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
    if (!connected || !room) return;
    if (value.trim()) {
      socket.emit("typing", { room, username });
      timer.current = setTimeout(() => socket.emit("stop_typing", { room }), 1200);
    } else socket.emit("stop_typing", { room });
  }
  function send(e) {
    e.preventDefault();
    if (!draft.trim() || !room || !connected) return;
    const data = { room, author: username, message: draft.trim(), time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
    socket.emit("send_message", data);
    socket.emit("stop_typing", { room });
    clearTimeout(timer.current);
    setMessages(list => [...list, data]); setDraft("");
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
          <div className="profile"><span className="avatar">{initials(username)}</span><div><strong>{username}</strong>{status}</div></div>
        </aside>
        <section className="chat">
          <header className="chat-header"><button className="icon-btn mobile-menu" aria-label="Toggle rooms" onClick={() => setSidebar(v => !v)}>☰</button><div className="room-icon large">#</div><div><h2>{room || "Your universe"}</h2><small>{room ? "Cluster conversation" : "Choose a space to connect"}</small></div><div className="header-status">{status}</div></header>
          {room ? <><div className="messages" role="log" aria-label="Messages">
            <div className="room-intro"><span>✦</span><h3>Welcome to #{room}</h3><p>Every connection starts with a hello.</p></div>
            {messages.map((msg, i) => { const own = msg.author === username; return <div className={"message-row " + (own ? "own" : "")} key={msg._id || i}><span className="avatar">{initials(msg.author)}</span><div className="message-content"><div className="message-meta">{own ? "You" : msg.author}<time>{msg.time}</time></div><div className="bubble">{msg.message}</div></div></div>; })}
            {typing && <div className="typing"><span>•••</span> {typing} is typing</div>}<div ref={end}/>
          </div><form className="composer" onSubmit={send}><input aria-label="Message" value={draft} onChange={changeDraft} placeholder={"Message #" + room} disabled={!connected}/><button className="primary send" type="submit" disabled={!connected || !draft.trim()} aria-label="Send message">➤</button></form></> : <div className="empty"><div className="empty-orb">◎</div><h2>Space is better together.</h2><p>Join a cluster to start your conversation.</p><button className="primary" onClick={() => setModal(true)}>Find a cluster ↗</button></div>}
        </section>
      </section>}
      {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={e => e.stopPropagation()}><button className="icon-btn close" aria-label="Close" onClick={() => setModal(false)}>×</button><span className="eyebrow">NEW CONNECTION</span><h2 id="modal-title">Join a cluster</h2><p>Share the same room ID with a friend to chat together.</p><form onSubmit={addRoom}><label htmlFor="room-id">Room ID</label><input id="room-id" autoFocus value={roomInput} onChange={e => setRoomInput(e.target.value)} placeholder="e.g. 999 or stargazers" maxLength={60} required/><button className="primary" type="submit">Join cluster ↗</button></form></section></div>}
    </main>
  );
}
export default App;
