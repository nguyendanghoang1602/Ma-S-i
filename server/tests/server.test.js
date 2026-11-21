const test = require('node:test');
const assert = require('node:assert');
const { PHASES, ROLES, TEAMS, DEATH_REASONS } = require('../src/constants');
const { RoleSystem, ROLE_DEFINITIONS } = require('../src/game/RoleSystem');
const { BotAI } = require('../src/game/BotAI');
const { GameEngine } = require('../src/game/GameEngine');
const { RoomManager } = require('../src/game/RoomManager');

test('RoleSystem role definitions and assignment', () => {
  const roles = RoleSystem.getAllRoles();
  assert.strictEqual(roles.length, 7);

  const players = [
    { id: 'p1', name: 'Player 1' },
    { id: 'p2', name: 'Player 2' },
    { id: 'p3', name: 'Player 3' },
    { id: 'p4', name: 'Player 4' },
    { id: 'p5', name: 'Player 5' },
    { id: 'p6', name: 'Player 6' }
  ];

  const assigned = RoleSystem.assignRoles(players);
  assert.strictEqual(assigned.length, 6);
  assert.ok(assigned.some(p => p.role === ROLES.WEREWOLF));
  assert.ok(assigned.some(p => p.role === ROLES.SEER));

  // Check custom roles
  const customAssigned = RoleSystem.assignRoles(players, {
    [ROLES.WEREWOLF]: 2,
    [ROLES.SEER]: 1,
    [ROLES.WITCH]: 1,
    [ROLES.GUARD]: 1,
    [ROLES.HUNTER]: 1
  });
  assert.strictEqual(customAssigned.filter(p => p.role === ROLES.WEREWOLF).length, 2);
});

