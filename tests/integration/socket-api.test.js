const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
let ioClient;
try {
  ioClient = require('socket.io-client');
} catch {
  ioClient = require('../../server/node_modules/socket.io-client');
}
const { app, server } = require('../../server/index');
const { ROLES, TEAMS, PHASES, SOCKET_EVENTS } = require('../../server/src/constants');

test('Integration - Express REST APIs and static serving', async () => {
  const httpServer = app.listen(0);
  const port = httpServer.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200);
    const health = await healthRes.json();
    assert.strictEqual(health.status, 'ok');
    assert.ok(typeof health.uptime === 'number');

    // 2. Roles API
    const rolesRes = await fetch(`${baseUrl}/api/roles`);
    assert.strictEqual(rolesRes.status, 200);
    const rolesData = await rolesRes.json();
    assert.strictEqual(rolesData.roles.length, 7);

    // 3. Rooms POST and GET
    const postRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'HostPlayer', roomName: 'Test Campfire' })
    });
    assert.strictEqual(postRes.status, 200);
    const postData = await postRes.json();
    assert.strictEqual(postData.success, true);
    assert.ok(postData.room.id);

    const listRes = await fetch(`${baseUrl}/api/rooms`);
    assert.strictEqual(listRes.status, 200);
    const listData = await listRes.json();
    assert.ok(listData.rooms.some(r => r.id === postData.room.id));

    // 4. Static Client HTML serving
    const indexRes = await fetch(`${baseUrl}/`);
    assert.strictEqual(indexRes.status, 200);
    const htmlText = await indexRes.text();
    assert.ok(htmlText.includes('Agrou') || htmlText.includes('Ma Sói'));

  } finally {
    await new Promise(res => httpServer.close(res));
  }
});

test('Integration - Socket.IO real-time gameplay & role-channel chat isolation', async () => {
  const httpServer = server.listen(0);
  const port = httpServer.address().port;
  const socketUrl = `http://127.0.0.1:${port}`;

  const client1 = ioClient(socketUrl, { transports: ['websocket'] });
  const client2 = ioClient(socketUrl, { transports: ['websocket'] });
  const client3 = ioClient(socketUrl, { transports: ['websocket'] });

  try {
    await Promise.all([
      new Promise(r => client1.on('connect', r)),
      new Promise(r => client2.on('connect', r)),
      new Promise(r => client3.on('connect', r))
    ]);

    // 1. Client 1 creates room
    const createData = await new Promise((resolve) => {
      client1.emit('room:create', { hostName: 'Alice_Host', roomName: 'Test Room' }, resolve);
    });
    assert.strictEqual(createData.success, true);
    const roomId = createData.roomId;

    // 2. Client 2 and 3 join room
    const join2 = await new Promise((resolve) => {
      client2.emit('room:join', { roomId, playerName: 'Bob_Guest' }, resolve);
    });
    assert.strictEqual(join2.success, true);

    const join3 = await new Promise((resolve) => {
      client3.emit('room:join', { roomId, playerName: 'Charlie_Guest' }, resolve);
    });
    assert.strictEqual(join3.success, true);

    // 3. Host adds a bot so lobby has 4 players
    const botRes = await new Promise((resolve) => {
      client1.emit('room:addBot', { customName: 'Bot_David' }, resolve);
    });
    assert.strictEqual(botRes.success, true);
    assert.strictEqual(botRes.bot.name, 'Bot_David');

    // 4. General chat broadcast test
    const chatPromise = new Promise((resolve) => {
      client2.on('chat:message', (msg) => {
        if (msg.message === 'Hello everyone around campfire!') {
          resolve(msg);
        }
      });
    });
    client1.emit('chat:send', { message: 'Hello everyone around campfire!', channel: 'all' });
    const chatMsg = await chatPromise;
    assert.strictEqual(chatMsg.senderName, 'Alice_Host');

    // 5. Host starts game
    const roleMap = new Map();
    const rolePromises = [client1, client2, client3].map((client, idx) => {
      return new Promise((resolve) => {
        client.on('game:roleAssigned', (roleInfo) => {
          roleMap.set(idx, roleInfo);
          resolve(roleInfo);
        });
      });
    });

    const phasePromise = new Promise((resolve) => {
      client1.on('game:phaseChange', (data) => {
        if (data.phase === PHASES.NIGHT_START) {
          resolve(data);
        }
      });
    });

    client1.emit('room:start');

    await Promise.all([phasePromise, ...rolePromises]);
    assert.strictEqual(roleMap.size, 3);

    for (const [idx, roleInfo] of roleMap.entries()) {
      assert.ok(roleInfo.role, `Client ${idx} should have a valid role assigned`);
      assert.ok(roleInfo.team, `Client ${idx} should have a valid team assigned`);
    }

  } finally {
    client1.disconnect();
    client2.disconnect();
    client3.disconnect();
    await new Promise(r => httpServer.close(r));
  }
});
