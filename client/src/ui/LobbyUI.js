/**
 * LobbyUI - Agrou-styled Lobby Management Screen
 * Room code display, Add Bot button, Start Game, and role configuration
 */
export class LobbyUI {
  constructor(soundSynth) {
    this.soundSynth = soundSynth;
    this.container = null;
    this.roomData = null;
    this.localPlayerId = null;
    this.callbacks = {
      onCreateRoom: null,
      onJoinRoom: null,
      onAddBot: null,
      onRemoveBot: null,
      onStartGame: null,
      onUpdateSettings: null
    };
  }

  init(parentEl, callbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };

    this.container = document.createElement('div');
    this.container.id = 'lobby-container';
    this.container.className = 'lobby-container';

    this.container.innerHTML = `
      <div class="lobby-backdrop-fx"></div>
      <div class="lobby-card">
        <div class="lobby-header">
          <div class="agrou-logo-crest">🐺</div>
          <h1 class="lobby-title">AGROU: MA SÓI LỬA TRẠI</h1>
          <p class="lobby-tagline">Bóng đêm phủ bóng ngôi làng... Ai sẽ sống sót qua màn sương?</p>
        </div>

        <!-- Initial Screen: Enter Nickname & Join/Create -->
        <div class="lobby-section" id="lobby-auth-section">
          <div class="input-group">
            <label for="player-nickname">Biệt danh của bạn</label>
            <input type="text" id="player-nickname" class="agrou-input" placeholder="Nhập tên dân làng..." maxlength="16" value="Dân Làng ${Math.floor(100 + Math.random() * 900)}" />
          </div>

          <div class="auth-buttons-row">
            <button class="agrou-btn btn-primary" id="btn-create-room">
              <span class="btn-icon">🔥</span> Tạo Phòng Mới
            </button>
            <div class="join-divider"><span>HOẶC</span></div>
            <div class="join-room-group">
              <input type="text" id="join-room-code" class="agrou-input code-input" placeholder="MÃ PHÒNG (VD: AGROU)" maxlength="8" />
              <button class="agrou-btn btn-secondary" id="btn-join-room">
                <span class="btn-icon">🚪</span> Vào Phòng
              </button>
            </div>
          </div>
        </div>

        <!-- Room Management Section (Shown once inside a room) -->
        <div class="lobby-section hidden" id="lobby-room-section">
          <div class="room-info-bar">
            <div class="room-code-badge">
              <span class="code-label">MÃ PHÒNG:</span>
              <span class="code-val" id="room-code-display">------</span>
              <button class="btn-copy-code" id="btn-copy-code" title="Sao chép mã phòng">📋 Sao chép</button>
            </div>
            <div class="room-players-badge">
              <span id="room-player-count">0</span>/<span id="room-max-players">12</span> Người chơi
            </div>
          </div>

          <!-- Player Slots Grid -->
          <div class="lobby-slots-container">
            <h3 class="section-subheading">DANH SÁCH BÊN ĐỐNG LỬA</h3>
            <div class="lobby-players-grid" id="lobby-players-grid"></div>
          </div>

          <!-- Lobby Action Controls -->
          <div class="lobby-controls-toolbar">
            <button class="agrou-btn btn-bot" id="btn-add-bot">
              <span class="btn-icon">🤖</span> Thêm Bot
            </button>
            <button class="agrou-btn btn-bot-remove" id="btn-remove-bot">
              <span class="btn-icon">✖</span> Bớt Bot
            </button>
            <button class="agrou-btn btn-start-game" id="btn-start-game">
              <span class="btn-icon">⚔️</span> BẮT ĐẦU TRÒ CHƠI
            </button>
          </div>

          <!-- Role Preview Panel -->
          <div class="role-preview-card">
            <div class="role-preview-title">Cấu hình vai trò dự kiến:</div>
            <div class="roles-chips-list" id="roles-chips-list">
              <span class="role-chip chip-wolf">🐺 2 Ma Sói</span>
              <span class="role-chip chip-seer">🔮 1 Tiên Tri</span>
              <span class="role-chip chip-witch">🧪 1 Phù Thủy</span>
              <span class="role-chip chip-guard">🛡️ 1 Bảo Vệ</span>
              <span class="role-chip chip-hunter">🎯 1 Thợ Săn</span>
              <span class="role-chip chip-villager">👨‍🌾 Dân Làng</span>
            </div>
          </div>
        </div>
      </div>
    `;

