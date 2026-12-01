const test = require('node:test');
const assert = require('node:assert');
const { PHASES, ROLES, TEAMS, DEATH_REASONS } = require('../../server/src/constants');
const { GameEngine } = require('../../server/src/game/GameEngine');
const { RoleSystem } = require('../../server/src/game/RoleSystem');
const { BotAI } = require('../../server/src/game/BotAI');

test('Simulation - Controlled Villager Victory via Seer & Witch poison', () => {
  const engine = new GameEngine('SIM_VILLAGER_WIN', {
    turnDurations: {
      nightStart: 0,
      guard: 0,
      seer: 0,
      werewolf: 0,
      witch: 0,
      dayAnnouncement: 0,
      discussion: 0,
      voting: 0,
      execution: 0
    }
  });

  const players = [
    { id: 'wolf1', name: 'Wolf 1', isBot: true },
    { id: 'seer1', name: 'Seer 1', isBot: true },
    { id: 'guard1', name: 'Guard 1', isBot: true },
    { id: 'witch1', name: 'Witch 1', isBot: true },
    { id: 'villager1', name: 'Villager 1', isBot: true }
  ];

  engine.startGame(players, {
    [ROLES.WEREWOLF]: 1,
    [ROLES.SEER]: 1,
    [ROLES.GUARD]: 1,
    [ROLES.WITCH]: 1,
    [ROLES.VILLAGER]: 1
  });

  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const seer = engine.players.find(p => p.role === ROLES.SEER);
  const guard = engine.players.find(p => p.role === ROLES.GUARD);
  const witch = engine.players.find(p => p.role === ROLES.WITCH);
  const villager = engine.players.find(p => p.role === ROLES.VILLAGER);

  assert.ok(wolf && seer && guard && witch && villager);

  // Night 1
  engine.nightNumber = 1;
  engine.resetNightBuffers();

  // Guard protects villager
  engine.phase = PHASES.GUARD;
  engine.submitGuardAction(guard.id, villager.id);
  assert.strictEqual(villager.protectedByGuard, true);

  // Seer inspects wolf
  engine.phase = PHASES.SEER;
  const seerRes = engine.submitSeerAction(seer.id, wolf.id);
  assert.strictEqual(seerRes.result.role, ROLES.WEREWOLF);

  // Wolf attacks villager
  engine.phase = PHASES.WEREWOLF;
  engine.submitWerewolfVote(wolf.id, villager.id);

  // Witch poisons the wolf
  engine.phase = PHASES.WITCH;
  engine.submitWitchAction(witch.id, { heal: false, poisonTargetId: wolf.id });

  // Resolve night
  engine.setPhase(PHASES.DAY_ANNOUNCEMENT);

  // Wolf died from poison, Villager protected by Guard survived
  assert.strictEqual(wolf.isAlive, false);
  assert.strictEqual(wolf.deathReason, DEATH_REASONS.WITCH_POISON);
  assert.strictEqual(villager.isAlive, true);

  // Win condition check
  const winCheck = RoleSystem.checkWinCondition(engine.players, false);
  assert.strictEqual(winCheck.gameOver, true);
  assert.strictEqual(winCheck.winnerTeam, TEAMS.VILLAGER);
  assert.ok(winCheck.reason.includes('werewolves') || winCheck.reason.includes('Ma Sói'));

  engine.endGame(winCheck);
  assert.strictEqual(engine.phase, PHASES.GAME_OVER);
  engine.destroy();
});

