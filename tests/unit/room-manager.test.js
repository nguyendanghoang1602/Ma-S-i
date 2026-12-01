const test = require('node:test');
const assert = require('node:assert');
const { RoomManager } = require('../../server/src/game/RoomManager');
const { PHASES, DEFAULT_SETTINGS } = require('../../server/src/constants');

test('RoomManager - Room creation and code generation', () => {
  const rm = new RoomManager();
  const room = rm.createRoom({
    hostId: 'host_100',
    hostName: 'Alice',
    avatar: 'avatar_wolf',
    roomName: 'Alpha Campfire'
  });

  assert.ok(room.id, 'Room code should be generated');
  assert.strictEqual(room.id.length, 5, 'Room code should be 5 characters');
  assert.strictEqual(room.hostId, 'host_100');
  assert.strictEqual(room.players.length, 1);
  assert.strictEqual(room.players[0].isHost, true);
  assert.strictEqual(room.players[0].name, 'Alice');

  // getRoom case-insensitivity
  const fetchedLower = rm.getRoom(room.id.toLowerCase());
  const fetchedUpper = rm.getRoom(room.id.toUpperCase());
  assert.strictEqual(fetchedLower, room);
  assert.strictEqual(fetchedUpper, room);
});

test('RoomManager - Player join, reconnect, and player limit', () => {
  const rm = new RoomManager();
  const room = rm.createRoom({
    hostId: 'host_1',
    hostName: 'Host',
    settings: { maxPlayers: 3 }
  });

  // Join player 2
  const join2 = rm.joinRoom(room.id, {
    playerId: 'p2',
    playerName: 'Bob',
    socketId: 'sock_2'
  });
  assert.ok(join2.success);
  assert.strictEqual(room.players.length, 2);

  // Join player 3
  const join3 = rm.joinRoom(room.id, {
    playerId: 'p3',
    playerName: 'Charlie',
    socketId: 'sock_3'
  });
  assert.ok(join3.success);
  assert.strictEqual(room.players.length, 3);

  // Join player 4 when max is 3 -> should fail
  const join4 = rm.joinRoom(room.id, {
    playerId: 'p4',
    playerName: 'David',
    socketId: 'sock_4'
  });
  assert.strictEqual(join4.success, undefined);
  assert.strictEqual(join4.error, 'Room is full');

  // Reconnect player 2 with new socket
  const reconnect2 = rm.joinRoom(room.id, {
    playerId: 'p2',
    playerName: 'Bob',
    socketId: 'sock_2_new'
  });
  assert.strictEqual(reconnect2.player.socketId, 'sock_2_new');
});

test('RoomManager - Bot management (Add & Remove)', () => {
  const rm = new RoomManager();
  const room = rm.createRoom({ hostId: 'host_1', hostName: 'Host' });

  // Add bots
  const botRes1 = rm.addBot(room.id, 'CustomBot');
  assert.ok(botRes1.success);
  assert.strictEqual(botRes1.bot.name, 'CustomBot');
  assert.strictEqual(botRes1.bot.isBot, true);
  assert.strictEqual(room.players.length, 2);

  const botRes2 = rm.addBot(room.id);
  assert.ok(botRes2.success);
  assert.strictEqual(room.players.length, 3);

  // Remove bot
  const remRes = rm.removeBot(room.id, botRes1.bot.id);
  assert.ok(remRes.success);
  assert.strictEqual(room.players.length, 2);
  assert.ok(!room.players.some(p => p.id === botRes1.bot.id));

  // Try removing non-existent bot
  const badRem = rm.removeBot(room.id, 'fake_bot_id');
  assert.strictEqual(badRem.error, 'Bot not found in room');
});

test('RoomManager - Host migration and room cleanup when empty', () => {
  const rm = new RoomManager();
  const room = rm.createRoom({ hostId: 'host_1', hostName: 'Host' });
  rm.joinRoom(room.id, { playerId: 'p2', playerName: 'Bob' });
  rm.addBot(room.id);

  // Host leaves -> p2 becomes host
  const leaveRes = rm.leaveRoom(room.id, 'host_1');
  assert.ok(leaveRes.success);
  assert.strictEqual(room.hostId, 'p2');
  assert.strictEqual(room.players.find(p => p.id === 'p2').isHost, true);

  // p2 leaves -> only bot remains -> room deleted
  const leaveRes2 = rm.leaveRoom(room.id, 'p2');
  assert.strictEqual(leaveRes2.roomDeleted, true);
  assert.strictEqual(rm.getRoom(room.id), null);
});

test('RoomManager - Settings update and Game start constraints', () => {
  const rm = new RoomManager();
  const room = rm.createRoom({ hostId: 'host_1', hostName: 'Host' });

  // Non-host cannot update settings
  const failSettings = rm.updateSettings(room.id, 'impostor', { turnDurations: { voting: 10 } });
  assert.strictEqual(failSettings.error, 'Only the host can modify settings');

  // Host can update settings
  const okSettings = rm.updateSettings(room.id, 'host_1', { turnDurations: { voting: 12 } });
  assert.ok(okSettings.success);
  assert.strictEqual(room.settings.turnDurations.voting, 12);

  // Cannot start match with < 4 players
  const failStart = rm.startGame(room.id, 'host_1');
  assert.strictEqual(failStart.error, 'Need at least 4 players to start!');

  // Add 3 bots to reach 4 players
  rm.addBot(room.id);
  rm.addBot(room.id);
  rm.addBot(room.id);
  assert.strictEqual(room.players.length, 4);

  // Non-host cannot start
  const failStart2 = rm.startGame(room.id, 'not_host');
  assert.strictEqual(failStart2.error, 'Only host can start the game');

  // Host starts
  const startRes = rm.startGame(room.id, 'host_1');
  assert.ok(startRes.success);
  assert.strictEqual(room.engine.phase, PHASES.NIGHT_START);

  // Once started, bots cannot be added
  const lateBot = rm.addBot(room.id);
  assert.strictEqual(lateBot.error, 'Game already in progress');

  // Host can restart back to lobby
  const restartRes = rm.restartGame(room.id, 'host_1');
  assert.ok(restartRes.success);
  assert.strictEqual(room.engine.phase, PHASES.LOBBY);

  room.engine.destroy();
});

test('RoomManager - Only dead players can leave during active match', () => {
  const rm = new RoomManager();
  const room = rm.createRoom({ hostId: 'host_1', hostName: 'Host' });
  rm.joinRoom(room.id, { playerId: 'p2', playerName: 'Bob' });
  rm.addBot(room.id);
  rm.addBot(room.id);

  rm.startGame(room.id, 'host_1');
  assert.strictEqual(room.engine.phase, PHASES.NIGHT_START);

  // Living player cannot leave mid-match
  const blockedLeave = rm.leaveRoom(room.id, 'p2');
  assert.ok(blockedLeave.error);

  // Mark p2 dead -> now p2 is allowed to leave!
  room.engine.killPlayer('p2', 'WEREWOLF_KILL');
  const allowedLeave = rm.leaveRoom(room.id, 'p2');
  assert.strictEqual(allowedLeave.success, true);

  room.engine.destroy();
});
