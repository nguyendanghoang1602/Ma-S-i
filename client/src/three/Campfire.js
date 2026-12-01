/**
 * Campfire.js - Animated 3D Agrou-inspired campfire with flickering light,
 * stylized low-poly fire meshes, rising smoke particles, and floating ember sparks.
 */

import * as THREE_MODULE from 'three';
const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : THREE_MODULE;

export class Campfire {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'Campfire';

    this.flameMeshes = [];
    this.sparks = null;
    this.sparkPositions = null;
    this.sparkVelocities = null;
    this.sparkAges = null;
    this.sparkMaxAges = null;
    this.sparkColors = null;
    this.numSparks = 140;

    this.smokeParticles = [];
    this.numSmoke = 45;

    this.baseLightIntensity = 3.2;
    this.intensityMultiplier = 1.0;
    this.flickerTimer = 0;

    this.init();
  }

  init() {
    this.createFirePit();
    this.createWoodLogs();
    this.createFlameMeshes();
    this.createLight();
    this.createSparkParticles();
    this.createSmokeParticles();

    this.scene.add(this.group);
  }

  createFirePit() {
    // Charred ash bed
    const ashGeo = new THREE.CylinderGeometry(1.2, 1.45, 0.08, 12);
    const ashMat = new THREE.MeshStandardMaterial({
      color: 0x16120e,
      roughness: 0.95,
      metalness: 0.05,
      flatShading: true
    });
    const ash = new THREE.Mesh(ashGeo, ashMat);
    ash.position.y = 0.04;
    ash.receiveShadow = true;
    this.group.add(ash);

    // Glowing ember ground ring in center
    const emberBedGeo = new THREE.CylinderGeometry(0.55, 0.7, 0.1, 10);
    const emberBedMat = new THREE.MeshStandardMaterial({
      color: 0x4a1102,
      emissive: 0xbd2f08,
      emissiveIntensity: 0.7,
      roughness: 0.9,
      flatShading: true
    });
    const emberBed = new THREE.Mesh(emberBedGeo, emberBedMat);
    emberBed.position.y = 0.05;
    this.group.add(emberBed);
    this.emberBedMat = emberBedMat;

    // Stone ring around fire pit
    const stoneRingGroup = new THREE.Group();
    const numStones = 15;
    const ringRadius = 1.35;

    for (let i = 0; i < numStones; i++) {
      const angle = (i / numStones) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
      const r = ringRadius + (Math.random() - 0.5) * 0.15;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const scaleX = 0.22 + Math.random() * 0.14;
      const scaleY = 0.16 + Math.random() * 0.12;
      const scaleZ = 0.24 + Math.random() * 0.14;

      const stoneGeo = new THREE.IcosahedronGeometry(0.9, 2);
      const stoneShade = 0x55504a + Math.floor((Math.random() - 0.5) * 0x111111);
      const stoneMat = new THREE.MeshStandardMaterial({
        color: stoneShade,
        roughness: 0.85,
        metalness: 0.05,
        flatShading: false
      });

      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(x, scaleY * 0.7, z);
      stone.scale.set(scaleX, scaleY, scaleZ);
      stone.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      stone.castShadow = true;
      stone.receiveShadow = true;
      stoneRingGroup.add(stone);
    }
    this.group.add(stoneRingGroup);
  }

  createWoodLogs() {
    const logGroup = new THREE.Group();
    const logCount = 6;
    const logRadius = 0.11;
    const logLength = 1.4;

    const logGeo = new THREE.CylinderGeometry(logRadius * 0.88, logRadius * 1.12, logLength, 14);
    const logMat = new THREE.MeshStandardMaterial({
      color: 0x3d2314,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: false
    });

    for (let i = 0; i < logCount; i++) {
      const angle = (i / logCount) * Math.PI * 2;
      const log = new THREE.Mesh(logGeo, logMat);

      const tilt = 0.55 + Math.random() * 0.15;
      log.rotation.z = tilt;
      log.rotation.y = angle;
      log.position.x = Math.cos(angle) * 0.35;
      log.position.z = Math.sin(angle) * 0.35;
      log.position.y = 0.32;

      log.castShadow = true;
      log.receiveShadow = true;
      logGroup.add(log);
    }

    // Add charred cross logs
    for (let j = 0; j < 3; j++) {
      const smallLog = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 1.1, 5),
        new THREE.MeshStandardMaterial({
          color: 0x22130c,
          roughness: 0.9,
          flatShading: true
        })
      );
      smallLog.rotation.x = Math.PI / 2;
      smallLog.rotation.z = (j * Math.PI) / 3 + 0.3;
      smallLog.position.set((j - 1) * 0.1, 0.12, (j % 2 - 0.5) * 0.2);
      logGroup.add(smallLog);
    }

    this.group.add(logGroup);
  }

  createFlameMeshes() {
    this.flamesGroup = new THREE.Group();
    this.flamesGroup.position.set(0, 0.18, 0);

    // Inner bright yellow flame (smooth organic cone)
    const innerGeo = new THREE.ConeGeometry(0.34, 1.05, 16);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfff066,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending
    });
    const innerFlame = new THREE.Mesh(innerGeo, innerMat);
    innerFlame.position.y = 0.52;
    this.flamesGroup.add(innerFlame);
    this.flameMeshes.push({ mesh: innerFlame, baseScale: 1.0, speed: 12.0, phase: 0.0 });

    // Mid vibrant orange flame
    const midGeo = new THREE.ConeGeometry(0.54, 1.45, 16);
    const midMat = new THREE.MeshBasicMaterial({
      color: 0xff6b08,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending
    });
    const midFlame = new THREE.Mesh(midGeo, midMat);
    midFlame.position.y = 0.68;
    this.flamesGroup.add(midFlame);
    this.flameMeshes.push({ mesh: midFlame, baseScale: 1.0, speed: 8.5, phase: 1.5 });

    // Outer warm red flickering flame
    const outerGeo = new THREE.ConeGeometry(0.72, 1.75, 16);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xd92d07,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending
    });
    const outerFlame = new THREE.Mesh(outerGeo, outerMat);
    outerFlame.position.y = 0.82;
    this.flamesGroup.add(outerFlame);
    this.flameMeshes.push({ mesh: outerFlame, baseScale: 1.0, speed: 6.0, phase: 3.0 });

    // Secondary dancing flame tongues
    for (let k = 0; k < 3; k++) {
      const tongueGeo = new THREE.ConeGeometry(0.22, 0.88, 12);
      const tongueMat = new THREE.MeshBasicMaterial({
        color: k % 2 === 0 ? 0xff9900 : 0xff4400,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending
      });
      const tongue = new THREE.Mesh(tongueGeo, tongueMat);
      const rad = 0.28;
      const ang = (k / 3) * Math.PI * 2;
      tongue.position.set(Math.cos(ang) * rad, 0.45, Math.sin(ang) * rad);
      this.flamesGroup.add(tongue);
      this.flameMeshes.push({
        mesh: tongue,
        baseScale: 0.85,
        speed: 10.0 + k * 2.0,
        phase: k * 2.1,
        angleOffset: ang
      });
    }

    this.group.add(this.flamesGroup);
  }

  createLight() {
    // Dynamic warm campfire point light
    this.light = new THREE.PointLight(0xff7a18, this.baseLightIntensity, 26, 1.6);
    this.light.position.set(0, 0.95, 0);
    this.light.castShadow = true;
    this.light.shadow.bias = -0.002;
    this.light.shadow.mapSize.width = 1024;
    this.light.shadow.mapSize.height = 1024;
    this.light.shadow.camera.near = 0.2;
    this.light.shadow.camera.far = 28;
    this.group.add(this.light);

    // Subtle ground bounce light
    this.bounceLight = new THREE.PointLight(0xff3300, 1.0, 6, 2.0);
    this.bounceLight.position.set(0, 0.2, 0);
    this.group.add(this.bounceLight);
  }

  createSparkParticles() {
    const geo = new THREE.BufferGeometry();
    this.sparkPositions = new Float32Array(this.numSparks * 3);
    this.sparkVelocities = [];
    this.sparkAges = new Float32Array(this.numSparks);
    this.sparkMaxAges = new Float32Array(this.numSparks);
    this.sparkColors = new Float32Array(this.numSparks * 3);

    for (let i = 0; i < this.numSparks; i++) {
      this.resetSpark(i, true);
    }

    geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3));

    let sparkTexture = null;
    if (typeof document !== 'undefined') {
      const sparkCanvas = document.createElement('canvas');
      sparkCanvas.width = 16;
      sparkCanvas.height = 16;
      const ctx = sparkCanvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createRadialGradient(8, 8, 1, 8, 8, 8);
        grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
        grad.addColorStop(0.4, 'rgba(255, 200, 50, 0.85)');
        grad.addColorStop(1, 'rgba(255, 50, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 16, 16);
        sparkTexture = new THREE.CanvasTexture(sparkCanvas);
      }
    }

    const mat = new THREE.PointsMaterial({
      size: 0.22,
      map: sparkTexture,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.sparks = new THREE.Points(geo, mat);
    this.group.add(this.sparks);
  }

  resetSpark(i, initial = false) {
    const idx = i * 3;
    const radius = Math.random() * 0.45;
    const angle = Math.random() * Math.PI * 2;

    this.sparkPositions[idx] = Math.cos(angle) * radius;
    this.sparkPositions[idx + 1] = initial ? Math.random() * 3.0 + 0.2 : 0.35 + Math.random() * 0.25;
    this.sparkPositions[idx + 2] = Math.sin(angle) * radius;

    this.sparkVelocities[i] = {
      x: (Math.random() - 0.5) * 0.45,
      y: 1.1 + Math.random() * 1.5,
      z: (Math.random() - 0.5) * 0.45,
      wobbleSpeed: 4.0 + Math.random() * 6.0,
      wobblePhase: Math.random() * Math.PI * 2
    };

    this.sparkMaxAges[i] = 1.4 + Math.random() * 1.6;
    this.sparkAges[i] = initial ? Math.random() * this.sparkMaxAges[i] : 0;

    this.sparkColors[idx] = 1.0;
    this.sparkColors[idx + 1] = 0.9;
    this.sparkColors[idx + 2] = 0.3;
  }

  createSmokeParticles() {
    this.smokeGroup = new THREE.Group();

    let smokeTexture = null;
    if (typeof document !== 'undefined') {
      const smokeCanvas = document.createElement('canvas');
      smokeCanvas.width = 32;
      smokeCanvas.height = 32;
      const ctx = smokeCanvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 16);
        grad.addColorStop(0, 'rgba(180, 180, 190, 0.45)');
        grad.addColorStop(0.5, 'rgba(140, 140, 150, 0.25)');
        grad.addColorStop(1, 'rgba(60, 60, 70, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 32, 32);
        smokeTexture = new THREE.CanvasTexture(smokeCanvas);
      }
    }

    for (let i = 0; i < this.numSmoke; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTexture,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(
        (Math.random() - 0.5) * 0.6,
        1.2 + Math.random() * 3.5,
        (Math.random() - 0.5) * 0.6
      );
      const s = 0.6 + Math.random() * 0.8;
      sprite.scale.set(s, s, 1);

      this.smokeGroup.add(sprite);
      this.smokeParticles.push({
        sprite,
        yVel: 0.65 + Math.random() * 0.6,
        driftX: (Math.random() - 0.4) * 0.25,
        driftZ: (Math.random() - 0.5) * 0.2,
        age: Math.random() * 4.0,
        maxAge: 3.5 + Math.random() * 2.5,
        baseScale: s
      });
    }

    this.group.add(this.smokeGroup);
  }

  setIntensityMultiplier(mult) {
    this.intensityMultiplier = mult;
  }

  update(delta, elapsed) {
    // 1. Animate Flame Meshes
    for (let i = 0; i < this.flameMeshes.length; i++) {
      const item = this.flameMeshes[i];
      const t = elapsed * item.speed + item.phase;
      const stretchY = 1.0 + Math.sin(t) * 0.18 + Math.cos(t * 1.7) * 0.08;
      const squishXZ = 1.0 - Math.sin(t) * 0.09;

      item.mesh.scale.set(
        item.baseScale * squishXZ,
        item.baseScale * stretchY,
        item.baseScale * squishXZ
      );
      item.mesh.rotation.y = elapsed * 0.8 + item.phase;

      if (item.angleOffset !== undefined) {
        const drift = Math.sin(elapsed * 5.0 + item.phase) * 0.06;
        item.mesh.position.y = 0.45 + Math.sin(t * 0.8) * 0.07;
        item.mesh.position.x = Math.cos(item.angleOffset + drift) * 0.3;
        item.mesh.position.z = Math.sin(item.angleOffset + drift) * 0.3;
      }
    }

    // 2. Realistic Multi-frequency Light Flicker
    this.flickerTimer += delta;
    const f1 = Math.sin(elapsed * 18.0) * 0.25;
    const f2 = Math.sin(elapsed * 29.3 + 1.2) * 0.18;
    const f3 = Math.sin(elapsed * 7.7) * 0.12;
    const fNoise = (Math.random() - 0.5) * 0.18;
    const flicker = 1.0 + f1 + f2 + f3 + fNoise;

    const currentLightIntensity = Math.max(
      0.6,
      this.baseLightIntensity * this.intensityMultiplier * flicker
    );
    this.light.intensity = currentLightIntensity;

    // Subtle light position flutter
    this.light.position.x = (Math.random() - 0.5) * 0.08;
    this.light.position.z = (Math.random() - 0.5) * 0.08;
    this.light.position.y = 0.95 + Math.sin(elapsed * 11.0) * 0.06;

    // 3. Update Spark Particles
    if (this.sparks) {
      const pos = this.sparkPositions;
      const cols = this.sparkColors;

      for (let i = 0; i < this.numSparks; i++) {
        this.sparkAges[i] += delta;
        if (this.sparkAges[i] >= this.sparkMaxAges[i]) {
          this.resetSpark(i);
        }

        const idx = i * 3;
        const vel = this.sparkVelocities[i];
        const progress = this.sparkAges[i] / this.sparkMaxAges[i];

        // Wobble physics
        const wobble = Math.sin(elapsed * vel.wobbleSpeed + vel.wobblePhase) * 0.4;
        pos[idx] += (vel.x + wobble * 0.1) * delta;
        pos[idx + 1] += vel.y * delta;
        pos[idx + 2] += (vel.z + wobble * 0.08) * delta;

        // Color cooling: bright yellow -> orange -> crimson -> dark ember
        if (progress < 0.4) {
          cols[idx] = 1.0;
          cols[idx + 1] = 0.85 - progress * 0.5;
          cols[idx + 2] = 0.2 * (1.0 - progress);
        } else {
          const fade = 1.0 - progress;
          cols[idx] = Math.max(0.2, fade * 1.2);
          cols[idx + 1] = Math.max(0.0, (fade - 0.2) * 0.5);
          cols[idx + 2] = 0.0;
        }
      }

      this.sparks.geometry.attributes.position.needsUpdate = true;
      this.sparks.geometry.attributes.color.needsUpdate = true;
    }

    // 4. Update Smoke Particles
    for (let j = 0; j < this.smokeParticles.length; j++) {
      const s = this.smokeParticles[j];
      s.age += delta;

      if (s.age >= s.maxAge) {
        s.age = 0;
        s.sprite.position.set(
          (Math.random() - 0.5) * 0.4,
          0.8 + Math.random() * 0.3,
          (Math.random() - 0.5) * 0.4
        );
      }

      const lifeRatio = s.age / s.maxAge;
      s.sprite.position.y += s.yVel * delta;
      s.sprite.position.x += (s.driftX + Math.sin(elapsed * 1.2 + j) * 0.08) * delta;
      s.sprite.position.z += (s.driftZ + Math.cos(elapsed * 1.1 + j) * 0.06) * delta;

      // Expand puff over lifetime
      const curScale = s.baseScale * (0.8 + lifeRatio * 2.2);
      s.sprite.scale.set(curScale, curScale, 1);

      // Fade in then smooth fade out
      let opacity = 0;
      if (lifeRatio < 0.2) {
        opacity = (lifeRatio / 0.2) * 0.32;
      } else {
        opacity = 0.32 * (1.0 - (lifeRatio - 0.2) / 0.8);
      }
      s.sprite.material.opacity = Math.max(0, opacity);
    }
  }

  destroy() {
    this.scene.remove(this.group);
  }
}
