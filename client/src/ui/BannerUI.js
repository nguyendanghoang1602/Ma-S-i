/**
 * BannerUI - Dramatic Agrou-style Phase Announcement Banner and Countdown Timer
 */
export class BannerUI {
  constructor(soundSynth) {
    this.soundSynth = soundSynth;
    this.container = null;
    this.phaseTitleEl = null;
    this.phaseSubEl = null;
    this.timerNumberEl = null;
    this.timerCircleEl = null;
    this.phaseIconEl = null;

    this.timerInterval = null;
    this.timeRemaining = 0;
    this.totalDuration = 0;
    this.currentPhase = null;

    this.circumference = 2 * Math.PI * 34; // radius = 34
  }

  init(parentEl) {
    this.container = document.createElement('div');
    this.container.id = 'phase-banner';
    this.container.className = 'phase-banner hidden';

    this.container.innerHTML = `
      <div class="banner-frame">
        <div class="banner-decor decor-left"></div>
        <div class="banner-content">
          <div class="phase-icon-container">
            <span class="phase-icon" id="phase-icon">🌕</span>
          </div>
          <div class="phase-text-group">
            <h2 class="phase-title" id="phase-title">ĐÊM BẮT ĐẦU</h2>
            <p class="phase-subtitle" id="phase-subtitle">Cả làng đang chìm vào giấc ngủ sâu...</p>
          </div>
          <div class="timer-widget" id="timer-widget">
            <svg class="timer-svg" width="76" height="76" viewBox="0 0 76 76">
              <circle class="timer-bg-circle" cx="38" cy="38" r="34" />
              <circle class="timer-progress-circle" id="timer-progress-circle" cx="38" cy="38" r="34" />
            </svg>
            <div class="timer-number" id="timer-number">--</div>
          </div>
        </div>
        <div class="banner-decor decor-right"></div>
      </div>
    `;

    parentEl.appendChild(this.container);

    this.phaseTitleEl = this.container.querySelector('#phase-title');
    this.phaseSubEl = this.container.querySelector('#phase-subtitle');
    this.timerNumberEl = this.container.querySelector('#timer-number');
    this.timerCircleEl = this.container.querySelector('#timer-progress-circle');
    this.phaseIconEl = this.container.querySelector('#phase-icon');

    if (this.timerCircleEl) {
      this.timerCircleEl.style.strokeDasharray = `${this.circumference} ${this.circumference}`;
      this.timerCircleEl.style.strokeDashoffset = '0';
    }
  }

  setPhase(phase, duration = 15, customSubtitle = null) {
    this.currentPhase = phase;
    this.totalDuration = Math.max(1, duration);
    this.timeRemaining = duration;

    const info = this._getPhaseMeta(phase);

    this.container.classList.remove('hidden', 'phase-night', 'phase-day', 'phase-voting', 'phase-action');
    this.container.classList.add(info.themeClass);

    this.phaseTitleEl.textContent = info.title;
    this.phaseSubEl.textContent = customSubtitle || info.subtitle;
    this.phaseIconEl.textContent = info.icon;

    // Trigger dramatic thematic audio
    this._playPhaseAudio(phase);

    this.startCountdown(duration);
  }

  startCountdown(seconds) {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }

    this.timeRemaining = seconds;
    this._updateTimerDisplay();

    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      this._updateTimerDisplay();

      if (this.timeRemaining > 0 && this.timeRemaining <= 10) {
        // Tense ticking
        const isUrgent = this.timeRemaining <= 5;
        if (this.soundSynth) {
          this.soundSynth.tenseClockTicking(isUrgent);
        }
      }

