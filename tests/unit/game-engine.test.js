const test = require('node:test');
const assert = require('node:assert');
const { PHASES, ROLES, TEAMS, DEATH_REASONS } = require('../../server/src/constants');
const { GameEngine } = require('../../server/src/game/GameEngine');

test('GameEngine - State initialization and event emissions', (t, done) => {
  const engine = new GameEngine('ROOM1');
  assert.strictEqual(engine.phase, PHASES.LOBBY);

  const players = [
    { id: 'p1', name: 'Player 1' },
    { id: 'p2', name: 'Player 2' },
    { id: 'p3', name: 'Player 3' },
    { id: 'p4', name: 'Player 4' }
  ];

  let startedEmitted = false;
  let phaseChangeEmitted = false;

  engine.on('game:started', () => {
    startedEmitted = true;
  });

  engine.on('game:phaseChange', (data) => {
    phaseChangeEmitted = true;
    assert.strictEqual(data.phase, PHASES.NIGHT_START);
    assert.ok(startedEmitted);
    assert.ok(phaseChangeEmitted);
    engine.destroy();
    done();
  });

  engine.startGame(players);
});

test('GameEngine - Seer revealing werewolf and villager identities', () => {
  const engine = new GameEngine('ROOM2');
  const players = [
    { id: 'seer1', name: 'Seer', isBot: false },
    { id: 'wolf1', name: 'Wolf', isBot: false },
    { id: 'villager1', name: 'Villager', isBot: false },
    { id: 'villager2', name: 'Villager 2', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.SEER]: 1,
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 2
  });

  const seer = engine.players.find(p => p.role === ROLES.SEER);
  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const villager = engine.players.find(p => p.role === ROLES.VILLAGER);

  engine.phase = PHASES.SEER;

  // Reveal werewolf
  const wolfReveal = engine.submitSeerAction(seer.id, wolf.id);
  assert.ok(wolfReveal.success);
  assert.strictEqual(wolfReveal.result.role, ROLES.WEREWOLF);

  // Non-seer cannot act
  const badActor = engine.submitSeerAction(villager.id, wolf.id);
  assert.ok(badActor.error);

  // Cannot inspect non-existent target
  const badTarget = engine.submitSeerAction(seer.id, 'ghost_id');
  assert.ok(badTarget.error);

  engine.destroy();
});

test('GameEngine - Guard protection prevents werewolf kill', () => {
  const engine = new GameEngine('ROOM3');
  const players = [
    { id: 'guard1', name: 'Guard', isBot: false },
    { id: 'wolf1', name: 'Wolf', isBot: false },
    { id: 'villager1', name: 'Villager', isBot: false },
    { id: 'villager2', name: 'Villager 2', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.GUARD]: 1,
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 2
  });

  const guard = engine.players.find(p => p.role === ROLES.GUARD);
  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const villager = engine.players.find(p => p.role === ROLES.VILLAGER);

  // Guard protects villager
  engine.phase = PHASES.GUARD;
  const guardRes = engine.submitGuardAction(guard.id, villager.id);
  assert.ok(guardRes.success);
  assert.strictEqual(villager.protectedByGuard, true);

  // Wolf attacks villager
  engine.phase = PHASES.WEREWOLF;
  engine.submitWerewolfVote(wolf.id, villager.id);

  // Resolve night
  engine.resolveNightAndAnnounce();

  // Guard protected -> Villager lives!
  assert.strictEqual(villager.isAlive, true);
  assert.strictEqual(engine.recentDeaths.length, 0);

  // Verify consecutive protection rule: guard cannot protect villager next night
  engine.phase = PHASES.GUARD;
  const repeatProtection = engine.submitGuardAction(guard.id, villager.id);
  assert.strictEqual(repeatProtection.error, 'Cannot protect the same player two nights in a row');

  engine.destroy();
});

