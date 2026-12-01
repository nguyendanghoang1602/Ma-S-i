/**
 * ThreeScene.js - Main controller class for the 3D Agrou-inspired campfire experience.
 * Manages Three.js rendering, environment, animated campfire, low-poly player avatars,
 * day/night lighting transitions, voting trajectories, camera controls, and raycasting.
 */

import * as THREE_MODULE from 'three';
import { Campfire } from './Campfire.js';
import { Environment } from './Environment.js';
import { PlayerAvatar } from './PlayerAvatar.js';
import { VoteEffects } from './VoteEffects.js';
import { CameraController } from './CameraController.js';

const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : THREE_MODULE;

export class ThreeScene {
  /**
   * @param {HTMLElement|string} container - DOM element or CSS selector
   * @param {Object} [options]
   */
  constructor(container, options = {}) {
    this.options = {
      antialias: true,
      shadows: true,
      timeOfDay: 'night',
      autoResize: true,
      ...options
    };

    this.container = (typeof container === 'string' && typeof document !== 'undefined')
      ? document.querySelector(container)
      : container;

    this.scene = null;
    this.camera = null;
    this.selfCamera = null;
    this.selfPipContainer = null;
    this.renderer = null;
    this.controls = null;

    this.environment = null;
    this.campfire = null;
    this.voteEffects = null;
    this.avatars = new Map(); // playerId -> PlayerAvatar
    this.localPlayerId = null;
    this.localRole = null;
    this.wolfPackIds = new Set();
    this.currentPhase = 'LOBBY';
    this.lastSeatLayoutCount = 0;
    this.lastVotesSignature = new Map(); // voterId -> targetId

    this.playerClickCallbacks = [];
    this.clock = new THREE.Clock();
    this.animationFrameId = null;
    this.isDestroyed = false;

    // Raycasting for player interaction
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    if (this.container) {
      this.init(this.container);
    }
  }

  /**
   * Initialize Three.js scene, camera, renderer, systems, and event listeners.
   */
  init(container = this.container) {
    if (!container) {
      throw new Error('ThreeScene: container element is required');
    }
    this.container = container;

    const width = container.clientWidth || window.innerWidth || 800;
    const height = container.clientHeight || window.innerHeight || 600;

    // 1. Scene
    this.scene = new THREE.Scene();

    // 2. Camera + Top-Left Self-View PiP Camera
    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.2, 300);
    this.camera.position.set(0, 7.5, 13.5);
    this.selfCamera = new THREE.PerspectiveCamera(42, 1.25, 0.1, 100);

    // 3. WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.options.antialias,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    if (this.options.shadows) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    // Color management and cinematic tone mapping
    if (this.renderer.outputColorSpace !== undefined) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if (this.renderer.outputEncoding !== undefined) {
      this.renderer.outputEncoding = 3001; // sRGBEncoding
    }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    // Clear container and append canvas
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    // 4. Sub-systems
    this.environment = new Environment(this.scene);
    // Soft sky-ground fill light so 3D faces & folds look smooth and sculpted
    this.hemiLight = new THREE.HemisphereLight(0x88aaff, 0x3b2616, 0.35);
    this.scene.add(this.hemiLight);

    this.campfire = new Campfire(this.scene);
    this.voteEffects = new VoteEffects(this.scene);
    this.controls = new CameraController(this.camera, this.renderer.domElement);

    // 5. Initial Time of Day
    if (this.options.timeOfDay) {
      this.setTimeOfDay(this.options.timeOfDay, 0.1);
    }

    // 6. Event Listeners
    this.bindEvents();

    // 7. Start Render Loop
    this.clock.start();
    this.animate();