test('Simulation - Controlled Werewolf Victory via Night Kills and Daytime Votes', () => {
  const engine = new GameEngine('SIM_WOLF_WIN');
  const players = [
    { id: 'wolf1', name: 'Wolf 1', isBot: true },
    { id: 'seer1', name: 'Seer 1', isBot: true },
    { id: 'villager1', name: 'Villager 1', isBot: true },
    { id: 'villager2', name: 'Villager 2', isBot: true }
  ];

  engine.startGame(players, {
    [ROLES.WEREWOLF]: 1,
    [ROLES.SEER]: 1,
    [ROLES.VILLAGER]: 2
  });

  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const seer = engine.players.find(p => p.role === ROLES.SEER);
  const villagers = engine.players.filter(p => p.role === ROLES.VILLAGER);
  const v1 = villagers[0];
  const v2 = villagers[1];

  // Night 1: Wolf kills v1
  engine.nightNumber = 1;
  engine.resetNightBuffers();
  engine.phase = PHASES.WEREWOLF;
  engine.submitWerewolfVote(wolf.id, v1.id);

  engine.setPhase(PHASES.DAY_ANNOUNCEMENT);
  assert.strictEqual(v1.isAlive, false);
  assert.strictEqual(v1.deathReason, DEATH_REASONS.WEREWOLF_KILL);

  // Day 1: Votes out v2
  engine.phase = PHASES.VOTING;
  engine.submitDayVote(wolf.id, v2.id);
  engine.submitDayVote(seer.id, v2.id);
  engine.submitDayVote(v2.id, wolf.id);

  engine.setPhase(PHASES.EXECUTION);
  assert.strictEqual(v2.isAlive, false);

  // Now only wolf and seer remain alive (1 wolf, 1 villager team)
  // Werewolves parity win condition: wolves >= villagers
  const winCheck = RoleSystem.checkWinCondition(engine.players, false);
  assert.strictEqual(winCheck.gameOver, true);
  assert.strictEqual(winCheck.winnerTeam, TEAMS.WEREWOLF);

  engine.endGame(winCheck);
  assert.strictEqual(engine.phase, PHASES.GAME_OVER);
  engine.destroy();
});

test('Simulation - Controlled Lovers Victory (Werewolf + Villager bound by Cupid)', () => {
  const engine = new GameEngine('SIM_LOVERS_WIN');
  const players = [
    { id: 'cupid1', name: 'Cupid', isBot: true },
    { id: 'wolf1', name: 'Wolf', isBot: true },
    { id: 'villager1', name: 'Villager', isBot: true },
    { id: 'guard1', name: 'Guard', isBot: true }
  ];

  engine.startGame(players, {
    [ROLES.CUPID]: 1,
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 1,
    [ROLES.GUARD]: 1
  });

  const cupid = engine.players.find(p => p.role === ROLES.CUPID);
  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const villager = engine.players.find(p => p.role === ROLES.VILLAGER);
  const guard = engine.players.find(p => p.role === ROLES.GUARD);

  // Night 1: Cupid binds Wolf and Villager
  engine.phase = PHASES.CUPID;
  const cupidRes = engine.submitCupidAction(cupid.id, [wolf.id, villager.id]);
  assert.ok(cupidRes.success);
  assert.strictEqual(engine.loversBound, true);

  // Night 1: Wolf kills Guard
  engine.phase = PHASES.WEREWOLF;
  engine.submitWerewolfVote(wolf.id, guard.id);

  engine.setPhase(PHASES.DAY_ANNOUNCEMENT);
  assert.strictEqual(guard.isAlive, false);

  // Day 1: Both lovers vote out Cupid
  engine.phase = PHASES.VOTING;
  engine.submitDayVote(wolf.id, cupid.id);
  engine.submitDayVote(villager.id, cupid.id);
  engine.submitDayVote(cupid.id, wolf.id);

  engine.setPhase(PHASES.EXECUTION);
  assert.strictEqual(cupid.isAlive, false);

  // Only the 2 lovers survive (Wolf + Villager)
  const winCheck = RoleSystem.checkWinCondition(engine.players, true);
  assert.strictEqual(winCheck.gameOver, true);
  assert.strictEqual(winCheck.winnerTeam, TEAMS.LOVERS);

  engine.endGame(winCheck);
  assert.strictEqual(engine.phase, PHASES.GAME_OVER);
  engine.destroy();
});

