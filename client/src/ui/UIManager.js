/**
 * UIManager - Main UI Orchestrator for Agrou Werewolf
 * Unifies BannerUI, PlayerListUI, ActionDialogsUI, ChatUI, LobbyUI, VictoryUI
 */
import { BannerUI } from './BannerUI.js';
import { PlayerListUI } from './PlayerListUI.js';
import { ActionDialogsUI } from './ActionDialogsUI.js';
import { ChatUI } from './ChatUI.js';
import { LobbyUI } from './LobbyUI.js';
import { VictoryUI } from './VictoryUI.js';

export class UIManager {
  constructor(soundSynth) {
    this.soundSynth = soundSynth;
    this.rootEl = null;

    // Sub-components
    this.banner = new BannerUI(soundSynth);
    this.playerList = new PlayerListUI(soundSynth);
    this.actionDialogs = new ActionDialogsUI(soundSynth);
    this.chat = new ChatUI(soundSynth);
    this.lobby = new LobbyUI(soundSynth);
    this.victory = new VictoryUI(soundSynth);

    this.localPlayer = null;
    this.threeScene = null;
    this.callbacks = {};
  }

  init(rootEl, callbacks = {}) {
    this.rootEl = rootEl || document.body;
    this.callbacks = callbacks;

    // Create main HUD layout structure
    this.rootEl.innerHTML = `
      <div id="canvas-container" class="canvas-container"></div>
      <div id="vignette-overlay" class="vignette-overlay"></div>

      <!-- Top HUD Navigation / Status Bar -->
      <header id="top-hud-bar" class="top-hud-bar">
        <div class="hud-left">
          <div class="hud-brand">
            <span class="hud-logo">🐺</span>
            <span class="hud-game-name">LŨ SÓI GIAN ÁC</span>
          </div>
          <div class="hud-room-code-tag hidden" id="hud-room-tag">
            PHÒNG: <strong id="hud-room-code">------</strong>
          </div>
        </div>

        <div class="hud-center" id="hud-banner-slot"></div>

        <div class="hud-right">
          <!-- Local Player Identity Badge -->
          <div class="my-role-badge hidden" id="my-role-badge" title="Vai trò của bạn">
            <span class="role-icon" id="my-role-icon">❓</span>
            <div class="role-info">
              <span class="role-sub">VAI TRÒ:</span>
              <span class="role-name" id="my-role-name">Bí mật</span>
            </div>
          </div>

          <!-- Sound, Camera, Leave & Fullscreen Buttons -->
          <button class="hud-icon-btn hud-leave-btn hidden" id="btn-leave-game" title="Rời phòng chơi">
            🚪 Rời phòng
          </button>
          <button class="hud-icon-btn" id="btn-reset-camera" title="Nhìn thẳng đống lửa (Cố định góc nhìn)">
            🎯
          </button>
          <button class="hud-icon-btn" id="btn-audio-toggle" title="Bật/Tắt âm thanh">
            🔊
          </button>
          <button class="hud-icon-btn" id="btn-fullscreen-toggle" title="Toàn màn hình">
            ⛶
          </button>
        </div>
      </header>

      <!-- Center & Side UI Mounts -->
      <main id="ui-main-overlay" class="ui-main-overlay">
        <!-- Top-Left Personal Self View (Góc nhìn bản thân) -->
        <aside id="self-view-pip" class="self-view-pip hidden">
          <div class="self-pip-header">
            <span class="self-pip-tag">🎭 BẢN THÂN</span>
            <span class="self-pip-mayor hidden" id="self-pip-mayor" title="Trưởng Làng (1.5 phiếu)">👑 1.5x</span>
          </div>
          <div class="self-pip-viewport" id="self-pip-viewport">
            <span class="self-pip-votes hidden" id="self-pip-votes">⚖️ 0 phiếu</span>
          </div>
          <div class="self-pip-footer">
            <span class="self-pip-name" id="self-pip-name">Bạn</span>
            <span class="self-pip-role" id="self-pip-role">Chờ chia vai</span>
          </div>
        </aside>

        <div id="lobby-mount"></div>
        <div id="player-list-mount"></div>
        <div id="action-dialogs-mount"></div>
        <div id="chat-mount"></div>
        <div id="victory-mount"></div>
      </main>

      <!-- Toast / Notification Message Floater -->
      <div id="toast-container" class="toast-container"></div>
    `;

    // Initialize Sub-components into their mounts
    const bannerSlot = this.rootEl.querySelector('#hud-banner-slot');
    const lobbyMount = this.rootEl.querySelector('#lobby-mount');
    const playerListMount = this.rootEl.querySelector('#player-list-mount');
    const actionDialogsMount = this.rootEl.querySelector('#action-dialogs-mount');
    const chatMount = this.rootEl.querySelector('#chat-mount');
    const victoryMount = this.rootEl.querySelector('#victory-mount');

    this.banner.init(bannerSlot);
    this.lobby.init(lobbyMount, {
      onCreateRoom: (name) => this.callbacks.onCreateRoom?.(name),
      onJoinRoom: (code, name) => this.callbacks.onJoinRoom?.(code, name),
      onAddBot: () => this.callbacks.onAddBot?.(),
      onRemoveBot: () => this.callbacks.onRemoveBot?.(),
      onStartGame: () => this.callbacks.onStartGame?.()
    });

    this.playerList.init(playerListMount, (player) => {
      if (this.threeScene && this.threeScene.highlightPlayer) {
        this.threeScene.highlightPlayer(player.id);
      }
    });

    this.actionDialogs.init(actionDialogsMount);

    this.chat.init(chatMount, (msg, channel) => {
      this.callbacks.onSendMessage?.(msg, channel);
    });

    this.victory.init(victoryMount, () => {
      this.callbacks.onPlayAgain?.();
    });

    this._bindHudBarEvents();
  }

