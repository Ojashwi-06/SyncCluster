# SyncCluster

A real-time, multi-room chat application that enables users to communicate instantly through dedicated chat rooms. Built using React, Node.js, Express and Socket.IO, SyncCluster demonstrates full-stack development and event-driven communication using WebSockets.

## Features

- Real-time messaging between connected users.
- Multi-room chat functionality.
- Room-based message broadcasting.
- Bidirectional communication using Socket.IO.
- Independent client and server architecture.
- Interactive React-based user interface.

## Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend development |
| Node.js | Backend runtime environment |
| Express.js | Server-side framework |
| Socket.IO | Real-time communication |
| JavaScript | Application logic |
| HTML & CSS | User interface and styling |

## System Architecture

```text
React Client
     |
     | Socket.IO / WebSocket
     |
Node.js + Express Server
     |
     | Room-based event broadcasting
     |
Connected Clients
```

The client establishes a connection with the backend using Socket.IO. When a user sends a message, the server processes the corresponding event and broadcasts the message to the appropriate chat room.

This architecture enables real-time communication without requiring continuous page refreshes or repeated HTTP requests.

## Project Structure

```text
SyncCluster/
├── chat-app-client/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── package-lock.json
│
├── chat-app-server/
│   ├── package.json
│   └── package-lock.json
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

Make sure the following tools are installed:

- Node.js
- npm
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/YOUR_USERNAME/SyncCluster.git
cd SyncCluster
```

### Backend Setup

Open a terminal and navigate to the server directory:

```bash
cd chat-app-server
npm install
npm start
```

### Frontend Setup

Open a separate terminal from the project root:

```bash
cd chat-app-client
npm install
npm start
```

Open the local URL displayed in the frontend terminal to access the application.

Both the client and server must be running simultaneously for real-time messaging to work.

## How It Works

1. The user connects to the application through the React frontend.
2. A Socket.IO connection is established with the backend server.
3. The user joins a chat room.
4. Messages are transmitted to the server through socket events.
5. The server broadcasts messages to the corresponding room.
6. Connected clients receive and display messages in real time.

## Key Technical Concepts

- Event-driven architecture
- WebSocket-based communication
- Socket connection management
- Room-based message broadcasting
- Client-server architecture
- React state management
- Full-stack application integration

## Future Improvements

- User authentication and authorization.
- Persistent message storage.
- Private messaging.
- Online presence indicators.
- File and media sharing.
- Cloud deployment.

## Author

**Ojashwi Tomar**

B.Tech — Computer Science and Engineering  
National Institute of Technology Delhi

---

Developed independently as a full-stack project to explore real-time communication and event-driven application development.