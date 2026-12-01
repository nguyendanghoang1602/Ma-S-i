/**
 * ActionDialogsUI - Agrou-styled Role Action Dialogs & Cards
 * Handles: Seer peek card with 3D flip, Witch potion choice, Werewolf vote cards, Guard shield, Hunter shot
 */
export class ActionDialogsUI {
  constructor(soundSynth) {
    this.soundSynth = soundSynth;
    this.container = null;
    this.currentModal = null;
  }

  init(parentEl) {
    this.container = document.createElement('div');
    this.container.id = 'action-dialogs-container';
    this.container.className = 'action-dialogs-container';
    parentEl.appendChild(this.container);
  }

  closeCurrent() {
    if (this.currentModal) {
      const closingModal = this.currentModal;
      this.currentModal = null;
      this.witchContext = null;
      closingModal.classList.add('closing');
      setTimeout(() => {
        if (closingModal && closingModal.parentNode) {
          closingModal.parentNode.removeChild(closingModal);
        }
      }, 280);
    }
  }

  // ==========================================
  // 1. SEER PEEK CARD DIALOG (With 3D Tarot Flip)
  // ==========================================
  showSeerPeekDialog(alivePlayers, localPlayerId, onSelectTarget) {
    this.closeCurrent();

    const targets = alivePlayers.filter(p => p.id !== localPlayerId && p.isAlive !== false);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop seer-modal';
    modal.innerHTML = `
      <div class="fantasy-modal-box seer-box">
        <div class="modal-corner c-tl"></div><div class="modal-corner c-tr"></div>
        <div class="modal-corner c-bl"></div><div class="modal-corner c-br"></div>

        <div class="modal-header">
          <div class="header-emblem">🔮</div>
          <h3>TIÊN TRI SOI SÁNG</h3>
          <p class="modal-desc">Nhìn thấu màn đêm: Hãy chọn một người chơi để soi danh tính thật!</p>
        </div>

        <div class="seer-selection-area" id="seer-selection-area">
          <div class="targets-picker-grid">
            ${targets.map(p => `
              <button class="target-pick-card" data-id="${p.id}">
                <div class="target-avatar" style="background: ${p.color || '#457b9d'};">
                  ${(p.name || 'P')[0].toUpperCase()}
                </div>
                <div class="target-name">${p.name}</div>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="modal-actions">
          <button class="agrou-btn btn-secondary" id="seer-skip-btn">Bỏ Qua</button>
          <button class="agrou-btn btn-mystic" id="seer-confirm-btn" disabled>Soi Danh Tính</button>
        </div>
      </div>
    `;

    this.container.appendChild(modal);
    this.currentModal = modal;

    let selectedId = null;
    const cards = modal.querySelectorAll('.target-pick-card');
    const confirmBtn = modal.querySelector('#seer-confirm-btn');
    const skipBtn = modal.querySelector('#seer-skip-btn');

    cards.forEach(card => {
      card.addEventListener('click', () => {
        if (this.soundSynth) this.soundSynth.uiClick();
        cards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedId = card.dataset.id;
        confirmBtn.removeAttribute('disabled');
      });
    });

    confirmBtn.addEventListener('click', () => {
      if (!selectedId) return;
      if (this.soundSynth) {
        this.soundSynth.seerMystic();
      }
      onSelectTarget(selectedId);
      this.closeCurrent();
    });

    skipBtn.addEventListener('click', () => {
      if (this.soundSynth) this.soundSynth.uiClick();
      this.closeCurrent();
    });
  }

  /**
   * Displays the 3D flipped Tarot card with revealed identity
   */
  showSeerRevealCard(targetName, role, onDismiss) {
    this.closeCurrent();

    const isWolf = role === 'WEREWOLF';
    const roleMeta = this._getRoleDetails(role);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop seer-reveal-modal';
    modal.innerHTML = `
      <div class="tarot-reveal-wrapper">
        <h2 class="reveal-header">KẾT QUẢ THẤU THỊ</h2>
        <p class="reveal-target-sub">Thân phận thực sự của <strong>${targetName}</strong>:</p>

        <div class="tarot-card-container">
          <div class="tarot-card" id="tarot-card">
            <!-- Card Front (Hidden Mystery) -->
            <div class="tarot-face tarot-front">
              <div class="tarot-back-pattern">
                <span class="tarot-back-eye">👁️</span>
                <span class="tarot-back-text">QUẢ CẦU TIÊN TRI</span>
              </div>
            </div>
            <!-- Card Back (Revealed Identity) -->
            <div class="tarot-face tarot-back ${isWolf ? 'card-werewolf' : 'card-village'}">
              <div class="card-inner-frame">
                <div class="card-role-icon">${roleMeta.icon}</div>
                <h3 class="card-role-title">${roleMeta.name}</h3>
                <div class="card-team-badge ${isWolf ? 'team-wolf' : 'team-village'}">${roleMeta.team}</div>
                <p class="card-role-desc">${roleMeta.description}</p>
              </div>
            </div>
          </div>
        </div>

        <button class="agrou-btn btn-primary reveal-dismiss-btn" id="reveal-dismiss-btn">Tiếp Tục</button>
      </div>
    `;

    this.container.appendChild(modal);
    this.currentModal = modal;

    // Trigger 3D flip animation after slight suspense delay
    const tarot = modal.querySelector('#tarot-card');
    setTimeout(() => {
      if (tarot) {
        tarot.classList.add('flipped');
        if (this.soundSynth) {
          if (isWolf) {
            this.soundSynth.wolfHowl();
          } else {
            this.soundSynth.seerMystic();
          }
        }
      }
    }, 600);

    const dismissBtn = modal.querySelector('#reveal-dismiss-btn');
    dismissBtn.addEventListener('click', () => {
      if (this.soundSynth) this.soundSynth.uiClick();
      this.closeCurrent();
      if (onDismiss) onDismiss();
    });
  }

  // ==========================================
  // 2. WITCH POTION CHOICE DIALOG (2-STEP FLOW: HEAL -> POISON)
  // ==========================================
  showWitchDialog(victimName, canHeal, canPoison, alivePlayers, localPlayerId, onChoice) {
    this.closeCurrent();

    const targets = alivePlayers.filter(p => p.id !== localPlayerId && p.isAlive !== false);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop witch-modal';
    modal.innerHTML = `
      <div class="fantasy-modal-box witch-box">
        <div class="modal-corner c-tl"></div><div class="modal-corner c-tr"></div>
        <div class="modal-corner c-bl"></div><div class="modal-corner c-br"></div>

        <div class="modal-header">
          <div class="header-emblem">🧪</div>
          <h3>PHÙ THỦY CHẾ DƯỢC</h3>
          <p class="modal-desc" id="witch-step-desc">Quyết định sử dụng hai bình thuốc quyền năng của bạn.</p>
        </div>

        <div id="witch-step-body"></div>
      </div>
    `;

    this.container.appendChild(modal);
    this.currentModal = modal;

    const state = {
      victimName: victimName || null,
      canHeal: !!canHeal,
      canPoison: !!canPoison,
      chosenHeal: false,
      step: (canHeal && victimName) ? 'heal' : 'poison',
      hasInteractedHeal: false
    };

    const stepBody = modal.querySelector('#witch-step-body');
    const stepDesc = modal.querySelector('#witch-step-desc');

    const renderStep = () => {
      if (!stepBody) return;

      if (state.step === 'heal') {
        if (stepDesc) {
          stepDesc.textContent = 'Bước 1/2: Bình Cứu Sống — Quyết định cứu người bị Ma Sói cắn!';
        }
        stepBody.innerHTML = `
          <div class="victim-alert alert-danger">
            <span class="alert-icon">🩸</span>
            <span><strong>${state.victimName}</strong> vừa bị Ma Sói cắn đêm nay và đang hấp hối!</span>
          </div>

          <div class="potions-grid" style="grid-template-columns: 1fr;">
            <div class="potion-card usable" id="heal-potion-card">
              <div class="potion-flask heal-flask">
                <div class="potion-liquid heal-liquid"></div>
                <div class="flask-bubble b1"></div><div class="flask-bubble b2"></div>
              </div>
              <h4>BÌNH CỨU SỐNG</h4>
              <p class="potion-sub">Bạn có muốn dùng bình thuốc này để cứu <strong>${state.victimName}</strong> không?</p>
            </div>
          </div>

          <div class="modal-actions">
            <button class="agrou-btn btn-secondary" id="btn-skip-heal">✖ Không Cứu (Giữ Bình)</button>
            <button class="agrou-btn btn-heal" id="btn-use-heal">💚 Dùng Bình Cứu ${state.victimName}</button>
          </div>
        `;

        stepBody.querySelector('#btn-use-heal')?.addEventListener('click', () => {
          if (this.soundSynth) this.soundSynth.witchPotion(true);
          state.chosenHeal = true;
          state.hasInteractedHeal = true;
          state.step = 'poison';
          renderStep();
        });

        stepBody.querySelector('#btn-skip-heal')?.addEventListener('click', () => {
          if (this.soundSynth) this.soundSynth.uiClick();
          state.chosenHeal = false;
          state.hasInteractedHeal = true;
          state.step = 'poison';
          renderStep();
        });
      } else {
        // STEP 2: POISON POTION DECISION
        if (stepDesc) {
          stepDesc.textContent = 'Bước 2/2: Bình Độc Dược — Có muốn hạ độc giết ai không?';
        }

        let healSummaryHtml = '';
        if (state.chosenHeal) {
          healSummaryHtml = `<div class="victim-alert alert-safe"><span class="alert-icon">💚</span> Bạn đã dùng Bình Cứu Sống để cứu <strong>${state.victimName}</strong>.</div>`;
        } else if (!state.canHeal) {
          healSummaryHtml = `<div class="victim-alert alert-safe"><span class="alert-icon">🧪</span> Bình Cứu Sống đã được sử dụng ở đêm trước.</div>`;
        } else if (!state.victimName) {
          healSummaryHtml = `<div class="victim-alert alert-safe"><span class="alert-icon">🕊️</span> Đêm nay không có ai bị Ma Sói cắn (hoặc đã được Bảo Vệ).</div>`;
        } else {
          healSummaryHtml = `<div class="victim-alert alert-danger"><span class="alert-icon">✖</span> Bạn quyết định không cứu <strong>${state.victimName}</strong>.</div>`;
        }

        if (state.canPoison) {
          stepBody.innerHTML = `
            ${healSummaryHtml}
            <div class="potion-card usable" style="margin-bottom: 12px;">
              <h4>☠️ BÌNH ĐỘC DƯỢC</h4>
              <p class="potion-sub">Chọn một người chơi để đầu độc chết ngay đêm nay, hoặc bỏ qua.</p>
              <div class="targets-picker-grid" id="poison-targets-grid" style="margin-top: 10px;">
                ${targets.map(p => `
                  <button class="target-pick-card" data-id="${p.id}">
                    <div class="target-avatar" style="background: ${p.color || '#9d4edd'};">
                      ${(p.name || 'P')[0].toUpperCase()}
                    </div>
                    <div class="target-name">${p.name}</div>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="modal-actions">
              <button class="agrou-btn btn-secondary" id="witch-pass-btn">⏭️ Không Giết Ai / Hoàn Tất</button>
              <button class="agrou-btn btn-poison" id="btn-use-poison" disabled>☠️ Đầu Độc Người Đã Chọn</button>
            </div>
          `;

          let selectedPoisonId = null;
          const cards = stepBody.querySelectorAll('.target-pick-card');
          const btnPoison = stepBody.querySelector('#btn-use-poison');
          const btnPass = stepBody.querySelector('#witch-pass-btn');

          cards.forEach(card => {
            card.addEventListener('click', () => {
              if (this.soundSynth) this.soundSynth.uiClick();
              cards.forEach(c => c.classList.remove('selected'));
              card.classList.add('selected');
              selectedPoisonId = card.dataset.id;
              btnPoison?.removeAttribute('disabled');
            });
          });

          btnPoison?.addEventListener('click', () => {
            if (!selectedPoisonId) return;
            if (this.soundSynth) this.soundSynth.witchPotion(false);
            onChoice({ heal: state.chosenHeal, poisonTargetId: selectedPoisonId });
            this.closeCurrent();
          });

          btnPass?.addEventListener('click', () => {
            if (this.soundSynth) this.soundSynth.uiClick();
            onChoice({ heal: state.chosenHeal, poisonTargetId: null });
            this.closeCurrent();
          });
        } else {
          stepBody.innerHTML = `
            ${healSummaryHtml}
            <div class="victim-alert alert-safe"><span class="alert-icon">☠️</span> Bình Độc Dược đã được sử dụng ở đêm trước.</div>
            <div class="modal-actions">
              <button class="agrou-btn btn-primary" id="witch-done-btn">✅ Hoàn Tất</button>
            </div>
          `;
          stepBody.querySelector('#witch-done-btn')?.addEventListener('click', () => {
            if (this.soundSynth) this.soundSynth.uiClick();
            onChoice({ heal: state.chosenHeal, poisonTargetId: null });
            this.closeCurrent();
          });
        }
      }
    };