    return this;
  }

  bindEvents() {
    this.onWindowResize = this.onResize.bind(this);
    if (this.options.autoResize) {
      window.addEventListener('resize', this.onWindowResize);
    }

    this.onCanvasClick = this.handleCanvasClick.bind(this);
    this.renderer.domElement.addEventListener('click', this.onCanvasClick);
  }

  handleCanvasClick(event) {
    if (this.isDestroyed || !this.container) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Collect all avatar hitboxes
    const hitboxes = [];
    for (const avatar of this.avatars.values()) {
      if (avatar.hitboxMesh) {
        hitboxes.push(avatar.hitboxMesh);
      }
    }

    const intersects = this.raycaster.intersectObjects(hitboxes, false);
    if (intersects.length > 0) {
      const clickedHitbox = intersects[0].object;
      const playerId = clickedHitbox.userData ? clickedHitbox.userData.playerId : null;
      if (playerId) {
        const avatar = this.avatars.get(playerId);
        const playerData = avatar ? avatar.player : { id: playerId };
        this.triggerPlayerClick(playerId, playerData);
      }
    }
  }

  triggerPlayerClick(playerId, playerData) {
    for (const cb of this.playerClickCallbacks) {
      try {
        cb(playerId, playerData);
      } catch (err) {
        console.error('ThreeScene onPlayerClick callback error:', err);
      }
    }
  }

  /**
   * Register click listener for player avatars in the 3D scene.
   * @param {Function} callback (playerId, playerData) => void
   */
  onPlayerClick(callback) {
    if (typeof callback === 'function') {
      this.playerClickCallbacks.push(callback);
    }
  }

  /**
   * Set the local player ID so the camera is fixed at their personal seat POV
   * and their own avatar mesh does not obstruct the camera.
   * @param {string} playerId
   * @param {string} [role]
   */
  setLocalPlayer(playerId, role = null) {
    if (role) this.localRole = role;
    const prevId = this.localPlayerId;
    this.localPlayerId = playerId || null;

    if (prevId && prevId !== this.localPlayerId && this.avatars.has(prevId)) {
      this.avatars.get(prevId).setIsLocalPlayer(false);
    }

    if (this.localPlayerId && this.avatars.has(this.localPlayerId)) {
      const localAvatar = this.avatars.get(this.localPlayerId);
      localAvatar.setIsLocalPlayer(true);
      if (this.controls && localAvatar.seat) {
        const isNewSeat = prevId !== this.localPlayerId || this.controls.mode !== 'seat';
        this.controls.setSeatAnchor(
          localAvatar.seat.position,
          new THREE.Vector3(0, 0.92, 0),
          isNewSeat
        );
      }
    } else if (!this.localPlayerId && this.controls) {
      this.controls.setLobbyView();
    }
  }

  /**
   * Mark fellow Werewolf teammates in red ONLY when the local player is a Werewolf.
   * @param {Array<string>|Set<string>} wolfIds
   */
  setWolfPackMembers(wolfIds) {
    this.wolfPackIds = new Set(wolfIds || []);
    this._syncAvatarPhaseStates();
  }

  /**
   * Register the DOM element whose screen rect hosts the top-left Self-View 3D PiP.
   * @param {HTMLElement} element
   */
  setSelfPipElement(element) {
    this.selfPipContainer = element;
  }

  /**
   * Update live vote count badges above players' heads.
   * @param {Object} voteCounts - Map of targetId -> weighted vote count
   */
  updateVoteCounts(voteCounts) {
    const counts = voteCounts || {};
    for (const [id, avatar] of this.avatars.entries()) {
      const nextCount = counts[id] || 0;
      if (avatar.player.votesReceived !== nextCount) {
        avatar.updateData({ votesReceived: nextCount });
      }
    }
  }

  /**
   * Syncs the scene player avatars with an updated players array from server state.
   * Dynamically arranges seats into a balanced 360-degree circle for any player count!
   * @param {Array<Object>} players - List of player objects
   */
  updatePlayers(players) {
    if (!Array.isArray(players)) return;

    const currentIds = new Set(players.map(p => p.id));

    // 1. Remove disconnected / missing players
    for (const [id, avatar] of this.avatars.entries()) {
      if (!currentIds.has(id)) {
        this.environment.releaseSeat(id);
        avatar.destroy();
        this.avatars.delete(id);
      }
    }

    // 2. Dynamically redistribute seats evenly around 360 degrees if player count changed
    const targetSeatCount = Math.max(4, players.length);
    if (this.environment && this.lastSeatLayoutCount !== targetSeatCount && players.length > 0) {
      this.environment.layoutSeats(targetSeatCount);
      this.lastSeatLayoutCount = targetSeatCount;
    }

    // 3. Add new players or update existing & re-seat cleanly in balanced order
    players.forEach((p, idx) => {
      const seat = this.environment.seats[idx % this.environment.seats.length];
      if (seat) seat.playerId = p.id;

      let avatar = this.avatars.get(p.id);
      if (!avatar) {
        avatar = new PlayerAvatar(p, seat, this.scene);
        this.avatars.set(p.id, avatar);
      } else {
        if (seat) avatar.setSeat(seat);
        avatar.updateData(p);
      }
    });

    // Re-apply local player seat anchor & Agrou phase poses
    if (this.localPlayerId) {
      this.setLocalPlayer(this.localPlayerId, this.localRole);
    }
    this._syncAvatarPhaseStates();
  }

  /**
   * Smoothly transitions the sky, lighting, and fog between presets.
   * @param {string|number} time - 'night' | 'day' | 'dawn' | 'dusk' or 0..1
   * @param {number} [durationMs=2000] - Transition duration in milliseconds
   */
  setTimeOfDay(time, durationMs = 2000) {
    if (!this.environment) return;
    const durationSec = durationMs / 1000;
    this.environment.setTimeOfDay(time, durationSec);

    // Sync campfire light intensity
    const fireMult = this.environment.getFireIntensityMultiplier();
    if (this.campfire) {
      this.campfire.setIntensityMultiplier(fireMult);
    }
  }

  /**
   * Highlights a player with a glowing magical rune circle on their seat.
   * @param {string} playerId
   * @param {number|string} [color=0xffe066]
   * @param {number} [durationMs=3000]
   */
  highlightPlayer(playerId, color = 0xffe066, durationMs = 3000) {
    const avatar = this.avatars.get(playerId);
    if (avatar) {
      let c = color;
      if (typeof color === 'string') {
        c = parseInt(color.replace('#', '0x'), 16);
      }
      avatar.highlight(c, durationMs / 1000);
    }
  }

  /**
   * Applies the vote map from server state { [voterId]: targetId }.
   * Makes voters physically point at their target (Agrou style) and spawns vote arrows.
   * @param {Object} votesMap - Map of voterId to targetId
   */
  applyVotes(votesMap) {
    if (!votesMap || typeof votesMap !== 'object') return;

    // Clear pointing on avatars that no longer have a vote
    for (const [voterId, avatar] of this.avatars.entries()) {
      if (!votesMap[voterId]) {
        avatar.clearPointing();
        this.lastVotesSignature.delete(voterId);
      }
    }

    for (const [voterId, targetId] of Object.entries(votesMap)) {
      const voterAvatar = this.avatars.get(voterId);
      const targetAvatar = this.avatars.get(targetId);

      if (voterAvatar && targetAvatar) {
        voterAvatar.pointAt(targetAvatar.group.position);

        // Only trigger projectile arrow animation if vote is new or changed
        if (this.lastVotesSignature.get(voterId) !== targetId) {
          this.lastVotesSignature.set(voterId, targetId);
          this.playVoteAnimation(voterId, targetId);
        }
      }
    }
  }

  /**
   * Helper that maps game phase to lighting time-of-day, sleep poses, and wolf reveals.
   * @param {string} phase - PHASES enum string
   * @param {string} [localRole] - Local player's role
   */
  onPhaseChange(phase, localRole = this.localRole) {
    this.currentPhase = phase;
    if (localRole) this.localRole = localRole;

    const nightPhases = ['NIGHT_START', 'CUPID', 'GUARD', 'SEER', 'WEREWOLF', 'WITCH'];
    if (nightPhases.includes(phase)) {
      this.setTimeOfDay('night', 2500);
      this.clearVotes();
    } else if (phase === 'DAY_ANNOUNCEMENT') {
      this.setTimeOfDay('dawn', 3000);
      this.clearVotes();
    } else if (phase === 'MAYOR_ELECTION') {
      this.setTimeOfDay('dawn', 1800);
      this.clearVotes();
    } else if (phase === 'DISCUSSION') {
      this.setTimeOfDay('day', 2000);
      this.clearVotes();
    } else if (phase === 'VOTING') {
      this.setTimeOfDay('day', 1500);
    } else if (phase === 'EXECUTION') {
      this.setTimeOfDay('dusk', 2000);
    } else if (phase === 'GAME_OVER') {
      this.setTimeOfDay('dusk', 2500);
      this.clearVotes();
    }

    this._syncAvatarPhaseStates();
  }

  _syncAvatarPhaseStates() {
    const nightPhases = ['NIGHT_START', 'CUPID', 'GUARD', 'SEER', 'WEREWOLF', 'WITCH'];
    const isNight = nightPhases.includes(this.currentPhase);
    const isWolfLocal = this.localRole === 'WEREWOLF';
    const showWolfEyes = (this.currentPhase === 'WEREWOLF' && isWolfLocal) ||
      this.currentPhase === 'GAME_OVER';

    for (const [id, avatar] of this.avatars.entries()) {
      const isPackAlly = isWolfLocal && this.wolfPackIds.has(id);
      avatar.setWolfAlly(isPackAlly);

      const isWolf = (avatar.player && avatar.player.role === 'WEREWOLF') || isPackAlly;

      // Sequential Agrou waking: only the active role wakes during its own night turn
      let shouldSleep = isNight && avatar.isAlive;
      if (isNight && avatar.isAlive) {
        if (this.currentPhase === 'WEREWOLF' && isWolf && isWolfLocal) {
          shouldSleep = false;
        } else if (id === this.localPlayerId && (
          (this.currentPhase === 'CUPID' && this.localRole === 'CUPID') ||
          (this.currentPhase === 'GUARD' && this.localRole === 'GUARD') ||
          (this.currentPhase === 'SEER' && this.localRole === 'SEER') ||
          (this.currentPhase === 'WITCH' && this.localRole === 'WITCH')
        )) {
          shouldSleep = false;
        }
      }

      avatar.setSleeping(shouldSleep);
      avatar.setWolfMode(showWolfEyes && isWolf && avatar.isAlive);
    }
  }

  /**
   * Plays a dramatic ballistic 3D voting arrow flight from voter to target.
   * @param {string} voterId
   * @param {string} targetId
   * @param {number|string} [arrowColor=0xff3b30]
   */
  playVoteAnimation(voterId, targetId, arrowColor = 0xff3b30) {
    const voterAvatar = this.avatars.get(voterId);
    const targetAvatar = this.avatars.get(targetId);

    if (voterAvatar && targetAvatar && this.voteEffects) {
      let col = arrowColor;
      if (typeof arrowColor === 'string') {
        col = parseInt(arrowColor.replace('#', '0x'), 16);
      }
      this.voteEffects.playVoteAnimation(
        voterAvatar.group.position,
        targetAvatar.group.position,
        voterId,
        targetId,
        col
      );
    }
  }

  /**
   * Clears all in-flight and hovering vote arrows and impact ripples.
   */
  clearVotes() {
    if (this.voteEffects) {
      this.voteEffects.clearVotes();
    }
    this.lastVotesSignature.clear();
    for (const avatar of this.avatars.values()) {
      avatar.clearPointing();
      if (avatar.player.votesReceived) {
        avatar.updateData({ votesReceived: 0 });
      }
    }
  }

  /**
   * Sets whether a player has an active speaking indicator (soundwave aura).
   * @param {string} playerId
   * @param {boolean} isSpeaking
   */
  setSpeaking(playerId, isSpeaking) {
    const avatar = this.avatars.get(playerId);
    if (avatar) {
      avatar.setSpeaking(isSpeaking);
    }
  }

  /**
   * Smoothly glides the camera into a cinematic focus on a specific player.
   * @param {string} playerId
   * @param {number} [durationMs=1400]
   */
  focusCameraOn(playerId, durationMs = 1400) {
    const avatar = this.avatars.get(playerId);
    if (avatar && this.controls) {
      this.controls.focusOn(avatar.group.position, null, durationMs / 1000);
    }
  }

  /**
   * Smoothly glides the camera back to the atmospheric campfire overview.
   * @param {number} [durationMs=1600]
   */
  resetCamera(durationMs = 1600) {
    if (this.controls) {
      this.controls.resetOverview(durationMs / 1000);
    }
  }

  /**
   * Handles container resize.
   */
  onResize() {
    if (!this.container || !this.renderer || !this.camera) return;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }

  /**
   * Main animation and render loop.
   */
  animate() {
    if (this.isDestroyed) return;

    this.animationFrameId = requestAnimationFrame(this.animate.bind(this));

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    // 1. Update Camera controls
    if (this.controls) {
      this.controls.update(delta);
    }

    // 2. Update Environment & dynamic day/night transitions
    if (this.environment) {
      this.environment.update(delta, elapsed);
    }

    // 3. Update Campfire flames, flicker, sparks, smoke
    if (this.campfire) {
      const fireMult = this.environment ? this.environment.getFireIntensityMultiplier() : 1.0;
      this.campfire.update(delta, elapsed, fireMult);
    }

    // 4. Update Player Avatars
    for (const avatar of this.avatars.values()) {
      avatar.update(delta, elapsed, this.camera);
    }

    // 5. Update 3D Voting Arrows and impact particles
    if (this.voteEffects) {
      this.voteEffects.update(delta, elapsed);
    }

    // 6. Render Main Scene Pass (Full Viewport)
    const width = this.container ? (this.container.clientWidth || window.innerWidth) : 800;
    const height = this.container ? (this.container.clientHeight || window.innerHeight) : 600;
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.setScissor(0, 0, width, height);
    this.renderer.setScissorTest(false);
    this.renderer.render(this.scene, this.camera);

    // 7. Render Top-Left Self-View PiP Pass (Own character portrait!)
    this._renderSelfPipPass(width, height);
  }

  _renderSelfPipPass(canvasWidth, canvasHeight) {
    if (!this.selfPipContainer || !this.localPlayerId || !this.selfCamera) return;
    const localAvatar = this.avatars.get(this.localPlayerId);
    if (!localAvatar || !localAvatar.seat) return;

    const rect = this.selfPipContainer.getBoundingClientRect();
    if (rect.width <= 10 || rect.height <= 10) return;

    const canvasRect = this.renderer.domElement.getBoundingClientRect();
    const x = Math.round(rect.left - canvasRect.left);
    const y = Math.round(canvasRect.bottom - rect.bottom);
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w <= 0 || h <= 0) return;

    // Position selfCamera in front of local player's seat looking warmly at their character
    const seatPos = localAvatar.seat.position;
    const toFire = new THREE.Vector3(-seatPos.x, 0, -seatPos.z).normalize();
    const side = new THREE.Vector3(-toFire.z, 0, toFire.x);

    this.selfCamera.aspect = w / h;
    this.selfCamera.updateProjectionMatrix();
    this.selfCamera.position.set(
      seatPos.x + toFire.x * 1.95 + side.x * 0.35,
      seatPos.y + 0.92,
      seatPos.z + toFire.z * 1.95 + side.z * 0.35
    );
    this.selfCamera.lookAt(seatPos.x, seatPos.y + 0.56, seatPos.z);

    // Reveal local avatar strictly for this PiP render pass
    localAvatar.setPiPVisible(true);

    this.renderer.setScissorTest(true);
    this.renderer.setViewport(x, y, w, h);
    this.renderer.setScissor(x, y, w, h);
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.selfCamera);

    // Restore hidden main-pass state
    localAvatar.setPiPVisible(false);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, canvasWidth, canvasHeight);
  }

  /**
   * Clean up all geometries, textures, listeners, and cancel animation loop.
   */
  destroy() {
    this.isDestroyed = true;

    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.options.autoResize) {
      window.removeEventListener('resize', this.onWindowResize);
    }

    if (this.renderer && this.renderer.domElement) {
      this.renderer.domElement.removeEventListener('click', this.onCanvasClick);
    }

    if (this.controls) {
      this.controls.destroy();
      this.controls = null;
    }

    for (const avatar of this.avatars.values()) {
      avatar.destroy();
    }
    this.avatars.clear();

    if (this.campfire) {
      this.campfire.destroy();
      this.campfire = null;
    }

    if (this.environment) {
      this.environment.destroy();
      this.environment = null;
    }

    if (this.voteEffects) {
      this.voteEffects.destroy();
      this.voteEffects = null;
    }

    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
  }
}
