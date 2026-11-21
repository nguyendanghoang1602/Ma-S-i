/**
 * Environment.js - Low-poly stylized dark forest, circular wooden seating logs,
 * rocks, foliage, dynamic day/night celestial lighting, stars, and atmospheric fog.
 */

import * as THREE_MODULE from 'three';
import { SCENE_CONFIG, TIME_PRESETS } from './constants.js';

const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : THREE_MODULE;

export class Environment {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'Environment';

    this.seats = [];
    this.trees = [];
    this.rocks = [];
    this.stars = null;
    this.starMaterial = null;

    // Lighting components
    this.ambientLight = null;
    this.moonLight = null;
    this.sunLight = null;
    this.moonMesh = null;
    this.sunMesh = null;

    // Time transition state
    this.currentPreset = { ...TIME_PRESETS.night };
    this.targetPreset = { ...TIME_PRESETS.night };
    this.transitionProgress = 1.0;
    this.transitionDuration = 2.0;

    this.init();
  }

  init() {
    this.createGround();
    this.createSeatingLogs();
    this.createForest();
    this.createRocks();
    this.createGrassPatches();
    this.createStarfield();
    this.createCelestialBodies();
    this.setupLighting();

    this.scene.add(this.group);
  }

  createGround() {
    // Main terrain disk
    const groundGeo = new THREE.CylinderGeometry(
      SCENE_CONFIG.TERRAIN_RADIUS,
      SCENE_CONFIG.TERRAIN_RADIUS + 2.0,
      1.5,
      32
    );

    // Vertex colors or stylized flat shading
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x182813,
      roughness: 0.95,
      metalness: 0.05,
      flatShading: true
    });

    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.75;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Warm dirt/campfire clearing circle
    const clearingGeo = new THREE.CircleGeometry(SCENE_CONFIG.SEATING_RADIUS + 1.8, 24);
    const clearingMat = new THREE.MeshStandardMaterial({
      color: 0x241a12,
      roughness: 0.98,
      flatShading: true
    });
    const clearing = new THREE.Mesh(clearingGeo, clearingMat);
    clearing.rotation.x = -Math.PI / 2;
    clearing.position.y = 0.01;
    clearing.receiveShadow = true;
    this.group.add(clearing);

    // Soft outer grass ring
    const grassRingGeo = new THREE.RingGeometry(
      SCENE_CONFIG.SEATING_RADIUS + 1.2,
      SCENE_CONFIG.TERRAIN_RADIUS - 1.0,
      28
    );
    const grassRingMat = new THREE.MeshStandardMaterial({
      color: 0x142410,
      roughness: 0.95,
      flatShading: true
    });
    const grassRing = new THREE.Mesh(grassRingGeo, grassRingMat);
    grassRing.rotation.x = -Math.PI / 2;
    grassRing.position.y = 0.015;
    grassRing.receiveShadow = true;
    this.group.add(grassRing);
  }

  createSeatingLogs() {
    this.seatsGroup = new THREE.Group();
    this.seatsGroup.name = 'SeatingLogs';

    const count = SCENE_CONFIG.SEATING_CAPACITY;
    const radius = SCENE_CONFIG.SEATING_RADIUS;

    const logGeo = new THREE.CylinderGeometry(
      SCENE_CONFIG.LOG_RADIUS,
      SCENE_CONFIG.LOG_RADIUS * 1.05,
      SCENE_CONFIG.LOG_LENGTH,
      8
    );
    const logMat = new THREE.MeshStandardMaterial({
      color: 0x4a2e1b,
      roughness: 0.88,
      flatShading: true
    });

    const cutEndMat = new THREE.MeshStandardMaterial({
      color: 0xd4a373,
      roughness: 0.75,
      flatShading: true
    });

    const materials = [logMat, cutEndMat, cutEndMat];

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      const seatContainer = new THREE.Group();
      seatContainer.position.set(x, 0, z);

      // Facing the campfire: log sits horizontally perpendicular to radius
      const log = new THREE.Mesh(logGeo, materials);
      log.rotation.z = Math.PI / 2;
      log.position.y = SCENE_CONFIG.LOG_HEIGHT;
      log.castShadow = true;
      log.receiveShadow = true;

      // Rotate seatContainer so it faces campfire (center)
      seatContainer.rotation.y = -angle + Math.PI / 2;
      seatContainer.add(log);

      // Small wooden stump supports under each end
      const stumpGeo = new THREE.CylinderGeometry(0.12, 0.14, SCENE_CONFIG.LOG_HEIGHT, 6);
      const stump1 = new THREE.Mesh(stumpGeo, logMat);
      stump1.position.set(-SCENE_CONFIG.LOG_LENGTH * 0.35, SCENE_CONFIG.LOG_HEIGHT * 0.5, 0);
      stump1.castShadow = true;
      stump1.receiveShadow = true;

      const stump2 = new THREE.Mesh(stumpGeo, logMat);
      stump2.position.set(SCENE_CONFIG.LOG_LENGTH * 0.35, SCENE_CONFIG.LOG_HEIGHT * 0.5, 0);
      stump2.castShadow = true;
      stump2.receiveShadow = true;

      seatContainer.add(stump1);
      seatContainer.add(stump2);

      // Position where player avatar will sit
      const sitPosition = new THREE.Vector3(x, SCENE_CONFIG.LOG_HEIGHT + 0.38, z);
      const lookAtCenterAngle = Math.atan2(-x, -z);

      this.seats.push({
        index: i,
        position: sitPosition,
        rotationY: lookAtCenterAngle,
        container: seatContainer,
        playerId: null
      });

      this.seatsGroup.add(seatContainer);
    }

    this.group.add(this.seatsGroup);
  }

  createForest() {
    const forestGroup = new THREE.Group();
    forestGroup.name = 'Forest';

    const numTrees = SCENE_CONFIG.TREE_COUNT;
    const innerR = SCENE_CONFIG.FOREST_INNER_RADIUS;
    const outerR = SCENE_CONFIG.FOREST_OUTER_RADIUS;

    for (let i = 0; i < numTrees; i++) {
      // Annular distribution
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random() * (outerR * outerR - innerR * innerR) + innerR * innerR);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      const tree = this.buildPineTree();
      tree.position.set(x, 0, z);

      // Random scale variation
      const s = 0.8 + Math.random() * 0.65;
      tree.scale.set(s, s * (0.9 + Math.random() * 0.3), s);
      tree.rotation.y = Math.random() * Math.PI * 2;

      forestGroup.add(tree);
      this.trees.push(tree);
    }

    this.group.add(forestGroup);
  }

  buildPineTree() {
    const tree = new THREE.Group();

    // Trunk
    const trunkHeight = 1.6 + Math.random() * 0.6;
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, trunkHeight, 5);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x362215,
      roughness: 0.95,
      flatShading: true
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = trunkHeight / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // 3 Tiers of foliage cones
    const foliageColors = [0x122919, 0x1a3822, 0x17331e, 0x0e2114];
    const tiers = 3;
    let tierY = trunkHeight * 0.75;
    let coneRadius = 1.7;
    let coneHeight = 1.9;

    for (let t = 0; t < tiers; t++) {
      const coneGeo = new THREE.ConeGeometry(coneRadius, coneHeight, 5);
      const folColor = foliageColors[(t + Math.floor(Math.random() * 2)) % foliageColors.length];
      const coneMat = new THREE.MeshStandardMaterial({
        color: folColor,
        roughness: 0.9,
        flatShading: true
      });
      const foliage = new THREE.Mesh(coneGeo, coneMat);
      foliage.position.y = tierY + coneHeight * 0.5;
      foliage.castShadow = true;
      foliage.receiveShadow = true;

      // Slight random lean for natural look
      foliage.rotation.x = (Math.random() - 0.5) * 0.06;
      foliage.rotation.z = (Math.random() - 0.5) * 0.06;

      tree.add(foliage);

      tierY += coneHeight * 0.55;
      coneRadius *= 0.72;
      coneHeight *= 0.88;
    }

    return tree;
  }

  createRocks() {
    const rockGroup = new THREE.Group();
    rockGroup.name = 'Rocks';

    const numRocks = SCENE_CONFIG.ROCK_COUNT;

    for (let i = 0; i < numRocks; i++) {
      let x, z;
      if (i < 12) {
        // Rocks scattered near perimeter of seats
        const angle = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
        const r = SCENE_CONFIG.SEATING_RADIUS + 1.8 + Math.random() * 2.5;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
      } else {
        // Forest rocks
        const angle = Math.random() * Math.PI * 2;
        const r = 12.0 + Math.random() * 20.0;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
      }

      const rock = this.buildRock();
      rock.position.set(x, 0, z);
      rockGroup.add(rock);
      this.rocks.push(rock);
    }

    this.group.add(rockGroup);
  }

  buildRock() {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const gray = 0x47494d + Math.floor((Math.random() - 0.5) * 0x161616);
    const mat = new THREE.MeshStandardMaterial({
      color: gray,
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true
    });

    const mesh = new THREE.Mesh(geo, mat);
    const sx = 0.5 + Math.random() * 0.9;
    const sy = 0.35 + Math.random() * 0.7;
    const sz = 0.5 + Math.random() * 0.9;
    mesh.scale.set(sx, sy, sz);
    mesh.position.y = sy * 0.5;
    mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }

  createGrassPatches() {
    const grassGroup = new THREE.Group();
    grassGroup.name = 'GrassTufts';

    const bladeGeo = new THREE.ConeGeometry(0.08, 0.45, 3);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x224218,
      roughness: 0.95,
      flatShading: true
    });

    for (let i = 0; i < SCENE_CONFIG.GRASS_PATCH_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 3.5 + Math.random() * 18.0;
      const patchX = Math.cos(angle) * r;
      const patchZ = Math.sin(angle) * r;

      const patch = new THREE.Group();
      patch.position.set(patchX, 0, patchZ);

      const blades = 3 + Math.floor(Math.random() * 4);
      for (let b = 0; b < blades; b++) {
        const blade = new THREE.Mesh(bladeGeo, grassMat);
        blade.position.set(
          (Math.random() - 0.5) * 0.3,
          0.2,
          (Math.random() - 0.5) * 0.3
        );
        blade.rotation.x = (Math.random() - 0.5) * 0.4;
        blade.rotation.z = (Math.random() - 0.5) * 0.4;
        blade.scale.setScalar(0.7 + Math.random() * 0.6);
        patch.add(blade);
      }

      grassGroup.add(patch);
    }

    this.group.add(grassGroup);
  }

  createStarfield() {
    const starCount = 650;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      // Distribute on upper hemisphere
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.85 + 0.1); // Keep above horizon
      const radius = 80.0;

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      const brightness = 0.6 + Math.random() * 0.4;
      colors[i * 3] = brightness;
      colors[i * 3 + 1] = brightness * (0.9 + Math.random() * 0.1);
      colors[i * 3 + 2] = brightness * (0.95 + Math.random() * 0.05);
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.starMaterial = new THREE.PointsMaterial({
      size: 1.2,
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
      depthWrite: false
    });

    this.stars = new THREE.Points(geo, this.starMaterial);
    this.group.add(this.stars);
  }

  createCelestialBodies() {
    // 1. Moon
    const moonGroup = new THREE.Group();
    const moonGeo = new THREE.DodecahedronGeometry(2.8, 1);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xd6e5ff
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonGroup.position.set(-30, 45, -40);
    moonGroup.add(this.moonMesh);

    // Subtle moon glow halo
    const haloGeo = new THREE.CircleGeometry(4.2, 16);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x6e90e8,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.moonHalo = new THREE.Mesh(haloGeo, haloMat);
    this.moonHalo.lookAt(0, 0, 0);
    moonGroup.add(this.moonHalo);
    this.group.add(moonGroup);

    // 2. Sun (Daytime)
    const sunGroup = new THREE.Group();
    const sunGeo = new THREE.DodecahedronGeometry(3.5, 1);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xfff6cf
    });
    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunGroup.position.set(38, 48, 30);
    sunGroup.add(this.sunMesh);

    const sunHaloGeo = new THREE.CircleGeometry(5.8, 16);
    const sunHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffaa22,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.sunHalo = new THREE.Mesh(sunHaloGeo, sunHaloMat);
    this.sunHalo.lookAt(0, 0, 0);
    sunGroup.add(this.sunHalo);
    this.group.add(sunGroup);
  }

  setupLighting() {
    // Ambient Light
    this.ambientLight = new THREE.AmbientLight(
      this.currentPreset.ambientColor,
      this.currentPreset.ambientIntensity
    );
    this.group.add(this.ambientLight);

    // Moonlight Directional
    this.moonLight = new THREE.DirectionalLight(
      this.currentPreset.moonColor,
      this.currentPreset.moonIntensity
    );
    this.moonLight.position.set(-30, 45, -40);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.width = 1024;
    this.moonLight.shadow.mapSize.height = 1024;
    this.moonLight.shadow.camera.near = 5;
    this.moonLight.shadow.camera.far = 100;
    this.moonLight.shadow.camera.left = -22;
    this.moonLight.shadow.camera.right = 22;
    this.moonLight.shadow.camera.top = 22;
    this.moonLight.shadow.camera.bottom = -22;
    this.moonLight.shadow.bias = -0.001;
    this.group.add(this.moonLight);

    // Sunlight Directional
    this.sunLight = new THREE.DirectionalLight(
      this.currentPreset.sunColor,
      this.currentPreset.sunIntensity
    );
    this.sunLight.position.set(38, 48, 30);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 100;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.001;
    this.group.add(this.sunLight);

    // Fog
    this.scene.fog = new THREE.FogExp2(
      this.currentPreset.fogColor,
      this.currentPreset.fogDensity
    );
    this.scene.background = new THREE.Color(this.currentPreset.skyTop);
  }

  setTimeOfDay(presetName, durationSec = 1.8) {
    let target = null;
    if (typeof presetName === 'string') {
      const key = presetName.toLowerCase();
      target = TIME_PRESETS[key] || TIME_PRESETS.night;
    } else if (typeof presetName === 'number') {
      // 0 = night, 0.33 = dawn, 0.66 = day, 1.0 = dusk
      if (presetName < 0.25) target = TIME_PRESETS.night;
      else if (presetName < 0.5) target = TIME_PRESETS.dawn;
      else if (presetName < 0.75) target = TIME_PRESETS.day;
      else target = TIME_PRESETS.dusk;
    } else if (typeof presetName === 'object') {
      target = presetName;
    }

    if (!target) target = TIME_PRESETS.night;

    // Snapshot current active values
    this.fromPreset = { ...this.currentPreset };
    this.targetPreset = { ...target };
    this.transitionProgress = 0.0;
    this.transitionDuration = Math.max(0.2, durationSec);
  }

  update(delta, elapsed) {
    // 1. Smooth Day/Night Transition Lerp
    if (this.transitionProgress < 1.0) {
      this.transitionProgress += delta / this.transitionDuration;
      if (this.transitionProgress > 1.0) this.transitionProgress = 1.0;

      const p = this.transitionProgress;
      // Smooth cubic ease
      const ease = p * p * (3 - 2 * p);

      const from = this.fromPreset;
      const to = this.targetPreset;

      // Lerp colors
      const curSkyTop = new THREE.Color(from.skyTop).lerp(new THREE.Color(to.skyTop), ease);
      const curFog = new THREE.Color(from.fogColor).lerp(new THREE.Color(to.fogColor), ease);
      const curAmbCol = new THREE.Color(from.ambientColor).lerp(new THREE.Color(to.ambientColor), ease);
      const curMoonCol = new THREE.Color(from.moonColor).lerp(new THREE.Color(to.moonColor), ease);
      const curSunCol = new THREE.Color(from.sunColor).lerp(new THREE.Color(to.sunColor), ease);

      // Lerp intensities
      const curAmbInt = THREE.MathUtils.lerp(from.ambientIntensity, to.ambientIntensity, ease);
      const curFogDens = THREE.MathUtils.lerp(from.fogDensity, to.fogDensity, ease);
      const curMoonInt = THREE.MathUtils.lerp(from.moonIntensity, to.moonIntensity, ease);
      const curSunInt = THREE.MathUtils.lerp(from.sunIntensity, to.sunIntensity, ease);
      const curStarsOp = THREE.MathUtils.lerp(from.starsOpacity, to.starsOpacity, ease);

      // Apply to Three scene
      this.scene.background = curSkyTop;
      this.scene.fog.color = curFog;
      this.scene.fog.density = curFogDens;

      this.ambientLight.color = curAmbCol;
      this.ambientLight.intensity = curAmbInt;

      this.moonLight.color = curMoonCol;
      this.moonLight.intensity = curMoonInt;

      this.sunLight.color = curSunCol;
      this.sunLight.intensity = curSunInt;

      if (this.starMaterial) {
        this.starMaterial.opacity = curStarsOp;
      }

      // Hide or show celestial bodies based on intensity
      if (this.moonMesh) {
        this.moonMesh.parent.visible = curMoonInt > 0.05;
      }
      if (this.sunMesh) {
        this.sunMesh.parent.visible = curSunInt > 0.05;
      }

      // Record current state
      this.currentPreset.skyTop = curSkyTop.getHex();
      this.currentPreset.fogColor = curFog.getHex();
      this.currentPreset.fogDensity = curFogDens;
      this.currentPreset.ambientColor = curAmbCol.getHex();
      this.currentPreset.ambientIntensity = curAmbInt;
      this.currentPreset.moonIntensity = curMoonInt;
      this.currentPreset.sunIntensity = curSunInt;
      this.currentPreset.fireIntensityMult = THREE.MathUtils.lerp(
        from.fireIntensityMult,
        to.fireIntensityMult,
        ease
      );
    }

    // 2. Gentle tree sway in wind
    const sway = Math.sin(elapsed * 1.5) * 0.015;
    for (let i = 0; i < this.trees.length; i += 3) {
      this.trees[i].rotation.z = sway * (1.0 + (i % 3) * 0.2);
    }

    // 3. Twinkle stars
    if (this.stars && this.starMaterial.opacity > 0.05) {
      this.stars.rotation.y = elapsed * 0.003;
    }
  }

  getFireIntensityMultiplier() {
    return this.currentPreset.fireIntensityMult || 1.0;
  }

  getSeat(index) {
    if (index >= 0 && index < this.seats.length) {
      return this.seats[index];
    }
    return null;
  }

  assignSeat(playerId, preferredIndex = -1) {
    // If player already has a seat
    const existing = this.seats.find(s => s.playerId === playerId);
    if (existing) return existing;

    // Try preferred index
    if (preferredIndex >= 0 && preferredIndex < this.seats.length && !this.seats[preferredIndex].playerId) {
      this.seats[preferredIndex].playerId = playerId;
      return this.seats[preferredIndex];
    }

    // Find first vacant seat
    const vacant = this.seats.find(s => !s.playerId);
    if (vacant) {
      vacant.playerId = playerId;
      return vacant;
    }

    // Fallback: seat 0
    return this.seats[0];
  }

  releaseSeat(playerId) {
    const seat = this.seats.find(s => s.playerId === playerId);
    if (seat) {
      seat.playerId = null;
    }
  }

  destroy() {
    this.scene.remove(this.group);
  }
}
