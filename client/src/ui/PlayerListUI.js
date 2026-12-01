/**
 * PlayerListUI - Agrou-style player status roster around the campfire
 */
export class PlayerListUI {
  constructor(soundSynth) {
    this.soundSynth = soundSynth;
    this.container = null;
    this.players = [];
    this.localPlayerId = null;
    this.currentPhase = null;
    this.selectedPlayerId = null;
    this.actionConfig = null; // { type: 'vote'|'seer'|'werewolf'|'guard'|'witch_poison'|'hunter', onSelect: fn }
    this.knownRoles = {}; // playerId -> roleName
    this.onPlayerClickCallback = null;
    this.speakingPlayers = new Set();
  }

  init(parentEl, onPlayerClick) {
    this.onPlayerClickCallback = onPlayerClick;

    this.container = document.createElement('div');
    this.container.id = 'player-list-container';
    this.container.className = 'player-list-container';

    this.container.innerHTML = `
      <div class="player-list-header">
        <span class="header-icon">👥</span>
        <span class="header-title">DÂN LÀNG XUNG QUANH LỬA TRẠI</span>
        <span class="player-count-badge" id="player-count-badge">0/0</span>
      </div>
      <div class="player-cards-grid" id="player-cards-grid"></div>
    `;

    parentEl.appendChild(this.container);
  }

  setLocalPlayerId(id) {
    this.localPlayerId = id;
    this.render();
  }

  setKnownRole(playerId, role) {
    this.knownRoles[playerId] = role;
    this.render();
  }

  setSpeaking(playerId, isSpeaking) {
    if (isSpeaking) {
      this.speakingPlayers.add(playerId);
    } else {
      this.speakingPlayers.delete(playerId);
    }
    const card = this.container?.querySelector(`.player-card[data-id="${playerId}"]`);
    if (card) {
      if (isSpeaking) {
        card.classList.add('is-speaking');
      } else {
        card.classList.remove('is-speaking');
      }
    }
  }

  updatePlayers(players, currentPhase = this.currentPhase) {
    this.players = players || [];
    this.currentPhase = currentPhase;
    this.render();
  }

  setActionContext(config) {
    this.actionConfig = config;
    this.render();
  }

  clearActionContext() {
    this.actionConfig = null;
    this.selectedPlayerId = null;
    this.render();
  }

