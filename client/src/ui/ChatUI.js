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
            <span class="tab-label">Hồn Ma</span>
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

    const wolfTab = this.container.querySelector('.chat-tab-btn.werewolf-tab');
    const deadTab = this.container.querySelector('.chat-tab-btn.dead-tab');

    if (this.isWerewolf) {
      wolfTab.classList.remove('hidden');
    } else {
      wolfTab.classList.add('hidden');
      if (this.activeTab === 'werewolf') {
        this.activeTab = 'all';
        this._updateActiveTabUI();
      }
    }

    if (!this.isAlive) {
      deadTab.classList.remove('hidden');
      if (this.activeTab === 'all') {
        this.activeTab = 'dead';
        this._updateActiveTabUI();
      }
    }
  }

  setPhase(phase) {
    this.currentPhase = phase;
    const isNight = [
      'NIGHT_START', 'CUPID', 'GUARD', 'SEER', 'WEREWOLF', 'WITCH'
    ].includes(phase);

    const input = this.container.querySelector('#chat-input');
    const placeholder = isNight
      ? (this.isWerewolf ? 'Kênh bầy sói đêm: bàn kế hoạch...' : 'Màn đêm buông xuống... Dân làng đang ngủ say.')
      : 'Thảo luận cùng dân làng...';

    if (input) {
      input.placeholder = placeholder;
      if (isNight && !this.isWerewolf && this.isAlive) {
        input.setAttribute('disabled', 'true');
      } else {
        input.removeAttribute('disabled');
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
        const deadBadge = msg.isDead ? '<span class="dead-channel-tag">[HỒN MA]</span> ' : '';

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
