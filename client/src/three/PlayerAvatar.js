/**
 * PlayerAvatar.js - 3D Low-poly stylized Agrou character avatar with customizable cloak colors,
 * seated posture, idle breathing, speaking indicator soundwave rings, weathered stone tombstone
 * for dead status with ghostly spirit wisp, billboard nameplates, and highlight aura rings.
 */

import * as THREE_MODULE from 'three';
import { PLAYER_COLORS, ROLE_ICONS } from './constants.js';

const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : THREE_MODULE;

export class PlayerAvatar {
  constructor(playerData, seat, scene) {
    this.scene = scene;
    this.seat = seat;
    this.player = { ...playerData };
    this.id = playerData.id;

    this.group = new THREE.Group();
    this.group.name = `Player_${this.id}`;
    this.group.position.copy(seat.position);
    this.group.rotation.y = seat.rotationY;

    // Sub-components
    this.aliveModelGroup = new THREE.Group();
    this.tombstoneGroup = new THREE.Group();
    this.highlightRing = null;
    this.speakingRings = [];
    this.nameplateSprite = null;
    this.hitboxMesh = null;

    // Animation state
    this.isAlive = playerData.isAlive !== false;
    this.isSpeaking = !!playerData.isSpeaking;
    this.isHighlighted = false;
    this.highlightTimer = 0;
    this.highlightColor = 0xffe066;

    this.idlePhase = Math.random() * Math.PI * 2;
    this.wispPhase = Math.random() * Math.PI * 2;

    this.init();
  }

  init() {
    this.determineColor();
    this.buildAliveModel();
    this.buildTombstoneModel();
    this.buildSpeakingIndicator();
    this.buildHighlightRing();
    this.buildNameplate();
    this.buildHitbox();

    this.group.add(this.aliveModelGroup);
    this.group.add(this.tombstoneGroup);

    this.updateVisibility();
    this.scene.add(this.group);
  }

  determineColor() {
    if (this.player.color) {
      if (typeof this.player.color === 'string') {
        this.cloakColor = parseInt(this.player.color.replace('#', '0x'), 16);
      } else {
        this.cloakColor = this.player.color;
      }
    } else {
      const seatIdx = this.seat ? this.seat.index : 0;
      this.cloakColor = PLAYER_COLORS[seatIdx % PLAYER_COLORS.length];
    }
  }

  buildAliveModel() {
    this.aliveModelGroup.name = 'AliveAvatar';

    // 1. Cloak / Seated Torso
    const torsoGeo = new THREE.ConeGeometry(0.38, 0.75, 6);
    const cloakMat = new THREE.MeshStandardMaterial({
      color: this.cloakColor,
      roughness: 0.85,
      metalness: 0.1,
      flatShading: true
    });
    this.cloakMaterial = cloakMat;

    this.torsoMesh = new THREE.Mesh(torsoGeo, cloakMat);
    this.torsoMesh.position.y = 0.35;
    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.aliveModelGroup.add(this.torsoMesh);

    // 2. Seated Legs draped over log
    const legGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.42, 5);
    const legLeft = new THREE.Mesh(legGeo, cloakMat);
    legLeft.position.set(-0.16, 0.12, 0.22);
    legLeft.rotation.x = 0.4;
    legLeft.castShadow = true;
    this.aliveModelGroup.add(legLeft);

    const legRight = new THREE.Mesh(legGeo, cloakMat);
    legRight.position.set(0.16, 0.12, 0.22);
    legRight.rotation.x = 0.4;
    legRight.castShadow = true;
    this.aliveModelGroup.add(legRight);

