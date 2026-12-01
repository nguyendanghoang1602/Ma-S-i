/**
 * Role System for Agrou Werewolf
 * Defines roles, abilities, alignment, and win conditions.
 */

const { ROLES, TEAMS, PHASES, DEATH_REASONS } = require('../constants');

const ROLE_DEFINITIONS = {
  [ROLES.VILLAGER]: {
    id: ROLES.VILLAGER,
    name: 'Villager',
    viName: 'Dân Làng',
    team: TEAMS.VILLAGER,
    icon: '👨‍🌾',
    color: '#4caf50',
    description: 'An honest villager. Sleep at night, search for clues and vote out werewolves during the day.',
    viDescription: 'Dân làng lương thiện. Ngủ ban đêm, ban ngày thảo luận và bỏ phiếu tìm ra Ma Sói.',
    nightPhase: null,
    nightOrder: 99
  },
  [ROLES.WEREWOLF]: {
    id: ROLES.WEREWOLF,
    name: 'Werewolf',
    viName: 'Ma Sói',
    team: TEAMS.WEREWOLF,
    icon: '🐺',
    color: '#e53935',
    description: 'Wake each night with fellow wolves to eliminate an innocent villager. Blend in during the day.',
    viDescription: 'Thức dậy mỗi đêm cùng đàn sói để săn mồi. Ban ngày cải trang thành dân làng.',
    nightPhase: PHASES.WEREWOLF,
    nightOrder: 4
  },
  [ROLES.SEER]: {
    id: ROLES.SEER,
    name: 'Seer',
    viName: 'Tiên Tri',
    team: TEAMS.VILLAGER,
    icon: '🔮',
    color: '#9c27b0',
    description: 'Wake each night to inspect one player and divine their true role and identity.',
    viDescription: 'Thức dậy mỗi đêm để soi danh tính và vai trò thật của một người chơi bất kỳ.',
    nightPhase: PHASES.SEER,
    nightOrder: 3
  },
  [ROLES.WITCH]: {
    id: ROLES.WITCH,
    name: 'Witch',
    viName: 'Phù Thủy',
    team: TEAMS.VILLAGER,
    icon: '🧪',
    color: '#00bcd4',
    description: 'Possesses two powerful potions: one to save a werewolf victim, one to poison a suspect.',
    viDescription: 'Sở hữu hai bình thuốc ma thuật: 1 bình cứu người bị cắn và 1 bình độc giết chết kẻ khả nghi.',
    nightPhase: PHASES.WITCH,
    nightOrder: 5
  },
  [ROLES.GUARD]: {
    id: ROLES.GUARD,
    name: 'Guard',
    viName: 'Bảo Vệ',
    team: TEAMS.VILLAGER,
    icon: '🛡️',
    color: '#ff9800',
    description: 'Protects one player each night from werewolf attacks. Cannot protect the same person consecutively.',
    viDescription: 'Mỗi đêm chọn một người chơi để bảo vệ khỏi nanh vuốt sói. Không được bảo vệ 1 người 2 đêm liên tiếp.',
    nightPhase: PHASES.GUARD,
    nightOrder: 2
  },
  [ROLES.HUNTER]: {
    id: ROLES.HUNTER,
    name: 'Hunter',
    viName: 'Thợ Săn',
    team: TEAMS.VILLAGER,
    icon: '🏹',
    color: '#795548',
    description: 'When killed (by werewolves or execution), can take down one final target with a dying arrow.',
    viDescription: 'Khi hy sinh (do sói cắn hoặc bị treo cổ), có thể bắn phát tên cuối cùng tiễn một người đi cùng.',
    nightPhase: null,
    nightOrder: 99
  },
  [ROLES.CUPID]: {
    id: ROLES.CUPID,
    name: 'Cupid',
    viName: 'Thần Tình Yêu',
    team: TEAMS.VILLAGER,
    icon: '💘',
    color: '#e91e63',
    description: 'On Night 1, binds two lovers together. If one lover dies, the other dies of heartbreak immediately.',
    viDescription: 'Vào đêm đầu tiên, bắn mũi tên ghép đôi 2 người chơi. Nếu 1 trong 2 chết, người kia sẽ chết theo vì đau lòng.',
    nightPhase: PHASES.CUPID,
    nightOrder: 1
  }
};

class RoleSystem {
  static getRoleDefinition(roleId) {
    return ROLE_DEFINITIONS[roleId] || ROLE_DEFINITIONS[ROLES.VILLAGER];
  }

  static getAllRoles() {
    return Object.values(ROLE_DEFINITIONS);
  }

  /**
   * Generates a balanced role distribution for a given player count
   */
  static getRecommendedRoles(playerCount) {
    const roles = [];
    if (playerCount < 4) {
      return [ROLES.WEREWOLF, ROLES.SEER, ROLES.VILLAGER, ROLES.VILLAGER];
    }

    // Standard scaling based on player count
    if (playerCount <= 5) {
      roles.push(ROLES.WEREWOLF);
      roles.push(ROLES.SEER);
      roles.push(ROLES.GUARD);
      while (roles.length < playerCount) roles.push(ROLES.VILLAGER);
    } else if (playerCount <= 7) {
      roles.push(ROLES.WEREWOLF, ROLES.WEREWOLF);
      roles.push(ROLES.SEER);
      roles.push(ROLES.WITCH);
      roles.push(ROLES.GUARD);
      while (roles.length < playerCount) roles.push(ROLES.VILLAGER);
    } else if (playerCount <= 10) {
      roles.push(ROLES.WEREWOLF, ROLES.WEREWOLF);
      roles.push(ROLES.SEER);
      roles.push(ROLES.WITCH);
      roles.push(ROLES.GUARD);
      roles.push(ROLES.HUNTER);
      roles.push(ROLES.CUPID);
      while (roles.length < playerCount) roles.push(ROLES.VILLAGER);
    } else {
      // 11+ players
      roles.push(ROLES.WEREWOLF, ROLES.WEREWOLF, ROLES.WEREWOLF);
      roles.push(ROLES.SEER);
      roles.push(ROLES.WITCH);
      roles.push(ROLES.GUARD);
      roles.push(ROLES.HUNTER);
      roles.push(ROLES.CUPID);
      while (roles.length < playerCount) roles.push(ROLES.VILLAGER);
    }

    return roles;
  }

