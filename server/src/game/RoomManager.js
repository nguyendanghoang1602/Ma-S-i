/**
 * RoomManager - Handles multiple game lobbies, host controls, bots, and player connections.
 */

const { GameEngine } = require('./GameEngine');
const { BotAI } = require('./BotAI');
const { DEFAULT_SETTINGS } = require('../constants');

class RoomManager {
  constructor() {
    this.rooms = new Map(); // roomId -> RoomObject
  }

  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code;
    do {
      code = '';
      for (let i = 0; i < 5; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
    } while (this.rooms.has(code));
    return code;
  }

  createRoom({ hostId, hostName, avatar, roomName, settings = {} }) {
    const roomId = this.generateRoomCode();
    const mergedSettings = { ...DEFAULT_SETTINGS, ...settings };

    const hostPlayer = {
      id: hostId,
      name: hostName || 'Player 1',
      avatar: avatar || 'avatar_default',
      isHost: true,
      isBot: false,
      isReady: true,
      socketId: hostId
    };

    const room = {
      id: roomId,
      name: roomName || `Room #${roomId}`,
      hostId,
      players: [hostPlayer],
      settings: mergedSettings,
      engine: new GameEngine(roomId, mergedSettings),
      createdAt: Date.now()
    };

    this.rooms.set(roomId, room);
    return room;
  }

  getRoom(roomId) {
    if (!roomId) return null;
    return this.rooms.get(roomId.toUpperCase()) || null;
  }

  joinRoom(roomId, { playerId, playerName, avatar, socketId }) {
    const room = this.getRoom(roomId);
    if (!room) {
      return { error: 'Room does not exist' };
    }

    if (room.engine.phase !== 'LOBBY') {
      // Allow reconnection if player already exists
      const existing = room.players.find(p => p.id === playerId);
      if (existing) {
        existing.socketId = socketId;
        return { success: true, room, player: existing, isReconnect: true };
      }
      return { error: 'Game has already started' };
    }

    // Check if player ID already in room
    let player = room.players.find(p => p.id === playerId);
    if (!player) {
      if (room.players.length >= room.settings.maxPlayers) {
        return { error: 'Room is full' };
      }
      player = {
        id: playerId,
        name: playerName || `Player ${room.players.length + 1}`,
        avatar: avatar || 'avatar_default',
        isHost: false,
        isBot: false,
        isReady: false,
        socketId
      };
      room.players.push(player);
    } else {
      player.socketId = socketId;
      if (playerName) player.name = playerName;
    }

    return { success: true, room, player };
  }

  leaveRoom(roomId, playerId) {
    const room = this.getRoom(roomId);
    if (!room) return null;

    // During active match, only dead players are allowed to leave!
    if (room.engine.phase !== 'LOBBY' && room.engine.phase !== 'GAME_OVER') {
      const enginePlayer = room.engine.getPlayer(playerId);
      if (enginePlayer && enginePlayer.isAlive) {
        return { error: 'Chỉ người đã chết mới có thể rời phòng khi ván đấu đang diễn ra!' };
      }
      if (enginePlayer) {
        enginePlayer.hasLeft = true;
      }
    }

    const idx = room.players.findIndex(p => p.id === playerId);
    if (idx === -1) return null;

    const [leftPlayer] = room.players.splice(idx, 1);

    // If host left, pass host to another human player
    if (room.hostId === playerId) {
      const nextHuman = room.players.find(p => !p.isBot);
      if (nextHuman) {
        room.hostId = nextHuman.id;
        nextHuman.isHost = true;
      }
    }

    // Clean up empty room or room with only bots
    const humanCount = room.players.filter(p => !p.isBot).length;
    if (humanCount === 0) {
      if (room.engine && typeof room.engine.destroy === 'function') {
        room.engine.destroy();
      }
      this.rooms.delete(room.id);
      return { success: true, roomDeleted: true, roomId: room.id, leftPlayer };
    }

    return { success: true, room, leftPlayer };
  }

  addBot(roomId, customName = null) {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.engine.phase !== 'LOBBY') return { error: 'Game already in progress' };
    if (room.players.length >= room.settings.maxPlayers) return { error: 'Room is full' };

    const existingNames = room.players.map(p => p.name);
    const botName = customName || BotAI.getRandomName(existingNames);
    const botId = `bot_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const botPlayer = {
      id: botId,
      name: botName,
      avatar: 'avatar_bot',
      isHost: false,
      isBot: true,
      isReady: true,
      socketId: null
    };

    room.players.push(botPlayer);
    return { success: true, bot: botPlayer, room };
  }

  removeBot(roomId, botId) {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.engine.phase !== 'LOBBY') return { error: 'Game already in progress' };

    const idx = room.players.findIndex(p => p.id === botId && p.isBot);
    if (idx === -1) return { error: 'Bot not found in room' };

    const [removedBot] = room.players.splice(idx, 1);
    return { success: true, removedBot, room };
  }

  updateSettings(roomId, hostId, newSettings) {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.hostId !== hostId) return { error: 'Only the host can modify settings' };
    if (room.engine.phase !== 'LOBBY') return { error: 'Cannot modify settings during match' };

    room.settings = { ...room.settings, ...newSettings };
    room.engine.settings = room.settings;
    return { success: true, room };
  }

  startGame(roomId, hostId) {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.hostId !== hostId) return { error: 'Only host can start the game' };
    if (room.players.length < (room.settings.minPlayers || 4)) {
      return { error: `Need at least ${room.settings.minPlayers || 4} players to start!` };
    }

    try {
      room.engine.startGame(room.players, room.settings.roles);
      return { success: true, room };
    } catch (err) {
      return { error: err.message };
    }
  }

  restartGame(roomId, hostId) {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.hostId !== hostId) return { error: 'Only host can restart the game' };

    room.engine = new GameEngine(room.id, room.settings);
    // Reset player ready states
    for (const p of room.players) {
      p.isAlive = true;
      p.role = null;
    }

    return { success: true, room };
  }

  getPublicRoomSummary(room) {
    return {
      id: room.id,
      name: room.name,
      hostId: room.hostId,
      playerCount: room.players.length,
      maxPlayers: room.settings.maxPlayers,
      phase: room.engine.phase,
      players: room.players.map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        isHost: p.isHost,
        isBot: p.isBot,
        isReady: p.isReady
      })),
      settings: room.settings
    };
  }

  getAllRoomsSummary() {
    return Array.from(this.rooms.values()).map(r => this.getPublicRoomSummary(r));
  }
}

module.exports = { RoomManager };