    parentEl.appendChild(this.container);
    this._bindEvents();
  }

  _bindEvents() {
    const btnCreate = this.container.querySelector('#btn-create-room');
    const btnJoin = this.container.querySelector('#btn-join-room');
    const btnCopy = this.container.querySelector('#btn-copy-code');
    const btnAddBot = this.container.querySelector('#btn-add-bot');
    const btnRemoveBot = this.container.querySelector('#btn-remove-bot');
    const btnStart = this.container.querySelector('#btn-start-game');

    const nameInput = this.container.querySelector('#player-nickname');
    const codeInput = this.container.querySelector('#join-room-code');

    btnCreate.addEventListener('click', () => {
      const name = nameInput.value.trim() || 'Người chơi';
      if (this.soundSynth) this.soundSynth.uiClick();
      if (this.callbacks.onCreateRoom) this.callbacks.onCreateRoom(name);
    });

    btnJoin.addEventListener('click', () => {
      const name = nameInput.value.trim() || 'Người chơi';
      const code = codeInput.value.trim().toUpperCase();
      if (!code) {
        alert('Vui lòng nhập mã phòng!');
        return;
      }
      if (this.soundSynth) this.soundSynth.uiClick();
      if (this.callbacks.onJoinRoom) this.callbacks.onJoinRoom(code, name);
    });

    btnCopy.addEventListener('click', () => {
      const code = this.container.querySelector('#room-code-display').textContent;
      navigator.clipboard?.writeText(code).then(() => {
        btnCopy.textContent = '✅ Đã chép!';
        setTimeout(() => { btnCopy.textContent = '📋 Sao chép'; }, 2000);
      });
      if (this.soundSynth) this.soundSynth.uiClick();
    });

    btnAddBot.addEventListener('click', () => {
      if (this.soundSynth) this.soundSynth.uiClick();
      if (this.callbacks.onAddBot) this.callbacks.onAddBot();
    });

    btnRemoveBot.addEventListener('click', () => {
      if (this.soundSynth) this.soundSynth.uiClick();
      if (this.callbacks.onRemoveBot) this.callbacks.onRemoveBot();
    });

    btnStart.addEventListener('click', () => {
      if (this.soundSynth) this.soundSynth.votingGong();
      if (this.callbacks.onStartGame) this.callbacks.onStartGame();
    });
  }

  setLocalPlayerId(id) {
    this.localPlayerId = id;
  }

  showRoomView(roomData) {
    this.roomData = roomData;

    const authSec = this.container.querySelector('#lobby-auth-section');
    const roomSec = this.container.querySelector('#lobby-room-section');
    authSec.classList.add('hidden');
    roomSec.classList.remove('hidden');

    this.updateRoom(roomData);
  }

  updateRoom(roomData) {
    this.roomData = roomData;
    if (!roomData) return;

    const codeEl = this.container.querySelector('#room-code-display');
    const countEl = this.container.querySelector('#room-player-count');
    const maxEl = this.container.querySelector('#room-max-players');
    const grid = this.container.querySelector('#lobby-players-grid');
    const startBtn = this.container.querySelector('#btn-start-game');

    codeEl.textContent = roomData.code || 'AGROU';
    const players = roomData.players || [];
    countEl.textContent = players.length;
    maxEl.textContent = roomData.settings?.maxPlayers || 12;

    const isHost = this.localPlayerId === roomData.hostId;
    const minPlayers = roomData.settings?.minPlayers || 4;

    if (startBtn) {
      if (!isHost) {
        startBtn.textContent = 'Đang đợi Chủ phòng bắt đầu...';
        startBtn.setAttribute('disabled', 'true');
      } else if (players.length < minPlayers) {
        startBtn.textContent = `Cần tối thiểu ${minPlayers} người chơi (Hiện có ${players.length})`;
        startBtn.setAttribute('disabled', 'true');
      } else {
        startBtn.textContent = `⚔️ BẮT ĐẦU TRÒ CHƠI (${players.length} NGƯỜI)`;
        startBtn.removeAttribute('disabled');
      }
    }

    // Render player seats
    grid.innerHTML = '';
    players.forEach((p, idx) => {
      const isSelf = p.id === this.localPlayerId;
      const isHostPlayer = p.id === roomData.hostId;

      const slot = document.createElement('div');
      slot.className = `lobby-slot-card ${isSelf ? 'is-self' : ''} ${p.isBot ? 'is-bot' : ''}`;
      slot.innerHTML = `
        <div class="slot-avatar" style="background: ${p.color || '#e76f51'};">
          ${(p.name || 'P')[0].toUpperCase()}
        </div>
        <div class="slot-details">
          <div class="slot-name">${p.name} ${isSelf ? '(Bạn)' : ''}</div>
          <div class="slot-tag">
            ${isHostPlayer ? '👑 Chủ phòng' : (p.isBot ? '🤖 AI Bot' : 'Dân làng')}
          </div>
        </div>
      `;
      grid.appendChild(slot);
    });
  }

  hide() {
    this.container.classList.add('hidden');
  }

  show() {
    this.container.classList.remove('hidden');
  }
}
