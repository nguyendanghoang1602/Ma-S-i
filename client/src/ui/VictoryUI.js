/**
 * VictoryUI - Cinematic Victory Screen for Agrou Werewolf
 * Highlights winning faction, displays complete roster role reveal, and play again action
 */
export class VictoryUI {
  constructor(soundSynth) {
    this.soundSynth = soundSynth;
    this.container = null;
    this.onPlayAgainCallback = null;
  }

  init(parentEl, onPlayAgain) {
    this.onPlayAgainCallback = onPlayAgain;

    this.container = document.createElement('div');
    this.container.id = 'victory-screen';
    this.container.className = 'victory-screen hidden';

    this.container.innerHTML = `
      <div class="victory-backdrop"></div>
      <div class="victory-content-panel">
        <div class="victory-banner-emblem" id="victory-emblem">🏆</div>
        <h1 class="victory-headline" id="victory-headline">DÂN LÀNG CHIẾN THẮNG!</h1>
        <p class="victory-subtext" id="victory-subtext">Toàn bộ lũ sói gian ác đã bị tiêu diệt. Ánh bình minh an lành trở lại ngôi làng!</p>

        <!-- Final Player Roster & Role Reveal Cards -->
        <div class="roster-reveal-section">
          <h3 class="roster-reveal-title">BẬT MÍ TOÀN BỘ VAI TRÒ</h3>
          <div class="roster-reveal-grid" id="roster-reveal-grid"></div>
        </div>

        <div class="victory-actions">
          <button class="agrou-btn btn-primary btn-play-again" id="btn-play-again">
            <span class="btn-icon">🔄</span> Chơi Lại Ván Mới
          </button>
        </div>
      </div>
    `;

    parentEl.appendChild(this.container);

    const playAgainBtn = this.container.querySelector('#btn-play-again');
    playAgainBtn.addEventListener('click', () => {
      if (this.soundSynth) this.soundSynth.uiClick();
      if (this.onPlayAgainCallback) this.onPlayAgainCallback();
      this.hide();
    });
  }

  show(winnerData) {
    // winnerData: { winner: 'VILLAGER'|'WEREWOLF'|'LOVERS', players: [], summary: '' }
    const { winner, players = [], summary = '' } = winnerData || {};

    const emblemEl = this.container.querySelector('#victory-emblem');
    const headlineEl = this.container.querySelector('#victory-headline');
    const subtextEl = this.container.querySelector('#victory-subtext');
    const gridEl = this.container.querySelector('#roster-reveal-grid');

    this.container.classList.remove('hidden', 'win-villager', 'win-werewolf', 'win-lovers');

    if (winner === 'WEREWOLF') {
      this.container.classList.add('win-werewolf');
      emblemEl.textContent = '🐺';
      headlineEl.textContent = 'BẦY SÓI CHIẾN THẮNG!';
      subtextEl.textContent = summary || 'Ngôi làng hoàn toàn rơi vào móng vuốt bóng đêm. Lũ Sói Gian Ác đã thống trị!';
      if (this.soundSynth) this.soundSynth.wolfHowl();
    } else if (winner === 'LOVERS') {
      this.container.classList.add('win-lovers');
      emblemEl.textContent = '💖';
      headlineEl.textContent = 'CẶP ĐÔI CHIẾN THẮNG!';
      subtextEl.textContent = summary || 'Tình yêu vượt qua ranh giới thù hận! Đôi uyên ương là những người sống sót cuối cùng!';
      if (this.soundSynth) this.soundSynth.seerMystic();
    } else {
      this.container.classList.add('win-villager');
      emblemEl.textContent = '☀️';
      headlineEl.textContent = 'DÂN LÀNG CHIẾN THẮNG!';
      subtextEl.textContent = summary || 'Toàn bộ ma sói đã bị thanh trừng! Ngôi làng rực rỡ dưới ánh nắng ban mai!';
      if (this.soundSynth) this.soundSynth.roosterCrow();
    }

    // Render roster cards
    gridEl.innerHTML = '';
    players.forEach(p => {
      const isWolf = p.role === 'WEREWOLF';
      const isAlive = p.isAlive !== false;

      const card = document.createElement('div');
      card.className = `roster-card ${isWolf ? 'card-wolf' : 'card-villager'} ${isAlive ? 'alive' : 'dead'}`;
      card.innerHTML = `
        <div class="roster-avatar" style="background: ${p.color || '#457b9d'};">
          ${(p.name || 'P')[0].toUpperCase()}
        </div>
        <div class="roster-info">
          <div class="roster-name">${p.name}</div>
          <div class="roster-role">${this._translateRole(p.role)}</div>
          <div class="roster-status">${isAlive ? '✨ Sống sót' : '💀 Đã hy sinh'}</div>
        </div>
      `;
      gridEl.appendChild(card);
    });

    this.container.classList.remove('hidden');
  }

  hide() {
    this.container.classList.add('hidden');
  }

  _translateRole(role) {
    const map = {
      'VILLAGER': 'Dân Làng 👨‍🌾',
      'WEREWOLF': 'Ma Sói 🐺',
      'SEER': 'Tiên Tri 🔮',
      'WITCH': 'Phù Thủy 🧪',
      'GUARD': 'Bảo Vệ 🛡️',
      'HUNTER': 'Thợ Săn 🎯',
      'CUPID': 'Cupid 🏹'
    };
    return map[role] || role;
  }
}