test('Simulation - Hunter revenge shot executed upon vote hanging', () => {
  const engine = new GameEngine('SIM_HUNTER_DAY_REVENGE');
  const players = [
    { id: 'hunter1', name: 'Hunter', isBot: true },
    { id: 'wolf1', name: 'Wolf', isBot: true },
    { id: 'villager1', name: 'Villager 1', isBot: true },
    { id: 'villager2', name: 'Villager 2', isBot: true }
  ];

  engine.startGame(players, {
    [ROLES.HUNTER]: 1,
    [ROLES.WEREWOLF]: 1,
    [ROLES.VILLAGER]: 2
  });

  const hunter = engine.players.find(p => p.role === ROLES.HUNTER);
  const wolf = engine.players.find(p => p.role === ROLES.WEREWOLF);
  const villagers = engine.players.filter(p => p.role === ROLES.VILLAGER);
  const v1 = villagers[0];

  // Village votes out hunter
  engine.phase = PHASES.VOTING;
  engine.submitDayVote(wolf.id, hunter.id);
  engine.submitDayVote(v1.id, hunter.id);

  engine.setPhase(PHASES.EXECUTION);
  assert.strictEqual(hunter.isAlive, false);
  assert.strictEqual(hunter.deathReason, DEATH_REASONS.VILLAGE_VOTE);
  assert.ok(engine.pendingHunterRevenge);

  // Hunter shoots werewolf
  engine.phase = PHASES.HUNTER_REVENGE;
  const shotRes = engine.submitHunterRevenge(hunter.id, wolf.id);
  assert.ok(shotRes.success);
  assert.strictEqual(wolf.isAlive, false);
  assert.strictEqual(wolf.deathReason, DEATH_REASONS.HUNTER_SHOT);

  // Now all werewolves are eliminated -> Villagers win!
  const winCheck = RoleSystem.checkWinCondition(engine.players, false);
  assert.strictEqual(winCheck.gameOver, true);
  assert.strictEqual(winCheck.winnerTeam, TEAMS.VILLAGER);

  engine.destroy();
});

