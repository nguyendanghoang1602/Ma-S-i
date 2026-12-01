/**
 * GameEngine - Authoritative State Machine for Agrou Werewolf
 * Manages full game loop, phases, timers, role actions, bot execution, and win resolution.
 */

const EventEmitter = require('events');
const { PHASES, ROLES, TEAMS, DEATH_REASONS, DEFAULT_SETTINGS, CHAT_CHANNELS } = require('../constants');
const { RoleSystem } = require('./RoleSystem');
const { BotAI } = require('./BotAI');

class GameEngine extends EventEmitter {
  constructor(roomId, settings = {}) {
    super();
    this.roomId = roomId;
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
    this.players = [];
    this.phase = PHASES.LOBBY;
    this.phaseTimer = null;
    this.phaseTimeRemaining = 0;
    this.dayNumber = 0;
    this.nightNumber = 0;

    // Game state tracking
    this.loversBound = false;
    this.nightPhasesQueue = [];
    this.currentNightPhaseIndex = -1;

    // Per-night buffers
    this.nightActions = {
      cupidChoice: null,
      guardProtectedId: null,
      seerInspection: null, // { targetId, role }
      werewolfVotes: {},    // voterId -> targetId
      witchAction: { heal: false, poisonTargetId: null }
    };

    // Daytime votes & Mayor
    this.votes = {}; // voterId -> targetId (or 'skip')
    this.mayorId = null;
    this.mayorElectionDone = false;
    this.pendingHunterRevenge = null; // hunter player object if triggered

    // Bot AI memories
    this.botMemories = new Map();

    // History and death logs
    this.recentDeaths = [];
    this.lastGuardTargetId = null;
    this.activeTimeouts = new Set();
  }

  setTimeoutSafe(fn, ms) {
    const t = setTimeout(() => {
      this.activeTimeouts.delete(t);
      fn();
    }, ms);
    if (t && typeof t.unref === 'function') {
      t.unref();
    }
    this.activeTimeouts.add(t);
    return t;
  }

  destroy() {
    if (this.phaseTimer) {
      clearInterval(this.phaseTimer);
      this.phaseTimer = null;
    }
    for (const t of this.activeTimeouts) {
      clearTimeout(t);
    }
    this.activeTimeouts.clear();
    this.removeAllListeners();
  }

  /**
   * Set players and initialize match
   */
  startGame(players, customRoleCounts = null) {
    if (players.length < 4) {
      throw new Error('At least 4 players are required to start the game.');
    }

    this.players = RoleSystem.assignRoles(players, customRoleCounts || this.settings.roles);
    this.players.forEach(p => { p.isMayor = false; });
    this.dayNumber = 0;
    this.nightNumber = 0;
    this.loversBound = false;
    this.mayorId = null;
    this.mayorElectionDone = false;
    this.pendingHunterRevenge = null;

    // Initialize bot memories
    this.botMemories.clear();
    for (const player of this.players) {
      if (player.isBot) {
        this.botMemories.set(player.id, BotAI.initBotMemory(player.id));
      }
    }

    this.emit('game:started', {
      players: this.getPublicPlayers(),
      settings: this.settings
    });

    // Send private role info to players
    for (const player of this.players) {
      this.emit('player:role', {
        playerId: player.id,
        role: player.role,
        team: player.team,
        description: RoleSystem.getRoleDefinition(player.role).description,
        viDescription: RoleSystem.getRoleDefinition(player.role).viDescription,
        lovers: []
      });
    }

    // Transition to NIGHT_START
    this.setPhase(PHASES.NIGHT_START);
  }

  /**
   * Authoritative phase transition
   */
  setPhase(newPhase) {
    if (this.phaseTimer) {
      clearInterval(this.phaseTimer);
      this.phaseTimer = null;
    }

    this.phase = newPhase;
    const duration = this.getPhaseDuration(newPhase);
    this.phaseTimeRemaining = duration;

    // Emit phase change
    this.emit('game:phaseChange', {
      phase: this.phase,
      duration: duration,
      dayNumber: this.dayNumber,
      nightNumber: this.nightNumber,
      alivePlayers: this.getAlivePlayers().map(p => p.id),
      message: this.getPhaseBannerMessage()
    });

    // Start countdown timer
    if (duration > 0) {
      this.phaseTimer = setInterval(() => {
        this.phaseTimeRemaining--;
        this.emit('game:tick', {
          phase: this.phase,
          remaining: this.phaseTimeRemaining
        });

        if (this.phaseTimeRemaining <= 0) {
          clearInterval(this.phaseTimer);
          this.phaseTimer = null;
          this.onPhaseTimeout();
        }
      }, 1000);
      if (this.phaseTimer && typeof this.phaseTimer.unref === 'function') {
        this.phaseTimer.unref();
      }
    }

    // Execute phase entry logic
    this.onEnterPhase(newPhase);
  }