      if (this.timeRemaining <= 0) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.timeRemaining = 0;
        this._updateTimerDisplay();
      }
    }, 1000);
  }

  _updateTimerDisplay() {
    if (!this.timerNumberEl || !this.timerCircleEl) return;

    this.timerNumberEl.textContent = Math.max(0, this.timeRemaining);

    // Update progress ring
    const fraction = this.totalDuration > 0 ? this.timeRemaining / this.totalDuration : 0;
    const offset = this.circumference - (Math.max(0, fraction) * this.circumference);
    this.timerCircleEl.style.strokeDashoffset = `${offset}`;

    if (this.timeRemaining <= 5 && this.timeRemaining > 0) {
      this.timerNumberEl.classList.add('urgent-pulse');
      this.timerCircleEl.classList.add('urgent-stroke');
    } else {
      this.timerNumberEl.classList.remove('urgent-pulse');
      this.timerCircleEl.classList.remove('urgent-stroke');
    }
  }

  _playPhaseAudio(phase) {
    if (!this.soundSynth) return;

    switch (phase) {
      case 'NIGHT_START':
      case 'WEREWOLF':
        this.soundSynth.wolfHowl();
        break;
      case 'DAY_ANNOUNCEMENT':
      case 'DISCUSSION':
        this.soundSynth.roosterCrow();
        break;
      case 'VOTING':
      case 'MAYOR_ELECTION':
        this.soundSynth.votingGong();
        break;
      case 'EXECUTION':
        this.soundSynth.executionBell();
        break;
      case 'SEER':
        this.soundSynth.seerMystic();
        break;
      case 'GUARD':
        this.soundSynth.guardShield();
        break;
      case 'WITCH':
        this.soundSynth.witchPotion(true);
        break;
      default:
        break;
    }
  }

  _getPhaseMeta(phase) {
    switch (phase) {
      case 'LOBBY':
        return {
          title: 'PHÒNG CHỜ DÂN LÀNG',
          subtitle: 'Hãy tập hợp đủ người chơi trước đống lửa...',
          icon: '🏕️',
          themeClass: 'phase-day'
        };
      case 'NIGHT_START':
        return {
          title: 'MÀN ĐÊM BUÔNG XUỐNG',
          subtitle: 'Trời tối dần, sương mù bao phủ khu rừng. Mọi người nhắm mắt...',
          icon: '🌑',
          themeClass: 'phase-night'
        };
      case 'CUPID':
        return {
          title: 'THẦN TÌNH YÊU THỨC GIẤC',
          subtitle: 'Cupid đang bắn mũi tên định mệnh kết duyên hai linh hồn...',
          icon: '🏹',
          themeClass: 'phase-night'
        };
      case 'GUARD':
        return {
          title: 'BẢO VỆ TUẦN TRA',
          subtitle: 'Bảo vệ chọn một người để che chở an toàn qua đêm nay...',
          icon: '🛡️',
          themeClass: 'phase-night'
        };
      case 'SEER':
        return {
          title: 'TIÊN TRI SOI SÁNG',
          subtitle: 'Tiên tri nhìn vào quả cầu pha lê để thấu thị thân phận thật...',
          icon: '🔮',
          themeClass: 'phase-night'
        };
      case 'WEREWOLF':
        return {
          title: 'BẦY SÓI SĂN MỒI',
          subtitle: 'Bầy ma sói thức giấc, chọn con mồi xấu số trong đêm...',
          icon: '🐺',
          themeClass: 'phase-night'
        };
      case 'WITCH':
        return {
          title: 'PHÙ THỦY CHẾ DƯỢC',
          subtitle: 'Phù thủy quyết định dùng bình cứu mạng hay bình thuốc độc...',
          icon: '🧪',
          themeClass: 'phase-night'
        };
      case 'DAY_ANNOUNCEMENT':
        return {
          title: 'BÌNH MINH LÓ RẠNG',
          subtitle: 'Ánh mặt trời xua tan bóng tối. Chuông làng vang lên thông báo...',
          icon: '🌅',
          themeClass: 'phase-day'
        };
      case 'MAYOR_ELECTION':
        return {
          title: 'BẦU TRƯỞNG LÀNG',
          subtitle: 'Buổi sáng đầu tiên: Bầu chọn Trưởng Làng (Phiếu Trưởng Làng = 1.5 phiếu)!',
          icon: '👑',
          themeClass: 'phase-day'
        };
      case 'HUNTER_REVENGE':
        return {
          title: 'PHÁT BẮN THỢ SĂN',
          subtitle: 'Thợ săn trúng đòn tử thương! Trước khi ngã xuống, súng giương lên...',
          icon: '🎯',
          themeClass: 'phase-voting'
        };
      case 'DISCUSSION':
        return {
          title: 'DÂN LÀNG THẢO LUẬN',
          subtitle: 'Ai là kẻ giả tạo? Ai là Ma Sói ẩn mình? Hãy tranh luận!',
          icon: '💬',
          themeClass: 'phase-day'
        };
      case 'VOTING':
        return {
          title: 'BỎ PHIẾU TREO CỔ',
          subtitle: 'Chọn kẻ bị tình nghi nhất đưa lên giàn giá treo...',
          icon: '⚖️',
          themeClass: 'phase-voting'
        };
      case 'EXECUTION':
        return {
          title: 'HÀNH QUYẾT',
          subtitle: 'Bản án tử hình đã được tuyên dưới sự chứng kiến của cả làng...',
          icon: '🪓',
          themeClass: 'phase-voting'
        };
      case 'GAME_OVER':
        return {
          title: 'KẾT THÚC VÁN ĐẤU',
          subtitle: 'Số phận ngôi làng trong Lũ Sói Gian Ác đã được an bài!',
          icon: '🏆',
          themeClass: 'phase-day'
        };
      default:
        return {
          title: phase || 'GIAI ĐOẠN MỚI',
          subtitle: 'Đang diễn ra...',
          icon: '🕯️',
          themeClass: 'phase-day'
        };
    }
  }

  destroy() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
  }
}
