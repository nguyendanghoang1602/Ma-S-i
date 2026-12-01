/**
 * Game constants for Agrou Werewolf Engine
 */

const PHASES = {
  LOBBY: 'LOBBY',
  NIGHT_START: 'NIGHT_START',
  CUPID: 'CUPID',
  GUARD: 'GUARD',
  SEER: 'SEER',
  WEREWOLF: 'WEREWOLF',
  WITCH: 'WITCH',
  DAY_ANNOUNCEMENT: 'DAY_ANNOUNCEMENT',
  MAYOR_ELECTION: 'MAYOR_ELECTION',
  HUNTER_REVENGE: 'HUNTER_REVENGE',
  DISCUSSION: 'DISCUSSION',
  VOTING: 'VOTING',
  EXECUTION: 'EXECUTION',
  GAME_OVER: 'GAME_OVER'
};

const ROLES = {
  VILLAGER: 'VILLAGER',
  WEREWOLF: 'WEREWOLF',
  SEER: 'SEER',
  WITCH: 'WITCH',
  GUARD: 'GUARD',
  HUNTER: 'HUNTER',
  CUPID: 'CUPID'
};

const TEAMS = {
  VILLAGER: 'VILLAGER',
  WEREWOLF: 'WEREWOLF',
  LOVERS: 'LOVERS'
};

const DEATH_REASONS = {
  WEREWOLF_KILL: 'WEREWOLF_KILL',
  WITCH_POISON: 'WITCH_POISON',
  VILLAGE_VOTE: 'VILLAGE_VOTE',
  HUNTER_SHOT: 'HUNTER_SHOT',
  LOVER_HEARTBREAK: 'LOVER_HEARTBREAK'
};

const CHAT_CHANNELS = {
  ALL: 'all',
  WEREWOLF: 'werewolf',
  DEAD: 'dead'
};

const SOCKET_EVENTS = {
  // Client -> Server
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_LEAVE: 'room:leave',
  ROOM_ADD_BOT: 'room:addBot',
  ROOM_REMOVE_BOT: 'room:removeBot',
  ROOM_UPDATE_SETTINGS: 'room:updateSettings',
  ROOM_START: 'room:start',
  CHAT_SEND: 'chat:send',
  ACTION_CUPID: 'action:cupid',
  ACTION_GUARD: 'action:guard',
  ACTION_SEER: 'action:seer',
  ACTION_WEREWOLF_VOTE: 'action:werewolfVote',
  ACTION_WITCH: 'action:witch',
  ACTION_HUNTER: 'action:hunter',
  VOTE_CAST: 'vote:cast',
  VOTE_SKIP: 'vote:skip',
  GAME_RESTART: 'game:restart',

  // Server -> Client
  ROOM_UPDATED: 'room:updated',
  ROOM_ERROR: 'room:error',
  GAME_STARTED: 'game:started',
  GAME_PHASE_CHANGE: 'game:phaseChange',
  GAME_ROLE_ASSIGNED: 'game:roleAssigned',
  GAME_PRIVATE_UPDATE: 'game:privateUpdate',
  GAME_DAY_ANNOUNCEMENT: 'game:dayAnnouncement',
  GAME_MAYOR_ELECTED: 'game:mayorElected',
  GAME_VOTE_UPDATE: 'game:voteUpdate',
  GAME_EXECUTION_RESULT: 'game:executionResult',
  GAME_OVER: 'game:over',
  CHAT_MESSAGE: 'chat:message',
  PLAYER_SPEAKING: 'player:speaking'
};

const DEFAULT_SETTINGS = {
  turnDurations: {
    nightStart: 4,
    cupid: 15,
    guard: 12,
    seer: 12,
    werewolf: 20,
    witch: 15,
    dayAnnouncement: 6,
    mayorElection: 18,
    hunterRevenge: 15,
    discussion: 45,
    voting: 25,
    execution: 8,
    gameOver: 0
  },
  roles: {
    VILLAGER: 2,
    WEREWOLF: 2,
    SEER: 1,
    WITCH: 1,
    GUARD: 1,
    HUNTER: 1,
    CUPID: 0
  },
  maxPlayers: 12,
  minPlayers: 4
};

module.exports = {
  PHASES,
  ROLES,
  TEAMS,
  DEATH_REASONS,
  CHAT_CHANNELS,
  SOCKET_EVENTS,
  DEFAULT_SETTINGS
};
