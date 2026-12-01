/**
 * BotAI - Intelligent decision engine for Werewolf AI bots
 * Supports realistic actions, role deductions, delays, and simulated chat discussion.
 */

const { ROLES, TEAMS, PHASES } = require('../constants');

const BOT_NAMES = [
  'Arthur', 'Beatrice', 'Cedric', 'Diane', 'Elena',
  'Felix', 'Gabriel', 'Helena', 'Isaac', 'Julia',
  'Klaus', 'Luna', 'Marcus', 'Nora', 'Oliver',
  'Penelope', 'Roland', 'Silvia', 'Tristan', 'Victor'
];

const VI_CHAT_TEMPLATES = {
  discussion_general: [
    'Đêm qua căng thẳng thật đấy, mọi người có nghe thấy tiếng động gì không?',
    'Mọi người nghi ai nhất? Tôi thấy một vài người rất im lặng.',
    'Hãy cẩn thận đừng để Sói dẫn dắt phiếu bầu hôm nay!',
    'Tôi là Dân Làng chân chính, mong mọi người suy xét kỹ trước khi vote.',
    'Có ai có thông tin gì từ đêm qua không, Tiên Tri có soi được ai chưa?'
  ],
  discussion_suspect: [
    'Tôi thấy {target} có vẻ rất khả nghi, từ đầu trận tới giờ hành tung lạ lắm!',
    'Hành vi của {target} giống hệt như Ma Sói đang cố ẩn mình.',
    'Mọi người chú ý {target} kìa, nói năng không ăn nhập gì cả.',
    '{target} vote rất bất thường hôm qua, tôi nghĩ nên tập trung vào đây.'
  ],
  discussion_seer_reveal: [
    'Tôi chính là Tiên Tri! Đêm qua tôi đã soi {target} và thấy đó là Ma Sói! Hãy treo cổ ngay!',
    'Mọi người tin tôi đi! Tôi là Tiên Tri, {target} chắc chắn là Sói!'
  ],
  discussion_seer_innocent: [
    'Tôi là Tiên Tri, đêm qua tôi đã soi {target} và họ là người tốt thuộc Phe Dân!',
    'Yên tâm đi mọi người, tôi đã kiểm tra {target}, họ là Dân Làng.'
  ],
  discussion_defense: [
    'Khoan đã! Tại sao mọi người lại vote tôi? Tôi chỉ là Dân Làng bình thường thôi!',
    'Nếu treo cổ tôi, làng sẽ mất đi một người lương thiện đấy!',
    'Tôi không phải Ma Sói! Kẻ đang chĩa mũi dùi vào tôi mới là Sói thật sự!'
  ],
  voting_comment: [
    'Tôi sẽ bỏ phiếu cho {target}, hy vọng phán đoán của tôi không sai.',
    'Phiếu của tôi hôm nay dành cho {target}.',
    'Cần dứt khoát hôm nay, tôi vote {target}.'
  ]
};

class BotAI {
  static getRandomName(existingNames = []) {
    const available = BOT_NAMES.filter(name => !existingNames.includes(name));
    if (available.length > 0) {
      return available[Math.floor(Math.random() * available.length)];
    }
    return `Bot_${Math.floor(100 + Math.random() * 900)}`;
  }

  /**
   * Initializes state and memory for a bot
   */
  static initBotMemory(botId) {
    return {
      botId,
      suspicions: {},     // playerId -> score (0 - 100)
      knownRoles: {},     // playerId -> role
      claimedRoles: {},   // playerId -> role claimed in chat
      lastProtectedId: null,
      hasRevealedAsSeer: false
    };
  }

  /**
   * Calculate random human-like action delay (ms)
   */
  static getActionDelay(minMs = 1500, maxMs = 3500) {
    return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  }

  /**
   * Bot decision for CUPID phase
   */
  static makeCupidChoice(bot, alivePlayers) {
    if (alivePlayers.length < 2) return null;
    const candidates = [...alivePlayers];
    // Pick two random distinct players
    const idx1 = Math.floor(Math.random() * candidates.length);
    const p1 = candidates.splice(idx1, 1)[0];
    const idx2 = Math.floor(Math.random() * candidates.length);
    const p2 = candidates[idx2];
    return [p1.id, p2.id];
  }

