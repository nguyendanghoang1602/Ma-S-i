/**
 * PlayerAvatar.js - Smooth, polished Agrou-style 3D Character Avatar.
 * Features smooth rounded geometry (no jagged flat low-poly spikes), varied hats/hoods,
 * articulated arms/head, natural blinking, sleep/wake poses, Werewolf red-eye mode,
 * talking gestures, Agrou arm-pointing accusations, floating vote-count badges above head,
 * and dynamic seat re-centering.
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
    this.upperBodyGroup = new THREE.Group();
    this.headGroup = new THREE.Group();
    this.leftArmPivot = new THREE.Group();
    this.rightArmPivot = new THREE.Group();
    this.wolfEarsGroup = null;

    this.highlightRing = null;
    this.speakingRings = [];
    this.nameplateSprite = null;
    this.hitboxMesh = null;

    // State flags
    this.isAlive = playerData.isAlive !== false;
    this.isSpeaking = !!playerData.isSpeaking;
    this.isSleeping = false;
    this.isWolfMode = false;
    this.isLocalPlayer = false;
    this.isHighlighted = false;
    this.highlightTimer = 0;
    this.highlightColor = 0xffe066;

    // Pointing / Accusation state
    this.isPointing = false;
    this.pointTargetWorld = null;
    this.targetBodyYaw = 0;
    this.currentBodyYaw = 0;
    this.pointMix = 0;
    this.sleepMix = 0;

    // Blinking & organic idle state
    this.idlePhase = Math.random() * Math.PI * 2;
    this.wispPhase = Math.random() * Math.PI * 2;
    this.nextBlinkTime = 1.5 + Math.random() * 3.5;
    this.blinkProgress = 0;
    this.isBlinking = false;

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

  /**
   * Update seat transform when seats are dynamically redistributed in a balanced circle.
   */
  setSeat(seat) {
    if (!seat) return;
    this.seat = seat;
    this.group.position.copy(seat.position);
    this.group.rotation.y = seat.rotationY;
  }

  buildAliveModel() {
    this.aliveModelGroup.name = 'AliveAvatar';

    const cloakMat = new THREE.MeshStandardMaterial({
      color: this.cloakColor,
      roughness: 0.68,
      metalness: 0.04,
      flatShading: false
    });
    this.cloakMaterial = cloakMat;

    const accentColor = new THREE.Color(this.cloakColor).multiplyScalar(0.62);
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.72,
      metalness: 0.04,
      flatShading: false
    });

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xeac0a6,
      roughness: 0.65,
      metalness: 0.02,
      flatShading: false
    });

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x422a1b,
      roughness: 0.78,
      flatShading: false
    });

    // 1. Seated Hips & Smooth Legs draped over wooden log
    const hipsGeo = new THREE.SphereGeometry(0.25, 16, 12);
    hipsGeo.scale(1.0, 0.55, 0.95);
    const hips = new THREE.Mesh(hipsGeo, accentMat);
    hips.position.set(0, 0.08, 0.02);
    hips.castShadow = true;
    this.aliveModelGroup.add(hips);

    const thighGeo = new THREE.CylinderGeometry(0.092, 0.082, 0.36, 12);
    const kneeGeo = new THREE.SphereGeometry(0.084, 12, 10);
    const shinGeo = new THREE.CylinderGeometry(0.078, 0.068, 0.38, 12);
    const bootGeo = new THREE.SphereGeometry(0.095, 12, 10);
    bootGeo.scale(0.85, 0.65, 1.35);

    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.14, 0.08, 0.12);

      const thigh = new THREE.Mesh(thighGeo, accentMat);
      thigh.rotation.x = Math.PI / 2.2;
      thigh.position.set(0, 0.03, 0.14);
      thigh.castShadow = true;
      leg.add(thigh);

      const knee = new THREE.Mesh(kneeGeo, accentMat);
      knee.position.set(0, 0.02, 0.29);
      leg.add(knee);

      const shin = new THREE.Mesh(shinGeo, leatherMat);
      shin.position.set(0, -0.17, 0.29);
      shin.castShadow = true;
      leg.add(shin);

      const boot = new THREE.Mesh(bootGeo, leatherMat);
      boot.position.set(0, -0.35, 0.34);
      boot.castShadow = true;
      leg.add(boot);

      this.aliveModelGroup.add(leg);
    });

    // 2. Articulated Smooth Upper Body Pivot
    this.upperBodyGroup.position.set(0, 0.18, 0);
    this.aliveModelGroup.add(this.upperBodyGroup);

    const torsoGeo = new THREE.CylinderGeometry(0.2, 0.27, 0.54, 16);
    this.torsoMesh = new THREE.Mesh(torsoGeo, cloakMat);
    this.torsoMesh.position.y = 0.27;
    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.upperBodyGroup.add(this.torsoMesh);

    // Smooth Shoulder Dome
    const shoulderGeo = new THREE.SphereGeometry(0.22, 16, 12);
    shoulderGeo.scale(1.15, 0.55, 0.9);
    const shoulders = new THREE.Mesh(shoulderGeo, cloakMat);
    shoulders.position.y = 0.52;
    this.upperBodyGroup.add(shoulders);

    // Leather belt
    const beltGeo = new THREE.CylinderGeometry(0.255, 0.265, 0.065, 16);
    const belt = new THREE.Mesh(beltGeo, leatherMat);
    belt.position.y = 0.09;
    this.upperBodyGroup.add(belt);

    // Cozy Sculpted Scarf / Mantle Collar
    const scarfGeo = new THREE.TorusGeometry(0.21, 0.068, 12, 20);
    const scarf = new THREE.Mesh(scarfGeo, accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.54;
    scarf.castShadow = true;
    this.upperBodyGroup.add(scarf);

    // 3. Articulated Smooth Head & Expressive Face
    this.headGroup.position.set(0, 0.62, 0.03);
    this.upperBodyGroup.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(0.205, 20, 18);
    headGeo.scale(0.95, 1.04, 0.96);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.position.y = 0.14;
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Smooth Varied Headgear per seat index
    const seatIdx = this.seat ? this.seat.index : 0;
    const hatStyle = seatIdx % 4;
    if (hatStyle === 0 || hatStyle === 3) {
      // Smooth Draped Agrou Hood
      const hoodGeo = new THREE.SphereGeometry(0.235, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.72);
      const hood = new THREE.Mesh(hoodGeo, cloakMat);
      hood.rotation.x = -0.35;
      hood.position.set(0, 0.16, -0.04);
      hood.castShadow = true;
      this.headGroup.add(hood);

      const hoodTail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 14), cloakMat);
      hoodTail.rotation.x = -1.05;
      hoodTail.position.set(0, 0.2, -0.2);
      this.headGroup.add(hoodTail);
    } else if (hatStyle === 1) {
      // Smooth Traveler Hat with Brim
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.035, 20), accentMat);
      brim.position.set(0, 0.28, 0);
      brim.castShadow = true;
      this.headGroup.add(brim);

      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.35, 16), cloakMat);
      crown.position.set(0, 0.45, -0.02);
      crown.rotation.x = -0.12;
      crown.castShadow = true;
      this.headGroup.add(crown);
    } else {
      // Smooth Villager Cap + Pom-Pom
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), accentMat);
      cap.position.set(0, 0.19, -0.01);
      cap.castShadow = true;
      this.headGroup.add(cap);

      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), cloakMat);
      pom.position.set(0, 0.42, -0.03);
      this.headGroup.add(pom);
    }

    // Expressive Smooth Eyes + Pupils + Brows
    const eyeGeo = new THREE.SphereGeometry(0.033, 12, 10);
    this.eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilGeo = new THREE.SphereGeometry(0.019, 10, 8);
    this.pupilMaterial = new THREE.MeshBasicMaterial({ color: 0x161922 });

    this.leftEyeGroup = new THREE.Group();
    this.leftEyeGroup.position.set(-0.068, 0.15, 0.18);
    const lWhite = new THREE.Mesh(eyeGeo, this.eyeMaterial);
    const lPupil = new THREE.Mesh(pupilGeo, this.pupilMaterial);
    lPupil.position.z = 0.021;
    this.leftEyeGroup.add(lWhite, lPupil);
    this.headGroup.add(this.leftEyeGroup);

    this.rightEyeGroup = new THREE.Group();
    this.rightEyeGroup.position.set(0.068, 0.15, 0.18);
    const rWhite = new THREE.Mesh(eyeGeo, this.eyeMaterial);
    const rPupil = new THREE.Mesh(pupilGeo, this.pupilMaterial);
    rPupil.position.z = 0.021;
    this.rightEyeGroup.add(rWhite, rPupil);
    this.headGroup.add(this.rightEyeGroup);

    // Subtle soft rounded Nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), skinMat);
    nose.position.set(0, 0.11, 0.2);
    this.headGroup.add(nose);

    // Hidden Werewolf Ears (shown only in Wolf mode)
    this.wolfEarsGroup = new THREE.Group();
    const earGeo = new THREE.ConeGeometry(0.065, 0.22, 12);
    const earMat = new THREE.MeshStandardMaterial({
      color: 0x4a1e25,
      emissive: 0x6b0b12,
      emissiveIntensity: 0.45,
      flatShading: false
    });
    const earL = new THREE.Mesh(earGeo, earMat);
    earL.position.set(-0.14, 0.36, -0.02);
    earL.rotation.z = 0.28;
    const earR = new THREE.Mesh(earGeo, earMat);
    earR.position.set(0.14, 0.36, -0.02);
    earR.rotation.z = -0.28;
    this.wolfEarsGroup.add(earL, earR);
    this.wolfEarsGroup.visible = false;
    this.headGroup.add(this.wolfEarsGroup);

    // 4. Articulated Smooth Left & Right Arms
    const armGeo = new THREE.CylinderGeometry(0.058, 0.052, 0.34, 12);
    const shoulderJointGeo = new THREE.SphereGeometry(0.062, 12, 10);
    const handGeo = new THREE.SphereGeometry(0.058, 12, 10);

    // Left Arm
    this.leftArmPivot.position.set(-0.26, 0.48, 0.02);
    const jointL = new THREE.Mesh(shoulderJointGeo, cloakMat);
    const armL = new THREE.Mesh(armGeo, cloakMat);
    armL.position.set(0, -0.15, 0.05);
    armL.rotation.x = -0.45;
    armL.castShadow = true;
    const handL = new THREE.Mesh(handGeo, skinMat);
    handL.position.set(0, -0.31, 0.14);
    this.leftArmPivot.add(jointL, armL, handL);
    this.upperBodyGroup.add(this.leftArmPivot);

    // Right Arm (Agrou pointing/accusing!)
    this.rightArmPivot.position.set(0.26, 0.48, 0.02);
    const jointR = new THREE.Mesh(shoulderJointGeo, cloakMat);
    const armR = new THREE.Mesh(armGeo, cloakMat);
    armR.position.set(0, -0.15, 0.05);
    armR.rotation.x = -0.45;
    armR.castShadow = true;
    const handR = new THREE.Mesh(handGeo, skinMat);
    handR.position.set(0, -0.31, 0.14);
    this.rightArmPivot.add(jointR, armR, handR);
    this.upperBodyGroup.add(this.rightArmPivot);
  }

  buildTombstoneModel() {
    this.tombstoneGroup.name = 'Tombstone';

    const stoneGeo = new THREE.BoxGeometry(0.52, 0.78, 0.15);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x4d5057,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: false
    });

    const stoneSlab = new THREE.Mesh(stoneGeo, stoneMat);
    stoneSlab.position.y = 0.39;
    stoneSlab.castShadow = true;
    stoneSlab.receiveShadow = true;
    this.tombstoneGroup.add(stoneSlab);

    const topGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.15, 18);
    const topMesh = new THREE.Mesh(topGeo, stoneMat);
    topMesh.rotation.x = Math.PI / 2;
    topMesh.position.y = 0.78;
    topMesh.castShadow = true;
    this.tombstoneGroup.add(topMesh);

    const crossMat = new THREE.MeshStandardMaterial({
      color: 0x26282c,
      roughness: 0.9,
      flatShading: false
    });
    const vertCross = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.36, 0.04), crossMat);
    vertCross.position.set(0, 0.5, 0.085);
    this.tombstoneGroup.add(vertCross);

    const horizCross = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.04), crossMat);
    horizCross.position.set(0, 0.56, 0.085);
    this.tombstoneGroup.add(horizCross);

    const wispGeo = new THREE.SphereGeometry(0.095, 16, 14);
    const wispMat = new THREE.MeshBasicMaterial({
      color: 0x8a70ff,
      transparent: true,
      opacity: 0.88
    });
    this.wispMesh = new THREE.Mesh(wispGeo, wispMat);
    this.wispMesh.position.set(0, 1.22, 0);

    const wispHaloGeo = new THREE.CircleGeometry(0.28, 20);
    const wispHaloMat = new THREE.MeshBasicMaterial({
      color: 0x5a3eff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.wispHalo = new THREE.Mesh(wispHaloGeo, wispHaloMat);
    this.wispHalo.position.set(0, 1.22, 0);

    this.tombstoneGroup.add(this.wispMesh);
    this.tombstoneGroup.add(this.wispHalo);
  }

  buildSpeakingIndicator() {
    this.speakingGroup = new THREE.Group();
    this.speakingGroup.name = 'SpeakingIndicator';
    this.speakingGroup.position.set(0, 1.18, 0);

    for (let r = 0; r < 2; r++) {
      const ringGeo = new THREE.RingGeometry(0.25, 0.32, 24);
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
    const ringGeo = new THREE.RingGeometry(0.6, 0.8, 32);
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
    canvas.width = 280;
    canvas.height = 128;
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
    this.nameplateSprite.scale.set(1.48, 0.68, 1.0);
    this.nameplateSprite.position.set(0, 1.48, 0);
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
    const isMayor = !!this.player.isMayor;
    const isHost = !!this.player.isHost;
    const role = this.player.role;
    const votes = Number(this.player.votesReceived) || 0;

    // 1. Vote Count Badge above head (when voted!)
    if (votes > 0) {
      const vw = 148;
      const vh = 38;
      const vx = (canvas.width - vw) / 2;
      const vy = 6;
      ctx.save();
      ctx.fillStyle = 'rgba(210, 32, 48, 0.92)';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(vx, vy, vw, vh, 14);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`⚖️ ${votes} PHIẾU`, canvas.width / 2, vy + vh / 2 + 1);
      ctx.restore();
    }

    // 2. Main Nameplate Pill
    const r = 16;
    const x = 14, y = 56, w = canvas.width - 28, h = 54;
    ctx.save();
    ctx.fillStyle = isAlive ? 'rgba(15, 18, 28, 0.82)' : 'rgba(35, 15, 18, 0.88)';
    ctx.strokeStyle = this.player.isWolfAlly
      ? 'rgba(255, 71, 87, 0.95)'
      : (isAlive
        ? (this.isSpeaking
          ? 'rgba(56, 239, 125, 0.95)'
          : (isMayor ? 'rgba(255, 215, 0, 0.95)' : 'rgba(212, 175, 55, 0.35)'))
        : 'rgba(220, 50, 50, 0.5)');
    ctx.lineWidth = (this.isSpeaking || isMayor || this.player.isWolfAlly) ? 3.5 : 2;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = this.player.isWolfAlly
      ? '#ff4757'
      : (isAlive ? '#f8fafc' : '#a0aec0');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let label = name;
    if (isMayor) label = `👑 ${label}`;
    else if (isHost) label = `⭐ ${label}`;
    if (!isAlive) {
      // Dead players show ONLY name (+ death cross), never reveal role until GAME_OVER
      label = `✝ ${name}`;
      if (role && role !== 'UNKNOWN') {
        const icon = ROLE_ICONS[role] || '';
        label = `${icon} ✝ ${name}`;
      }
    } else if (this.player.isWolfAlly && (!role || role === 'UNKNOWN')) {
      label = `🐺 ${label}`;
    } else if (role && role !== 'UNKNOWN') {
      const icon = ROLE_ICONS[role] || '';
      label = `${icon} ${label}`;
    }

    ctx.fillText(label, canvas.width / 2, y + h / 2 + 1);
    ctx.restore();

    this.nameplateTexture.needsUpdate = true;
  }

  buildHitbox() {
    const geo = new THREE.CylinderGeometry(0.55, 0.55, 1.6, 12);
    const mat = new THREE.MeshBasicMaterial({ visible: false });
    this.hitboxMesh = new THREE.Mesh(geo, mat);
    this.hitboxMesh.position.y = 0.8;
    this.hitboxMesh.userData = { playerId: this.id };
    this.group.add(this.hitboxMesh);
  }

  updateVisibility() {
    if (this.isLocalPlayer) {
      this.aliveModelGroup.visible = false;
      this.tombstoneGroup.visible = false;
      if (this.nameplateSprite) this.nameplateSprite.visible = false;
      return;
    }

    this.aliveModelGroup.visible = this.isAlive;
    this.tombstoneGroup.visible = !this.isAlive;
    if (this.nameplateSprite) {
      this.nameplateSprite.visible = true;
      this.nameplateSprite.position.y = this.isAlive ? 1.48 : 1.2;
    }
  }

  /**
   * Temporarily reveal or hide local player's 3D model for the top-left Self-View PiP pass.
   */
  setPiPVisible(showInPiP) {
    if (showInPiP) {
      this.aliveModelGroup.visible = this.isAlive;
      this.tombstoneGroup.visible = !this.isAlive;
      if (this.nameplateSprite) this.nameplateSprite.visible = false;
    } else {
      this.updateVisibility();
    }
  }

  setIsLocalPlayer(isLocal) {
    if (this.isLocalPlayer !== !!isLocal) {
      this.isLocalPlayer = !!isLocal;
      this.updateVisibility();
    }
  }

  setAlive(isAlive) {
    if (this.isAlive !== isAlive) {
      this.isAlive = isAlive;
      if (!isAlive) {
        this.clearPointing();
      }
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

  setSleeping(isSleeping) {
    this.isSleeping = !!isSleeping;
  }

  setWolfAlly(isWolfAlly) {
    const flag = !!isWolfAlly;
    if (this.player.isWolfAlly !== flag) {
      this.player.isWolfAlly = flag;
      this.renderNameplate();
    }
  }

  setWolfMode(isWolf) {
    this.isWolfMode = !!isWolf;
    if (this.wolfEarsGroup) {
      this.wolfEarsGroup.visible = this.isWolfMode;
    }
    if (this.eyeMaterial && this.pupilMaterial) {
      if (this.isWolfMode) {
        this.eyeMaterial.color.setHex(0xff2b2b);
        this.pupilMaterial.color.setHex(0xffc947);
      } else {
        this.eyeMaterial.color.setHex(0xffffff);
        this.pupilMaterial.color.setHex(0x161922);
      }
    }
  }

  pointAt(targetWorldPos) {
    if (!targetWorldPos || !this.isAlive) return;
    this.isPointing = true;
    this.pointTargetWorld = targetWorldPos.clone();

    const dx = targetWorldPos.x - this.group.position.x;
    const dz = targetWorldPos.z - this.group.position.z;
    const worldAngle = Math.atan2(dx, dz);
    let localYaw = worldAngle - this.group.rotation.y;
    while (localYaw > Math.PI) localYaw -= Math.PI * 2;
    while (localYaw < -Math.PI) localYaw += Math.PI * 2;
    this.targetBodyYaw = Math.max(-1.6, Math.min(1.6, localYaw));
  }

  clearPointing() {
    this.isPointing = false;
    this.pointTargetWorld = null;
    this.targetBodyYaw = 0;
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
    if (this.isAlive) {
      const targetSleep = (this.isSleeping && !this.isWolfMode && !this.isSpeaking) ? 1.0 : 0.0;
      this.sleepMix += (targetSleep - this.sleepMix) * Math.min(1, delta * 4.5);

      const targetPoint = this.isPointing ? 1.0 : 0.0;
      this.pointMix += (targetPoint - this.pointMix) * Math.min(1, delta * 7.0);

      this.currentBodyYaw += ((this.isPointing ? this.targetBodyYaw : 0) - this.currentBodyYaw) * Math.min(1, delta * 7.0);

      // 1. Breathing & Leaning
      const breathSpeed = this.sleepMix > 0.5 ? 1.3 : 2.2;
      const breath = Math.sin(elapsed * breathSpeed + this.idlePhase) * 0.025;
      this.torsoMesh.scale.set(1.0 + breath * 0.4, 1.0 + breath, 1.0 + breath * 0.4);

      this.upperBodyGroup.rotation.y = this.currentBodyYaw;
      const speakLean = this.isSpeaking ? 0.08 + Math.sin(elapsed * 4.5) * 0.03 : 0;
      const pointLean = this.pointMix * 0.18;
      const sleepSlump = this.sleepMix * 0.16;
      this.upperBodyGroup.rotation.x = speakLean + pointLean + sleepSlump;

      // 2. Expressive Head Animation
      this.headGroup.position.y = 0.62 + breath * 0.5;
      if (this.isSpeaking) {
        this.headGroup.rotation.x = Math.sin(elapsed * 10.5) * 0.09 - 0.04;
        this.headGroup.rotation.z = Math.sin(elapsed * 5.2) * 0.06;
        this.headGroup.rotation.y = Math.sin(elapsed * 3.1 + this.idlePhase) * 0.14;
      } else {
        const idleGlance = (1.0 - this.sleepMix) * (1.0 - this.pointMix) * Math.sin(elapsed * 0.65 + this.idlePhase) * 0.16;
        this.headGroup.rotation.y = idleGlance;
        this.headGroup.rotation.z = Math.sin(elapsed * 0.9 + this.idlePhase) * 0.03 * (1.0 - this.sleepMix);
        this.headGroup.rotation.x = this.sleepMix * 0.46;
      }

      // 3. Natural Eye Blinking + Sleep Eye Closure
      this.nextBlinkTime -= delta;
      if (this.nextBlinkTime <= 0 && !this.isBlinking) {
        this.isBlinking = true;
        this.blinkProgress = 0;
      }
      let blinkFactor = 1.0;
      if (this.isBlinking) {
        this.blinkProgress += delta * 9.0;
        if (this.blinkProgress >= Math.PI) {
          this.isBlinking = false;
          this.nextBlinkTime = 2.4 + Math.random() * 4.0;
        } else {
          blinkFactor = Math.max(0.08, 1.0 - Math.sin(this.blinkProgress));
        }
      }
      const eyeOpenY = THREE.MathUtils.lerp(blinkFactor, 0.08, this.sleepMix);
      if (this.leftEyeGroup && this.rightEyeGroup) {
        this.leftEyeGroup.scale.y = eyeOpenY;
        this.rightEyeGroup.scale.y = eyeOpenY;
      }

      // 4. Arm Articulation
      const speakWaveL = this.isSpeaking ? Math.sin(elapsed * 7.5) * 0.22 : 0;
      const speakWaveR = this.isSpeaking ? Math.cos(elapsed * 8.0) * 0.25 : 0;

      this.leftArmPivot.rotation.x = -0.15 - (this.isSpeaking ? 0.35 + speakWaveL : 0) + this.sleepMix * 0.15;
      this.leftArmPivot.rotation.z = 0.08 + (this.isSpeaking ? 0.15 : 0);

      const idleRightX = -0.15 - (this.isSpeaking ? 0.4 + speakWaveR : 0) + this.sleepMix * 0.15;
      const pointRightX = -1.25 + Math.sin(elapsed * 5.0) * 0.04;
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(idleRightX, pointRightX, this.pointMix);
      this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(-0.08, -0.05, this.pointMix);

      // 5. Soundwave rings
      if (this.isSpeaking) {
        for (let i = 0; i < this.speakingRings.length; i++) {
          const item = this.speakingRings[i];
          const ringProgress = ((elapsed * 1.8 + item.offset) % 1.0);
          const currentScale = 0.6 + ringProgress * 1.4;
          item.mesh.scale.set(currentScale, currentScale, 1.0);
          item.mesh.material.opacity = Math.max(0, (1.0 - ringProgress) * 0.85);
        }
      } else {
        for (let j = 0; j < this.speakingRings.length; j++) {
          this.speakingRings[j].mesh.material.opacity = 0;
        }
      }
    } else {
      const wispFloat = Math.sin(elapsed * 2.5 + this.wispPhase) * 0.08;
      this.wispMesh.position.y = 1.22 + wispFloat;
      this.wispHalo.position.y = 1.22 + wispFloat;
      this.wispMesh.rotation.y = elapsed * 1.5;

      if (camera) {
        this.wispHalo.lookAt(camera.position);
      }
    }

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