test('RoleSystem win condition evaluation', () => {
  // Villagers win when all werewolves dead
  const villagerWinPlayers = [
    { id: 'p1', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p2', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p3', isAlive: false, team: TEAMS.WEREWOLF }
  ];
  const vWin = RoleSystem.checkWinCondition(villagerWinPlayers);
  assert.strictEqual(vWin.gameOver, true);
  assert.strictEqual(vWin.winnerTeam, TEAMS.VILLAGER);

  // Werewolves win when werewolves >= villagers
  const wolfWinPlayers = [
    { id: 'p1', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p2', isAlive: true, team: TEAMS.WEREWOLF }
  ];
  const wWin = RoleSystem.checkWinCondition(wolfWinPlayers);
  assert.strictEqual(wWin.gameOver, true);
  assert.strictEqual(wWin.winnerTeam, TEAMS.WEREWOLF);

  // Lovers win when only the 2 lovers remain alive
  const loversPlayers = [
    { id: 'p1', isAlive: true, team: TEAMS.VILLAGER, loverId: 'p2' },
    { id: 'p2', isAlive: true, team: TEAMS.WEREWOLF, loverId: 'p1' },
    { id: 'p3', isAlive: false, team: TEAMS.VILLAGER }
  ];
  const lWin = RoleSystem.checkWinCondition(loversPlayers, true);
  assert.strictEqual(lWin.gameOver, true);
  assert.strictEqual(lWin.winnerTeam, TEAMS.LOVERS);
});

test('RoomManager lobby operations', () => {
  const rm = new RoomManager();
  const room = rm.createRoom({
    hostId: 'host1',
    hostName: 'Alice'
  });

  assert.ok(room.id);
  assert.strictEqual(room.players.length, 1);
  assert.strictEqual(room.hostId, 'host1');

  // Add bots
  const botRes1 = rm.addBot(room.id);
  assert.ok(botRes1.success);
  assert.strictEqual(room.players.length, 2);

  const botRes2 = rm.addBot(room.id);
  const botRes3 = rm.addBot(room.id);
  assert.strictEqual(room.players.length, 4);

  // Join second human player
  const joinRes = rm.joinRoom(room.id, {
    playerId: 'p2',
    playerName: 'Bob',
    socketId: 'sock_2'
  });
  assert.ok(joinRes.success);
  assert.strictEqual(room.players.length, 5);

  // Remove bot
  const remRes = rm.removeBot(room.id, botRes3.bot.id);
  assert.ok(remRes.success);
  assert.strictEqual(room.players.length, 4);

  // Start game
  const startRes = rm.startGame(room.id, 'host1');
  assert.ok(startRes.success);
  assert.strictEqual(room.engine.phase, PHASES.NIGHT_START);
  room.engine.destroy();
});

test('GameEngine night action mechanics and resolutions', () => {
  const engine = new GameEngine('TEST1', {
    turnDurations: {
      nightStart: 10,
      cupid: 10,
      guard: 10,
      seer: 10,
      werewolf: 10,
      witch: 10,
      dayAnnouncement: 10
    }
  });

  const mockPlayers = [
    { id: 'wolf1', name: 'Wolf 1', isBot: false },
    { id: 'seer1', name: 'Seer 1', isBot: false },
    { id: 'guard1', name: 'Guard 1', isBot: false },
    { id: 'witch1', name: 'Witch 1', isBot: false },
    { id: 'villager1', name: 'Villager 1', isBot: false },
    { id: 'hunter1', name: 'Hunter 1', isBot: false }
  ];

  engine.startGame(mockPlayers, {
    [ROLES.WEREWOLF]: 1,
    [ROLES.SEER]: 1,
    [ROLES.GUARD]: 1,
    [ROLES.WITCH]: 1,
    [ROLES.HUNTER]: 1,
    [ROLES.VILLAGER]: 1
  });

  // Verify roles assigned
  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const seer = engine.players.find(p => p.role === ROLES.SEER);
  const guard = engine.players.find(p => p.role === ROLES.GUARD);
  const witch = engine.players.find(p => p.role === ROLES.WITCH);
  const villager = engine.players.find(p => p.role === ROLES.VILLAGER);
  const hunter = engine.players.find(p => p.role === ROLES.HUNTER);

  assert.ok(wolf && seer && guard && witch && villager && hunter);

  // Test Seer inspection
  engine.phase = PHASES.SEER;
  const seerRes = engine.submitSeerAction(seer.id, wolf.id);
  assert.ok(seerRes.success);
  assert.strictEqual(engine.nightActions.seerInspection.role, ROLES.WEREWOLF);

  // Test Guard protection
  engine.phase = PHASES.GUARD;
  const guardRes = engine.submitGuardAction(guard.id, villager.id);
  assert.ok(guardRes.success);
  assert.strictEqual(villager.protectedByGuard, true);

  // Test Werewolf target
  engine.phase = PHASES.WEREWOLF;
  const wolfRes = engine.submitWerewolfVote(wolf.id, villager.id);
  assert.ok(wolfRes.success);

  // Test Witch potion: heal protected target or poison wolf
  engine.phase = PHASES.WITCH;
  // Guard protected villager, so even without heal villager should survive
  // Witch poisons wolf!
  const witchRes = engine.submitWitchAction(witch.id, { heal: false, poisonTargetId: wolf.id });
  assert.ok(witchRes.success);
  assert.strictEqual(witch.potions.poison, false);

  // Resolve night
  engine.resolveNightAndAnnounce();

  // Wolf was poisoned -> Wolf dies!
  assert.strictEqual(wolf.isAlive, false);
  assert.strictEqual(wolf.deathReason, DEATH_REASONS.WITCH_POISON);

  // Villager was attacked by wolf, but protected by Guard -> Villager survives!
  assert.strictEqual(villager.isAlive, true);
  engine.destroy();
});

test('GameEngine Lover heartbreak cascade and Hunter revenge', () => {
  const engine = new GameEngine('TEST2');
  const players = [
    { id: 'p1', name: 'Cupid', isBot: false },
    { id: 'p2', name: 'Hunter', isBot: false },
    { id: 'p3', name: 'Wolf', isBot: false },
    { id: 'p4', name: 'Villager', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.CUPID]: 1,
    [ROLES.HUNTER]: 1,
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 1
  });

  const cupid = engine.players.find(p => p.role === ROLES.CUPID);
  const hunter = engine.players.find(p => p.role === ROLES.HUNTER);
  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const villager = engine.players.find(p => p.role === ROLES.VILLAGER);

  // Cupid binds hunter and villager
  engine.phase = PHASES.CUPID;
  const cupidRes = engine.submitCupidAction(cupid.id, [hunter.id, villager.id]);
  assert.ok(cupidRes.success);
  assert.strictEqual(hunter.loverId, villager.id);
  assert.strictEqual(villager.loverId, hunter.id);

  // Execute villager via day vote
  engine.phase = PHASES.VOTING;
  engine.submitDayVote(cupid.id, villager.id);
  engine.submitDayVote(wolf.id, villager.id);
  engine.submitDayVote(hunter.id, wolf.id);

  engine.setPhase(PHASES.EXECUTION);
  // Villager is executed
  assert.strictEqual(villager.isAlive, false);
  // Hunter dies of heartbreak!
  assert.strictEqual(hunter.isAlive, false);
  assert.strictEqual(hunter.deathReason, DEATH_REASONS.LOVER_HEARTBREAK);
  // Hunter revenge is triggered
  assert.ok(engine.pendingHunterRevenge);
  assert.strictEqual(engine.pendingHunterRevenge.id, hunter.id);

  // Hunter takes down wolf with dying arrow
  engine.phase = PHASES.HUNTER_REVENGE;
  const shotRes = engine.submitHunterRevenge(hunter.id, wolf.id);
  assert.ok(shotRes.success);
  assert.strictEqual(wolf.isAlive, false);
  assert.strictEqual(wolf.deathReason, DEATH_REASONS.HUNTER_SHOT);
  engine.destroy();
});