    // 3. Low-poly Hood & Head
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.72, 0.04);

    const hoodGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const hoodMesh = new THREE.Mesh(hoodGeo, cloakMat);
    hoodMesh.scale.set(1.0, 1.15, 1.15);
    hoodMesh.castShadow = true;
    this.headGroup.add(hoodMesh);

    // Dark mysterious face shadow inside hood
    const faceGeo = new THREE.SphereGeometry(0.16, 6, 6);
    const faceMat = new THREE.MeshBasicMaterial({ color: 0x111116 });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.set(0, 0, 0.1);
    this.headGroup.add(faceMesh);

    // Stylized glowing eyes (Iconic Agrou character feature)
    const eyeGeo = new THREE.SphereGeometry(0.035, 4, 4);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.065, 0.02, 0.22);
    this.headGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.065, 0.02, 0.22);
    this.headGroup.add(rightEye);

    this.aliveModelGroup.add(this.headGroup);

    // 4. Arms / Hands resting forward on knees
    const armGeo = new THREE.CylinderGeometry(0.07, 0.08, 0.38, 5);
    const armLeft = new THREE.Mesh(armGeo, cloakMat);
    armLeft.position.set(-0.24, 0.38, 0.12);
    armLeft.rotation.set(0.5, 0, 0.25);
    armLeft.castShadow = true;
    this.aliveModelGroup.add(armLeft);

    const armRight = new THREE.Mesh(armGeo, cloakMat);
    armRight.position.set(0.24, 0.38, 0.12);
    armRight.rotation.set(0.5, 0, -0.25);
    armRight.castShadow = true;
    this.aliveModelGroup.add(armRight);

    // Low-poly mittens/hands
    const handGeo = new THREE.DodecahedronGeometry(0.065, 0);
    const handMat = new THREE.MeshStandardMaterial({
      color: 0x222228,
      roughness: 0.9,
      flatShading: true
    });

    const handLeft = new THREE.Mesh(handGeo, handMat);
    handLeft.position.set(-0.16, 0.22, 0.24);
    this.aliveModelGroup.add(handLeft);

    const handRight = new THREE.Mesh(handGeo, handMat);
    handRight.position.set(0.16, 0.22, 0.24);
    this.aliveModelGroup.add(handRight);
  }

  buildTombstoneModel() {
    this.tombstoneGroup.name = 'Tombstone';

    // Weathered stone slab
    const stoneGeo = new THREE.BoxGeometry(0.55, 0.85, 0.16);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x48494f,
      roughness: 0.95,
      metalness: 0.05,
      flatShading: true
    });

    const stoneSlab = new THREE.Mesh(stoneGeo, stoneMat);
    stoneSlab.position.y = 0.42;
    stoneSlab.castShadow = true;
    stoneSlab.receiveShadow = true;
    this.tombstoneGroup.add(stoneSlab);

    // Rounded top piece of tombstone
    const topGeo = new THREE.CylinderGeometry(0.275, 0.275, 0.16, 8);
    const topMesh = new THREE.Mesh(topGeo, stoneMat);
    topMesh.rotation.x = Math.PI / 2;
    topMesh.position.y = 0.85;
    topMesh.castShadow = true;
    this.tombstoneGroup.add(topMesh);

    // Carved cross on tombstone
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0x242528,
      roughness: 0.95,
      flatShading: true
    });
    const vertCross = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.04), crossMat);
    vertCross.position.set(0, 0.52, 0.09);
    this.tombstoneGroup.add(vertCross);

    const horizCross = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), crossMat);
    horizCross.position.set(0, 0.58, 0.09);
    this.tombstoneGroup.add(horizCross);

    // Floating ghostly spirit wisp hovering over grave
    const wispGeo = new THREE.DodecahedronGeometry(0.1, 1);
    const wispMat = new THREE.MeshBasicMaterial({
      color: 0x8a70ff,
      transparent: true,
      opacity: 0.85
    });
    this.wispMesh = new THREE.Mesh(wispGeo, wispMat);
    this.wispMesh.position.set(0, 1.25, 0);

    // Ghostly wisp glow halo
    const wispHaloGeo = new THREE.CircleGeometry(0.28, 12);
    const wispHaloMat = new THREE.MeshBasicMaterial({
      color: 0x5a3eff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.wispHalo = new THREE.Mesh(wispHaloGeo, wispHaloMat);
    this.wispHalo.position.set(0, 1.25, 0);

    this.tombstoneGroup.add(this.wispMesh);
    this.tombstoneGroup.add(this.wispHalo);
  }

  buildSpeakingIndicator() {
    this.speakingGroup = new THREE.Group();
    this.speakingGroup.name = 'SpeakingIndicator';
    this.speakingGroup.position.set(0, 1.15, 0);

    // 2 Concentric animated soundwave rings
    for (let r = 0; r < 2; r++) {
      const ringGeo = new THREE.RingGeometry(0.25, 0.32, 16);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38ef7d,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      this.speakingGroup.add(ring);
      this.speakingRings.push({
        mesh: ring,
        baseScale: 1.0,
        offset: r * 0.5
      });
    }

    this.aliveModelGroup.add(this.speakingGroup);
  }

  buildHighlightRing() {
    // Magic rune ground ring
    const ringGeo = new THREE.RingGeometry(0.65, 0.85, 24);
    this.highlightMat = new THREE.MeshBasicMaterial({
      color: this.highlightColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    this.highlightRing = new THREE.Mesh(ringGeo, this.highlightMat);
    this.highlightRing.rotation.x = -Math.PI / 2;
    this.highlightRing.position.y = 0.02;
    this.group.add(this.highlightRing);
  }

  buildNameplate() {
    if (typeof document === 'undefined') return;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 80;
    this.nameplateCanvas = canvas;
    this.nameplateCtx = canvas.getContext('2d');
    if (!this.nameplateCtx) return;

    this.nameplateTexture = new THREE.CanvasTexture(canvas);
    this.nameplateTexture.minFilter = THREE.LinearFilter;
    this.nameplateTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.nameplateTexture.wrapT = THREE.ClampToEdgeWrapping;

    const spriteMat = new THREE.SpriteMaterial({
      map: this.nameplateTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });

    this.nameplateSprite = new THREE.Sprite(spriteMat);
    this.nameplateSprite.scale.set(1.4, 0.45, 1.0);
    this.nameplateSprite.position.set(0, 1.35, 0);
    this.group.add(this.nameplateSprite);

    this.renderNameplate();
  }

  renderNameplate() {
    if (!this.nameplateCtx || !this.nameplateCanvas) return;
    const ctx = this.nameplateCtx;
    const canvas = this.nameplateCanvas;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const name = this.player.name || `Player ${this.seat ? this.seat.index + 1 : ''}`;
    const isAlive = this.isAlive;
    const isHost = !!this.player.isHost;
    const role = this.player.role;

    // Background pill rounded rect
    const r = 16;
    const x = 12, y = 14, w = canvas.width - 24, h = 52;
    ctx.save();
    ctx.fillStyle = isAlive ? 'rgba(15, 18, 28, 0.78)' : 'rgba(35, 15, 18, 0.85)';
    ctx.strokeStyle = isAlive
      ? (this.isSpeaking ? 'rgba(56, 239, 125, 0.95)' : 'rgba(255, 255, 255, 0.22)')
      : 'rgba(220, 50, 50, 0.5)';
    ctx.lineWidth = this.isSpeaking ? 3.5 : 2;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.stroke();

    // Name text
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = isAlive ? '#f8fafc' : '#a0aec0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let label = name;
    if (isHost) label = `👑 ${label}`;
    if (!isAlive) label = `✝ ${label} [DEAD]`;
    if (role && role !== 'UNKNOWN') {
      const icon = ROLE_ICONS[role] || '';
      label = `${icon} ${label}`;
    }

    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1);
    ctx.restore();

    this.nameplateTexture.needsUpdate = true;
  }

  buildHitbox() {
    // Invisible cylinder for raycast clicks
    const geo = new THREE.CylinderGeometry(0.55, 0.55, 1.6, 8);
    const mat = new THREE.MeshBasicMaterial({ visible: false });
    this.hitboxMesh = new THREE.Mesh(geo, mat);
    this.hitboxMesh.position.y = 0.8;
    this.hitboxMesh.userData = { playerId: this.id };
    this.group.add(this.hitboxMesh);
  }

  updateVisibility() {
    this.aliveModelGroup.visible = this.isAlive;
    this.tombstoneGroup.visible = !this.isAlive;

    // Adjust nameplate height based on status
    if (this.nameplateSprite) {
      this.nameplateSprite.position.y = this.isAlive ? 1.38 : 1.15;
    }
  }

  setAlive(isAlive) {
    if (this.isAlive !== isAlive) {
      this.isAlive = isAlive;
      this.updateVisibility();
      this.renderNameplate();
    }
  }

  setSpeaking(isSpeaking) {
    if (this.isSpeaking !== isSpeaking) {
      this.isSpeaking = isSpeaking;
      this.renderNameplate();
    }
  }

  setRole(role) {
    if (this.player.role !== role) {
      this.player.role = role;
      this.renderNameplate();
    }
  }

  highlight(color = 0xffe066, durationSec = 3.0) {
    this.isHighlighted = true;
    this.highlightTimer = durationSec;
    this.highlightColor = color;
    if (this.highlightMat) {
      this.highlightMat.color.set(color);
      this.highlightMat.opacity = 0.85;
    }
  }

  updateData(playerData) {
    Object.assign(this.player, playerData);
    if (playerData.color) {
      this.determineColor();
      if (this.cloakMaterial) {
        this.cloakMaterial.color.set(this.cloakColor);
      }
    }
    if (playerData.isAlive !== undefined) {
      this.setAlive(playerData.isAlive);
    }
    if (playerData.isSpeaking !== undefined) {
      this.setSpeaking(playerData.isSpeaking);
    }
    if (playerData.role !== undefined) {
      this.setRole(playerData.role);
    }
    this.renderNameplate();
  }

  update(delta, elapsed, camera) {
    // 1. Alive Idle Breathing Animation
    if (this.isAlive) {
      const breath = Math.sin(elapsed * 2.2 + this.idlePhase) * 0.025;
      this.torsoMesh.scale.set(1.0 + breath * 0.5, 1.0 + breath, 1.0 + breath * 0.5);

      // Subtle head bobbing
      this.headGroup.position.y = 0.72 + breath * 0.7;

      // Speaking gestures
      if (this.isSpeaking) {
        const nod = Math.sin(elapsed * 10.0) * 0.08;
        this.headGroup.rotation.x = nod;

        // Animate soundwave rings
        for (let i = 0; i < this.speakingRings.length; i++) {
          const item = this.speakingRings[i];
          const ringProgress = ((elapsed * 1.8 + item.offset) % 1.0);
          const currentScale = 0.6 + ringProgress * 1.4;
          item.mesh.scale.set(currentScale, currentScale, 1.0);
          item.mesh.material.opacity = Math.max(0, (1.0 - ringProgress) * 0.85);
        }
      } else {
        this.headGroup.rotation.x = 0;
        for (let j = 0; j < this.speakingRings.length; j++) {
          this.speakingRings[j].mesh.material.opacity = 0;
        }
      }
    } else {
      // 2. Dead Tombstone Ghost Wisp Float
      const wispFloat = Math.sin(elapsed * 2.5 + this.wispPhase) * 0.08;
      this.wispMesh.position.y = 1.25 + wispFloat;
      this.wispHalo.position.y = 1.25 + wispFloat;
      this.wispMesh.rotation.y = elapsed * 1.5;

      if (camera) {
        this.wispHalo.lookAt(camera.position);
      }
    }

    // 3. Highlight Ring Fade
    if (this.isHighlighted) {
      this.highlightTimer -= delta;
      this.highlightRing.rotation.z += delta * 1.2;
      if (this.highlightTimer <= 0) {
        this.isHighlighted = false;
        this.highlightMat.opacity = 0;
      } else if (this.highlightTimer < 0.6) {
        this.highlightMat.opacity = (this.highlightTimer / 0.6) * 0.85;
      }
    }
  }

  destroy() {
    this.scene.remove(this.group);
  }
}
