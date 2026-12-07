import React, { useState, useEffect, useRef } from "react";
import io from "socket.io-client";

// Connect to our Node.js backend server
const socket = io.connect("http://localhost:5000");

function App() {
  const [username, setUsername] = useState("");
  const [joined, setJoined] = useState(false);
  const [activeRoom, setActiveRoom] = useState("");
  const [message, setMessage] = useState("");
  const [messageList, setMessageList] = useState([]);

  const [myRooms, setMyRooms] = useState(() => {
    // Retrieve rooms from localStorage if available
    const storedRooms = localStorage.getItem("chatRooms");
    return storedRooms ? JSON.parse(storedRooms) : [];
  });

  const [typingUser, setTypingUser] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  const handleLogin = () => {
    if (username.trim() !== "") {
      setJoined(true);
      if (myRooms.length > 0) {
        setActiveRoom(myRooms[0]); // Set the first room as active if available
      }
    }
  };

  // ➕ Triggers the room addition prompt
  const addNewRoomPrompt = () => {
    const newRoomId = prompt(
      "Enter a Room ID to create or join (e.g., 777, dev-team):",
    );
    if (newRoomId && newRoomId.trim() !== "") {
      const cleanRoomId = newRoomId.trim();

      // Ensure no duplicate strings enter our array index
      if (!myRooms.includes(cleanRoomId)) {
        setMyRooms([...myRooms, cleanRoomId]);
      }
      switchActiveRoom(cleanRoomId);
    }
  };

  // 🔄 Handles clean room-switching data mechanics
  const switchActiveRoom = (roomName) => {
    if (roomName === activeRoom) return;

    // Reset current UI pane states immediately to give a snappy transition feel
    setMessageList([]);
    setIsTyping(false);
    setTypingUser("");

    // instruct backend socket cluster to transition the stream context
    socket.emit("join_room", { room: roomName, username });
    setActiveRoom(roomName);
  };

  const sendMessage = () => {
    if (message.trim() !== "" && activeRoom) {
      const messageData = {
        room: activeRoom,
        author: username, // Use the entered username as the author
        message: message,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      //send message to backend
      socket.emit("send_message", messageData);
      socket.emit("stop_typing", { room: activeRoom }); // Emit typing event when sending a message
      //add it to our own screen manually
      setMessageList((list) => [...list, messageData]);
      setMessage(""); // clear input box
    }
  };
  //detect when the curent user is typing
  const handleInputChange = (e) => {
    setMessage(e.target.value);
    if (e.target.value !== "") {
      socket.emit("typing", { room: activeRoom, username }); // Emit typing event when user starts typing
    } else {
      socket.emit("stop_typing", { room: activeRoom }); // Emit stop typing event when input is cleared
    }
  };
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messageList, isTyping]);

  useEffect(() => {
    if (!activeRoom) return; // Don't join if no room is active

    // Listen for incoming messages from the backend
    const handleReceiveMessage = (data) => {
      if (data.room === activeRoom) {
        setMessageList((list) => [...list, data]);
      }
    };

    //listen for other users typing
    const handleDisplayTyping = (typingUsername) => {
      setTypingUser(typingUsername);
      setIsTyping(true);
    };

    const handleHideTyping = () => {
      setIsTyping(false);
      setTypingUser("");
    };

    socket.on("receive_message", handleReceiveMessage);
    socket.on("load_history", (history) => setMessageList(history));
    socket.on("display_typing", handleDisplayTyping);
    socket.on("hide_typing", handleHideTyping);

    // Clean up the event listener when the component unmounts
    return () => {
      socket.off("receive_message", handleReceiveMessage);
      socket.off("load_history");
      socket.off("display_typing", handleDisplayTyping);
      socket.off("hide_typing", handleHideTyping);
    };
  }, [activeRoom]); // Re-run effect when activeRoom changes

  return (
    <div style={styles.container}>
      {!joined ? (
        /* 🚪 STEP 1: CHOOSE PROFILE IDENTITY */
        <div style={styles.loginCard}>
          <h2 style={styles.title}>❄️ FrostChat</h2>
          <p style={styles.subtitle}>
            Enter your profile name to open your communication console
          </p>

          <input
            type="text"
            placeholder="Your Display Name..."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={styles.input}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          />
          <button onClick={handleLogin} style={styles.loginBtn}>
            Access Workspace
          </button>
        </div>
      ) : (
        /* 🛠️ STEP 2: FULL-SCALE MULTI-ROOM PERSISTENT DASHBOARD */
        <div style={styles.appWorkspace}>
          {/* 🗂️ SIDEBAR SECTION */}
          <div style={styles.sidebar}>
            <div style={styles.sidebarHeader}>
              <h3 style={styles.workspaceTitle}>🌐 Chat Workspace</h3>
              <div style={styles.userPresence}>
                <span style={styles.onlineDot}>●</span> {username}
              </div>
            </div>

            <div style={styles.channelList}>
              <div style={styles.sidebarSectionRow}>
                <span style={styles.categoryLabel}>MY ROOMS</span>
                <button
                  onClick={addNewRoomPrompt}
                  style={styles.addRoomBtn}
                  title="Join or Create Room"
                >
                  ＋
                </button>
              </div>

              {myRooms.length === 0 ? (
                <p style={styles.emptySidebarText}>
                  No rooms added yet. Click ＋ above to start chatting!
                </p>
              ) : (
                myRooms.map((roomName) => {
                  const isActive = roomName === activeRoom;
                  return (
                    <div
                      key={roomName}
                      onClick={() => switchActiveRoom(roomName)}
                      style={{
                        ...styles.channelItem,
                        backgroundColor: isActive ? "#4C566A" : "transparent",
                        color: isActive ? "#ECEFF4" : "#D8DEE9",
                        fontWeight: isActive ? "bold" : "normal",
                      }}
                    >
                      <span style={styles.hashTag}>#</span> {roomName}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 💬 CENTRAL ACTIVE CHAT STREAM HEADER/PANE */}
          <div style={styles.chatPane}>
            {activeRoom ? (
              <>
                <div style={styles.chatHeader}>
                  <div>
                    <h3 style={{ margin: 0, color: "#E5E9F0" }}>
                      #{activeRoom}
                    </h3>
                    <span style={styles.headerStatus}>
                      ● connection active · isolated cloud session
                    </span>
                  </div>
                </div>

                <div style={styles.chatBody}>
                  {messageList.map((msg, index) => {
                    const isMe = msg.author === username;
                    return (
                      <div
                        key={index}
                        style={{
                          ...styles.messageRow,
                          justifyContent: isMe ? "flex-end" : "flex-start",
                        }}
                      >
                        <div
                          style={{
                            ...styles.messageBubble,
                            backgroundColor: isMe ? "#81A1C1" : "#4C566A",
                          }}
                        >
                          {!isMe && (
                            <span style={styles.messageAuthor}>
                              {msg.author}
                            </span>
                          )}
                          <p
                            style={{
                              ...styles.messageText,
                              color: isMe ? "#2E3440" : "#ECEFF4",
                            }}
                          >
                            {msg.message}
                          </p>
                          <span
                            style={{
                              ...styles.messageTime,
                              color: isMe ? "#434C5E" : "#D8DEE9",
                            }}
                          >
                            {msg.time}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {isTyping && (
                    <div style={styles.typingIndicator}>
                      <span style={{ fontStyle: "italic" }}>
                        {typingUser} is typing...
                      </span>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div style={styles.chatFooter}>
                  <input
                    type="text"
                    placeholder={`Message #${activeRoom}`}
                    value={message}
                    onChange={handleInputChange}
                    onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                    style={styles.chatInput}
                  />
                  <button onClick={sendMessage} style={styles.sendBtn}>
                    Send
                  </button>
                </div>
              </>
            ) : (
              /* 🛋️ BLANK LANDING STATE (Prevents reading values from undefined active channels) */
              <div style={styles.emptyContainer}>
                <div style={{ textAlign: "center", color: "#4C566A" }}>
                  <span style={{ fontSize: "50px" }}>💬</span>
                  <h3 style={{ color: "#D8DEE9", marginTop: "10px" }}>
                    No Active Chat
                  </h3>
                  <p
                    style={{
                      fontSize: "14px",
                      maxWidth: "280px",
                      margin: "5px auto 0 auto",
                      lineHeight: "1.4",
                    }}
                  >
                    Select a room from your sidebar or click the ＋ button to
                    spin up or join an isolated cloud cluster.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* 🎨 THE CLEAN NORDIC ICE DESIGN STYLES */
const styles = {
  container: {
    backgroundColor: "#2E3440",
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontFamily: '"Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    margin: 0,
  },
  loginCard: {
    backgroundColor: "#3B4252",
    padding: "40px",
    borderRadius: "12px",
    boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
    width: "340px",
    textAlign: "center",
    border: "1px solid #4C566A",
  },
  title: { color: "#ECEFF4", fontSize: "28px", margin: "0 0 10px 0" },
  subtitle: {
    color: "#D8DEE9",
    fontSize: "14px",
    marginBottom: "25px",
    lineHeight: "1.4",
  },
  input: {
    width: "90%",
    padding: "12px",
    marginBottom: "15px",
    borderRadius: "6px",
    border: "1px solid #4C566A",
    backgroundColor: "#2E3440",
    color: "#ECEFF4",
    fontSize: "15px",
    outline: "none",
  },
  loginBtn: {
    width: "98%",
    padding: "12px",
    borderRadius: "6px",
    border: "none",
    backgroundColor: "#88C0D0",
    color: "#2E3440",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  appWorkspace: {
    width: "900px",
    height: "650px",
    backgroundColor: "#3B4252",
    borderRadius: "12px",
    display: "flex",
    boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
    border: "1px solid #4C566A",
    overflow: "hidden",
  },
  sidebar: {
    width: "240px",
    backgroundColor: "#2E3440",
    borderRight: "1px solid #4C566A",
    display: "flex",
    flexDirection: "column",
    padding: "20px 0",
  },
  sidebarHeader: {
    padding: "0 20px 20px 20px",
    borderBottom: "1px solid #3B4252",
  },
  workspaceTitle: { margin: 0, color: "#ECEFF4", fontSize: "16px" },
  userPresence: {
    fontSize: "13px",
    color: "#A3BE8C",
    marginTop: "6px",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  onlineDot: { fontSize: "10px" },
  channelList: {
    padding: "20px 10px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    overflowY: "auto",
  },
  sidebarSectionRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "0 10px",
    marginBottom: "8px",
  },
  categoryLabel: {
    fontSize: "11px",
    fontWeight: "bold",
    color: "#4C566A",
    letterSpacing: "1px",
  },
  addRoomBtn: {
    background: "none",
    border: "none",
    color: "#88C0D0",
    cursor: "pointer",
    fontSize: "16px",
    fontWeight: "bold",
    padding: "0 4px",
    outline: "none",
  },
  emptySidebarText: {
    color: "#4C566A",
    fontSize: "12px",
    padding: "0 10px",
    lineHeight: "1.4",
    margin: "5px 0",
  },
  channelItem: {
    padding: "8px 12px",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "14px",
    display: "flex",
    alignItems: "center",
    transition: "all 0.15s ease",
  },
  hashTag: { color: "#4C566A", marginRight: "8px", fontWeight: "bold" },
  chatPane: { flex: 1, display: "flex", flexDirection: "column" },
  emptyContainer: {
    flex: 1,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#232831",
  },
  chatHeader: {
    padding: "17px 20px",
    backgroundColor: "#2E3440",
    borderBottom: "1px solid #4C566A",
  },
  headerStatus: { color: "#A3BE8C", fontSize: "12px" },
  chatBody: {
    flex: 1,
    overflowY: "auto",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    backgroundColor: "#232831",
  },
  messageRow: { display: "flex", width: "100%" },
  messageBubble: {
    maxWidth: "70%",
    padding: "10px 14px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
  },
  messageAuthor: {
    display: "block",
    fontSize: "11px",
    color: "#81A1C1",
    fontWeight: "bold",
    marginBottom: "4px",
  },
  messageText: {
    margin: 0,
    fontSize: "15px",
    wordBreak: "break-word",
    lineHeight: "1.4",
  },
  messageTime: {
    display: "block",
    textAlign: "right",
    fontSize: "10px",
    marginTop: "4px",
  },
  chatFooter: {
    padding: "15px",
    backgroundColor: "#2E3440",
    display: "flex",
    gap: "10px",
    borderTop: "1px solid #4C566A",
  },
  chatInput: {
    flex: 1,
    padding: "12px",
    backgroundColor: "#3B4252",
    border: "1px solid #4C566A",
    borderRadius: "6px",
    color: "#ECEFF4",
    fontSize: "15px",
    outline: "none",
  },
  sendBtn: {
    padding: "0 20px",
    backgroundColor: "#81A1C1",
    color: "#2E3440",
    border: "none",
    borderRadius: "6px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  typingIndicator: {
    display: "flex",
    alignItems: "center",
    color: "#D8DEE9",
    fontSize: "13px",
  },
};

export default App;
