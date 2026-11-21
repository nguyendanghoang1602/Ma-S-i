const test = require('node:test');
const assert = require('node:assert');
const { ROLES, TEAMS, PHASES } = require('../../server/src/constants');
const { BotAI, BOT_NAMES } = require('../../server/src/game/BotAI');

test('BotAI - Initialization and Name Generation', () => {
  const name1 = BotAI.getRandomName();
  assert.ok(typeof name1 === 'string' && name1.length > 0);

  // If all names used, generate fallback Bot_xxx
  const fallback = BotAI.getRandomName(BOT_NAMES);
  assert.match(fallback, /^Bot_\d+$/);

  const memory = BotAI.initBotMemory('bot_1');
  assert.strictEqual(memory.botId, 'bot_1');
  assert.deepStrictEqual(memory.suspicions, {});
  assert.deepStrictEqual(memory.knownRoles, {});
  assert.strictEqual(memory.lastProtectedId, null);
  assert.strictEqual(memory.hasRevealedAsSeer, false);

  const delay = BotAI.getActionDelay(100, 200);
  assert.ok(delay >= 100 && delay <= 200);
});

test('BotAI - Cupid decision making', () => {
  const bot = { id: 'cupid_bot', role: ROLES.CUPID };
  const alivePlayers = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Charlie' }
  ];

  const choice = BotAI.makeCupidChoice(bot, alivePlayers);
  assert.ok(Array.isArray(choice));
  assert.strictEqual(choice.length, 2);
  assert.notStrictEqual(choice[0], choice[1], 'Cupid must select two distinct players');
  assert.ok(alivePlayers.some(p => p.id === choice[0]));
  assert.ok(alivePlayers.some(p => p.id === choice[1]));

  // When less than 2 players
  assert.strictEqual(BotAI.makeCupidChoice(bot, [{ id: 'p1' }]), null);
});

test('BotAI - Guard decision making and consecutive protection restriction', () => {
  const bot = { id: 'guard_bot', role: ROLES.GUARD };
  const alivePlayers = [
    { id: 'guard_bot', name: 'Guard' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Charlie' }
  ];

  const memory = { lastProtectedId: 'p2' };
  // Target cannot be p2 because p2 was protected last night
  for (let i = 0; i < 20; i++) {
    const targetId = BotAI.makeGuardChoice(bot, alivePlayers, memory);
    assert.notStrictEqual(targetId, 'p2', 'Guard must not protect the same target consecutively');
    assert.ok(['guard_bot', 'p3'].includes(targetId));
  }
});

test('BotAI - Seer decision making', () => {
  const bot = { id: 'seer_bot', role: ROLES.SEER };
  const alivePlayers = [
    { id: 'seer_bot', name: 'Seer' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Charlie' }
  ];

  // Already inspected p2
  const memory = {
    knownRoles: { p2: ROLES.VILLAGER },
    suspicions: { p3: 80 }
  };

  const targetId = BotAI.makeSeerChoice(bot, alivePlayers, memory);
  assert.strictEqual(targetId, 'p3', 'Seer should inspect uninspected suspect p3');
});

test('BotAI - Werewolf coordination and pack voting', () => {
  const wolf1 = { id: 'wolf_1', role: ROLES.WEREWOLF };
  const alivePlayers = [
    { id: 'wolf_1', role: ROLES.WEREWOLF },
    { id: 'wolf_2', role: ROLES.WEREWOLF },
    { id: 'villager_1', role: ROLES.VILLAGER },
    { id: 'seer_1', role: ROLES.SEER }
  ];

  // Pack coordination when wolf_2 has voted for villager_1
  const existingVotes = { wolf_2: 'villager_1' };
  let coordinatedVotes = 0;
  for (let i = 0; i < 100; i++) {
    const vote = BotAI.makeWerewolfVote(wolf1, alivePlayers, existingVotes);
    assert.notStrictEqual(vote, 'wolf_1');
    assert.notStrictEqual(vote, 'wolf_2', 'Werewolves never vote fellow wolves');
    if (vote === 'villager_1') {
      coordinatedVotes++;
    }
  }
  // Coordinated probability is ~75%
  assert.ok(coordinatedVotes >= 50, 'Werewolves should coordinate their attack');
});

test('BotAI - Witch potion decisions (Heal & Poison)', () => {
  const bot = { id: 'witch_bot', role: ROLES.WITCH };
  const alivePlayers = [
    { id: 'witch_bot', name: 'Witch' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Wolf' }
  ];

  // 1. Witch saves self 100% of the time if attacked
  const selfHeal = BotAI.makeWitchChoice(bot, alivePlayers, 'witch_bot', { heal: true, poison: true });
  assert.strictEqual(selfHeal.heal, true, 'Witch must self-heal when attacked');

  // 2. Witch poisons known werewolf when heal is not used
  const memoryWithKnownWolf = {
    knownRoles: { p3: ROLES.WEREWOLF },
    suspicions: { p3: 95 }
  };
  let poisonedWolfCount = 0;
  for (let i = 0; i < 50; i++) {
    const poisonChoice = BotAI.makeWitchChoice(
      bot,
      alivePlayers,
      null, // No victim to heal
      { heal: false, poison: true },
      memoryWithKnownWolf,
      2
    );
    if (poisonChoice.poisonTargetId === 'p3') {
      poisonedWolfCount++;
    }
  }
  assert.ok(poisonedWolfCount > 0, 'Witch should use poison against suspected werewolf');
});

test('BotAI - Hunter revenge shot targeting', () => {
  const hunter = { id: 'hunter_bot', role: ROLES.HUNTER };
  const alivePlayers = [
    { id: 'hunter_bot', name: 'Hunter' },
    { id: 'innocent_1', name: 'Innocent' },
    { id: 'wolf_suspect', name: 'Suspect' }
  ];

  // Hunter knows wolf_suspect is a werewolf
  const memory = {
    knownRoles: { wolf_suspect: ROLES.WEREWOLF }
  };

  const shotTarget = BotAI.makeHunterShot(hunter, alivePlayers, memory);
  assert.strictEqual(shotTarget, 'wolf_suspect', 'Hunter should shoot known werewolf');
});

test('BotAI - Daytime voting and chat messages', () => {
  const botWolf = { id: 'bot_wolf', name: 'WolfBot', role: ROLES.WEREWOLF };
  const botSeer = { id: 'bot_seer', name: 'SeerBot', role: ROLES.SEER };
  const alivePlayers = [
    { id: 'bot_wolf', name: 'WolfBot', role: ROLES.WEREWOLF },
    { id: 'bot_seer', name: 'SeerBot', role: ROLES.SEER },
    { id: 'villager_1', name: 'Villager', role: ROLES.VILLAGER }
  ];

  // Seer who found wolf votes the wolf
  const seerMemory = { knownRoles: { bot_wolf: ROLES.WEREWOLF } };
  const seerVote = BotAI.makeDayVote(botSeer, alivePlayers, {}, seerMemory);
  assert.strictEqual(seerVote, 'bot_wolf');

  // Werewolf never votes fellow werewolf if non-wolves exist
  const wolfVote = BotAI.makeDayVote(botWolf, alivePlayers, {});
  assert.notStrictEqual(wolfVote, 'bot_wolf');

  // Discussion message generation in Vietnamese
  const mockGame = {
    players: alivePlayers.map(p => ({ ...p, isAlive: true })),
    votes: {}
  };
  const msg = BotAI.generateDiscussionMessage(botSeer, mockGame, seerMemory);
  assert.ok(typeof msg === 'string' && msg.length > 0);
});