test('Simulation - Full Automated Werewolf Match with 6 Bots from start to finish', async () => {
  const engine = new GameEngine('SIM_FULL_BOT_MATCH', {
    turnDurations: {
      nightStart: 1,
      cupid: 1,
      guard: 1,
      seer: 1,
      werewolf: 1,
      witch: 1,
      dayAnnouncement: 1,
      hunterRevenge: 1,
      discussion: 1,
      voting: 1,
      execution: 1
    }
  });

  const botNames = ['Arthur', 'Beatrice', 'Cedric', 'Diane', 'Elena', 'Felix'];
  const players = botNames.map((name, i) => ({
    id: `bot_${i + 1}`,
    name,
    isBot: true
  }));

  let matchFinished = false;
  let finalOutcome = null;

  engine.on('game:over', (outcome) => {
    matchFinished = true;
    finalOutcome = outcome;
  });

  engine.startGame(players);

  // Simulation runner loop: advance rounds until game over or max 15 cycles
  let cycles = 0;
  while (!matchFinished && cycles < 30) {
    cycles++;

    // Process current phase bot actions
    const alive = engine.getAlivePlayers();
    if (alive.length === 0) break;

    switch (engine.phase) {
      case PHASES.NIGHT_START:
        engine.startNextNightPhase();
        break;

      case PHASES.CUPID: {
        const cupid = alive.find(p => p.role === ROLES.CUPID);
        if (cupid && !engine.loversBound) {
          const choice = BotAI.makeCupidChoice(cupid, alive);
          if (choice) engine.submitCupidAction(cupid.id, choice);
        }
        engine.advanceNightPhase();
        break;
      }

      case PHASES.GUARD: {
        const guard = alive.find(p => p.role === ROLES.GUARD);
        if (guard) {
          const target = BotAI.makeGuardChoice(guard, alive, { lastProtectedId: engine.lastGuardTargetId });
          if (target) engine.submitGuardAction(guard.id, target);
        }
        engine.advanceNightPhase();
        break;
      }

      case PHASES.SEER: {
        const seer = alive.find(p => p.role === ROLES.SEER);
        if (seer) {
          const target = BotAI.makeSeerChoice(seer, alive, {});
          if (target) engine.submitSeerAction(seer.id, target);
        }
        engine.advanceNightPhase();
        break;
      }

      case PHASES.WEREWOLF: {
        const wolves = alive.filter(p => p.role === ROLES.WEREWOLF);
        for (const wolf of wolves) {
          const target = BotAI.makeWerewolfVote(wolf, alive, engine.nightActions.werewolfVotes);
          if (target) engine.submitWerewolfVote(wolf.id, target);
        }
        engine.advanceNightPhase();
        break;
      }

      case PHASES.WITCH: {
        const witch = alive.find(p => p.role === ROLES.WITCH);
        if (witch) {
          const victim = engine.determineWerewolfVictim();
          const choice = BotAI.makeWitchChoice(witch, alive, victim, witch.potions, {}, engine.nightNumber);
          engine.submitWitchAction(witch.id, choice);
        }
        engine.advanceNightPhase();
        break;
      }

      case PHASES.DAY_ANNOUNCEMENT:
        engine.resolveNightAndAnnounce();
        if (engine.pendingHunterRevenge) {
          engine.setPhase(PHASES.HUNTER_REVENGE);
        } else {
          const winCheck = RoleSystem.checkWinCondition(engine.players, engine.loversBound);
          if (winCheck.gameOver) {
            engine.endGame(winCheck);
          } else if (!engine.mayorElectionDone) {
            engine.setPhase(PHASES.MAYOR_ELECTION);
          } else {
            engine.setPhase(PHASES.DISCUSSION);
          }
        }
        break;

      case PHASES.MAYOR_ELECTION: {
        for (const p of alive) {
          const target = BotAI.makeMayorVote(p, alive, engine.votes);
          if (target) engine.submitDayVote(p.id, target);
        }
        engine.resolveMayorElection();
        break;
      }

      case PHASES.HUNTER_REVENGE: {
        if (engine.pendingHunterRevenge) {
          const hunter = engine.pendingHunterRevenge;
          const target = BotAI.makeHunterShot(hunter, alive, {});
          if (target) engine.submitHunterRevenge(hunter.id, target);
        }
        const winCheck = RoleSystem.checkWinCondition(engine.players, engine.loversBound);
        if (winCheck.gameOver) {
          engine.endGame(winCheck);
        } else if (!engine.mayorElectionDone) {
          engine.setPhase(PHASES.MAYOR_ELECTION);
        } else {
          engine.setPhase(PHASES.DISCUSSION);
        }
        break;
      }

      case PHASES.DISCUSSION:
        engine.setPhase(PHASES.VOTING);
        break;

      case PHASES.VOTING: {
        for (const p of alive) {
          const target = BotAI.makeDayVote(p, alive, engine.votes, {});
          if (target) engine.submitDayVote(p.id, target);
        }
        engine.setPhase(PHASES.EXECUTION);
        break;
      }

      case PHASES.EXECUTION: {
        engine.resolveVotingExecution();
        if (engine.pendingHunterRevenge) {
          engine.setPhase(PHASES.HUNTER_REVENGE);
        } else {
          const winCheck = RoleSystem.checkWinCondition(engine.players, engine.loversBound);
          if (winCheck.gameOver) {
            engine.endGame(winCheck);
          } else {
            engine.setPhase(PHASES.NIGHT_START);
          }
        }
        break;
      }

      case PHASES.GAME_OVER:
        matchFinished = true;
        break;
    }
  }

  assert.strictEqual(matchFinished, true, 'Bot simulation must complete with GAME_OVER');
  assert.ok(finalOutcome, 'Final outcome must be emitted');
  assert.ok([TEAMS.VILLAGER, TEAMS.WEREWOLF, TEAMS.LOVERS].includes(finalOutcome.winnerTeam));
  assert.ok(finalOutcome.players.length === 6);
  console.log(`\n    🎮 Full Bot Match Simulation Result: Winner = ${finalOutcome.winnerTeam} in ${cycles} state transitions!`);

  engine.destroy();
});