test('GameEngine - Witch saving attacked victim and poisoning werewolf', () => {
  const engine = new GameEngine('ROOM4');
  const players = [
    { id: 'witch1', name: 'Witch', isBot: false },
    { id: 'wolf1', name: 'Wolf', isBot: false },
    { id: 'villager1', name: 'Villager 1', isBot: false },
    { id: 'villager2', name: 'Villager 2', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.WITCH]: 1,
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 2
  });

  const witch = engine.players.find(p => p.role === ROLES.WITCH);
  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const villager = engine.players.find(p => p.role === ROLES.VILLAGER);

  // Wolf attacks villager
  engine.phase = PHASES.WEREWOLF;
  engine.submitWerewolfVote(wolf.id, villager.id);

  // Witch heals villager and poisons wolf
  engine.phase = PHASES.WITCH;
  const witchRes = engine.submitWitchAction(witch.id, {
    heal: true,
    poisonTargetId: wolf.id
  });
  assert.ok(witchRes.success);
  assert.strictEqual(witch.potions.heal, false);
  assert.strictEqual(witch.potions.poison, false);

  // Resolve night
  engine.resolveNightAndAnnounce();

  // Villager was healed -> lives!
  assert.strictEqual(villager.isAlive, true);
  // Wolf was poisoned -> dies!
  assert.strictEqual(wolf.isAlive, false);
  assert.strictEqual(wolf.deathReason, DEATH_REASONS.WITCH_POISON);

  // Try using potions again on subsequent night -> should fail
  engine.phase = PHASES.WITCH;
  const repeatHeal = engine.submitWitchAction(witch.id, { heal: true });
  assert.strictEqual(repeatHeal.error, 'Heal potion already used');

  const repeatPoison = engine.submitWitchAction(witch.id, { poisonTargetId: villager.id });
  assert.strictEqual(repeatPoison.error, 'Poison potion already used');

  engine.destroy();
});

test('GameEngine - Hunter revenge shot on night death', () => {
  const engine = new GameEngine('ROOM5');
  const players = [
    { id: 'hunter1', name: 'Hunter', isBot: false },
    { id: 'wolf1', name: 'Wolf', isBot: false },
    { id: 'villager1', name: 'Villager 1', isBot: false },
    { id: 'villager2', name: 'Villager 2', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.HUNTER]: 1,
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 2
  });

  const hunter = engine.players.find(p => p.role === ROLES.HUNTER);
  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);

  // Wolf attacks hunter
  engine.phase = PHASES.WEREWOLF;
  engine.submitWerewolfVote(wolf.id, hunter.id);

  // Resolve night -> Hunter dies, triggering pendingHunterRevenge
  engine.resolveNightAndAnnounce();
  assert.strictEqual(hunter.isAlive, false);
  assert.ok(engine.pendingHunterRevenge);
  assert.strictEqual(engine.pendingHunterRevenge.id, hunter.id);

  // Hunter fires revenge arrow at wolf
  engine.phase = PHASES.HUNTER_REVENGE;
  const revengeRes = engine.submitHunterRevenge(hunter.id, wolf.id);
  assert.ok(revengeRes.success);
  assert.strictEqual(wolf.isAlive, false);
  assert.strictEqual(wolf.deathReason, DEATH_REASONS.HUNTER_SHOT);

  engine.destroy();
});

test('GameEngine - Cupid binding lovers and heartbreak cascade', () => {
  const engine = new GameEngine('ROOM6');
  const players = [
    { id: 'cupid1', name: 'Cupid', isBot: false },
    { id: 'wolf1', name: 'Wolf', isBot: false },
    { id: 'villager1', name: 'Villager 1', isBot: false },
    { id: 'villager2', name: 'Villager 2', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.CUPID]: 1,
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 2
  });

  const cupid = engine.players.find(p => p.role === ROLES.CUPID);
  const villager1 = engine.players.find(p => p.id === 'villager1');
  const villager2 = engine.players.find(p => p.id === 'villager2');

  // Cupid binds villager1 and villager2
  engine.phase = PHASES.CUPID;
  const cupidRes = engine.submitCupidAction(cupid.id, [villager1.id, villager2.id]);
  assert.ok(cupidRes.success);
  assert.strictEqual(villager1.loverId, villager2.id);
  assert.strictEqual(villager2.loverId, villager1.id);
  assert.strictEqual(engine.loversBound, true);

  // Execute villager1 via daytime voting
  engine.phase = PHASES.VOTING;
  engine.submitDayVote(cupid.id, villager1.id);
  engine.submitDayVote(players[1].id, villager1.id);

  // Transition to EXECUTION
  engine.setPhase(PHASES.EXECUTION);

  // villager1 died from vote
  assert.strictEqual(villager1.isAlive, false);
  assert.strictEqual(villager1.deathReason, DEATH_REASONS.VILLAGE_VOTE);

  // villager2 must immediately die of heartbreak!
  assert.strictEqual(villager2.isAlive, false);
  assert.strictEqual(villager2.deathReason, DEATH_REASONS.LOVER_HEARTBREAK);

  engine.destroy();
});