  /**
   * Bot decision for GUARD phase
   */
  static makeGuardChoice(bot, alivePlayers, memory = {}) {
    const candidates = alivePlayers.filter(p => p.id !== memory.lastProtectedId);
    if (candidates.length === 0) return null;

    // 40% chance guard protects self if alive and eligible
    const canProtectSelf = candidates.some(p => p.id === bot.id);
    if (canProtectSelf && Math.random() < 0.4) {
      return bot.id;
    }

    // Check if known innocent or claimed Seer exists
    const knownInnocents = candidates.filter(p => p.id !== bot.id && memory.knownRoles?.[p.id] === ROLES.SEER);
    if (knownInnocents.length > 0) {
      return knownInnocents[0].id;
    }

    // Pick random candidate
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    return pick.id;
  }

  /**
   * Bot decision for SEER phase
   */
  static makeSeerChoice(bot, alivePlayers, memory = {}) {
    // Candidates are living players other than self who haven't been inspected yet
    let candidates = alivePlayers.filter(p => p.id !== bot.id && !memory.knownRoles?.[p.id]);

    if (candidates.length === 0) {
      // All inspected, inspect any living other player
      candidates = alivePlayers.filter(p => p.id !== bot.id);
    }

    if (candidates.length === 0) return null;

    // Pick candidate with highest suspicion, or random
    const sorted = [...candidates].sort((a, b) => {
      const suspA = memory.suspicions?.[a.id] || 50;
      const suspB = memory.suspicions?.[b.id] || 50;
      return suspB - suspA;
    });

    return sorted[0].id;
  }

  /**
   * Bot decision for WEREWOLF night vote
   */
  static makeWerewolfVote(bot, alivePlayers, existingWolfVotes = {}) {
    // Non-werewolves
    const victims = alivePlayers.filter(p => p.role !== ROLES.WEREWOLF);
    if (victims.length === 0) return null;

    // If another wolf already voted, high probability (75%) to coordinate vote
    const otherVotes = Object.values(existingWolfVotes).filter(targetId => 
      victims.some(v => v.id === targetId)
    );

    if (otherVotes.length > 0 && Math.random() < 0.75) {
      return otherVotes[0];
    }

    // Prioritize high-threat targets (e.g. Seer or Hunter if known)
    const highThreats = victims.filter(p => p.role === ROLES.SEER || p.role === ROLES.GUARD);
    if (highThreats.length > 0 && Math.random() < 0.6) {
      return highThreats[Math.floor(Math.random() * highThreats.length)].id;
    }

    // Otherwise random victim
    return victims[Math.floor(Math.random() * victims.length)].id;
  }

  /**
   * Bot decision for WITCH phase
   */
  static makeWitchChoice(bot, alivePlayers, nightVictimId, potions = { heal: true, poison: true }, memory = {}, nightNumber = 1) {
    let heal = false;
    let poisonTargetId = null;

    // 1. Heal decision
    if (potions.heal && nightVictimId) {
      // If victim is self, 100% save
      if (nightVictimId === bot.id) {
        heal = true;
      } else if (nightNumber <= 2) {
        // Night 1 or 2: 70% chance to save victim
        heal = Math.random() < 0.7;
      } else {
        // Later nights: save if victim is not suspected
        const susp = memory.suspicions?.[nightVictimId] || 50;
        if (susp < 60) {
          heal = Math.random() < 0.5;
        }
      }
    }

    // 2. Poison decision (only if didn't heal in the same night or if strategic)
    if (potions.poison && !heal) {
      // Find candidate with very high suspicion (>80) or known werewolf
      const suspects = alivePlayers.filter(p => 
        p.id !== bot.id && 
        (memory.knownRoles?.[p.id] === ROLES.WEREWOLF || (memory.suspicions?.[p.id] || 0) > 80)
      );

      if (suspects.length > 0 && Math.random() < 0.7) {
        poisonTargetId = suspects[0].id;
      }
    }

    return { heal, poisonTargetId };
  }

  /**
   * Bot decision for HUNTER revenge shot
   */
  static makeHunterShot(bot, alivePlayers, memory = {}) {
    const targets = alivePlayers.filter(p => p.id !== bot.id);
    if (targets.length === 0) return null;

    // Known werewolf first
    const knownWolf = targets.find(p => memory.knownRoles?.[p.id] === ROLES.WEREWOLF);
    if (knownWolf) return knownWolf.id;

    // Highest suspicion
    const sorted = [...targets].sort((a, b) => {
      const suspA = memory.suspicions?.[a.id] || 50;
      const suspB = memory.suspicions?.[b.id] || 50;
      return suspB - suspA;
    });

    return sorted[0].id;
  }

