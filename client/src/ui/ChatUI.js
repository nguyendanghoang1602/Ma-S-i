/**
 * ChatUI - Agrou-styled Chat Box with 'All' and 'Werewolf Night' tabs
 */
export class ChatUI {
  constructor(soundSynth) {
    this.soundSynth = soundSynth;
    this.container = null;
    this.activeTab = 'all'; // 'all' | 'werewolf' | 'dead'
    this.messages = [];
    this.onSendMessageCallback = null;
    this.isWerewolf = false;
    this.isAlive = true;
    this.currentPhase = 'LOBBY';
  }

  init(parentEl, onSendMessage) {
    this.onSendMessageCallback = onSendMessage;

    this.container = document.createElement('div');
    this.container.id = 'chat-box-container';
    this.container.className = 'chat-box-container collapsed';

    this.container.innerHTML = `
      <div class="chat-header">
        <div class="chat-tabs">
          <button class="chat-tab-btn active" data-tab="all">
            <span class="tab-icon">💬</span>
            <span class="tab-label">Tất Cả</span>
          </button>
          <button class="chat-tab-btn werewolf-tab hidden" data-tab="werewolf">
            <span class="tab-icon">🐺</span>
            <span class="tab-label">Bầy Sói</span>
          </button>
          <button class="chat-tab-btn dead-tab hidden" data-tab="dead">
            <span class="tab-icon">💀</span>
            <span class="tab-label">Âm Phủ</span>
          </button>
        </div>
        <div class="chat-controls">
          <button class="chat-toggle-btn" id="chat-toggle-btn" title="Thu gọn / Mở rộng">▼</button>
        </div>
      </div>

      <div class="chat-body" id="chat-body">
        <div class="chat-messages" id="chat-messages"></div>
      </div>

      <div class="quick-phrases-bar" id="quick-phrases-bar">
        <button class="phrase-pill" data-phrase="Tôi là Dân làng lương thiện!">Tôi vô tội!</button>
        <button class="phrase-pill" data-phrase="Người bên cạnh tôi rất đáng ngờ!">Đáng ngờ 🤔</button>
        <button class="phrase-pill" data-phrase="Tiên tri hãy lên tiếng chỉ điểm!">Tiên tri đâu? 🔮</button>
        <button class="phrase-pill" data-phrase="Treo cổ kẻ này ngay ban ngày!">Vote treo cổ ⚖️</button>
      </div>

      <div class="chat-input-area">
        <input type="text" id="chat-input" class="chat-input" placeholder="Nhắn tin vào làng..." maxlength="150" />
        <button id="chat-send-btn" class="chat-send-btn" title="Gửi (Enter)">
          <span>➤</span>
        </button>
      </div>
    `;

    parentEl.appendChild(this.container);

    this._bindEvents();
  }