  getPhaseDuration(phase) {
    const durations = this.settings.turnDurations;
    switch (phase) {
      case PHASES.NIGHT_START: return durations.nightStart || 4;
      case PHASES.CUPID: return durations.cupid || 15;
      case PHASES.GUARD: return durations.guard || 12;
      case PHASES.SEER: return durations.seer || 12;
      case PHASES.WEREWOLF: return durations.werewolf || 20;
      case PHASES.WITCH: return durations.witch || 15;
      case PHASES.DAY_ANNOUNCEMENT: return durations.dayAnnouncement || 6;
      case PHASES.MAYOR_ELECTION: return durations.mayorElection || 18;
      case PHASES.HUNTER_REVENGE: return durations.hunterRevenge || 15;
      case PHASES.DISCUSSION: return durations.discussion || 45;
      case PHASES.VOTING: return durations.voting || 25;
      case PHASES.EXECUTION: return durations.execution || 8;
      case PHASES.GAME_OVER: return 0;
      default: return 10;
    }
  }

  getPhaseBannerMessage() {
    switch (this.phase) {
      case PHASES.NIGHT_START:
        return `Đêm thứ ${this.nightNumber} buông xuống... Cả ngôi làng chìm vào giấc ngủ.`;
      case PHASES.CUPID:
        return 'Thần Tình Yêu thức giấc để kết duyên cho đôi lứa.';
      case PHASES.GUARD:
        return 'Bảo Vệ thức giấc, chọn một người để bảo bọc đêm nay.';
      case PHASES.SEER:
        return 'Tiên Tri mở mắt, thấu thị tương lai và soi chiếu tâm can.';
      case PHASES.WEREWOLF:
        return 'Đàn Ma Sói thức giấc... Chúng đang ngửi thấy mùi máu.';
      case PHASES.WITCH:
        return 'Phù Thủy thức giấc với hai bình độc dược màu nhiệm.';
      case PHASES.DAY_ANNOUNCEMENT:
        return `Bình minh ngày thứ ${this.dayNumber} đã hé rạng!`;
      case PHASES.MAYOR_ELECTION:
        return 'Buổi sáng đầu tiên: Bầu Trưởng Làng! Phiếu của Trưởng Làng có giá trị 1.5 phiếu.';
      case PHASES.HUNTER_REVENGE:
        return 'Thợ Săn trút hơi thở cuối cùng... Ngắm bắn phát tên báo thù!';
      case PHASES.DISCUSSION:
        return 'Dân Làng tụ họp quanh đống lửa thảo luận tìm ra Ma Sói.';
      case PHASES.VOTING:
        return 'Thời khắc phán xét! Bỏ phiếu để treo cổ kẻ tình nghi.';
      case PHASES.EXECUTION:
        return 'Kết quả phán quyết của ngôi làng!';
      case PHASES.GAME_OVER:
        return 'Trò chơi kết thúc!';
      default:
        return '';
    }
  }

  /**
   * Phase setup & trigger automated bot actions
   */
  onEnterPhase(phase) {
    switch (phase) {
      case PHASES.NIGHT_START:
        this.nightNumber++;
        this.resetNightBuffers();
        // Clear previous guard effect
        for (const p of this.players) {
          p.protectedByGuard = false;
        }
        break;

      case PHASES.CUPID:
        this.handleBotCupidAction();
        break;

      case PHASES.GUARD:
        this.handleBotGuardAction();
        break;

      case PHASES.SEER:
        this.handleBotSeerAction();
        break;

      case PHASES.WEREWOLF:
        this.handleBotWerewolfAction();
        break;

      case PHASES.WITCH:
        this.handleBotWitchAction();
        break;

      case PHASES.DAY_ANNOUNCEMENT:
        this.resolveNightAndAnnounce();
        break;

      case PHASES.MAYOR_ELECTION:
        this.votes = {};
        this.emit('game:voteUpdate', { votes: {}, voteCounts: {} });
        this.handleBotMayorVotes();
        break;

      case PHASES.HUNTER_REVENGE:
        this.handleBotHunterAction();
        break;

      case PHASES.DISCUSSION:
        this.dayNumber++;
        this.scheduleBotDiscussionChat();
        break;

      case PHASES.VOTING:
        this.votes = {};
        this.emit('game:voteUpdate', { votes: {}, voteCounts: {} });
        this.handleBotDayVotes();
        break;

      case PHASES.EXECUTION:
        this.resolveVotingExecution();
        break;

      case PHASES.GAME_OVER:
        // No timer needed, results stay
        break;
    }
  }