  /**
   * Bot decision for Day 1 MAYOR_ELECTION phase
   */
  static makeMayorVote(bot, alivePlayers, currentVotes = {}) {
    if (!alivePlayers || alivePlayers.length === 0) return null;
    // Werewolves slightly prefer running or supporting fellow wolves
    if (bot.role === ROLES.WEREWOLF) {
      const wolves = alivePlayers.filter(p => p.role === ROLES.WEREWOLF);
      if (wolves.length > 0 && Math.random() < 0.7) {
        return wolves[Math.floor(Math.random() * wolves.length)].id;
      }
    }
    // 25% chance to vote for self, otherwise pick a candidate (preferring leading candidates)
    if (Math.random() < 0.25) return bot.id;
    const pick = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
    return pick.id;
  }

  /**
   * Bot decision for Day VOTING phase
   */
  static makeDayVote(bot, alivePlayers, currentVotes = {}, memory = {}) {
    const candidates = alivePlayers.filter(p => p.id !== bot.id);
    if (candidates.length === 0) return null;

    // If bot is Werewolf: protect fellow wolves!
    if (bot.role === ROLES.WEREWOLF) {
      const nonWolves = candidates.filter(p => p.role !== ROLES.WEREWOLF);
      if (nonWolves.length === 0) return candidates[0].id;

      // Bandwagon on highest voted non-wolf
      const voteCounts = {};
      for (const targetId of Object.values(currentVotes)) {
        voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
      }

      const nonWolfVotes = nonWolves
        .map(p => ({ player: p, count: voteCounts[p.id] || 0 }))
        .sort((a, b) => b.count - a.count);

      if (nonWolfVotes.length > 0 && nonWolfVotes[0].count > 0 && Math.random() < 0.8) {
        return nonWolfVotes[0].player.id;
      }

      return nonWolves[Math.floor(Math.random() * nonWolves.length)].id;
    }

    // If bot is Seer and found a werewolf: vote that werewolf!
    if (bot.role === ROLES.SEER) {
      const wolfTarget = candidates.find(p => memory.knownRoles?.[p.id] === ROLES.WEREWOLF);
      if (wolfTarget) return wolfTarget.id;
    }

    // Normal villager: vote highest suspicion candidate or join lead vote
    const voteCounts = {};
    for (const targetId of Object.values(currentVotes)) {
      voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
    }

    // Calculate score = suspicion + bandwagon bonus
    const scored = candidates.map(p => {
      const susp = memory.suspicions?.[p.id] || 50;
      const votes = voteCounts[p.id] || 0;
      const score = susp + (votes * 15);
      return { player: p, score };
    }).sort((a, b) => b.score - a.score);

    return scored[0]?.player?.id || candidates[0].id;
  }

  /**
   * Generates a realistic chat message for discussion
   */
  static generateDiscussionMessage(bot, game, memory = {}) {
    const alivePlayers = game.players.filter(p => p.isAlive);
    const otherAlive = alivePlayers.filter(p => p.id !== bot.id);
    if (otherAlive.length === 0) return null;

    // If Seer and knows a werewolf and hasn't revealed yet
    if (bot.role === ROLES.SEER && !memory.hasRevealedAsSeer) {
      const wolf = otherAlive.find(p => memory.knownRoles?.[p.id] === ROLES.WEREWOLF);
      if (wolf && Math.random() < 0.7) {
        memory.hasRevealedAsSeer = true;
        const template = VI_CHAT_TEMPLATES.discussion_seer_reveal[
          Math.floor(Math.random() * VI_CHAT_TEMPLATES.discussion_seer_reveal.length)
        ];
        return template.replace('{target}', wolf.name);
      }
    }

    // If under suspicion or voted recently
    const isVoted = Object.values(game.votes || {}).filter(t => t === bot.id).length > 0;
    if (isVoted && Math.random() < 0.5) {
      return VI_CHAT_TEMPLATES.discussion_defense[
        Math.floor(Math.random() * VI_CHAT_TEMPLATES.discussion_defense.length)
      ];
    }

    // Suspect someone
    if (Math.random() < 0.45) {
      const target = otherAlive[Math.floor(Math.random() * otherAlive.length)];
      const template = VI_CHAT_TEMPLATES.discussion_suspect[
        Math.floor(Math.random() * VI_CHAT_TEMPLATES.discussion_suspect.length)
      ];
      return template.replace('{target}', target.name);
    }

    // General banter
    return VI_CHAT_TEMPLATES.discussion_general[
      Math.floor(Math.random() * VI_CHAT_TEMPLATES.discussion_general.length)
    ];
  }
}

module.exports = {
  BotAI,
  BOT_NAMES
};