  setThreeScene(threeScene) {
    this.threeScene = threeScene;
    if (this.threeScene && typeof this.threeScene.setSelfPipElement === 'function') {
      const slot = this.rootEl?.querySelector('#self-pip-viewport');
      if (slot) this.threeScene.setSelfPipElement(slot);
    }
  }

  updateSelfViewPip(playerData = this.localPlayer) {
    const pip = this.rootEl?.querySelector('#self-view-pip');
    if (!pip) return;
    if (!playerData || !playerData.id) {
      pip.classList.add('hidden');
      return;
    }

    pip.classList.remove('hidden');
    const nameEl = pip.querySelector('#self-pip-name');
    const roleEl = pip.querySelector('#self-pip-role');
    const mayorEl = pip.querySelector('#self-pip-mayor');
    const votesEl = pip.querySelector('#self-pip-votes');

    if (nameEl) nameEl.textContent = playerData.name || 'Bạn';
    if (roleEl) {
      const role = playerData.role || this.localPlayer?.role;
      if (role && role !== 'UNKNOWN') {
        const details = this.actionDialogs._getRoleDetails(role);
        roleEl.textContent = `${details.icon} ${details.name}`;
      } else {
        roleEl.textContent = 'Đang chờ...';
      }
    }
    if (mayorEl) {
      mayorEl.classList.toggle('hidden', !playerData.isMayor);
    }
    if (votesEl) {
      const votes = Number(playerData.votesReceived) || 0;
      if (votes > 0) {
        votesEl.textContent = `⚖️ ${votes} phiếu`;
        votesEl.classList.remove('hidden');
      } else {
        votesEl.classList.add('hidden');
      }
    }
    pip.classList.toggle('dead', playerData.isAlive === false);
  }