test('GameEngine - Daytime voting tie results in no execution', () => {
  const engine = new GameEngine('ROOM7');
  const players = [
    { id: 'p1', name: 'Player 1', isBot: false },
    { id: 'p2', name: 'Player 2', isBot: false },
    { id: 'p3', name: 'Player 3', isBot: false },
    { id: 'p4', name: 'Player 4', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 3
  });

  engine.phase = PHASES.VOTING;
  // 1 vote for p1, 1 vote for p2 -> Tie
  engine.submitDayVote('p1', 'p2');
  engine.submitDayVote('p2', 'p1');
  engine.submitDayVote('p3', 'skip');

  engine.setPhase(PHASES.EXECUTION);

  // Nobody died due to tie
  const aliveCount = engine.getAlivePlayers().length;
  assert.strictEqual(aliveCount, 4);

  engine.destroy();
});

test('GameEngine - First morning Mayor election and 1.5x Mayor vote weight', () => {
  const engine = new GameEngine('ROOM_MAYOR');
  const players = [
    { id: 'p1', name: 'Player 1', isBot: false },
    { id: 'p2', name: 'Player 2', isBot: false },
    { id: 'p3', name: 'Player 3', isBot: false },
    { id: 'p4', name: 'Player 4', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 3
  });

  // First morning transitions from DAY_ANNOUNCEMENT timeout -> MAYOR_ELECTION
  engine.phase = PHASES.DAY_ANNOUNCEMENT;
  engine.onPhaseTimeout();
  assert.strictEqual(engine.phase, PHASES.MAYOR_ELECTION);

  // Vote p1 as Mayor
  engine.submitDayVote('p2', 'p1');
  engine.submitDayVote('p3', 'p1');
  engine.submitDayVote('p4', 'p2');
  engine.resolveMayorElection();

  const mayor = engine.getPlayer('p1');
  assert.strictEqual(mayor.isMayor, true);
  assert.strictEqual(engine.mayorId, 'p1');
  assert.strictEqual(engine.mayorElectionDone, true);
  assert.strictEqual(engine.phase, PHASES.DISCUSSION);

  // Now in VOTING phase: p1 (Mayor, 1.5) votes p3, while p2 (1.0) votes p4 -> p3 has 1.5 vs 1.0!
  engine.phase = PHASES.VOTING;
  engine.votes = {};
  engine.submitDayVote('p1', 'p3');
  engine.submitDayVote('p2', 'p4');

  const counts = engine.getVoteCounts();
  assert.strictEqual(counts.p3, 1.5);
  assert.strictEqual(counts.p4, 1);

  engine.setPhase(PHASES.EXECUTION);
  assert.strictEqual(engine.getPlayer('p3').isAlive, false);
  assert.strictEqual(engine.getPlayer('p4').isAlive, true);

  engine.destroy();
});

