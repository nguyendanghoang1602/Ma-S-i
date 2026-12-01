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
app.set('trust proxy', 1);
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

let activePublicUrl = null;

// REST API Endpoints
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: Date.now(),
    activeRooms: roomManager.rooms.size,
    publicUrl: activePublicUrl
  });
});

app.get('/api/public-url', (req, res) => {
  res.json({
    localUrl: `http://localhost:${PORT}`,
    publicUrl: activePublicUrl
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
  const os = require('os');
  const fs = require('fs');
  const { exec } = require('child_process');
  const localUrl = `http://localhost:${PORT}`;

  const openBrowser = (url) => {
    if (process.env.NO_OPEN === '1') return;
    const cmd = process.platform === 'win32'
      ? `start "" "${url}"`
      : (process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`);
    exec(cmd, () => {});
  };

  let activeTunnel = null;
  const cleanup = () => {
    if (activeTunnel) {
      try { activeTunnel.stop(); } catch (_) {}
      activeTunnel = null;
    }
  };
  process.on('SIGINT', () => { cleanup(); process.exit(0); });
  process.on('SIGTERM', () => { cleanup(); process.exit(0); });
  process.on('exit', cleanup);

  const startPublicTunnel = async () => {
    if (process.env.NO_TUNNEL === '1') return;
    try {
      const cf = require('cloudflared');
      if (!fs.existsSync(cf.bin)) {
        console.log('⏳ Đang chuẩn bị đường truyền công khai Cloudflare...');
        await cf.install(cf.bin);
      }
      const token = process.env.CLOUDFLARE_TUNNEL_TOKEN;
      // Always target 127.0.0.1 explicitly on Windows so cloudflared doesn't hit IPv6 ::1 connection refused
      const localIpv4Url = `http://127.0.0.1:${PORT}`;
      activeTunnel = token
        ? cf.Tunnel.withToken(token)
        : cf.Tunnel.quick(localIpv4Url);

      let pendingPublicUrl = null;
      let isTunnelConnected = false;
      let verified = false;

      const verifyAndAnnounce = async () => {
        if (!pendingPublicUrl || !isTunnelConnected || verified) return;
        verified = true;
        for (let attempt = 1; attempt <= 8; attempt++) {
          await new Promise(r => setTimeout(r, attempt === 1 ? 1200 : 1500));
          try {
            const resp = await fetch(`${pendingPublicUrl}/api/health`);
            if (resp.ok) {
              activePublicUrl = pendingPublicUrl;
              console.log('====================================================');
              console.log('✅ LINK CÔNG KHAI ĐÃ SẴN SÀNG (Click để chơi / Gửi bạn bè):');
              console.log(`👉 ${pendingPublicUrl}`);
              console.log('====================================================\n');
              return;
            }
          } catch (_) {}
        }
        // Fallback print even if local DNS lags behind remote visitors
        activePublicUrl = pendingPublicUrl;
        console.log('====================================================');
        console.log('🌍 LINK CÔNG KHAI (Gửi cho bạn bè hoặc thử mở lại sau 5s):');
        console.log(`👉 ${pendingPublicUrl}`);
        console.log('⚠️ Nếu máy bạn không mở được link này do DNS nhà mạng, bạn vẫn chơi bằng http://localhost:3000 còn bạn bè mở link trên.');
        console.log('====================================================\n');
      };

      activeTunnel.on('url', (publicUrl) => {
        pendingPublicUrl = publicUrl;
        verifyAndAnnounce();
      });

      activeTunnel.on('connected', () => {
        isTunnelConnected = true;
        verifyAndAnnounce();
      });

      activeTunnel.on('error', (err) => {
        console.warn('⚠️ Không thể tạo link công khai tự động:', err.message);
      });
    } catch (err) {
      console.warn('⚠️ Bỏ qua tunnel công khai:', err.message);
    }
  };

  server.on('error', async (err) => {
    if (err.code === 'EADDRINUSE') {
      let existingPublicUrl = null;
      try {
        const res = await fetch(`${localUrl}/api/health`);
        if (res.ok) {
          const data = await res.json();
          existingPublicUrl = data.publicUrl || null;
        }
      } catch (_) {}

      console.log('\n====================================================');
      console.log('✅ Máy chủ Lũ Sói Gian Ác đang chạy sẵn!');
      console.log(`🌐 Link chơi trên máy : ${localUrl}`);
      if (existingPublicUrl) {
        console.log(`👉 Link công khai     : ${existingPublicUrl}`);
      } else {
        console.log('ℹ️ Nếu bạn muốn Terminal này tự tạo link công khai mới, hãy tắt server đang chạy ngầm trước.');
      }
      console.log('====================================================\n');
      openBrowser(existingPublicUrl || localUrl);
      process.exit(0);
    }
    throw err;
  });

  server.listen(PORT, '0.0.0.0', () => {
    const nets = os.networkInterfaces();
    const lanUrls = [];
    for (const iface of Object.values(nets)) {
      for (const addr of iface || []) {
        if (addr.family === 'IPv4' && !addr.internal) {
          lanUrls.push(`http://${addr.address}:${PORT}`);
        }
      }
    }

    console.log('\n====================================================');
    console.log('🐺 LŨ SÓI GIAN ÁC - SERVER ĐÃ SẴN SÀNG!');
    console.log(`🌐 Link chơi trên máy : ${localUrl}`);
    if (lanUrls.length > 0) {
      console.log(`📡 Link mạng LAN      : ${lanUrls.join(' | ')}`);
    }
    console.log('⏳ Đang tạo link web công khai cho bạn bè...');
    console.log('====================================================\n');

    openBrowser(localUrl);
    startPublicTunnel();
  });
}

module.exports = { app, server, io, roomManager };
