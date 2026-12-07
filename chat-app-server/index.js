const express= require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();//load variables from .env file

const Message = require('./models/Message');//import the Message model
const app = express();
app.use(cors());

//create an http server using express to wrap around it and then pass it to socket.io
const server = http.createServer(app);

const io=new Server(server ,{
    cors: {
        origin: "http://localhost:3000",
        methods: ["GET", "POST"]
    }
});
//connect to mongoDb
mongoose.connect(process.env.MONGO_URI)
.then(() => console.log('Succesfully Connected to MongoDB'))
.catch((err) => console.error('MongoDB connection error:', err));


// 3. Listen for incoming WebSocket connections from clients
io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Listen for when a user joins a specific room
    socket.on('join_room', async (data) => {
        const { room, username } = data;
        socket.join(room);
        console.log(`👤 User ${username} joined room: ${room}`);

        try {
            // Fetch previous chats for this specific room, sorted chronologically
            const existingMessages = await Message.find({ room }).sort({ createdAt: 1 });
            // Send the history back ONLY to the single user who just joined
            socket.emit("load_history", existingMessages);
        } catch (error) {
            console.error("Error fetching message history:", error);
        }
    });

    socket.on('send_message', async (data) => {
        console.log("📥 Backend received send_message event payload:", data);
        try {
            // Save the message to the database
            const newMessage = new Message({
                room: data.room,
                author: data.author,
                message: data.message,
                time: data.time
            });
           const savedMessage = await newMessage.save(); 
            // 👇 ADD THIS LINE TO VERIFY SUCCESSFUL DATABASE SAVE
            console.log("💾 Successfully written to Atlas! Document ID:", savedMessage._id);
            
            socket.to(data.room).emit('receive_message', data);
        } catch (error) {
            // 👇 THIS WILL PRINT THE EXACT DATABASE REJECTION REASON IF IT FAILS
            console.error("❌ CRITICAL: Error saving message to database:", error);
        }
    });

    // new event listeners
    socket.on('typing',(data) => {
        socket.to(data.room).emit('display_typing', data.username);
    });

    socket.on('stop_typing',(data) => {
        socket.to(data.room).emit('hide_typing');
    });
    // Handle user disconnecting
    socket.on('disconnect', () => {
        console.log(`❌ User disconnected: ${socket.id}`);
    });
});

// 4. Start the server
const PORT = 5000;
server.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});