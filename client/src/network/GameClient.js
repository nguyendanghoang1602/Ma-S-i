/**
 * GameClient - Socket.IO Client Network Manager for Agrou Werewolf
 * Implements authoritative contract specified in server/API_AND_EVENTS.md
 */

export class GameClient {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.roomCode = null;
    this.localPlayerId = null;
    this.listeners = new Map();
  }

  connect(serverUrl = window.location.origin) {
    if (typeof window.io === 'undefined') {
      console.warn('Socket.IO client library not loaded. Checking again in 500ms...');
      setTimeout(() => {
        if (typeof window.io !== 'undefined') {
          this.connect(serverUrl);
        } else {
          this._emit('connect_error', new Error('Socket.IO client library not found.'));
        }
      }, 500);
      return;
    }

    try {
      this.socket = window.io(serverUrl, {
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        timeout: 10000
      });

      this.socket.on('connect', () => {
        this.isConnected = true;
        this.localPlayerId = this.socket.id;
        console.log('[GameClient] Connected with socket id:', this.socket.id);
        this._emit('connected', { id: this.socket.id });
      });

      this.socket.on('disconnect', (reason) => {
        this.isConnected = false;
        console.log('[GameClient] Disconnected:', reason);
        this._emit('disconnected', reason);
      });

      this.socket.on('connect_error', (err) => {
        console.warn('[GameClient] Connection error:', err.message);
        this._emit('connect_error', err);
      });

      // Server -> Client Events from API_AND_EVENTS.md
      const serverEvents = [
        'room:updated',
        'room:error',
        'game:started',
        'game:phaseChange',
        'game:tick',
        'game:roleAssigned',
        'game:privateUpdate',
        'game:dayAnnouncement',
        'game:mayorElected',
        'game:voteUpdate',
        'game:executionResult',
        'game:over',
        'chat:message',
        'player:speaking'
      ];

      serverEvents.forEach(evt => {
        this.socket.on(evt, (payload) => {
          this._emit(evt, payload);
        });
      });

    } catch (e) {
      console.error('[GameClient] Socket init error:', e);
    }
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(handler);
  }

  off(event, handler) {
    if (!this.listeners.has(event)) return;
    const list = this.listeners.get(event).filter(h => h !== handler);
    this.listeners.set(event, list);
  }

  _emit(event, data) {
    const handlers = this.listeners.get(event);
    if (handlers) {
      handlers.forEach(fn => fn(data));
    }
  }

  // --- Client -> Server Emitters ---

  createRoom(name, avatar = null, roomName = 'Lũ Sói Gian Ác') {
    if (!this.socket) return;
    this.socket.emit('room:create', {
      hostName: name,
      avatar: avatar || '#e76f51',
      roomName,
      settings: {}
    }, (res) => {
      if (res && res.success) {
        this.roomCode = res.roomId || res.room?.id;
        this.localPlayerId = res.player?.id || this.socket.id;
        this._emit('room:created', res);
      } else if (res && res.error) {
        this._emit('room:error', { message: res.error });
      }
    });
  }

  joinRoom(roomId, playerName, avatar = null) {
    if (!this.socket) return;
    this.roomCode = roomId.toUpperCase().trim();
    this.socket.emit('room:join', {
      roomId: this.roomCode,
      playerName,
      avatar: avatar || '#457b9d'
    }, (res) => {
      if (res && res.success) {
        this.localPlayerId = res.player?.id || this.socket.id;
        this._emit('room:joined', res);
      } else if (res && res.error) {
        this._emit('room:error', { message: res.error });
      }
    });
  }

  leaveRoom(callback) {
    if (this.socket) {
      this.socket.emit('room:leave', (res) => {
        if (res && res.success) {
          this.roomCode = null;
        }
        if (typeof callback === 'function') callback(res);
      });
    }
  }

  addBot(customName = null) {
    if (this.socket) {
      this.socket.emit('room:addBot', { customName });
    }
  }

  removeBot(botId = null) {
    if (this.socket) {
      this.socket.emit('room:removeBot', { botId });
    }
  }

  updateSettings(settings) {
    if (this.socket) {
      this.socket.emit('room:updateSettings', { settings });
    }
  }

  startGame() {
    if (this.socket) {
      this.socket.emit('room:start');
    }
  }

  sendChat(message, channel = 'all') {
    if (this.socket) {
      this.socket.emit('chat:send', { message, channel });
    }
  }

  seerPeek(targetId) {
    if (this.socket) {
      this.socket.emit('action:seer', { targetId });
    }
  }

  werewolfVote(targetId) {
    if (this.socket) {
      this.socket.emit('action:werewolfVote', { targetId });
    }
  }

  witchAction(heal, poisonTargetId = null) {
    if (this.socket) {
      this.socket.emit('action:witch', { heal, poisonTargetId });
    }
  }

  guardProtect(targetId) {
    if (this.socket) {
      this.socket.emit('action:guard', { targetId });
    }
  }

  hunterShoot(targetId) {
    if (this.socket) {
      this.socket.emit('action:hunter', { targetId });
    }
  }

  cupidAction(target1Id, target2Id) {
    if (this.socket) {
      this.socket.emit('action:cupid', { targetIds: [target1Id, target2Id] });
    }
  }

  castVote(targetId) {
    if (this.socket) {
      this.socket.emit('vote:cast', { targetId });
    }
  }

  skipVote() {
    if (this.socket) {
      this.socket.emit('vote:skip');
    }
  }

  restartGame() {
    if (this.socket) {
      this.socket.emit('game:restart');
    }
  }
}
