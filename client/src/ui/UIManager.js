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
            <span class="hud-logo">🔥</span>
            <span class="hud-game-name">AGROU</span>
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

          <!-- Sound, Camera & Fullscreen Buttons -->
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
  }

  _bindHudBarEvents() {
    const resetCamBtn = this.rootEl.querySelector('#btn-reset-camera');
    const audioBtn = this.rootEl.querySelector('#btn-audio-toggle');
    const fullBtn = this.rootEl.querySelector('#btn-fullscreen-toggle');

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

  setLocalPlayer(player) {
    this.localPlayer = player;
    this.playerList.setLocalPlayerId(player?.id);
    this.lobby.setLocalPlayerId(player?.id);

    if (player && player.role) {
      this.setRole(player.role);
    }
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

    // Update action buttons on player list if voting phase
    if (phase === 'VOTING') {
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