  /**
   * Distributes roles to players using Fisher-Yates shuffle
   */
  static assignRoles(players, customRoleCounts = null) {
    let rolePool = [];

    if (customRoleCounts && typeof customRoleCounts === 'object') {
      for (const [role, count] of Object.entries(customRoleCounts)) {
        if (ROLE_DEFINITIONS[role]) {
          for (let i = 0; i < count; i++) {
            rolePool.push(role);
          }
        }
      }
    }

    // Fallback if role count doesn't match player count
    if (rolePool.length < players.length) {
      const recommended = this.getRecommendedRoles(players.length);
      rolePool = recommended;
    }

    // Trim if too many
    if (rolePool.length > players.length) {
      rolePool = rolePool.slice(0, players.length);
    }

    // Shuffle roles
    for (let i = rolePool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rolePool[i], rolePool[j]] = [rolePool[j], rolePool[i]];
    }

    // Assign to players
    return players.map((player, index) => {
      const assignedRole = rolePool[index] || ROLES.VILLAGER;
      const def = ROLE_DEFINITIONS[assignedRole];
      return {
        ...player,
        role: assignedRole,
        team: def.team,
        isAlive: true,
        loverId: null,
        protectedByGuard: false,
        deathReason: null,
        potions: assignedRole === ROLES.WITCH ? { heal: true, poison: true } : null,
        seatIndex: index
      };
    });
  }

  /**
   * Determine ordered active night phases for current night
   */
  static getActiveNightPhases(game) {
    const activePhases = [];
    const alivePlayers = game.players.filter(p => p.isAlive);

    // 1. CUPID (Night 1 only)
    if (game.nightNumber === 1) {
      const aliveCupid = alivePlayers.find(p => p.role === ROLES.CUPID);
      if (aliveCupid && !game.loversBound) {
        activePhases.push(PHASES.CUPID);
      }
    }

    // 2. GUARD
    const aliveGuard = alivePlayers.find(p => p.role === ROLES.GUARD);
    if (aliveGuard) {
      activePhases.push(PHASES.GUARD);
    }

    // 3. SEER
    const aliveSeer = alivePlayers.find(p => p.role === ROLES.SEER);
    if (aliveSeer) {
      activePhases.push(PHASES.SEER);
    }

    // 4. WEREWOLF
    const aliveWerewolves = alivePlayers.filter(p => p.role === ROLES.WEREWOLF);
    if (aliveWerewolves.length > 0) {
      activePhases.push(PHASES.WEREWOLF);
    }

    // 5. WITCH
    const aliveWitch = alivePlayers.find(p => p.role === ROLES.WITCH);
    if (aliveWitch && aliveWitch.potions && (aliveWitch.potions.heal || aliveWitch.potions.poison)) {
      activePhases.push(PHASES.WITCH);
    }

    return activePhases;
  }

  /**
   * Checks win conditions
   */
  static checkWinCondition(players, loversBound = false) {
    const alivePlayers = players.filter(p => p.isAlive);

    if (alivePlayers.length === 0) {
      return {
        gameOver: true,
        winnerTeam: 'DRAW',
        reason: 'All players have perished. The forest remains silent.'
      };
    }

    // Check Lovers Win
    // If exactly 2 players alive and both are lovers (or only lovers survive)
    if (loversBound && alivePlayers.length === 2) {
      const [p1, p2] = alivePlayers;
      if (p1.loverId === p2.id && p2.loverId === p1.id) {
        return {
          gameOver: true,
          winnerTeam: TEAMS.LOVERS,
          reason: 'Love triumphs over all darkness! The Lovers are the last survivors.'
        };
      }
    }

    const aliveWerewolves = alivePlayers.filter(p => p.team === TEAMS.WEREWOLF);
    const aliveVillagers = alivePlayers.filter(p => p.team === TEAMS.VILLAGER);

    // Villagers Win: All werewolves dead
    if (aliveWerewolves.length === 0) {
      return {
        gameOver: true,
        winnerTeam: TEAMS.VILLAGER,
        reason: 'All werewolves have been vanquished! Peace returns to the village.'
      };
    }

    // Werewolves Win: Werewolves equal or outnumber villagers
    if (aliveWerewolves.length >= aliveVillagers.length) {
      return {
        gameOver: true,
        winnerTeam: TEAMS.WEREWOLF,
        reason: 'The werewolves have overrun the village! Blood runs cold tonight.'
      };
    }

    return {
      gameOver: false,
      winnerTeam: null,
      reason: null
    };
  }
}

module.exports = {
  RoleSystem,
  ROLE_DEFINITIONS
};