test('GameEngine - Sequential Agrou night wake order and human Witch victim reveal', () => {
  const engine = new GameEngine('ROOM_NIGHT_ORDER');
  const players = [
    { id: 'cupid1', name: 'Cupid', isBot: false },
    { id: 'guard1', name: 'Guard', isBot: false },
    { id: 'seer1', name: 'Seer', isBot: false },
    { id: 'wolf1', name: 'Wolf 1', isBot: false },
    { id: 'wolf2', name: 'Wolf 2', isBot: false },
    { id: 'witch1', name: 'Witch', isBot: false },
    { id: 'v1', name: 'Villager 1', isBot: false }
  ];

  engine.startGame(players, {
    [ROLES.CUPID]: 1,
    [ROLES.GUARD]: 1,
    [ROLES.SEER]: 1,
    [ROLES.WEREWOLF]: 2,
    [ROLES.WITCH]: 1,
    [ROLES.VILLAGER]: 1
  });

  // Night 1 strict Agrou order: CUPID -> GUARD -> SEER -> WEREWOLF -> WITCH
  engine.nightNumber = 1;
  engine.startNextNightPhase();
  assert.strictEqual(engine.phase, PHASES.CUPID);
  engine.advanceNightPhase();
  assert.strictEqual(engine.phase, PHASES.GUARD);
  engine.advanceNightPhase();
  assert.strictEqual(engine.phase, PHASES.SEER);
  engine.advanceNightPhase();
  assert.strictEqual(engine.phase, PHASES.WEREWOLF);

  // Wolf private state reveals fellow wolf pack members ONLY to wolves
  const wolfPriv = engine.getPrivatePlayerState(engine.players.find(p => p.role === ROLES.WEREWOLF).id);
  assert.strictEqual(wolfPriv.packMembers.length, 2);
  const seerPriv = engine.getPrivatePlayerState(engine.players.find(p => p.role === ROLES.SEER).id);
  assert.strictEqual(seerPriv.packMembers, undefined);

  // Wolves attack Villager
  const wolves = engine.players.filter(p => p.role === ROLES.WEREWOLF);
  const victim = engine.players.find(p => p.role === ROLES.VILLAGER);
  const witch = engine.players.find(p => p.role === ROLES.WITCH);
  engine.submitWerewolfVote(wolves[0].id, victim.id);
  engine.submitWerewolfVote(wolves[1].id, victim.id);

  // Capture privateUpdate emitted to human Witch when WITCH phase begins
  let witchUpdate = null;
  engine.on('player:privateUpdate', (data) => {
    if (data.playerId === witch.id && 'witchNightVictim' in data) {
      witchUpdate = data;
    }
  });

  engine.setPhase(PHASES.WITCH);
  assert.ok(witchUpdate, 'Human Witch must receive privateUpdate with bitten victim');
  assert.strictEqual(witchUpdate.witchNightVictim.id, victim.id);
  assert.strictEqual(witchUpdate.witchNightVictim.name, victim.name);

  // Witch saves victim AND poisons one wolf on the same night
  const targetWolf = wolves[0];
  const healRes = engine.submitWitchAction(witch.id, { heal: true, poisonTargetId: targetWolf.id });
  assert.ok(healRes.success);

  let dayAnnounceData = null;
  engine.on('game:dayAnnouncement', (d) => { dayAnnounceData = d; });

  engine.resolveNightAndAnnounce();
  assert.strictEqual(victim.isAlive, true);
  assert.strictEqual(targetWolf.isAlive, false);
  assert.strictEqual(targetWolf.deathReason, DEATH_REASONS.WITCH_POISON);

  // Dead player's role MUST NOT be revealed during the match (only name!)
  assert.ok(dayAnnounceData && dayAnnounceData.deaths.length === 1);
  assert.strictEqual(dayAnnounceData.deaths[0].name, targetWolf.name);
  assert.strictEqual(dayAnnounceData.deaths[0].role, undefined);

  const publicDead = engine.getPublicPlayers().find(p => p.id === targetWolf.id);
  assert.strictEqual(publicDead.isAlive, false);
  assert.strictEqual(publicDead.role, null);

  // Roles are only revealed upon GAME_OVER
  engine.phase = PHASES.GAME_OVER;
  const publicGameOver = engine.getPublicPlayers().find(p => p.id === targetWolf.id);
  assert.strictEqual(publicGameOver.role, ROLES.WEREWOLF);

  engine.destroy();
});