  onPhaseTimeout() {
    switch (this.phase) {
      case PHASES.NIGHT_START:
        this.startNextNightPhase();
        break;

      case PHASES.CUPID:
      case PHASES.GUARD:
      case PHASES.SEER:
      case PHASES.WEREWOLF:
      case PHASES.WITCH:
        this.advanceNightPhase();
        break;

      case PHASES.DAY_ANNOUNCEMENT:
        if (this.pendingHunterRevenge) {
          this.setPhase(PHASES.HUNTER_REVENGE);
        } else if (!this.mayorElectionDone) {
          this.setPhase(PHASES.MAYOR_ELECTION);
        } else {
          this.setPhase(PHASES.DISCUSSION);
        }
        break;

      case PHASES.MAYOR_ELECTION:
        this.resolveMayorElection();
        break;

      case PHASES.HUNTER_REVENGE:
        // If hunter didn't shoot, clear and proceed
        this.pendingHunterRevenge = null;
        if (!this.mayorElectionDone) {
          this.setPhase(PHASES.MAYOR_ELECTION);
        } else {
          this.setPhase(PHASES.DISCUSSION);
        }
        break;

      case PHASES.DISCUSSION:
        this.setPhase(PHASES.VOTING);
        break;

      case PHASES.VOTING:
        this.setPhase(PHASES.EXECUTION);
        break;

      case PHASES.EXECUTION:
        if (this.pendingHunterRevenge) {
          this.setPhase(PHASES.HUNTER_REVENGE);
        } else {
          const winCheck = RoleSystem.checkWinCondition(this.players, this.loversBound);
          if (winCheck.gameOver) {
            this.endGame(winCheck);
          } else {
            this.setPhase(PHASES.NIGHT_START);
          }
        }
        break;
    }
  }

  resetNightBuffers() {
    this.nightActions = {
      cupidChoice: null,
      guardProtectedId: null,
      seerInspection: null,
      werewolfVotes: {},
      witchAction: { heal: false, poisonTargetId: null }
    };
  }

  startNextNightPhase() {
    this.nightPhasesQueue = RoleSystem.getActiveNightPhases(this);
    this.currentNightPhaseIndex = -1;
    this.advanceNightPhase();
  }

  advanceNightPhase() {
    this.currentNightPhaseIndex++;
    if (this.currentNightPhaseIndex < this.nightPhasesQueue.length) {
      const nextPhase = this.nightPhasesQueue[this.currentNightPhaseIndex];
      this.setPhase(nextPhase);
    } else {
      // All night actions complete -> Dawn
      this.setPhase(PHASES.DAY_ANNOUNCEMENT);
    }
  }

  // ================== ROLE ACTIONS (PLAYER & BOT) ==================

  submitCupidAction(actorId, targetIds) {
    if (this.phase !== PHASES.CUPID) return { error: 'Not Cupid phase' };
    const actor = this.getPlayer(actorId);
    if (!actor || actor.role !== ROLES.CUPID || !actor.isAlive) {
      return { error: 'Unauthorized' };
    }
    if (!Array.isArray(targetIds) || targetIds.length !== 2 || targetIds[0] === targetIds[1]) {
      return { error: 'Must choose 2 distinct players' };
    }

    const [t1, t2] = targetIds.map(id => this.getPlayer(id));
    if (!t1 || !t2 || !t1.isAlive || !t2.isAlive) {
      return { error: 'Invalid targets' };
    }

    t1.loverId = t2.id;
    t2.loverId = t1.id;
    this.loversBound = true;
    this.nightActions.cupidChoice = targetIds;

    // Notify lovers privately
    this.emit('player:privateUpdate', {
      playerId: t1.id,
      loverInfo: { partnerId: t2.id, partnerName: t2.name, partnerRole: t2.role }
    });
    this.emit('player:privateUpdate', {
      playerId: t2.id,
      loverInfo: { partnerId: t1.id, partnerName: t1.name, partnerRole: t1.role }
    });

    this.checkEarlyPhaseAdvance(PHASES.CUPID);
    return { success: true };
  }

  submitGuardAction(actorId, targetId) {
    if (this.phase !== PHASES.GUARD) return { error: 'Not Guard phase' };
    const actor = this.getPlayer(actorId);
    if (!actor || actor.role !== ROLES.GUARD || !actor.isAlive) {
      return { error: 'Unauthorized' };
    }
    if (targetId && targetId === this.lastGuardTargetId) {
      return { error: 'Cannot protect the same player two nights in a row' };
    }

    const target = this.getPlayer(targetId);
    if (target && target.isAlive) {
      target.protectedByGuard = true;
      this.nightActions.guardProtectedId = targetId;
      this.lastGuardTargetId = targetId;
    } else {
      this.nightActions.guardProtectedId = null;
      this.lastGuardTargetId = null;
    }

    this.checkEarlyPhaseAdvance(PHASES.GUARD);
    return { success: true };
  }

