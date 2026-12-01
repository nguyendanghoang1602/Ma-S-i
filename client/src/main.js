/**
 * main.js - Application Entry Point for Agrou Werewolf Client
 * Connects UIManager, SoundSynthesizer, ThreeScene (3D Campfire), and GameClient (Socket.IO)
 */

import { SoundSynthesizer } from './audio/SoundSynthesizer.js';
import { UIManager } from './ui/UIManager.js';
import { GameClient } from './network/GameClient.js';
import { ThreeScene } from './three/ThreeScene.js';

class App {
  constructor() {
    this.soundSynth = new SoundSynthesizer();
    this.uiManager = new UIManager(this.soundSynth);
    this.gameClient = new GameClient();
    this.threeScene = null;

    this.gameState = null;
    this.currentRoom = null;
    this.localPlayer = null;
    this.localRole = null;
    this.wolfVotes = {};
    this.witchNightVictim = null;
    this.witchHasHealed = false;
    this.witchHasPoisoned = false;
    this.lastGuardTargetId = null;
  }

  async init() {
    console.log('[Agrou] Initializing Werewolf Client...');

    // 1. Initialize UI Manager
    const appEl = document.getElementById('app');
    this.uiManager.init(appEl, {
      onCreateRoom: (name) => this.handleCreateRoom(name),
      onJoinRoom: (code, name) => this.handleJoinRoom(code, name),
      onAddBot: () => this.gameClient.addBot(),
      onRemoveBot: () => this.gameClient.removeBot(),
      onStartGame: () => this.gameClient.startGame(),
      onSendMessage: (msg, channel) => this.gameClient.sendChat(msg, channel),
      onCastVote: (targetId) => this.gameClient.castVote(targetId),
      onPlayAgain: () => this.handlePlayAgain()
    });

    // 2. Initialize 3D Three.js Campfire Scene
    try {
      const canvasContainer = document.getElementById('canvas-container');
      if (canvasContainer) {
        this.threeScene = new ThreeScene(canvasContainer, {
          timeOfDay: 'dusk',
          shadows: true,
          autoResize: true
        });

        this.uiManager.setThreeScene(this.threeScene);

        // When a player avatar is clicked in 3D, highlight them and select in UI
        this.threeScene.onPlayerClick((playerId, playerData) => {
          console.log('[3D] Clicked player avatar:', playerId);
          if (this.soundSynth) this.soundSynth.uiClick();
          this.threeScene.highlightPlayer(playerId, 0xffd166, 2500);
          this.uiManager.playerList.selectedPlayerId = playerId;
          this.uiManager.playerList.render();
        });
      }
    } catch (err) {
      console.warn('[Agrou] Could not initialize ThreeScene (WebGL may be unavailable in this environment):', err);
    }

    // 3. Audio unlock gesture
    const unlockAudio = () => {
      this.soundSynth.init();
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('click', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    // 4. Wire GameClient network events
    this.bindSocketEvents();

    // 5. Connect to Socket Server
    this.gameClient.connect();
  }

  handleCreateRoom(name) {
    this.localPlayer = { name };
    this.gameClient.createRoom(name);
  }

  handleJoinRoom(code, name) {
    this.localPlayer = { name };
    this.gameClient.joinRoom(code, name);
  }

  handlePlayAgain() {
    this.gameClient.restartGame();
    if (this.currentRoom) {
      this.uiManager.lobby.show();
      this.uiManager.lobby.showRoomView(this.currentRoom);
    }
  }

  bindSocketEvents() {
    // Connection events
    this.gameClient.on('connected', ({ id }) => {
      console.log('[App] Connected to server. Socket ID:', id);
      this.uiManager.showToast('Đã kết nối máy chủ Lũ Sói Gian Ác!', 'info');
      if (this.localPlayer) {
        this.localPlayer.id = id;
        this.uiManager.setLocalPlayer(this.localPlayer);
      }
    });

    this.gameClient.on('disconnected', (reason) => {
      console.warn('[App] Disconnected from server:', reason);
      this.uiManager.showToast('Mất kết nối máy chủ! Đang thử lại...', 'danger');
    });

    this.gameClient.on('connect_error', (err) => {
      this.uiManager.showToast('Không thể kết nối máy chủ.', 'danger');
    });

    // Room events
    this.gameClient.on('room:created', (data) => {
      console.log('[App] Room created:', data);
      this.currentRoom = data.room;
      this.localPlayer = data.player || { id: this.gameClient.socket?.id, name: 'Host' };
      this.uiManager.setLocalPlayer(this.localPlayer);
      this.uiManager.setRoomCode(data.roomId || data.room?.id);
      this.uiManager.lobby.showRoomView(data.room);
      this.uiManager.showToast(`Phòng ${data.roomId} đã được tạo!`, 'info');
      if (this.threeScene && data.room?.players) {
        this.threeScene.updatePlayers(data.room.players);
        this.threeScene.setLocalPlayer(this.localPlayer?.id || this.gameClient.localPlayerId);
      }
    });

    this.gameClient.on('room:joined', (data) => {
      console.log('[App] Room joined:', data);
      this.currentRoom = data.room;
      this.localPlayer = data.player || { id: this.gameClient.socket?.id, name: 'Dân làng' };
      this.uiManager.setLocalPlayer(this.localPlayer);
      this.uiManager.setRoomCode(data.roomId || data.room?.id);
      this.uiManager.lobby.showRoomView(data.room);
      this.uiManager.showToast(`Đã tham gia phòng ${data.roomId}!`, 'info');
      if (this.threeScene && data.room?.players) {
        this.threeScene.updatePlayers(data.room.players);
        this.threeScene.setLocalPlayer(this.localPlayer?.id || this.gameClient.localPlayerId);
      }
    });

    this.gameClient.on('room:updated', (room) => {
      console.log('[App] Room updated:', room);
      this.currentRoom = room;
      this.uiManager.setRoomCode(room.id);
      this.uiManager.lobby.updateRoom(room);
      this.uiManager.updatePlayers(room.players || []);

      if (this.threeScene && room.players) {
        this.threeScene.updatePlayers(room.players);
        const myId = this.gameClient.localPlayerId || this.localPlayer?.id;
        if (myId) this.threeScene.setLocalPlayer(myId, this.localRole);
      }
    });

    this.gameClient.on('room:error', ({ message }) => {
      this.uiManager.showToast(message || 'Đã xảy ra lỗi!', 'danger');
    });

    // Game lifecycle events
    this.gameClient.on('game:started', ({ state }) => {
      console.log('[App] Game started:', state);
      this.gameState = state;
      this.uiManager.lobby.hide();
      this.uiManager.showToast('Ván đấu Ma Sói bắt đầu! Cả làng tập trung bên lửa trại!', 'warning');

      // Start ambient campfire sound
      this.soundSynth.campfireCrackling(true);

      const players = state.players || this.currentRoom?.players || [];
      this.uiManager.updatePlayers(players);
      if (this.threeScene) {
        this.threeScene.updatePlayers(players);
        const myId = this.gameClient.localPlayerId || this.localPlayer?.id;
        if (myId) this.threeScene.setLocalPlayer(myId, this.localRole);
      }
    });

    this.gameClient.on('game:roleAssigned', (roleData) => {
      console.log('[App] Role assigned:', roleData);
      this.localRole = roleData.role;
      if (this.localPlayer) {
        this.localPlayer.role = roleData.role;
      }
      this.uiManager.setRole(roleData.role);
      if (this.threeScene) {
        const myId = this.gameClient.localPlayerId || this.localPlayer?.id;
        this.threeScene.setLocalPlayer(myId, roleData.role);
      }
    });

    this.gameClient.on('game:privateUpdate', (data) => {
      console.log('[App] Private update received:', data);

      // 1. Seer inspection result
      if (data.seerResult) {
        const { targetName, role } = data.seerResult;
        this.uiManager.actionDialogs.showSeerRevealCard(targetName, role, () => {
          this.uiManager.playerList.setKnownRole(data.seerResult.targetId, role);
        });
      }

      // 2. Witch target victim
      if (data.witchNightVictim !== undefined) {
        this.witchNightVictim = data.witchNightVictim;
      }

      // 3. Werewolf votes synchronization
      if (data.werewolfVotes) {
        this.wolfVotes = data.werewolfVotes;
      }
    });

    this.gameClient.on('game:phaseChange', (phaseData) => {
      console.log('[App] Phase changed:', phaseData);
      const { phase, duration, message, state } = phaseData;
      this.gameState = state || this.gameState;

      // Update Phase Banner & Sound
      this.uiManager.setPhase(phase, duration, message, this.localRole);

      // Update 3D Scene Day/Night, Sleep Poses & Wolf Reveals
      if (this.threeScene) {
        if (state && state.players) {
          this.threeScene.updatePlayers(state.players);
          this.uiManager.updatePlayers(state.players);
        }
        const myId = this.gameClient.localPlayerId || this.localPlayer?.id;
        if (myId) this.threeScene.setLocalPlayer(myId, this.localRole);
        this.threeScene.onPhaseChange(phase, this.localRole);
      }

      // Check for Role Action Prompts
      this.handleRoleActionPrompt(phase, duration);
    });

    this.gameClient.on('game:tick', ({ phase, remaining }) => {
      if (this.uiManager.banner && this.uiManager.banner.timerNumberEl) {
        this.uiManager.banner.timeRemaining = remaining;
        this.uiManager.banner._updateTimerDisplay();
      }
    });

    this.gameClient.on('game:dayAnnouncement', ({ deaths = [], message }) => {
      console.log('[App] Day announcement:', deaths, message);
      this.uiManager.chat.addSystemMessage(message || 'Bình minh đã tới trên ngôi làng.', 'warning');

      if (deaths.length === 0) {
        this.uiManager.showToast('Một đêm bình yên! Không có ai thiệt mạng!', 'info');
      } else {
        deaths.forEach(d => {
          this.uiManager.showToast(`💀 ${d.name} (${d.role}) đã tử nạn đêm qua!`, 'danger');
          this.uiManager.chat.addSystemMessage(`💀 ${d.name} (${d.role}) đã chết vì: ${d.reason}`, 'danger');
        });
      }
    });

    this.gameClient.on('game:mayorElected', ({ mayor }) => {
      console.log('[App] Mayor elected:', mayor);
      if (mayor) {
        this.soundSynth.votingGong();
        if (this.gameState && this.gameState.players) {
          this.gameState.players.forEach(p => {
            p.isMayor = (p.id === mayor.id);
          });
          this.uiManager.updatePlayers(this.gameState.players);
          if (this.threeScene) {
            this.threeScene.updatePlayers(this.gameState.players);
          }
        }
        this.uiManager.showToast(`👑 ${mayor.name} đắc cử Trưởng Làng (phiếu bầu = 1.5 phiếu)!`, 'warning');
        this.uiManager.chat.addSystemMessage(`👑 ${mayor.name} đã được bầu làm Trưởng Làng! Phiếu bầu của Trưởng Làng có giá trị 1.5 phiếu.`, 'warning');
      }
    });

    this.gameClient.on('game:voteUpdate', ({ votes, voteCounts }) => {
      console.log('[App] Vote update:', votes, voteCounts);

      // Update player cards & 3D head badges with vote count
      if (this.gameState && this.gameState.players) {
        this.gameState.players.forEach(p => {
          p.votesReceived = voteCounts ? (voteCounts[p.id] || 0) : 0;
        });
        this.uiManager.updatePlayers(this.gameState.players);
      }

      // Update 3D vote count badges & pointing animations
      if (this.threeScene) {
        this.threeScene.updateVoteCounts(voteCounts);
        if (votes) {
          this.threeScene.applyVotes(votes);
        }
      }
    });

    this.gameClient.on('game:executionResult', ({ executedPlayer, isTie, loverDeaths }) => {
      console.log('[App] Execution result:', executedPlayer, isTie);
      if (isTie) {
        this.uiManager.showToast('⚖️ Phiếu bầu hòa! Không ai bị treo cổ hôm nay.', 'info');
        this.uiManager.chat.addSystemMessage('Phiếu bầu hòa! Cả làng không thống nhất được kẻ bị tình nghi.', 'info');
      } else if (executedPlayer) {
        this.soundSynth.executionBell();
        this.uiManager.showToast(`🪓 ${executedPlayer.name} (${executedPlayer.role}) đã bị treo cổ!`, 'danger');
        this.uiManager.chat.addSystemMessage(`Bản án đã thi hành: ${executedPlayer.name} (${executedPlayer.role}) đã bị treo cổ trên giàn gieo tội.`, 'danger');

        if (loverDeaths && loverDeaths.length > 0) {
          loverDeaths.forEach(ld => {
            this.uiManager.showToast(`💔 ${ld.name} chết theo vì quá đau lòng trước cái chết của tình nhân!`, 'danger');
            this.uiManager.chat.addSystemMessage(`💔 ${ld.name} quyên sinh cùng tình nhân ${executedPlayer.name}!`, 'danger');
          });
        }
      }
    });

    this.gameClient.on('game:over', (winnerData) => {
      console.log('[App] Game over:', winnerData);
      this.soundSynth.campfireCrackling(false);
      this.uiManager.victory.show({
        winner: winnerData.winnerTeam,
        players: winnerData.players || this.gameState?.players || [],
        summary: winnerData.reason
      });
    });

    this.gameClient.on('chat:message', (msg) => {
      this.uiManager.chat.addMessage(msg);
      // Play speaking wave on sender
      if (msg.senderId) {
        this.uiManager.playerList.setSpeaking(msg.senderId, true);
        if (this.threeScene) {
          this.threeScene.setSpeaking(msg.senderId, true);
        }
        setTimeout(() => {
          this.uiManager.playerList.setSpeaking(msg.senderId, false);
          if (this.threeScene) {
            this.threeScene.setSpeaking(msg.senderId, false);
          }
        }, 3000);
      }
    });

    this.gameClient.on('player:speaking', ({ playerId, isSpeaking }) => {
      this.uiManager.playerList.setSpeaking(playerId, isSpeaking);
      if (this.threeScene) {
        this.threeScene.setSpeaking(playerId, isSpeaking);
      }
    });
  }

  handleRoleActionPrompt(phase, duration) {
    const alivePlayers = (this.gameState?.players || this.currentRoom?.players || []).filter(p => p.isAlive !== false);
    const myId = this.gameClient.localPlayerId || this.localPlayer?.id;
    const isMeAlive = alivePlayers.some(p => p.id === myId);

    if (!isMeAlive && phase !== 'HUNTER_REVENGE') return;

    if (phase === 'SEER' && this.localRole === 'SEER') {
      this.uiManager.actionDialogs.showSeerPeekDialog(alivePlayers, myId, (targetId) => {
        this.gameClient.seerPeek(targetId);
      });
    } else if (phase === 'WEREWOLF' && this.localRole === 'WEREWOLF') {
      const wolfIds = alivePlayers.filter(p => p.role === 'WEREWOLF').map(p => p.id);
      this.uiManager.actionDialogs.showWerewolfVoteDialog(alivePlayers, wolfIds, myId, this.wolfVotes, (targetId) => {
        this.gameClient.werewolfVote(targetId);
      });
    } else if (phase === 'WITCH' && this.localRole === 'WITCH') {
      const canHeal = !this.witchHasHealed;
      const canPoison = !this.witchHasPoisoned;
      const victimName = this.witchNightVictim?.name || null;

      this.uiManager.actionDialogs.showWitchDialog(victimName, canHeal, canPoison, alivePlayers, myId, ({ heal, poisonTargetId }) => {
        if (heal) this.witchHasHealed = true;
        if (poisonTargetId) this.witchHasPoisoned = true;
        this.gameClient.witchAction(heal, poisonTargetId);
      });
    } else if (phase === 'GUARD' && this.localRole === 'GUARD') {
      this.uiManager.actionDialogs.showGuardDialog(alivePlayers, this.lastGuardTargetId, (targetId) => {
        this.lastGuardTargetId = targetId;
        this.gameClient.guardProtect(targetId);
      });
    } else if (phase === 'HUNTER_REVENGE' && this.localRole === 'HUNTER') {
      this.uiManager.actionDialogs.showHunterDialog(alivePlayers, myId, (targetId) => {
        this.gameClient.hunterShoot(targetId);
      });
    }
  }
}

// Bootstrap
window.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
  window.__AGROU_APP__ = app;
});