  _bindEvents() {
    const tabs = this.container.querySelectorAll('.chat-tab-btn');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        if (this.soundSynth) this.soundSynth.uiClick();
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.activeTab = tab.dataset.tab;
        this._renderMessages();
      });
    });

    const toggleBtn = this.container.querySelector('#chat-toggle-btn');
    toggleBtn.addEventListener('click', () => {
      if (this.soundSynth) this.soundSynth.uiClick();
      this.container.classList.toggle('collapsed');
      toggleBtn.textContent = this.container.classList.contains('collapsed') ? '▲' : '▼';
    });

    const input = this.container.querySelector('#chat-input');
    const sendBtn = this.container.querySelector('#chat-send-btn');

    const doSend = () => {
      const text = input.value.trim();
      if (!text) return;

      if (this.onSendMessageCallback) {
        this.onSendMessageCallback(text, this.activeTab);
      }
      input.value = '';
      if (this.soundSynth) this.soundSynth.uiClick();
    };

    sendBtn.addEventListener('click', doSend);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doSend();
      }
    });

    // Quick phrases
    const phrases = this.container.querySelectorAll('.phrase-pill');
    phrases.forEach(pill => {
      pill.addEventListener('click', () => {
        input.value = pill.dataset.phrase;
        input.focus();
        if (this.soundSynth) this.soundSynth.uiHover();
      });
    });
  }

  setRoleState(role, isAlive) {
    this.isWerewolf = role === 'WEREWOLF';
    this.isAlive = isAlive !== false;

    const allTab = this.container.querySelector('.chat-tab-btn[data-tab="all"]');
    const wolfTab = this.container.querySelector('.chat-tab-btn.werewolf-tab');
    const deadTab = this.container.querySelector('.chat-tab-btn.dead-tab');
    const phrasesBar = this.container.querySelector('#quick-phrases-bar');
    const inActiveMatch = this.currentPhase !== 'LOBBY' && this.currentPhase !== 'GAME_OVER';

    if (!this.isAlive && inActiveMatch) {
      // Dead players ONLY communicate in Âm Phủ (cannot talk in Dân Làng or Ma Sói channels)
      if (allTab) allTab.classList.add('hidden');
      if (wolfTab) wolfTab.classList.add('hidden');
      if (deadTab) deadTab.classList.remove('hidden');
      if (phrasesBar) phrasesBar.classList.add('hidden');
      this.activeTab = 'dead';
      this._updateActiveTabUI();
      this._renderMessages();
      return;
    }

    if (allTab) allTab.classList.remove('hidden');
    if (phrasesBar) phrasesBar.classList.remove('hidden');
    if (deadTab) deadTab.classList.add('hidden');

    if (this.isWerewolf) {
      wolfTab.classList.remove('hidden');
    } else {
      wolfTab.classList.add('hidden');
      if (this.activeTab === 'werewolf') {
        this.activeTab = 'all';
        this._updateActiveTabUI();
      }
    }

    if (this.activeTab === 'dead') {
      this.activeTab = 'all';
      this._updateActiveTabUI();
    }
  }

  setPhase(phase) {
    this.currentPhase = phase;
    const isNight = [
      'NIGHT_START', 'CUPID', 'GUARD', 'SEER', 'WEREWOLF', 'WITCH'
    ].includes(phase);
    const inActiveMatch = phase !== 'LOBBY' && phase !== 'GAME_OVER';

    this.setRoleState(this.isWerewolf ? 'WEREWOLF' : 'VILLAGER', this.isAlive);

    const input = this.container.querySelector('#chat-input');
    if (!input) return;

    if (!this.isAlive && inActiveMatch) {
      input.placeholder = '👻 Âm Phủ: Chỉ những người đã chết mới nghe thấy bạn...';
      input.removeAttribute('disabled');
      return;
    }

    if (isNight) {
      if (this.isWerewolf && phase === 'WEREWOLF') {
        input.placeholder = '🐺 Kênh Bầy Sói: Bàn bạc chọn con mồi đêm nay...';
        input.removeAttribute('disabled');
        this.activeTab = 'werewolf';
        this._updateActiveTabUI();
        this._renderMessages();
      } else {
        input.placeholder = '🌙 Ban đêm yên tĩnh... Các vai trò đang thức dậy theo thứ tự.';
        input.setAttribute('disabled', 'true');
      }
    } else {
      input.placeholder = 'Thảo luận cùng dân làng...';
      input.removeAttribute('disabled');
      if (this.activeTab === 'werewolf' && phase === 'DISCUSSION') {
        this.activeTab = 'all';
        this._updateActiveTabUI();
        this._renderMessages();
      }
    }
  }

  _updateActiveTabUI() {
    const tabs = this.container.querySelectorAll('.chat-tab-btn');
    tabs.forEach(t => {
      if (t.dataset.tab === this.activeTab) {
        t.classList.add('active');
      } else {
        t.classList.remove('active');
      }
    });
  }

  addMessage(msg) {
    // msg: { senderId, senderName, message, channel, timestamp, isSystem, isDead, role }
    this.messages.push(msg);
    this._renderMessages();

    // Auto expand chat on new message if collapsed
    if (this.container.classList.contains('collapsed')) {
      const toggleBtn = this.container.querySelector('#chat-toggle-btn');
      this.container.classList.remove('collapsed');
      if (toggleBtn) toggleBtn.textContent = '▼';
    }
  }

  addSystemMessage(text, type = 'info') {
    this.addMessage({
      senderName: 'HỆ THỐNG',
      message: text,
      channel: 'all',
      timestamp: Date.now(),
      isSystem: true,
      systemType: type
    });
  }

  _renderMessages() {
    const msgListEl = this.container.querySelector('#chat-messages');
    if (!msgListEl) return;

    msgListEl.innerHTML = '';

    const filtered = this.messages.filter(m => {
      if (m.isSystem) return true;
      if (this.activeTab === 'all') return m.channel === 'all' || !m.channel;
      if (this.activeTab === 'werewolf') return m.channel === 'werewolf';
      if (this.activeTab === 'dead') return m.channel === 'dead' || m.isDead;
      return true;
    });

    filtered.forEach(msg => {
      const item = document.createElement('div');
      item.className = `chat-msg ${msg.isSystem ? 'system-msg' : ''} ${msg.channel === 'werewolf' ? 'wolf-msg' : ''} ${msg.isDead ? 'dead-msg' : ''}`;

      if (msg.isSystem) {
        item.innerHTML = `
          <div class="system-msg-banner ${msg.systemType || ''}">
            <span class="system-icon">📜</span>
            <span class="system-text">${msg.message}</span>
          </div>
        `;
      } else {
        const timeStr = new Date(msg.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const wolfBadge = msg.channel === 'werewolf' ? '<span class="wolf-channel-tag">[SÓI]</span> ' : '';
        const deadBadge = msg.isDead ? '<span class="dead-channel-tag">[ÂM PHỦ]</span> ' : '';

        item.innerHTML = `
          <div class="msg-header">
            ${wolfBadge}${deadBadge}
            <span class="msg-sender">${msg.senderName}</span>
            <span class="msg-time">${timeStr}</span>
          </div>
          <div class="msg-content">${this._escape(msg.message)}</div>
        `;
      }

      msgListEl.appendChild(item);
    });

    // Auto scroll to bottom
    const body = this.container.querySelector('#chat-body');
    if (body) {
      body.scrollTop = body.scrollHeight;
    }
  }

  _escape(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}