  submitSeerAction(actorId, targetId) {
    if (this.phase !== PHASES.SEER) return { error: 'Not Seer phase' };
    const actor = this.getPlayer(actorId);
    if (!actor || actor.role !== ROLES.SEER || !actor.isAlive) {
      return { error: 'Unauthorized' };
    }

    const target = this.getPlayer(targetId);
    if (!target || !target.isAlive) {
      return { error: 'Target invalid or dead' };
    }

    this.nightActions.seerInspection = {
      targetId: target.id,
      role: target.role,
      team: target.team
    };

    // Private response to Seer
    this.emit('player:privateUpdate', {
      playerId: actor.id,
      seerResult: {
        targetId: target.id,
        targetName: target.name,
        role: target.role,
        team: target.team
      }
    });

    this.checkEarlyPhaseAdvance(PHASES.SEER);
    return { success: true, result: { targetId: target.id, role: target.role } };
  }

  submitWerewolfVote(actorId, targetId) {
    if (this.phase !== PHASES.WEREWOLF) return { error: 'Not Werewolf phase' };
    const actor = this.getPlayer(actorId);
    if (!actor || actor.role !== ROLES.WEREWOLF || !actor.isAlive) {
      return { error: 'Unauthorized' };
    }

    const target = this.getPlayer(targetId);
    if (!target || !target.isAlive) {
      return { error: 'Target invalid or dead' };
    }

    this.nightActions.werewolfVotes[actorId] = targetId;

    // Broadcast wolf vote sync to other living werewolves only
    const livingWolves = this.getAlivePlayers().filter(p => p.role === ROLES.WEREWOLF);
    for (const wolf of livingWolves) {
      this.emit('player:privateUpdate', {
        playerId: wolf.id,
        werewolfVotes: this.nightActions.werewolfVotes
      });
    }

    // If all living werewolves have voted
    if (Object.keys(this.nightActions.werewolfVotes).length >= livingWolves.length) {
      this.checkEarlyPhaseAdvance(PHASES.WEREWOLF);
    }

    return { success: true };
  }

  submitWitchAction(actorId, { heal = false, poisonTargetId = null }) {
    if (this.phase !== PHASES.WITCH) return { error: 'Not Witch phase' };
    const actor = this.getPlayer(actorId);
    if (!actor || actor.role !== ROLES.WITCH || !actor.isAlive) {
      return { error: 'Unauthorized' };
    }

    if (heal && (!actor.potions || !actor.potions.heal)) {
      return { error: 'Heal potion already used' };
    }

    if (poisonTargetId && (!actor.potions || !actor.potions.poison)) {
      return { error: 'Poison potion already used' };
    }

    if (heal) {
      actor.potions.heal = false;
      this.nightActions.witchAction.heal = true;
    }

    if (poisonTargetId) {
      const poisonTarget = this.getPlayer(poisonTargetId);
      if (poisonTarget && poisonTarget.isAlive) {
        actor.potions.poison = false;
        this.nightActions.witchAction.poisonTargetId = poisonTargetId;
      }
    }

    this.checkEarlyPhaseAdvance(PHASES.WITCH);
    return { success: true };
  }

  submitHunterRevenge(actorId, targetId) {
    if (this.phase !== PHASES.HUNTER_REVENGE) return { error: 'Not Hunter phase' };
    if (!this.pendingHunterRevenge || this.pendingHunterRevenge.id !== actorId) {
      return { error: 'Unauthorized hunter' };
    }

    const target = this.getPlayer(targetId);
    if (!target || !target.isAlive) {
      return { error: 'Target invalid or dead' };
    }

    // Eliminate target
    this.killPlayer(target.id, DEATH_REASONS.HUNTER_SHOT);
    this.pendingHunterRevenge = null;

    this.emit('game:dayAnnouncement', {
      deaths: [{
        playerId: target.id,
        name: target.name,
        role: target.role,
        reason: DEATH_REASONS.HUNTER_SHOT
      }],
      message: `Thợ Săn đã bắn chết ${target.name} (${target.role})!`
    });

    // Check if eliminated player caused a cascade lover death
    this.checkLoverDeathCascade();

    // Check win condition
    const winCheck = RoleSystem.checkWinCondition(this.players, this.loversBound);
    if (winCheck.gameOver) {
      this.endGame(winCheck);
    } else {
      this.setTimeoutSafe(() => {
        if (!this.mayorElectionDone) {
          this.setPhase(PHASES.MAYOR_ELECTION);
        } else {
          this.setPhase(PHASES.DISCUSSION);
        }
      }, 3000);
    }

    return { success: true };
  }

