/**
 * Agrou Werewolf Server Entrypoint
 * Express HTTP + Socket.IO Server
 */

const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');

const { RoomManager } = require('./src/game/RoomManager');
const { setupSocketHandlers } = require('./src/socket/socketHandler');
const { ROLE_DEFINITIONS } = require('./src/game/RoleSystem');

const app = express();
const server = http.createServer(app);

// Enable CORS and JSON
app.use(cors({ origin: '*' }));
app.use(express.json());

// Setup Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const roomManager = new RoomManager();
setupSocketHandlers(io, roomManager);

const PORT = process.env.PORT || 3000;

// Static client hosting if client build or static files exist
const clientBuildPath = path.join(__dirname, '../client/dist');
const clientStaticPath = path.join(__dirname, '../client');

app.use(express.static(clientBuildPath));
app.use(express.static(clientStaticPath));
app.use('/node_modules', express.static(path.join(__dirname, '../node_modules')));

// REST API Endpoints
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: Date.now(),
    activeRooms: roomManager.rooms.size
  });
});

app.get('/api/roles', (req, res) => {
  res.json({
    roles: Object.values(ROLE_DEFINITIONS)
  });
});

app.get('/api/rooms', (req, res) => {
  res.json({
    rooms: roomManager.getAllRoomsSummary()
  });
});

app.post('/api/rooms', (req, res) => {
  const { hostName, avatar, roomName, settings } = req.body || {};
  const hostId = `host_${Date.now()}`;
  const room = roomManager.createRoom({
    hostId,
    hostName: hostName || 'Game Host',
    avatar,
    roomName,
    settings
  });
  res.json({
    success: true,
    room: roomManager.getPublicRoomSummary(room)
  });
});

// Fallback to client index.html for SPA routing if available
app.get('*', (req, res) => {
  const indexHtml = path.join(clientBuildPath, 'index.html');
  const indexFallback = path.join(clientStaticPath, 'index.html');
  const fs = require('fs');

  if (fs.existsSync(indexHtml)) {
    res.sendFile(indexHtml);
  } else if (fs.existsSync(indexFallback)) {
    res.sendFile(indexFallback);
  } else {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head><title>Agrou 3D Werewolf Server</title></head>
        <body style="font-family: sans-serif; background: #121214; color: #fff; padding: 2rem; text-align: center;">
          <h1>🐺 Agrou 3D Werewolf Server</h1>
          <p>Backend Socket.IO & Game Engine is running smoothly on port ${PORT}!</p>
          <p>Health check: <a href="/api/health" style="color: #4caf50;">/api/health</a> | Roles: <a href="/api/roles" style="color: #4caf50;">/api/roles</a></p>
        </body>
      </html>
    `);
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`🐺 Agrou Werewolf Server listening on http://localhost:${PORT}`);
    console.log(`📡 Socket.IO initialized ready for game rooms`);
  });
}

module.exports = { app, server, io, roomManager };
