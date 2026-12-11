# SyncCluster

**Find your orbit.** A real-time, multi-room messaging application with a responsive cosmic-themed interface.

[Live demo](https://sync-cluster.vercel.app) · [Backend health](https://synccluster.onrender.com/health)

## Screenshots

### Landing page

![SyncCluster landing page](docs/screenshots/landing.png)

### Chat workspace

![SyncCluster multi-room chat workspace](docs/screenshots/workspace.png)

## Features

- Instant room-based messaging with Socket.IO
- Persistent chat history in MongoDB Atlas (latest 200 messages loaded on joining)
- Live participant count, member list and typing indicators
- Message save acknowledgements with Sending, Sent, Failed and Unconfirmed states
- Automatic reconnection and room rejoining
- Responsive interface, emoji picker, custom avatars and saved rooms
- Server-side input validation and basic per-connection rate limiting

## Architecture

```mermaid
flowchart LR
    U[Browser] <-->|HTTPS| F[React / Vercel]
    F <-->|Socket.IO| B[Node.js + Express / Render]
    B <-->|Mongoose| D[(MongoDB Atlas)]
```

The browser joins a room using a display name and room ID. The server tracks one active room per socket, loads its recent history and broadcasts presence updates. When a message is sent, the server validates the request, saves the message to MongoDB and broadcasts it to other participants. The sender receives an acknowledgement after the save succeeds.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, CSS, Socket.IO client |
| Backend | Node.js, Express, Socket.IO |
| Database | MongoDB Atlas, Mongoose |
| Deployment | Vercel (frontend), Render (backend) |

## Run locally

Prerequisites: Git, Node.js 22 LTS, npm and a MongoDB database.

```bash
git clone https://github.com/Ojashwi-06/SyncCluster.git
cd SyncCluster
```

### Backend

```bash
cd chat-app-server
npm ci
```

Create a local `.env` file in this directory:

```dotenv
MONGO_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER/YOUR_DATABASE
CLIENT_ORIGIN=http://localhost:3000
PORT=5000
```

```bash
node index.js
```

The server waits for the database connection before listening. Check http://localhost:5000/health for database readiness.

### Frontend

In a separate terminal, from the repository root:

```bash
cd chat-app-client
npm ci
npm start
```

Open http://localhost:3000. The client defaults to http://localhost:5000; set `REACT_APP_SERVER_URL` in the client environment to use a different backend.

## Repository layout

```text
SyncCluster/
├── chat-app-client/
│   ├── public/
│   ├── src/
│   └── package.json
├── chat-app-server/
│   ├── models/Message.js
│   ├── index.js
│   └── package.json
├── docs/screenshots/
└── README.md
```

## Deployment and verification

The frontend is hosted on Vercel and the backend on Render. Production uses a separate MongoDB demo database. Configure the backend's `MONGO_URI` and `CLIENT_ORIGIN`, and the frontend's `REACT_APP_SERVER_URL` through hosting environment settings. Never commit credentials.

Manual production checks passed: connection, room joining, bidirectional messaging, save acknowledgement, presence, typing, history after refresh, room switching, mobile use and operation with local servers stopped.

## Demo limitations

- Display names are not authenticated; anyone who knows a room ID can join and read its recent messages. Do not share sensitive information.
- Rate limits are per connection and are not comprehensive abuse prevention.
- Presence is maintained by a single backend instance.
- Free hosting may introduce cold-start delays.
- Formal load and security testing have not been performed.

Future work: authenticated identities, private rooms, history pagination, stronger abuse controls and automated integration tests.

## Author

**Ojashwi Tomar** — B.Tech Computer Science and Engineering, NIT Delhi.

Developed independently as a full-stack project exploring event-driven communication.
