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
    this.lanterns = [];
    this.stars = null;
    this.starMaterial = null;
    this.fireflies = null;
    this.firefliesMaterial = null;
    this.fireflyBasePositions = null;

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
    this.createAgrouProps();
    this.createFireflies();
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

  createSeatingLogs(seatCount = SCENE_CONFIG.SEATING_CAPACITY) {
    if (!this.seatsGroup) {
      this.seatsGroup = new THREE.Group();
      this.seatsGroup.name = 'SeatingLogs';
      this.group.add(this.seatsGroup);
    }

    this.layoutSeats(seatCount);
  }

  /**
   * Dynamically arranges wooden seating logs in a perfectly balanced 360-degree circle
   * for any number of players (4..16).
   * @param {number} count
   */
  layoutSeats(count) {
    const safeCount = Math.max(4, Math.min(SCENE_CONFIG.SEATING_CAPACITY, count || SCENE_CONFIG.SEATING_CAPACITY));

    // Preserve previous playerId assignments by seat index if resizing
    const prevAssignments = this.seats.map(s => s.playerId);

    // Clear existing log meshes
    while (this.seatsGroup.children.length > 0) {
      this.seatsGroup.remove(this.seatsGroup.children[0]);
    }
    this.seats = [];

    // Adapt circle radius smoothly for player count so circle stays cozy & balanced
    const radius = safeCount <= 6 ? 4.6 : (safeCount <= 10 ? 5.2 : 5.8);

    const logGeo = new THREE.CylinderGeometry(
      SCENE_CONFIG.LOG_RADIUS,
      SCENE_CONFIG.LOG_RADIUS * 1.03,
      SCENE_CONFIG.LOG_LENGTH,
      16
    );
    const logMat = new THREE.MeshStandardMaterial({
      color: 0x4f321e,
      roughness: 0.85,
      flatShading: false
    });

    const cutEndMat = new THREE.MeshStandardMaterial({
      color: 0xd9ad7c,
      roughness: 0.72,
      flatShading: false
    });

    const materials = [logMat, cutEndMat, cutEndMat];
    const stumpGeo = new THREE.CylinderGeometry(0.11, 0.13, SCENE_CONFIG.LOG_HEIGHT, 12);

    for (let i = 0; i < safeCount; i++) {
      // Start at bottom/front (+Z) and space evenly around full 360 circle
      const angle = (i / safeCount) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      const seatContainer = new THREE.Group();
      seatContainer.position.set(x, 0, z);

      const log = new THREE.Mesh(logGeo, materials);
      log.rotation.z = Math.PI / 2;
      log.position.y = SCENE_CONFIG.LOG_HEIGHT;
      log.castShadow = true;
      log.receiveShadow = true;

      seatContainer.rotation.y = -angle + Math.PI / 2;
      seatContainer.add(log);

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

      const sitPosition = new THREE.Vector3(x, SCENE_CONFIG.LOG_HEIGHT + 0.38, z);
      const lookAtCenterAngle = Math.atan2(-x, -z);

      this.seats.push({
        index: i,
        position: sitPosition,
        rotationY: lookAtCenterAngle,
        container: seatContainer,
        playerId: prevAssignments[i] || null
      });

      this.seatsGroup.add(seatContainer);
    }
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

    // Trunk (smooth)
    const trunkHeight = 1.6 + Math.random() * 0.6;
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, trunkHeight, 10);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x3b2618,
      roughness: 0.9,
      flatShading: false
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = trunkHeight / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // 4 Tiers of smooth rounded foliage cones
    const foliageColors = [0x15301d, 0x1d4026, 0x193821, 0x112718];
    const tiers = 4;
    let tierY = trunkHeight * 0.72;
    let coneRadius = 1.75;
    let coneHeight = 1.75;

    for (let t = 0; t < tiers; t++) {
      const coneGeo = new THREE.ConeGeometry(coneRadius, coneHeight, 14);
      const folColor = foliageColors[(t + Math.floor(Math.random() * 2)) % foliageColors.length];
      const coneMat = new THREE.MeshStandardMaterial({
        color: folColor,
        roughness: 0.85,
        flatShading: false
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
    const geo = new THREE.IcosahedronGeometry(0.95, 2);
    const gray = 0x4b4e54 + Math.floor((Math.random() - 0.5) * 0x141414);
    const mat = new THREE.MeshStandardMaterial({
      color: gray,
      roughness: 0.88,
      metalness: 0.05,
      flatShading: false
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

  createAgrouProps() {
    const propsGroup = new THREE.Group();
    propsGroup.name = 'AgrouProps';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x3b2416,
      roughness: 0.92,
      flatShading: true
    });
    const darkIronMat = new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      roughness: 0.7,
      metalness: 0.5,
      flatShading: true
    });
    const lanternGlassMat = new THREE.MeshBasicMaterial({
      color: 0xffb347
    });

    // 1. 4 Rustic Hanging Lantern Posts around the clearing edge
    const lanternAngles = [Math.PI * 0.2, Math.PI * 0.72, Math.PI * 1.28, Math.PI * 1.78];
    const postRadius = SCENE_CONFIG.SEATING_RADIUS + 2.3;

    lanternAngles.forEach((ang, idx) => {
      const post = new THREE.Group();
      const px = Math.cos(ang) * postRadius;
      const pz = Math.sin(ang) * postRadius;
      post.position.set(px, 0, pz);
      post.rotation.y = -ang + Math.PI / 2;

      // Vertical post
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.5, 6), woodMat);
      pole.position.y = 1.25;
      pole.castShadow = true;
      post.add(pole);

      // Crossbar arm pointing inward
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 5), woodMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(0, 2.35, 0.25);
      arm.castShadow = true;
      post.add(arm);

      // Hanging lantern body
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.24, 6), lanternGlassMat);
      lantern.position.set(0, 2.08, 0.52);
      post.add(lantern);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 6), darkIronMat);
      cap.position.set(0, 2.24, 0.52);
      post.add(cap);

      // Soft warm lantern point light (only on 2 opposite posts for performance)
      if (idx % 2 === 0) {
        const lLight = new THREE.PointLight(0xff9b38, 0.65, 8.0, 2.0);
        lLight.position.set(0, 2.0, 0.52);
        post.add(lLight);
        this.lanterns.push({ light: lLight, phase: idx * 1.7 });
      }

      propsGroup.add(post);
    });

    // 2. Iconic Agrou Village Signpost / Totem at background edge
    const totemGroup = new THREE.Group();
    const tAngle = -Math.PI * 0.52;
    const tRad = SCENE_CONFIG.SEATING_RADIUS + 3.1;
    totemGroup.position.set(Math.cos(tAngle) * tRad, 0, Math.sin(tAngle) * tRad);
    totemGroup.rotation.y = 0.2;

    const totemPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.1, 6), woodMat);
    totemPole.position.y = 1.55;
    totemPole.castShadow = true;
    totemGroup.add(totemPole);

    const signPlank1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.06), woodMat);
    signPlank1.position.set(0.25, 2.6, 0.08);
    signPlank1.rotation.z = -0.08;
    signPlank1.castShadow = true;
    totemGroup.add(signPlank1);

    const signPlank2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.06), woodMat);
    signPlank2.position.set(-0.2, 2.2, 0.08);
    signPlank2.rotation.z = 0.07;
    signPlank2.castShadow = true;
    totemGroup.add(signPlank2);

    propsGroup.add(totemGroup);

    // 3. Low-poly Woodland Mushrooms near outer logs & rocks
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.85, flatShading: true });
    const capColors = [0xc93b2b, 0xd48b28, 0x9c462e];
    for (let m = 0; m < 14; m++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = SCENE_CONFIG.SEATING_RADIUS + 1.4 + Math.random() * 4.5;
      const mush = new THREE.Group();
      mush.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);

      const scale = 0.6 + Math.random() * 0.65;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * scale, 0.04 * scale, 0.14 * scale, 5), stemMat);
      stem.position.y = 0.07 * scale;
      mush.add(stem);

      const capMat = new THREE.MeshStandardMaterial({
        color: capColors[m % capColors.length],
        roughness: 0.75,
        flatShading: true
      });
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11 * scale, 0.09 * scale, 6), capMat);
      cap.position.y = 0.16 * scale;
      mush.add(cap);

      propsGroup.add(mush);
    }

    this.group.add(propsGroup);
  }

  createFireflies() {
    const count = 55;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    this.fireflyBasePositions = [];

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = SCENE_CONFIG.SEATING_RADIUS + 1.0 + Math.random() * 10.0;
      const x = Math.cos(ang) * rad;
      const y = 0.4 + Math.random() * 2.8;
      const z = Math.sin(ang) * rad;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      this.fireflyBasePositions.push({
        x, y, z,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 0.9
      });
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.firefliesMaterial = new THREE.PointsMaterial({
      color: 0xd8ff78,
      size: 0.14,
      transparent: true,
      opacity: this.currentPreset.firefliesOpacity ?? 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.fireflies = new THREE.Points(geo, this.firefliesMaterial);
    this.group.add(this.fireflies);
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
    // 1. Smooth Glowing Full Moon
    const moonGroup = new THREE.Group();
    const moonGeo = new THREE.SphereGeometry(2.8, 24, 24);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xe3eeff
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
      const curFirefliesOp = THREE.MathUtils.lerp(
        from.firefliesOpacity ?? 0.5,
        to.firefliesOpacity ?? 0.5,
        ease
      );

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
      if (this.firefliesMaterial) {
        this.firefliesMaterial.opacity = curFirefliesOp;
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
      this.stars.rotation.y = elapsed * 0.002;
    }

    // 4. Drift Fireflies gently in the clearing
    if (this.fireflies && this.firefliesMaterial && this.firefliesMaterial.opacity > 0.05) {
      const posAttr = this.fireflies.geometry.attributes.position;
      if (posAttr && this.fireflyBasePositions) {
        for (let i = 0; i < this.fireflyBasePositions.length; i++) {
          const base = this.fireflyBasePositions[i];
          const t = elapsed * base.speed + base.phase;
          posAttr.array[i * 3] = base.x + Math.sin(t * 0.9) * 0.45;
          posAttr.array[i * 3 + 1] = base.y + Math.sin(t * 1.4) * 0.25;
          posAttr.array[i * 3 + 2] = base.z + Math.cos(t * 0.8) * 0.45;
        }
        posAttr.needsUpdate = true;
      }
    }

    // 5. Subtle warm lantern flicker
    if (this.lanterns && this.lanterns.length > 0) {
      for (let i = 0; i < this.lanterns.length; i++) {
        const l = this.lanterns[i];
        l.light.intensity = 0.6 + Math.sin(elapsed * 7.0 + l.phase) * 0.12;
      }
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
