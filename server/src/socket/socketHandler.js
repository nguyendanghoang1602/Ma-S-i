/**
 * Socket Handler - Realtime event coordinator for Agrou Werewolf
 * Maps client socket messages to RoomManager and GameEngine, synchronizes states, and handles chats.
 */

const { SOCKET_EVENTS, CHAT_CHANNELS, ROLES, PHASES } = require('../constants');

function setupSocketHandlers(io, roomManager) {
  // Map of playerId -> socketId
  const playerSockets = new Map();

  function sendToPlayer(playerId, event, data) {
    const socketId = playerSockets.get(playerId);
    if (socketId) {
      io.to(socketId).emit(event, data);
    }
  }

  function bindEngineEvents(room) {
    const engine = room.engine;
    if (engine._eventsBound) return;
    engine._eventsBound = true;

    engine.on('game:started', (data) => {
      io.to(room.id).emit(SOCKET_EVENTS.GAME_STARTED, {
        state: engine.getPublicState()
      });
    });

    engine.on('player:role', (data) => {
      sendToPlayer(data.playerId, SOCKET_EVENTS.GAME_ROLE_ASSIGNED, data);
    });

    engine.on('player:privateUpdate', (data) => {
      sendToPlayer(data.playerId, SOCKET_EVENTS.GAME_PRIVATE_UPDATE, data);
    });

    engine.on('game:phaseChange', (data) => {
      io.to(room.id).emit(SOCKET_EVENTS.GAME_PHASE_CHANGE, {
        ...data,
        state: engine.getPublicState()
      });

      // Send refreshed private updates if needed (e.g. werewolf list, lovers)
      for (const player of engine.players) {
        if (!player.isBot) {
          const priv = engine.getPrivatePlayerState(player.id);
          sendToPlayer(player.id, SOCKET_EVENTS.GAME_PRIVATE_UPDATE, priv);
        }
      }
    });

    engine.on('game:tick', (data) => {
      io.to(room.id).emit('game:tick', data);
    });

    engine.on('game:dayAnnouncement', (data) => {
      io.to(room.id).emit(SOCKET_EVENTS.GAME_DAY_ANNOUNCEMENT, data);
    });

    engine.on('game:mayorElected', (data) => {
      io.to(room.id).emit(SOCKET_EVENTS.GAME_MAYOR_ELECTED, data);
    });

    engine.on('game:voteUpdate', (data) => {
      io.to(room.id).emit(SOCKET_EVENTS.GAME_VOTE_UPDATE, data);
    });

    engine.on('game:executionResult', (data) => {
      io.to(room.id).emit(SOCKET_EVENTS.GAME_EXECUTION_RESULT, data);
    });

    engine.on('game:over', (data) => {
      io.to(room.id).emit(SOCKET_EVENTS.GAME_OVER, data);
    });

    engine.on('chat:message', (data) => {
      io.to(room.id).emit(SOCKET_EVENTS.CHAT_MESSAGE, data);
    });
  }

  io.on('connection', (socket) => {
    // ---------------- LOBBY MANAGEMENT ----------------

    socket.on(SOCKET_EVENTS.ROOM_CREATE, ({ hostName, avatar, roomName, settings }, callback) => {
      const playerId = `p_${socket.id.slice(0, 8)}`;
      socket.data.playerId = playerId;

      const room = roomManager.createRoom({
        hostId: playerId,
        hostName,
        avatar,
        roomName,
        settings
      });

      socket.data.roomId = room.id;
      playerSockets.set(playerId, socket.id);
      socket.join(room.id);
      bindEngineEvents(room);

      const summary = roomManager.getPublicRoomSummary(room);
      if (typeof callback === 'function') {
        callback({ success: true, roomId: room.id, player: room.players[0], room: summary });
      }
      io.to(room.id).emit(SOCKET_EVENTS.ROOM_UPDATED, summary);
    });

    socket.on(SOCKET_EVENTS.ROOM_JOIN, ({ roomId, playerName, avatar, playerId: existingId }, callback) => {
      const playerId = existingId || `p_${socket.id.slice(0, 8)}`;
      socket.data.playerId = playerId;

      const result = roomManager.joinRoom(roomId, {
        playerId,
        playerName,
        avatar,
        socketId: socket.id
      });

      if (!result.success) {
        if (typeof callback === 'function') callback({ success: false, error: result.error });
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: result.error });
        return;
      }

      socket.data.roomId = result.room.id;
      playerSockets.set(playerId, socket.id);
      socket.join(result.room.id);
      bindEngineEvents(result.room);

      const summary = roomManager.getPublicRoomSummary(result.room);
      if (typeof callback === 'function') {
        callback({
          success: true,
          roomId: result.room.id,
          player: result.player,
          room: summary,
          gameState: result.room.engine.getPublicState()
        });
      }

      io.to(result.room.id).emit(SOCKET_EVENTS.ROOM_UPDATED, summary);

      // If reconnecting during an ongoing match, push private state
      if (result.room.engine.phase !== PHASES.LOBBY) {
        const priv = result.room.engine.getPrivatePlayerState(playerId);
        if (priv) socket.emit(SOCKET_EVENTS.GAME_PRIVATE_UPDATE, priv);
      }
    });

    socket.on(SOCKET_EVENTS.ROOM_LEAVE, (callback) => {
      const { roomId, playerId } = socket.data;
      if (!roomId || !playerId) {
        if (typeof callback === 'function') callback({ success: false, error: 'Not in a room' });
        return;
      }

      const res = roomManager.leaveRoom(roomId, playerId);
      if (!res || res.error) {
        const msg = res?.error || 'Không thể rời phòng lúc này.';
        if (typeof callback === 'function') callback({ success: false, error: msg });
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: msg });
        return;
      }

      socket.leave(roomId);
      socket.data.roomId = null;

      if (!res.roomDeleted && res.room) {
        io.to(roomId).emit(SOCKET_EVENTS.ROOM_UPDATED, roomManager.getPublicRoomSummary(res.room));
      }

      if (typeof callback === 'function') callback({ success: true });
    });

    socket.on(SOCKET_EVENTS.ROOM_ADD_BOT, ({ customName } = {}, callback) => {
      const { roomId } = socket.data;
      if (!roomId) return;
      const res = roomManager.addBot(roomId, customName);
      if (res.success) {
        const summary = roomManager.getPublicRoomSummary(res.room);
        io.to(roomId).emit(SOCKET_EVENTS.ROOM_UPDATED, summary);
        if (typeof callback === 'function') callback({ success: true, bot: res.bot });
      } else {
        if (typeof callback === 'function') callback({ success: false, error: res.error });
      }
    });

    socket.on(SOCKET_EVENTS.ROOM_REMOVE_BOT, ({ botId }, callback) => {
      const { roomId } = socket.data;
      if (!roomId) return;
      const res = roomManager.removeBot(roomId, botId);
      if (res.success) {
        const summary = roomManager.getPublicRoomSummary(res.room);
        io.to(roomId).emit(SOCKET_EVENTS.ROOM_UPDATED, summary);
        if (typeof callback === 'function') callback({ success: true });
      } else {
        if (typeof callback === 'function') callback({ success: false, error: res.error });
      }
    });

    socket.on(SOCKET_EVENTS.ROOM_UPDATE_SETTINGS, ({ settings }, callback) => {
      const { roomId, playerId } = socket.data;
      if (!roomId) return;
      const res = roomManager.updateSettings(roomId, playerId, settings);
      if (res.success) {
        const summary = roomManager.getPublicRoomSummary(res.room);
        io.to(roomId).emit(SOCKET_EVENTS.ROOM_UPDATED, summary);
        if (typeof callback === 'function') callback({ success: true });
      } else {
        if (typeof callback === 'function') callback({ success: false, error: res.error });
      }
    });

    socket.on(SOCKET_EVENTS.ROOM_START, (callback) => {
      const { roomId, playerId } = socket.data;
      if (!roomId) return;
      const res = roomManager.startGame(roomId, playerId);
      if (res.success) {
        if (typeof callback === 'function') callback({ success: true });
      } else {
        if (typeof callback === 'function') callback({ success: false, error: res.error });
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: res.error });
      }
    });

    socket.on(SOCKET_EVENTS.GAME_RESTART, (callback) => {
      const { roomId, playerId } = socket.data;
      if (!roomId) return;
      const res = roomManager.restartGame(roomId, playerId);
      if (res.success) {
        bindEngineEvents(res.room);
        const summary = roomManager.getPublicRoomSummary(res.room);
        io.to(roomId).emit(SOCKET_EVENTS.ROOM_UPDATED, summary);
        io.to(roomId).emit(SOCKET_EVENTS.GAME_PHASE_CHANGE, {
          phase: PHASES.LOBBY,
          state: res.room.engine.getPublicState()
        });
        if (typeof callback === 'function') callback({ success: true });
      } else {
        if (typeof callback === 'function') callback({ success: false, error: res.error });
      }
    });

    // ---------------- CHAT MESSAGING ----------------

    socket.on(SOCKET_EVENTS.CHAT_SEND, ({ message, channel = CHAT_CHANNELS.ALL }) => {
      const { roomId, playerId } = socket.data;
      if (!roomId || !playerId || !message || typeof message !== 'string') return;

      const room = roomManager.getRoom(roomId);
      if (!room) return;

      const player = room.players.find(p => p.id === playerId);
      if (!player) return;

      const enginePlayer = room.engine.getPlayer(playerId);
      const isAlive = enginePlayer ? enginePlayer.isAlive : true;
      const currentPhase = room.engine.phase;
      const inActiveMatch = currentPhase !== PHASES.LOBBY && currentPhase !== PHASES.GAME_OVER;
      const nightPhases = [
        PHASES.NIGHT_START, PHASES.CUPID, PHASES.GUARD,
        PHASES.SEER, PHASES.WEREWOLF, PHASES.WITCH
      ];

      // Dead players during an active match can ONLY chat in Âm Phủ (DEAD channel)
      if (inActiveMatch && !isAlive) {
        channel = CHAT_CHANNELS.DEAD;
      } else if (channel === CHAT_CHANNELS.DEAD) {
        // Living players cannot chat in Âm Phủ
        return;
      } else if (channel === CHAT_CHANNELS.WEREWOLF) {
        // Werewolf night chat is strictly for living Werewolves during WEREWOLF turn (or lobby/day if needed)
        if (!enginePlayer || enginePlayer.role !== ROLES.WEREWOLF || !enginePlayer.isAlive) {
          return;
        }
        if (inActiveMatch && nightPhases.includes(currentPhase) && currentPhase !== PHASES.WEREWOLF) {
          return;
        }
      } else if (inActiveMatch && nightPhases.includes(currentPhase)) {
        // Living players sleep in silence during night phases in the All channel
        return;
      }

      const chatPayload = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        senderId: player.id,
        senderName: player.name,
        channel,
        message: message.trim().slice(0, 300),
        timestamp: Date.now(),
        isSystem: false,
        isDead: inActiveMatch && !isAlive,
        isBot: false
      };

      if (channel === CHAT_CHANNELS.WEREWOLF) {
        // Send only to living werewolves
        const livingWolves = room.engine.getAlivePlayers().filter(p => p.role === ROLES.WEREWOLF);
        for (const wolf of livingWolves) {
          sendToPlayer(wolf.id, SOCKET_EVENTS.CHAT_MESSAGE, chatPayload);
        }
      } else if (channel === CHAT_CHANNELS.DEAD) {
        // Send ONLY to dead players in Âm Phủ
        const deadPlayers = room.engine.players.filter(p => !p.isAlive);
        for (const dead of deadPlayers) {
          sendToPlayer(dead.id, SOCKET_EVENTS.CHAT_MESSAGE, chatPayload);
        }
      } else {
        // All channel
        io.to(roomId).emit(SOCKET_EVENTS.CHAT_MESSAGE, chatPayload);
      }
    });

    // ---------------- ROLE ACTIONS ----------------

    socket.on(SOCKET_EVENTS.ACTION_CUPID, ({ targetIds }, callback) => {
      const { roomId, playerId } = socket.data;
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const res = room.engine.submitCupidAction(playerId, targetIds);
      if (typeof callback === 'function') callback(res);
    });

    socket.on(SOCKET_EVENTS.ACTION_GUARD, ({ targetId }, callback) => {
      const { roomId, playerId } = socket.data;
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const res = room.engine.submitGuardAction(playerId, targetId);
      if (typeof callback === 'function') callback(res);
    });

    socket.on(SOCKET_EVENTS.ACTION_SEER, ({ targetId }, callback) => {
      const { roomId, playerId } = socket.data;
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const res = room.engine.submitSeerAction(playerId, targetId);
      if (typeof callback === 'function') callback(res);
    });

    socket.on(SOCKET_EVENTS.ACTION_WEREWOLF_VOTE, ({ targetId }, callback) => {
      const { roomId, playerId } = socket.data;
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const res = room.engine.submitWerewolfVote(playerId, targetId);
      if (typeof callback === 'function') callback(res);
    });

    socket.on(SOCKET_EVENTS.ACTION_WITCH, ({ heal = false, poisonTargetId = null }, callback) => {
      const { roomId, playerId } = socket.data;
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const res = room.engine.submitWitchAction(playerId, { heal, poisonTargetId });
      if (typeof callback === 'function') callback(res);
    });

    socket.on(SOCKET_EVENTS.ACTION_HUNTER, ({ targetId }, callback) => {
      const { roomId, playerId } = socket.data;
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const res = room.engine.submitHunterRevenge(playerId, targetId);
      if (typeof callback === 'function') callback(res);
    });

    // ---------------- DAY VOTING ----------------

    socket.on(SOCKET_EVENTS.VOTE_CAST, ({ targetId }, callback) => {
      const { roomId, playerId } = socket.data;
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const res = room.engine.submitDayVote(playerId, targetId);
      if (typeof callback === 'function') callback(res);
    });

    socket.on(SOCKET_EVENTS.VOTE_SKIP, (callback) => {
      const { roomId, playerId } = socket.data;
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const res = room.engine.submitDayVote(playerId, 'skip');
      if (typeof callback === 'function') callback(res);
    });

    // ---------------- DISCONNECT ----------------

    socket.on('disconnect', () => {
      const { roomId, playerId } = socket.data;
      if (playerId) {
        playerSockets.delete(playerId);
      }
      if (roomId && playerId) {
        const room = roomManager.getRoom(roomId);
        if (room && room.engine.phase === PHASES.LOBBY) {
          const res = roomManager.leaveRoom(roomId, playerId);
          if (res && res.success && !res.roomDeleted && res.room) {
            io.to(roomId).emit(SOCKET_EVENTS.ROOM_UPDATED, roomManager.getPublicRoomSummary(res.room));
          }
        }
      }
    });
  });
}

module.exports = { setupSocketHandlers };