  _bindHudBarEvents() {
    const leaveBtn = this.rootEl.querySelector('#btn-leave-game');
    const resetCamBtn = this.rootEl.querySelector('#btn-reset-camera');
    const audioBtn = this.rootEl.querySelector('#btn-audio-toggle');
    const fullBtn = this.rootEl.querySelector('#btn-fullscreen-toggle');

    if (leaveBtn) {
      leaveBtn.addEventListener('click', () => {
        if (this.soundSynth) this.soundSynth.uiClick();
        if (leaveBtn.dataset.locked === 'true') {
          this.showToast('Chỉ khi đã chết mới được rời phòng giữa trận!', 'warning');
          return;
        }
        this.callbacks.onLeaveRoom?.();
      });
    }

    if (resetCamBtn) {
      resetCamBtn.addEventListener('click', () => {
        if (this.soundSynth) this.soundSynth.uiClick();
        if (this.threeScene && this.threeScene.resetCamera) {
          this.threeScene.resetCamera(600);
        }
      });
    }

    audioBtn.addEventListener('click', () => {
      if (this.soundSynth) {
        const isMuted = this.soundSynth.toggleMute();
        audioBtn.textContent = isMuted ? '🔇' : '🔊';
      }
    });

    fullBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });
  }

  updateLeaveButtonState(inRoom, phase = 'LOBBY', isAlive = true) {
    const leaveBtn = this.rootEl?.querySelector('#btn-leave-game');
    if (!leaveBtn) return;

    if (!inRoom) {
      leaveBtn.classList.add('hidden');
      return;
    }

    leaveBtn.classList.remove('hidden');
    const inActiveMatch = phase && phase !== 'LOBBY' && phase !== 'GAME_OVER';
    if (inActiveMatch && isAlive !== false) {
      leaveBtn.dataset.locked = 'true';
      leaveBtn.classList.add('locked');
      leaveBtn.textContent = '🔒 Rời (Khi chết)';
      leaveBtn.title = 'Bạn chỉ có thể thoát trận sau khi đã chết!';
    } else {
      leaveBtn.dataset.locked = 'false';
      leaveBtn.classList.remove('locked');
      leaveBtn.textContent = '🚪 Rời phòng';
      leaveBtn.title = 'Rời phòng chơi hiện tại';
    }
  }

  resetToLobbyView() {
    this.setRoomCode(null);
    this.setRole(null);
    this.updateSelfViewPip(null);
    this.updateLeaveButtonState(false);
    this.actionDialogs.closeCurrent();
    this.victory.hide();
    this.playerList.knownRoles = {};
    this.playerList.clearActionContext();
    this.playerList.updatePlayers([]);
    this.chat.messages = [];
    this.chat.setRoleState(null, true);
    this.chat.setPhase('LOBBY');
    this.banner.container?.classList.add('hidden');

    const authSec = this.lobby.container?.querySelector('#lobby-auth-section');
    const roomSec = this.lobby.container?.querySelector('#lobby-room-section');
    if (authSec) authSec.classList.remove('hidden');
    if (roomSec) roomSec.classList.add('hidden');
    this.lobby.show();
  }

  setLocalPlayer(player) {
    this.localPlayer = player;
    this.playerList.setLocalPlayerId(player?.id);
    this.lobby.setLocalPlayerId(player?.id);

    if (player && player.role) {
      this.setRole(player.role);
    }
    this.updateSelfViewPip(player);
  }

  setRole(role) {
    if (!this.localPlayer) this.localPlayer = {};
    this.localPlayer.role = role;

    const badge = this.rootEl.querySelector('#my-role-badge');
    const icon = this.rootEl.querySelector('#my-role-icon');
    const name = this.rootEl.querySelector('#my-role-name');

    if (role && role !== 'UNKNOWN') {
      badge.classList.remove('hidden');
      const details = this.actionDialogs._getRoleDetails(role);
      icon.textContent = details.icon;
      name.textContent = details.name;

      this.chat.setRoleState(role, this.localPlayer.isAlive);
      this.showToast(`Bạn được phân vai: ${details.name}!`, 'info');
    } else {
      badge.classList.add('hidden');
    }
    this.updateSelfViewPip(this.localPlayer);
  }

  setRoomCode(code) {
    const tag = this.rootEl.querySelector('#hud-room-tag');
    const codeEl = this.rootEl.querySelector('#hud-room-code');
    if (code) {
      tag.classList.remove('hidden');
      codeEl.textContent = code;
    } else {
      tag.classList.add('hidden');
    }
  }

  setPhase(phase, duration = 15, customSubtitle = null, localRole = this.localPlayer?.role) {
    this.banner.setPhase(phase, duration, customSubtitle);
    this.chat.setPhase(phase);

    // Toggle atmospheric Agrou eyelid/sleep vignette
    const vignette = this.rootEl.querySelector('#vignette-overlay');
    if (vignette) {
      const nightPhases = ['NIGHT_START', 'WEREWOLF', 'SEER', 'WITCH', 'GUARD', 'CUPID'];
      const isNight = nightPhases.includes(phase);
      const isMyTurn = (
        (phase === 'WEREWOLF' && localRole === 'WEREWOLF') ||
        (phase === 'SEER' && localRole === 'SEER') ||
        (phase === 'WITCH' && localRole === 'WITCH') ||
        (phase === 'GUARD' && localRole === 'GUARD') ||
        (phase === 'CUPID' && localRole === 'CUPID')
      );
      if (isNight && !isMyTurn) {
        vignette.className = 'vignette-overlay night-vignette sleep-vignette';
      } else if (isNight) {
        vignette.className = 'vignette-overlay night-vignette';
      } else {
        vignette.className = 'vignette-overlay day-vignette';
      }
    }

    // Update action buttons on player list for Mayor Election or Execution Voting
    if (phase === 'MAYOR_ELECTION') {
      this.playerList.setActionContext({
        type: 'mayor',
        excludeSelf: false,
        onSelect: (target) => {
          this.callbacks.onCastVote?.(target.id);
          this.showToast(`👑 Đã bầu ${target.name} làm Trưởng Làng!`, 'info');
        }
      });
    } else if (phase === 'VOTING') {
      this.playerList.setActionContext({
        type: 'vote',
        excludeSelf: true,
        onSelect: (target) => {
          this.callbacks.onCastVote?.(target.id);
          this.showToast(`Đã bỏ phiếu cho ${target.name}!`, 'warning');
        }
      });
    } else {
      this.playerList.clearActionContext();
    }
  }

  updatePlayers(players) {
    this.playerList.updatePlayers(players);
    if (this.localPlayer?.id && Array.isArray(players)) {
      const me = players.find(p => p.id === this.localPlayer.id);
      if (me) {
        this.localPlayer = { ...this.localPlayer, ...me, role: this.localPlayer.role || me.role };
        this.updateSelfViewPip(this.localPlayer);
      }
    }
    if (this.threeScene && this.threeScene.updatePlayers) {
      this.threeScene.updatePlayers(players);
    }
  }

  showToast(message, type = 'info') {
    const container = this.rootEl.querySelector('#toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `agrou-toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-indicator"></span>
      <span class="toast-text">${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 400);
    }, 3500);
  }
}