  // ================== MAYOR ELECTION & DAY VOTING ==================

  getVoteWeight(voterId) {
    if (this.phase === PHASES.VOTING || this.phase === PHASES.EXECUTION) {
      const voter = this.getPlayer(voterId);
      if (voter && voter.isMayor) return 1.5;
    }
    return 1;
  }

  getVoteCounts() {
    const voteCounts = {};
    for (const [voterId, targetId] of Object.entries(this.votes)) {
      const weight = this.getVoteWeight(voterId);
      voteCounts[targetId] = Math.round(((voteCounts[targetId] || 0) + weight) * 10) / 10;
    }
    return voteCounts;
  }

  submitDayVote(voterId, targetId) {
    if (this.phase !== PHASES.VOTING && this.phase !== PHASES.MAYOR_ELECTION) {
      return { error: 'Not Voting phase' };
    }
    const voter = this.getPlayer(voterId);
    if (!voter || !voter.isAlive) return { error: 'Voter invalid or dead' };

    if (targetId === 'skip') {
      this.votes[voterId] = 'skip';
    } else {
      const target = this.getPlayer(targetId);
      if (!target || !target.isAlive) return { error: 'Target invalid or dead' };
      this.votes[voterId] = targetId;
    }

    const voteCounts = this.getVoteCounts();

    this.emit('game:voteUpdate', {
      votes: this.votes,
      voteCounts
    });

    const aliveCount = this.getAlivePlayers().length;
    if (Object.keys(this.votes).length >= aliveCount) {
      this.checkEarlyPhaseAdvance(this.phase);
    }

    return { success: true };
  }

  checkEarlyPhaseAdvance(phase) {
    if (this.phase !== phase) return;
    // Add small delay (1s) so players see confirmation before transition
    this.setTimeoutSafe(() => {
      if (this.phase === phase) {
        this.onPhaseTimeout();
      }
    }, 1000);
  }

  // ================== BOT AUTOMATIONS ==================

  handleBotCupidAction() {
    const aliveCupid = this.getAlivePlayers().find(p => p.role === ROLES.CUPID);
    if (!aliveCupid || !aliveCupid.isBot) return;

    this.setTimeoutSafe(() => {
      if (this.phase !== PHASES.CUPID) return;
      const choice = BotAI.makeCupidChoice(aliveCupid, this.getAlivePlayers());
      if (choice) {
        this.submitCupidAction(aliveCupid.id, choice);
      }
    }, BotAI.getActionDelay(1500, 3000));
  }

  handleBotGuardAction() {
    const aliveGuard = this.getAlivePlayers().find(p => p.role === ROLES.GUARD);
    if (!aliveGuard || !aliveGuard.isBot) return;

    this.setTimeoutSafe(() => {
      if (this.phase !== PHASES.GUARD) return;
      const memory = this.botMemories.get(aliveGuard.id) || {};
      const targetId = BotAI.makeGuardChoice(aliveGuard, this.getAlivePlayers(), {
        ...memory,
        lastProtectedId: this.lastGuardTargetId
      });
      this.submitGuardAction(aliveGuard.id, targetId);
    }, BotAI.getActionDelay(1500, 3000));
  }

  handleBotSeerAction() {
    const aliveSeer = this.getAlivePlayers().find(p => p.role === ROLES.SEER);
    if (!aliveSeer || !aliveSeer.isBot) return;

    this.setTimeoutSafe(() => {
      if (this.phase !== PHASES.SEER) return;
      const memory = this.botMemories.get(aliveSeer.id) || {};
      const targetId = BotAI.makeSeerChoice(aliveSeer, this.getAlivePlayers(), memory);
      if (targetId) {
        this.submitSeerAction(aliveSeer.id, targetId);
        // Store in bot memory
        const target = this.getPlayer(targetId);
        if (target && memory.knownRoles) {
          memory.knownRoles[targetId] = target.role;
        }
      }
    }, BotAI.getActionDelay(1500, 3000));
  }

  handleBotWerewolfAction() {
    const livingBotWolves = this.getAlivePlayers().filter(p => p.role === ROLES.WEREWOLF && p.isBot);
    livingBotWolves.forEach((wolf, idx) => {
      this.setTimeoutSafe(() => {
        if (this.phase !== PHASES.WEREWOLF) return;
        const targetId = BotAI.makeWerewolfVote(wolf, this.getAlivePlayers(), this.nightActions.werewolfVotes);
        if (targetId) {
          this.submitWerewolfVote(wolf.id, targetId);
        }
      }, BotAI.getActionDelay(1500, 3500) + (idx * 500));
    });
  }