    this.witchContext = {
      updateVictim: (newVictimName) => {
        if (!newVictimName || state.hasInteractedHeal) return;
        state.victimName = newVictimName;
        if (state.canHeal) {
          state.step = 'heal';
          renderStep();
        }
      }
    };

    renderStep();
  }

  updateWitchVictim(victimName) {
    if (this.witchContext && typeof this.witchContext.updateVictim === 'function') {
      this.witchContext.updateVictim(victimName);
    }
  }

  // ==========================================
  // 3. WEREWOLF VOTE CARDS DIALOG
  // ==========================================
  showWerewolfVoteDialog(alivePlayers, werewolfIds, localPlayerId, wolfVotes = {}, onVote) {
    this.closeCurrent();

    // Eligible prey: alive non-werewolves
    const preyList = alivePlayers.filter(p => !werewolfIds.includes(p.id) && p.isAlive !== false);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop werewolf-modal';
    modal.innerHTML = `
      <div class="fantasy-modal-box werewolf-box">
        <div class="blood-drip-container"></div>
        <div class="modal-header">
          <div class="header-emblem wolf-emblem">🐺</div>
          <h3 class="blood-title">BẦY SÓI SĂN MỒI</h3>
          <p class="modal-desc">Hỡi kẻ săn mồi trong bóng tối! Hãy chọn con mồi xấu số để xé xác đêm nay!</p>
        </div>

        <div class="prey-cards-container">
          <div class="prey-cards-grid" id="prey-cards-grid">
            ${preyList.map(p => {
              const votesForP = Object.entries(wolfVotes).filter(([_, targetId]) => targetId === p.id).length;
              return `
                <div class="prey-card" data-id="${p.id}">
                  <div class="claw-scratch"></div>
                  <div class="prey-avatar" style="background: ${p.color || '#e63946'};">
                    ${(p.name || 'P')[0].toUpperCase()}
                  </div>
                  <div class="prey-info">
                    <span class="prey-name">${p.name}</span>
                    <span class="pack-votes-badge ${votesForP > 0 ? 'active' : ''}">
                      🩸 ${votesForP} phiếu sói
                    </span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="modal-actions">
          <button class="agrou-btn btn-wolf-kill" id="wolf-confirm-btn" disabled>
            Xác Nhận Cắn Mồi 🩸
          </button>
        </div>
      </div>
    `;

    this.container.appendChild(modal);
    this.currentModal = modal;

    let selectedPreyId = wolfVotes[localPlayerId] || null;
    const cards = modal.querySelectorAll('.prey-card');
    const confirmBtn = modal.querySelector('#wolf-confirm-btn');

    if (selectedPreyId) {
      const activeCard = modal.querySelector(`.prey-card[data-id="${selectedPreyId}"]`);
      if (activeCard) {
        activeCard.classList.add('selected');
        confirmBtn.removeAttribute('disabled');
      }
    }

    cards.forEach(card => {
      card.addEventListener('click', () => {
        if (this.soundSynth) this.soundSynth.uiClick();
        cards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedPreyId = card.dataset.id;
        confirmBtn.removeAttribute('disabled');
      });
    });

    confirmBtn.addEventListener('click', () => {
      if (!selectedPreyId) return;
      if (this.soundSynth) this.soundSynth.wolfHowl();
      onVote(selectedPreyId);
      this.closeCurrent();
    });
  }

  // ==========================================
  // 4. GUARD SHIELD DIALOG
  // ==========================================
  showGuardDialog(alivePlayers, lastProtectedId, onProtect) {
    this.closeCurrent();

    const targets = alivePlayers.filter(p => p.isAlive !== false);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop guard-modal';
    modal.innerHTML = `
      <div class="fantasy-modal-box guard-box">
        <div class="modal-corner c-tl"></div><div class="modal-corner c-tr"></div>
        <div class="modal-corner c-bl"></div><div class="modal-corner c-br"></div>

        <div class="modal-header">
          <div class="header-emblem">🛡️</div>
          <h3>BẢO VỆ TUẦN TRA</h3>
          <p class="modal-desc">Chọn một người dân làng để giương khiên bảo vệ khỏi nanh vuốt ma sói đêm nay!</p>
          ${lastProtectedId ? '<p class="guard-warning">⚠️ Không thể bảo vệ cùng một người hai đêm liên tiếp.</p>' : ''}
        </div>

        <div class="guard-targets-grid">
          ${targets.map(p => {
            const isLastProtected = p.id === lastProtectedId;
            return `
              <button class="guard-pick-card ${isLastProtected ? 'disabled' : ''}" data-id="${p.id}" ${isLastProtected ? 'disabled' : ''}>
                <div class="guard-shield-icon">🛡️</div>
                <div class="guard-name">${p.name}</div>
                ${isLastProtected ? '<span class="last-protected-tag">Đêm trước</span>' : ''}
              </button>
            `;
          }).join('')}
        </div>

        <div class="modal-actions">
          <button class="agrou-btn btn-secondary" id="guard-skip-btn">Không Bảo Vệ Ai</button>
          <button class="agrou-btn btn-guard" id="guard-confirm-btn" disabled>Bảo Vệ Người Này</button>
        </div>
      </div>
    `;

    this.container.appendChild(modal);
    this.currentModal = modal;

    let selectedId = null;
    const cards = modal.querySelectorAll('.guard-pick-card:not([disabled])');
    const confirmBtn = modal.querySelector('#guard-confirm-btn');
    const skipBtn = modal.querySelector('#guard-skip-btn');

    cards.forEach(card => {
      card.addEventListener('click', () => {
        if (this.soundSynth) this.soundSynth.uiClick();
        cards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedId = card.dataset.id;
        confirmBtn.removeAttribute('disabled');
      });
    });

    confirmBtn.addEventListener('click', () => {
      if (!selectedId) return;
      if (this.soundSynth) this.soundSynth.guardShield();
      onProtect(selectedId);
      this.closeCurrent();
    });

    skipBtn.addEventListener('click', () => {
      if (this.soundSynth) this.soundSynth.uiClick();
      this.closeCurrent();
    });
  }

  // ==========================================
  // 5. HUNTER REVENGE SHOT DIALOG
  // ==========================================
  showHunterDialog(alivePlayers, localPlayerId, onShoot) {
    this.closeCurrent();

    const targets = alivePlayers.filter(p => p.id !== localPlayerId && p.isAlive !== false);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop hunter-modal';
    modal.innerHTML = `
      <div class="fantasy-modal-box hunter-box">
        <div class="modal-header">
          <div class="header-emblem">🎯</div>
          <h3 class="hunter-title">PHÁT BẮN CUỐI CÙNG CỦA THỢ SĂN</h3>
          <p class="modal-desc">Bạn đã bị tử thương! Trước khi chút hơi thở cuối cùng, hãy kéo theo một kẻ khác xuống mộ!</p>
        </div>

        <div class="hunter-targets-grid">
          ${targets.map(p => `
            <button class="hunter-pick-card" data-id="${p.id}">
              <div class="crosshair-icon">⊕</div>
              <div class="hunter-target-name">${p.name}</div>
            </button>
          `).join('')}
        </div>

        <div class="modal-actions">
          <button class="agrou-btn btn-hunter-fire" id="hunter-confirm-btn" disabled>
            BẮN NGAY 💥
          </button>
        </div>
      </div>
    `;

    this.container.appendChild(modal);
    this.currentModal = modal;

    let selectedTargetId = null;
    const cards = modal.querySelectorAll('.hunter-pick-card');
    const confirmBtn = modal.querySelector('#hunter-confirm-btn');

    cards.forEach(card => {
      card.addEventListener('click', () => {
        if (this.soundSynth) this.soundSynth.uiClick();
        cards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedTargetId = card.dataset.id;
        confirmBtn.removeAttribute('disabled');
      });
    });

    confirmBtn.addEventListener('click', () => {
      if (!selectedTargetId) return;
      if (this.soundSynth) this.soundSynth.hunterShot();
      onShoot(selectedTargetId);
      this.closeCurrent();
    });
  }

  // ==========================================
  // 6. CUPID LOVER PAIRING DIALOG (Night 1)
  // ==========================================
  showCupidDialog(alivePlayers, onPair) {
    this.closeCurrent();
    const targets = alivePlayers.filter(p => p.isAlive !== false);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop seer-modal';
    modal.innerHTML = `
      <div class="fantasy-modal-box seer-box">
        <div class="modal-corner c-tl"></div><div class="modal-corner c-tr"></div>
        <div class="modal-corner c-bl"></div><div class="modal-corner c-br"></div>

        <div class="modal-header">
          <div class="header-emblem">💘</div>
          <h3>THẦN TÌNH YÊU SE DUYÊN</h3>
          <p class="modal-desc">Đêm đầu tiên: Chọn đúng 2 người chơi để gắn kết số phận cùng sống cùng chết!</p>
        </div>

        <div class="targets-picker-grid">
          ${targets.map(p => `
            <button class="target-pick-card" data-id="${p.id}">
              <div class="target-avatar" style="background: ${p.color || '#e91e63'};">
                ${(p.name || 'P')[0].toUpperCase()}
              </div>
              <div class="target-name">${p.name}</div>
            </button>
          `).join('')}
        </div>

        <div class="modal-actions">
          <button class="agrou-btn btn-mystic" id="cupid-confirm-btn" disabled>Ghép Đôi (0/2)</button>
        </div>
      </div>
    `;

    this.container.appendChild(modal);
    this.currentModal = modal;

    const selectedIds = [];
    const cards = modal.querySelectorAll('.target-pick-card');
    const confirmBtn = modal.querySelector('#cupid-confirm-btn');

    cards.forEach(card => {
      card.addEventListener('click', () => {
        if (this.soundSynth) this.soundSynth.uiClick();
        const id = card.dataset.id;
        const idx = selectedIds.indexOf(id);
        if (idx !== -1) {
          selectedIds.splice(idx, 1);
          card.classList.remove('selected');
        } else {
          if (selectedIds.length >= 2) {
            const removed = selectedIds.shift();
            modal.querySelector(`.target-pick-card[data-id="${removed}"]`)?.classList.remove('selected');
          }
          selectedIds.push(id);
          card.classList.add('selected');
        }
        confirmBtn.textContent = `Ghép Đôi (${selectedIds.length}/2)`;
        if (selectedIds.length === 2) {
          confirmBtn.removeAttribute('disabled');
        } else {
          confirmBtn.setAttribute('disabled', 'true');
        }
      });
    });

    confirmBtn.addEventListener('click', () => {
      if (selectedIds.length !== 2) return;
      if (this.soundSynth) this.soundSynth.seerMystic();
      onPair([...selectedIds]);
      this.closeCurrent();
    });
  }

  _getRoleDetails(role) {
    const details = {
      'VILLAGER': {
        name: 'Dân Làng',
        team: 'Phe Dân Làng ☀️',
        icon: '👨‍🌾',
        description: 'Dân làng thuần túy không có phép thuật, dùng lí lẽ và lá phiếu ban ngày để treo cổ ma sói.'
      },
      'WEREWOLF': {
        name: 'Ma Sói',
        team: 'Phe Ma Sói 🐺',
        icon: '🐺',
        description: 'Kẻ săn mồi giả trang thành dân lành. Thức giấc vào ban đêm để xé xác con mồi.'
      },
      'SEER': {
        name: 'Tiên Tri',
        team: 'Phe Dân Làng ☀️',
        icon: '🔮',
        description: 'Mỗi đêm có thể thấu thị thân phận thật sự của một người bất kỳ.'
      },
      'WITCH': {
        name: 'Phù Thủy',
        team: 'Phe Dân Làng ☀️',
        icon: '🧪',
        description: 'Sở hữu 1 bình cứu mạng và 1 bình độc dược để xoay chuyển cục diện đêm tối.'
      },
      'GUARD': {
        name: 'Bảo Vệ',
        team: 'Phe Dân Làng ☀️',
        icon: '🛡️',
        description: 'Mỗi đêm chọn bảo vệ 1 người chơi khỏi nanh vuốt của ma sói.'
      },
      'HUNTER': {
        name: 'Thợ Săn',
        team: 'Phe Dân Làng ☀️',
        icon: '🎯',
        description: 'Khi chết do sói cắn hoặc bị treo cổ, có thể bắn phát súng cuối cùng kéo theo 1 người.'
      },
      'CUPID': {
        name: 'Thần Tình Yêu',
        team: 'Phe Dân Làng ☀️',
        icon: '🏹',
        description: 'Đầu trận bắn mũi tên kết đôi 2 người chơi. Nếu 1 người chết, người kia chết theo.'
      }
    };
    return details[role] || {
      name: role,
      team: 'Không rõ',
      icon: '❓',
      description: 'Vai trò bí ẩn trong ngôi làng Agrou.'
    };
  }
}