  render() {
    if (!this.container) return;

    const grid = this.container.querySelector('#player-cards-grid');
    const badge = this.container.querySelector('#player-count-badge');
    if (!grid) return;

    const aliveCount = this.players.filter(p => p.isAlive).length;
    if (badge) {
      badge.textContent = `${aliveCount}/${this.players.length} Sống`;
    }

    grid.innerHTML = '';

    this.players.forEach((player, idx) => {
      const isSelf = player.id === this.localPlayerId;
      const isSelected = player.id === this.selectedPlayerId;
      const isAlive = player.isAlive !== false;
      const isSpeaking = this.speakingPlayers.has(player.id);

      const card = document.createElement('div');
      card.className = `player-card ${isAlive ? 'alive' : 'dead'} ${isSelf ? 'is-self' : ''} ${isSelected ? 'selected' : ''} ${isSpeaking ? 'is-speaking' : ''}`;
      card.dataset.id = player.id;
      card.dataset.index = idx;

      // Status badges
      const statusBadges = [];
      if (!isAlive) statusBadges.push('<span class="badge badge-dead" title="Đã chết">💀 TỬ NẠN</span>');
      if (player.isMayor) statusBadges.push('<span class="badge badge-mayor" title="Thị Trưởng">👑 THỊ TRƯỞNG</span>');
      if (player.isProtected) statusBadges.push('<span class="badge badge-protected" title="Được bảo vệ">🛡️</span>');
      if (player.isLover) statusBadges.push('<span class="badge badge-lover" title="Tình nhân">💖</span>');
      if (player.isBot) statusBadges.push('<span class="badge badge-bot">🤖 BOT</span>');

      // Revealed role (ONLY self, living knownRoles from Seer/Wolf, or server-revealed at GAME_OVER — never on death!)
      let roleDisplay = '';
      const revealedRole = isSelf
        ? (player.role || this.knownRoles[player.id])
        : (player.role || (isAlive ? this.knownRoles[player.id] : null) || null);
      const isWolfAlly = revealedRole === 'WEREWOLF';
      if (revealedRole) {
        roleDisplay = `<div class="player-role-tag ${isWolfAlly ? 'role-werewolf' : 'role-village'}">${this._translateRole(revealedRole)}</div>`;
      }

      // Votes received tag
      let voteTag = '';
      if (player.votesReceived && player.votesReceived > 0) {
        voteTag = `<div class="vote-count-pill" title="${player.votesReceived} phiếu bầu">⚖️ ${player.votesReceived} phiếu</div>`;
      }

      // Speaking wave animation
      const speakingWave = `
        <div class="speaking-indicator">
          <span></span><span></span><span></span>
        </div>
      `;

      // Context action button
      let actionBtnHtml = '';
      if (this.actionConfig && isAlive && (!this.actionConfig.excludeSelf || !isSelf)) {
        let actionLabel = 'Chọn';
        if (this.actionConfig.type === 'vote') actionLabel = 'Bỏ phiếu';
        else if (this.actionConfig.type === 'mayor') actionLabel = 'Bầu Trưởng Làng';
        else if (this.actionConfig.type === 'seer') actionLabel = 'Soi danh tính';
        else if (this.actionConfig.type === 'werewolf') actionLabel = 'Cắn';
        else if (this.actionConfig.type === 'guard') actionLabel = 'Bảo vệ';
        else if (this.actionConfig.type === 'witch_poison') actionLabel = 'Hạ độc';
        else if (this.actionConfig.type === 'hunter') actionLabel = 'Bắn';

        actionBtnHtml = `<button class="card-action-btn ${this.actionConfig.type}">${actionLabel}</button>`;
      }

      const avatarColor = player.color || this._getSeatColor(idx);

      card.innerHTML = `
        <div class="player-card-seat">#${idx + 1}</div>
        <div class="player-avatar-wrapper">
          <div class="player-avatar" style="background: radial-gradient(circle at 35% 35%, ${avatarColor}, #1a1520);">
            <span class="avatar-letter">${(player.name || 'P')[0].toUpperCase()}</span>
          </div>
          ${speakingWave}
        </div>
        <div class="player-info">
          <div class="player-name-row">
            <span class="player-name ${isWolfAlly ? 'wolf-ally-name' : ''}" title="${player.name}">${player.name}</span>
            ${isSelf ? '<span class="self-tag">(Bạn)</span>' : ''}
          </div>
          <div class="player-badges">
            ${statusBadges.join('')}
          </div>
          ${roleDisplay}
          ${voteTag}
        </div>
        ${actionBtnHtml}
      `;

      // Interaction events
      card.addEventListener('mouseenter', () => {
        if (this.soundSynth) this.soundSynth.uiHover();
      });

      card.addEventListener('click', (e) => {
        if (this.soundSynth) this.soundSynth.uiClick();

        this.selectedPlayerId = player.id;
        this.container.querySelectorAll('.player-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');

        if (this.onPlayerClickCallback) {
          this.onPlayerClickCallback(player);
        }

        // If clicking action button or action config active
        if (this.actionConfig && this.actionConfig.onSelect) {
          this.actionConfig.onSelect(player);
        }
      });

      const btn = card.querySelector('.card-action-btn');
      if (btn) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.soundSynth) this.soundSynth.uiClick();
          if (this.actionConfig && this.actionConfig.onSelect) {
            this.actionConfig.onSelect(player);
          }
        });
      }

      grid.appendChild(card);
    });
  }

  _translateRole(role) {
    const map = {
      'VILLAGER': 'Dân Làng',
      'WEREWOLF': 'Ma Sói 🐺',
      'SEER': 'Tiên Tri 🔮',
      'WITCH': 'Phù Thủy 🧪',
      'GUARD': 'Bảo Vệ 🛡️',
      'HUNTER': 'Thợ Săn 🎯',
      'CUPID': 'Cupid 🏹'
    };
    return map[role] || role;
  }

  _getSeatColor(index) {
    const colors = [
      '#e63946', '#f4a261', '#e76f51', '#2a9d8f',
      '#457b9d', '#1d3557', '#9d4edd', '#b5179e',
      '#48bfe3', '#56cfe1', '#7209b7', '#3a0ca3'
    ];
    return colors[index % colors.length];
  }
}