  handleBotWitchAction() {
    const aliveWitch = this.getAlivePlayers().find(p => p.role === ROLES.WITCH);
    if (!aliveWitch) return;

    // Determine werewolf night victim so Witch (human OR bot) sees who was bitten
    const nightVictimId = this.determineWerewolfVictim();
    const victim = nightVictimId ? this.getPlayer(nightVictimId) : null;
    const dyingVictim = (victim && victim.isAlive && !victim.protectedByGuard) ? victim : null;

    // Always inform the Witch (whether human or bot) who was attacked if she still has Heal potion
    if (aliveWitch.potions?.heal) {
      this.emit('player:privateUpdate', {
        playerId: aliveWitch.id,
        potions: aliveWitch.potions,
        witchNightVictim: dyingVictim ? { id: dyingVictim.id, name: dyingVictim.name } : null
      });
    } else {
      this.emit('player:privateUpdate', {
        playerId: aliveWitch.id,
        potions: aliveWitch.potions,
        witchNightVictim: null
      });
    }

    if (!aliveWitch.isBot) return;

    this.setTimeoutSafe(() => {
      if (this.phase !== PHASES.WITCH) return;
      const memory = this.botMemories.get(aliveWitch.id) || {};
      const choice = BotAI.makeWitchChoice(
        aliveWitch,
        this.getAlivePlayers(),
        dyingVictim ? dyingVictim.id : null,
        aliveWitch.potions,
        memory,
        this.nightNumber
      );
      this.submitWitchAction(aliveWitch.id, choice);
    }, BotAI.getActionDelay(2000, 4000));
  }

  handleBotHunterAction() {
    if (!this.pendingHunterRevenge || !this.pendingHunterRevenge.isBot) return;

    this.setTimeoutSafe(() => {
      if (this.phase !== PHASES.HUNTER_REVENGE) return;
      const memory = this.botMemories.get(this.pendingHunterRevenge.id) || {};
      const targetId = BotAI.makeHunterShot(this.pendingHunterRevenge, this.getAlivePlayers(), memory);
      if (targetId) {
        this.submitHunterRevenge(this.pendingHunterRevenge.id, targetId);
      }
    }, BotAI.getActionDelay(2000, 3500));
  }

  handleBotMayorVotes() {
    const livingBots = this.getAlivePlayers().filter(p => p.isBot);
    livingBots.forEach((bot, idx) => {
      this.setTimeoutSafe(() => {
        if (this.phase !== PHASES.MAYOR_ELECTION) return;
        const targetId = BotAI.makeMayorVote(bot, this.getAlivePlayers(), this.votes);
        if (targetId) {
          this.submitDayVote(bot.id, targetId);
        }
      }, BotAI.getActionDelay(1500, 5000) + (idx * 400));
    });
  }

  handleBotDayVotes() {
    const livingBots = this.getAlivePlayers().filter(p => p.isBot);
    livingBots.forEach((bot, idx) => {
      this.setTimeoutSafe(() => {
        if (this.phase !== PHASES.VOTING) return;
        const memory = this.botMemories.get(bot.id) || {};
        const targetId = BotAI.makeDayVote(bot, this.getAlivePlayers(), this.votes, memory);
        if (targetId) {
          this.submitDayVote(bot.id, targetId);
        }
      }, BotAI.getActionDelay(3000, 12000) + (idx * 600));
    });
  }

  scheduleBotDiscussionChat() {
    const livingBots = this.getAlivePlayers().filter(p => p.isBot);
    if (livingBots.length === 0) return;

    // Pick 1 to 3 bots to speak during discussion
    const speakerCount = Math.min(livingBots.length, Math.floor(Math.random() * 3) + 1);
    const shuffled = [...livingBots].sort(() => 0.5 - Math.random()).slice(0, speakerCount);

    shuffled.forEach((bot, index) => {
      const delay = (index + 1) * BotAI.getActionDelay(4000, 9000);
      this.setTimeoutSafe(() => {
        if (this.phase !== PHASES.DISCUSSION || !bot.isAlive) return;
        const memory = this.botMemories.get(bot.id) || {};
        const msg = BotAI.generateDiscussionMessage(bot, this, memory);
        if (msg) {
          this.emit('chat:message', {
            id: `bot_msg_${Date.now()}_${bot.id}`,
            senderId: bot.id,
            senderName: bot.name,
            channel: CHAT_CHANNELS.ALL,
            message: msg,
            timestamp: Date.now(),
            isSystem: false,
            isBot: true
          });
        }
      }, delay);
    });
  }

  // ================== RESOLUTIONS ==================

