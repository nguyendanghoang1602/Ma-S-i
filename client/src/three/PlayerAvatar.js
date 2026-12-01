/**
 * PlayerAvatar.js - Expressive Agrou-style 3D Low-poly Character Avatar.
 * Features varied medieval hoods/hats, articulated arms/head, natural eye blinking,
 * sleep/wake poses at night, Werewolf crimson-eye aura, expressive talking gestures,
 * Agrou-style arm-pointing accusation animations, tombstone death transition,
 * and first-person local player visibility handling.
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

  buildAliveModel() {
    this.aliveModelGroup.name = 'AliveAvatar';

    const cloakMat = new THREE.MeshStandardMaterial({
      color: this.cloakColor,
      roughness: 0.82,
      metalness: 0.08,
      flatShading: true
    });
    this.cloakMaterial = cloakMat;

    const accentColor = new THREE.Color(this.cloakColor).multiplyScalar(0.62);
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.88,
      flatShading: true
    });

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xe6b89c,
      roughness: 0.78,
      flatShading: true
    });

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3b2618,
      roughness: 0.9,
      flatShading: true
    });

    // 1. Seated Hips & Legs draped forward over wooden log
    const hipsGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.2, 7);
    const hips = new THREE.Mesh(hipsGeo, accentMat);
    hips.position.set(0, 0.1, 0.02);
    hips.castShadow = true;
    this.aliveModelGroup.add(hips);

    const thighGeo = new THREE.CylinderGeometry(0.095, 0.085, 0.36, 6);
    const shinGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.38, 6);
    const bootGeo = new THREE.BoxGeometry(0.14, 0.1, 0.22);

    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.14, 0.08, 0.12);

      const thigh = new THREE.Mesh(thighGeo, accentMat);
      thigh.rotation.x = Math.PI / 2.2;
      thigh.position.set(0, 0.03, 0.14);
      thigh.castShadow = true;
      leg.add(thigh);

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

    // 2. Articulated Upper Body Pivot (at waist so character leans & turns to point!)
    this.upperBodyGroup.position.set(0, 0.18, 0);
    this.aliveModelGroup.add(this.upperBodyGroup);

    // Tunic torso
    const torsoGeo = new THREE.CylinderGeometry(0.21, 0.28, 0.54, 7);
    this.torsoMesh = new THREE.Mesh(torsoGeo, cloakMat);
    this.torsoMesh.position.y = 0.27;
    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.upperBodyGroup.add(this.torsoMesh);

    // Leather belt
    const beltGeo = new THREE.CylinderGeometry(0.26, 0.27, 0.07, 7);
    const belt = new THREE.Mesh(beltGeo, leatherMat);
    belt.position.y = 0.08;
    this.upperBodyGroup.add(belt);

    // Shoulder mantle / scarf collar (Agrou medieval look)
    const mantleGeo = new THREE.CylinderGeometry(0.24, 0.34, 0.18, 7);
    const mantle = new THREE.Mesh(mantleGeo, accentMat);
    mantle.position.y = 0.48;
    mantle.castShadow = true;
    this.upperBodyGroup.add(mantle);

    // 3. Articulated Head & Expressive Face
    this.headGroup.position.set(0, 0.62, 0.03);
    this.upperBodyGroup.add(this.headGroup);

    const headGeo = new THREE.DodecahedronGeometry(0.2, 1);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(0.95, 1.05, 0.98);
    headMesh.position.y = 0.13;
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Varied Headgear per seat index (Hood, Witch/Hunter Brim, Ranger Cap, Fur Hood)
    const seatIdx = this.seat ? this.seat.index : 0;
    const hatStyle = seatIdx % 4;
    if (hatStyle === 0 || hatStyle === 3) {
      // Iconic Agrou Medieval Hood
      const hoodGeo = new THREE.DodecahedronGeometry(0.24, 0);
      const hood = new THREE.Mesh(hoodGeo, cloakMat);
      hood.scale.set(1.05, 1.12, 1.15);
      hood.position.set(0, 0.15, -0.05);
      hood.castShadow = true;
      this.headGroup.add(hood);

      const hoodPeak = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 5), cloakMat);
      hoodPeak.rotation.x = -0.95;
      hoodPeak.position.set(0, 0.22, -0.22);
      this.headGroup.add(hoodPeak);
    } else if (hatStyle === 1) {
      // Pointed Traveler Hat with Brim
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 8), accentMat);
      brim.position.set(0, 0.27, 0);
      brim.castShadow = true;
      this.headGroup.add(brim);

      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 7), cloakMat);
      crown.position.set(0, 0.44, -0.02);
      crown.rotation.x = -0.12;
      crown.castShadow = true;
      this.headGroup.add(crown);
    } else {
      // Villager Beanie / Fur Cap
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.18, 7), accentMat);
      cap.position.set(0, 0.27, -0.01);
      cap.castShadow = true;
      this.headGroup.add(cap);
    }

    // Expressive Eyes (blinkable + glow red in Werewolf mode)
    const eyeGeo = new THREE.SphereGeometry(0.034, 6, 6);
    this.eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilGeo = new THREE.SphereGeometry(0.019, 5, 5);
    this.pupilMaterial = new THREE.MeshBasicMaterial({ color: 0x151820 });

    this.leftEyeGroup = new THREE.Group();
    this.leftEyeGroup.position.set(-0.068, 0.14, 0.175);
    const lWhite = new THREE.Mesh(eyeGeo, this.eyeMaterial);
    const lPupil = new THREE.Mesh(pupilGeo, this.pupilMaterial);
    lPupil.position.z = 0.022;
    this.leftEyeGroup.add(lWhite, lPupil);
    this.headGroup.add(this.leftEyeGroup);

    this.rightEyeGroup = new THREE.Group();
    this.rightEyeGroup.position.set(0.068, 0.14, 0.175);
    const rWhite = new THREE.Mesh(eyeGeo, this.eyeMaterial);
    const rPupil = new THREE.Mesh(pupilGeo, this.pupilMaterial);
    rPupil.position.z = 0.022;
    this.rightEyeGroup.add(rWhite, rPupil);
    this.headGroup.add(this.rightEyeGroup);

    // Subtle Nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.07, 4), skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.1, 0.2);
    this.headGroup.add(nose);

    // Hidden Werewolf Ears (shown only in Wolf mode)
    this.wolfEarsGroup = new THREE.Group();
    const earGeo = new THREE.ConeGeometry(0.07, 0.22, 4);
    const earMat = new THREE.MeshStandardMaterial({
      color: 0x3b1a20,
      emissive: 0x610a10,
      emissiveIntensity: 0.5,
      flatShading: true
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

    // 4. Articulated Left & Right Arms (pivoted at shoulders for pointing & talking!)
    const armGeo = new THREE.CylinderGeometry(0.06, 0.055, 0.36, 5);
    const handGeo = new THREE.DodecahedronGeometry(0.058, 0);

    // Left Arm
    this.leftArmPivot.position.set(-0.27, 0.48, 0.02);
    const armL = new THREE.Mesh(armGeo, cloakMat);
    armL.position.set(0, -0.16, 0.05);
    armL.rotation.x = -0.45;
    armL.castShadow = true;
    const handL = new THREE.Mesh(handGeo, skinMat);
    handL.position.set(0, -0.32, 0.14);
    this.leftArmPivot.add(armL, handL);
    this.upperBodyGroup.add(this.leftArmPivot);

    // Right Arm (used for Agrou pointing/accusing!)
    this.rightArmPivot.position.set(0.27, 0.48, 0.02);
    const armR = new THREE.Mesh(armGeo, cloakMat);
    armR.position.set(0, -0.16, 0.05);
    armR.rotation.x = -0.45;
    armR.castShadow = true;
    const handR = new THREE.Mesh(handGeo, skinMat);
    handR.position.set(0, -0.32, 0.14);
    this.rightArmPivot.add(armR, handR);
    this.upperBodyGroup.add(this.rightArmPivot);
  }

  buildTombstoneModel() {
    this.tombstoneGroup.name = 'Tombstone';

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

    const topGeo = new THREE.CylinderGeometry(0.275, 0.275, 0.16, 8);
    const topMesh = new THREE.Mesh(topGeo, stoneMat);
    topMesh.rotation.x = Math.PI / 2;
    topMesh.position.y = 0.85;
    topMesh.castShadow = true;
    this.tombstoneGroup.add(topMesh);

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

    const wispGeo = new THREE.DodecahedronGeometry(0.1, 1);
    const wispMat = new THREE.MeshBasicMaterial({
      color: 0x8a70ff,
      transparent: true,
      opacity: 0.85
    });
    this.wispMesh = new THREE.Mesh(wispGeo, wispMat);
    this.wispMesh.position.set(0, 1.25, 0);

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
    this.speakingGroup.position.set(0, 1.18, 0);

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
    const ringGeo = new THREE.RingGeometry(0.6, 0.8, 24);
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
    this.nameplateSprite.scale.set(1.35, 0.42, 1.0);
    this.nameplateSprite.position.set(0, 1.42, 0);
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

    const r = 16;
    const x = 12, y = 14, w = canvas.width - 24, h = 52;
    ctx.save();
    ctx.fillStyle = isAlive ? 'rgba(15, 18, 28, 0.78)' : 'rgba(35, 15, 18, 0.85)';
    ctx.strokeStyle = isAlive
      ? (this.isSpeaking ? 'rgba(56, 239, 125, 0.95)' : 'rgba(212, 175, 55, 0.35)')
      : 'rgba(220, 50, 50, 0.5)';
    ctx.lineWidth = this.isSpeaking ? 3.5 : 2;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = isAlive ? '#f8fafc' : '#a0aec0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let label = name;
    if (isHost) label = `👑 ${label}`;
    if (!isAlive) label = `✝ ${label}`;
    if (role && role !== 'UNKNOWN') {
      const icon = ROLE_ICONS[role] || '';
      label = `${icon} ${label}`;
    }

    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1);
    ctx.restore();

    this.nameplateTexture.needsUpdate = true;
  }

  buildHitbox() {
    const geo = new THREE.CylinderGeometry(0.55, 0.55, 1.6, 8);
    const mat = new THREE.MeshBasicMaterial({ visible: false });
    this.hitboxMesh = new THREE.Mesh(geo, mat);
    this.hitboxMesh.position.y = 0.8;
    this.hitboxMesh.userData = { playerId: this.id };
    this.group.add(this.hitboxMesh);
  }

  updateVisibility() {
    if (this.isLocalPlayer) {
      // Hide local player's own mesh & nameplate so first-person seat view is unobstructed!
      this.aliveModelGroup.visible = false;
      this.tombstoneGroup.visible = false;
      if (this.nameplateSprite) this.nameplateSprite.visible = false;
      return;
    }

    this.aliveModelGroup.visible = this.isAlive;
    this.tombstoneGroup.visible = !this.isAlive;
    if (this.nameplateSprite) {
      this.nameplateSprite.visible = true;
      this.nameplateSprite.position.y = this.isAlive ? 1.42 : 1.15;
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
        this.pupilMaterial.color.setHex(0x151820);
      }
    }
  }

  /**
   * Agrou Signature Animation: Physically turn toward accused target and point right arm!
   * @param {THREE.Vector3} targetWorldPos
   */
  pointAt(targetWorldPos) {
    if (!targetWorldPos || !this.isAlive) return;
    this.isPointing = true;
    this.pointTargetWorld = targetWorldPos.clone();

    // Compute local yaw needed for upperBodyGroup to face targetWorldPos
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
      // Smoothly interpolate sleep & pointing mixes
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

      // 2. Expressive Head Animation (Idle glances, Sleeping bow, Speaking nod)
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

      // 4. Arm Articulation (Agrou Pointing vs Speaking Gesture vs Resting)
      const speakWaveL = this.isSpeaking ? Math.sin(elapsed * 7.5) * 0.22 : 0;
      const speakWaveR = this.isSpeaking ? Math.cos(elapsed * 8.0) * 0.25 : 0;

      // Left arm rests or gestures subtly when talking
      this.leftArmPivot.rotation.x = -0.15 - (this.isSpeaking ? 0.35 + speakWaveL : 0) + this.sleepMix * 0.15;
      this.leftArmPivot.rotation.z = 0.08 + (this.isSpeaking ? 0.15 : 0);

      // Right arm raises forward horizontally (-1.15 rad around X) to point directly at accused!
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
      // Dead Tombstone Ghost Wisp Float
      const wispFloat = Math.sin(elapsed * 2.5 + this.wispPhase) * 0.08;
      this.wispMesh.position.y = 1.25 + wispFloat;
      this.wispHalo.position.y = 1.25 + wispFloat;
      this.wispMesh.rotation.y = elapsed * 1.5;

      if (camera) {
        this.wispHalo.lookAt(camera.position);
      }
    }

    // Highlight Ring Fade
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