test('HTTP API endpoints (/api/health, /api/roles, /api/rooms)', async () => {
  const { app } = require('../index');
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200);
    const healthData = await healthRes.json();
    assert.strictEqual(healthData.status, 'ok');

    // Roles check
    const rolesRes = await fetch(`${baseUrl}/api/roles`);
    assert.strictEqual(rolesRes.status, 200);
    const rolesData = await rolesRes.json();
    assert.ok(Array.isArray(rolesData.roles));
    assert.strictEqual(rolesData.roles.length, 7);

    // Create room via POST
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName: 'Tester', roomName: 'Test Arena' })
    });
    assert.strictEqual(createRes.status, 200);
    const createData = await createRes.json();
    assert.strictEqual(createData.success, true);
    assert.ok(createData.room.id);

    // List rooms
    const listRes = await fetch(`${baseUrl}/api/rooms`);
    assert.strictEqual(listRes.status, 200);
    const listData = await listRes.json();
    assert.ok(listData.rooms.length >= 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Socket.IO real-time room creation, joining, bot adding, and chat', async () => {
  const ioClient = require('socket.io-client');
  const { server } = require('../index');

  const httpServer = server.listen(0);
  const port = httpServer.address().port;
  const socketUrl = `http://127.0.0.1:${port}`;

  const client1 = ioClient(socketUrl, { transports: ['websocket'] });
  const client2 = ioClient(socketUrl, { transports: ['websocket'] });

  try {
    // Wait for connect
    await Promise.all([
      new Promise(res => client1.on('connect', res)),
      new Promise(res => client2.on('connect', res))
    ]);

    // Client 1 creates room
    const createRes = await new Promise((resolve) => {
      client1.emit('room:create', { hostName: 'Host_Alice', roomName: 'Campfire 1' }, resolve);
    });

    assert.strictEqual(createRes.success, true);
    const roomId = createRes.roomId;
    assert.ok(roomId);

    // Client 2 joins room
    const joinRes = await new Promise((resolve) => {
      client2.emit('room:join', { roomId, playerName: 'Guest_Bob' }, resolve);
    });

    assert.strictEqual(joinRes.success, true);
    assert.strictEqual(joinRes.room.playerCount, 2);

    // Client 1 adds bot
    const botRes = await new Promise((resolve) => {
      client1.emit('room:addBot', { customName: 'Bot_Elena' }, resolve);
    });
    assert.strictEqual(botRes.success, true);
    assert.strictEqual(botRes.bot.name, 'Bot_Elena');

    // Test chat message broadcast
    const chatPromise = new Promise((resolve) => {
      client2.on('chat:message', (msg) => {
        if (msg.message === 'Hello campfire!') {
          resolve(msg);
        }
      });
    });

    client1.emit('chat:send', { message: 'Hello campfire!', channel: 'all' });
    const receivedChat = await chatPromise;
    assert.strictEqual(receivedChat.message, 'Hello campfire!');
    assert.strictEqual(receivedChat.senderName, 'Host_Alice');

  } finally {
    client1.disconnect();
    client2.disconnect();
    await new Promise(res => httpServer.close(res));
  }
});