  determineWerewolfVictim() {
    const votes = this.nightActions.werewolfVotes;
    const voteCounts = {};
    for (const targetId of Object.values(votes)) {
      voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
    }

    let topTarget = null;
    let maxVotes = 0;
    for (const [targetId, count] of Object.entries(voteCounts)) {
      if (count > maxVotes) {
        maxVotes = count;
        topTarget = targetId;
      }
    }
    return topTarget;
  }

  resolveNightAndAnnounce() {
    const deaths = [];
    const wolfVictimId = this.determineWerewolfVictim();

    // 1. Check Werewolf attack
    if (wolfVictimId) {
      const victim = this.getPlayer(wolfVictimId);
      if (victim && victim.isAlive) {
        const isProtectedByGuard = victim.protectedByGuard;
        const isHealedByWitch = this.nightActions.witchAction.heal;

        if (!isProtectedByGuard && !isHealedByWitch) {
          this.killPlayer(victim.id, DEATH_REASONS.WEREWOLF_KILL);
          deaths.push({
            playerId: victim.id,
            name: victim.name,
            role: victim.role,
            reason: DEATH_REASONS.WEREWOLF_KILL
          });
        }
      }
    }

    // 2. Check Witch Poison
    const poisonId = this.nightActions.witchAction.poisonTargetId;
    if (poisonId) {
      const poisonVictim = this.getPlayer(poisonId);
      if (poisonVictim && poisonVictim.isAlive) {
        this.killPlayer(poisonVictim.id, DEATH_REASONS.WITCH_POISON);
        deaths.push({
          playerId: poisonVictim.id,
          name: poisonVictim.name,
          role: poisonVictim.role,
          reason: DEATH_REASONS.WITCH_POISON
        });
      }
    }

    // 3. Check Lovers Heartbreak Cascade
    const cascadeDeaths = this.checkLoverDeathCascade();
    deaths.push(...cascadeDeaths);

    this.recentDeaths = deaths;

    // Check if Hunter was killed tonight
    const killedHunter = deaths.find(d => d.role === ROLES.HUNTER);
    if (killedHunter) {
      this.pendingHunterRevenge = this.getPlayer(killedHunter.playerId);
    }

    // Emit dawn announcement
    this.emit('game:dayAnnouncement', {
      deaths,
      dayNumber: this.dayNumber,
      message: deaths.length === 0
        ? 'Một đêm yên bình trôi qua... Không ai bị sát hại!'
        : `Đêm qua đã có ${deaths.length} người thiệt mạng!`
    });

    // Check win condition
    const winCheck = RoleSystem.checkWinCondition(this.players, this.loversBound);
    if (winCheck.gameOver) {
      this.setTimeoutSafe(() => this.endGame(winCheck), 4000);
    }
  }

  resolveMayorElection() {
    const voteCounts = this.getVoteCounts();
    const alive = this.getAlivePlayers();

    let maxVotes = 0;
    let topCandidates = [];

    for (const p of alive) {
      const count = voteCounts[p.id] || 0;
      if (count > maxVotes) {
        maxVotes = count;
        topCandidates = [p];
      } else if (count === maxVotes && count > 0) {
        topCandidates.push(p);
      }
    }

    // Fallback to random living player if everyone skipped
    if (topCandidates.length === 0 && alive.length > 0) {
      topCandidates = alive;
    }

    const elected = topCandidates.length > 0
      ? topCandidates[Math.floor(Math.random() * topCandidates.length)]
      : null;

    this.players.forEach(p => { p.isMayor = false; });
    if (elected) {
      elected.isMayor = true;
      this.mayorId = elected.id;
    }
    this.mayorElectionDone = true;

    this.emit('game:mayorElected', {
      mayor: elected ? { id: elected.id, name: elected.name } : null,
      voteCounts
    });

    this.setPhase(PHASES.DISCUSSION);
  }

  resolveVotingExecution() {
    const voteCounts = {};
    for (const [voterId, targetId] of Object.entries(this.votes)) {
      if (targetId !== 'skip') {
        const weight = this.getVoteWeight(voterId);
        voteCounts[targetId] = Math.round(((voteCounts[targetId] || 0) + weight) * 10) / 10;
      }
    }

    let executedId = null;
    let maxVotes = 0;
    let isTie = false;

    for (const [targetId, count] of Object.entries(voteCounts)) {
      if (count > maxVotes) {
        maxVotes = count;
        executedId = targetId;
        isTie = false;
      } else if (count === maxVotes && count > 0) {
        isTie = true;
      }
    }

    let executedPlayer = null;
    if (executedId && !isTie && maxVotes > 0) {
      executedPlayer = this.getPlayer(executedId);
      if (executedPlayer && executedPlayer.isAlive) {
        this.killPlayer(executedPlayer.id, DEATH_REASONS.VILLAGE_VOTE);
        if (executedPlayer.role === ROLES.HUNTER) {
          this.pendingHunterRevenge = executedPlayer;
        }
      }
    }

    const loverDeaths = this.checkLoverDeathCascade();

    this.emit('game:executionResult', {
      executedPlayer: executedPlayer ? {
        id: executedPlayer.id,
        name: executedPlayer.name,
        role: executedPlayer.role
      } : null,
      isTie,
      votesTally: voteCounts,
      loverDeaths
    });
  }

  checkLoverDeathCascade() {
    const deaths = [];
    if (!this.loversBound) return deaths;

    const deadPlayers = this.players.filter(p => !p.isAlive && p.loverId);
    for (const dead of deadPlayers) {
      const partner = this.getPlayer(dead.loverId);
      if (partner && partner.isAlive) {
        this.killPlayer(partner.id, DEATH_REASONS.LOVER_HEARTBREAK);
        deaths.push({
          playerId: partner.id,
          name: partner.name,
          role: partner.role,
          reason: DEATH_REASONS.LOVER_HEARTBREAK
        });
        if (partner.role === ROLES.HUNTER) {
          this.pendingHunterRevenge = partner;
        }
      }
    }
    return deaths;
  }

  killPlayer(playerId, reason) {
    const player = this.getPlayer(playerId);
    if (player) {
      player.isAlive = false;
      player.deathReason = reason;
      this.emit('player:died', {
        playerId: player.id,
        name: player.name,
        role: player.role,
        reason
      });
    }
  }

  endGame(winCheck) {
    this.setPhase(PHASES.GAME_OVER);
    this.emit('game:over', {
      winnerTeam: winCheck.winnerTeam,
      reason: winCheck.reason,
      players: this.players.map(p => ({
        id: p.id,
        name: p.name,
        role: p.role,
        team: p.team,
        isAlive: p.isAlive,
        isBot: p.isBot,
        isWinner: p.team === winCheck.winnerTeam || (winCheck.winnerTeam === TEAMS.LOVERS && p.loverId)
      }))
    });
  }

  destroy() {
    if (this.phaseTimer) {
      clearInterval(this.phaseTimer);
      this.phaseTimer = null;
    }
    this.removeAllListeners();
  }

  // ================== GETTERS & HELPERS ==================

  getPlayer(playerId) {
    return this.players.find(p => p.id === playerId);
  }

  getAlivePlayers() {
    return this.players.filter(p => p.isAlive);
  }

  getPublicPlayers() {
    const counts = this.getVoteCounts();
    return this.players.map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isAlive: p.isAlive,
      isBot: p.isBot,
      isMayor: !!p.isMayor,
      votesReceived: counts[p.id] || 0,
      seatIndex: p.seatIndex,
      // Only reveal role if game is over or player is dead (configurable)
      role: (this.phase === PHASES.GAME_OVER || !p.isAlive) ? p.role : null,
      deathReason: p.deathReason || null
    }));
  }

  getPublicState() {
    return {
      roomId: this.roomId,
      phase: this.phase,
      dayNumber: this.dayNumber,
      nightNumber: this.nightNumber,
      phaseTimeRemaining: this.phaseTimeRemaining,
      players: this.getPublicPlayers(),
      votes: this.votes,
      voteCounts: this.getVoteCounts(),
      mayorId: this.mayorId,
      loversBound: this.loversBound
    };
  }

  getPrivatePlayerState(playerId) {
    const player = this.getPlayer(playerId);
    if (!player) return null;

    const base = {
      id: player.id,
      role: player.role,
      team: player.team,
      isAlive: player.isAlive,
      loverId: player.loverId,
      potions: player.potions || null
    };

    // If Werewolf, reveal fellow werewolves
    if (player.role === ROLES.WEREWOLF) {
      base.packMembers = this.players
        .filter(p => p.role === ROLES.WEREWOLF)
        .map(w => ({ id: w.id, name: w.name, isAlive: w.isAlive }));
      if (this.phase === PHASES.WEREWOLF) {
        base.werewolfVotes = this.nightActions.werewolfVotes;
      }
    }

    // If Witch during WITCH phase, include bitten victim so she can decide to heal
    if (player.role === ROLES.WITCH && this.phase === PHASES.WITCH && player.isAlive) {
      const nightVictimId = this.determineWerewolfVictim();
      const victim = nightVictimId ? this.getPlayer(nightVictimId) : null;
      const dyingVictim = (victim && victim.isAlive && !victim.protectedByGuard) ? victim : null;
      base.witchNightVictim = (player.potions?.heal && dyingVictim)
        ? { id: dyingVictim.id, name: dyingVictim.name }
        : null;
    }

    return base;
  }
}

module.exports = { GameEngine };
