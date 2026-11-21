/**
 * VoteEffects.js - 3D Low-poly voting arrows, ballistic flight arcs,
 * glowing impact burst rings, hovering pointer arrows, and vote tally badges.
 */

import * as THREE_MODULE from 'three';
const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : THREE_MODULE;

export class VoteEffects {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'VoteEffects';

    this.activeAnimations = [];
    this.settledArrows = [];
    this.impactParticles = [];

    this.scene.add(this.group);
  }

  playVoteAnimation(voterPos, targetPos, voterId, targetId, color = 0xff3b30) {
    // Remove previous vote from this voter if any
    this.removeVoteFromVoter(voterId);

    const start = voterPos.clone().add(new THREE.Vector3(0, 0.8, 0));
    const end = targetPos.clone().add(new THREE.Vector3(0, 0.9, 0));

    // Midpoint elevated for high dramatic arc
    const mid = start.clone().lerp(end, 0.5);
    const dist = start.distanceTo(end);
    mid.y += Math.max(1.8, dist * 0.28);

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

    // Build stylized low-poly glowing arrow
    const arrowGroup = this.buildArrowMesh(color);
    arrowGroup.position.copy(start);
    this.group.add(arrowGroup);

    const anim = {
      arrowGroup,
      curve,
      progress: 0,
      duration: Math.max(0.6, Math.min(1.2, dist * 0.08)),
      voterId,
      targetId,
      targetPos: end,
      color,
      isSettled: false
    };

    this.activeAnimations.push(anim);
    return anim;
  }

  buildArrowMesh(color) {
    const arrowGroup = new THREE.Group();

    // Shaft
    const shaftGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 5);
    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x4a3b32,
      roughness: 0.8,
      flatShading: true
    });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.z = -0.45;
    shaft.rotation.x = Math.PI / 2;
    shaft.castShadow = true;
    arrowGroup.add(shaft);

    // Glowing arrowhead
    const headGeo = new THREE.ConeGeometry(0.12, 0.32, 5);
    const headMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.8,
      roughness: 0.4,
      flatShading: true
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.rotation.x = -Math.PI / 2;
    head.castShadow = true;
    arrowGroup.add(head);

    // Feather fletching at back
    const fletchMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide
    });
    const fletchGeo = new THREE.PlaneGeometry(0.16, 0.22);
    const fletch1 = new THREE.Mesh(fletchGeo, fletchMat);
    fletch1.position.z = -0.8;
    arrowGroup.add(fletch1);

    const fletch2 = new THREE.Mesh(fletchGeo, fletchMat);
    fletch2.position.z = -0.8;
    fletch2.rotation.z = Math.PI / 2;
    arrowGroup.add(fletch2);

    return arrowGroup;
  }

  createImpactBurst(pos, color) {
    // Glowing expanding impact ring
    const ringGeo = new THREE.RingGeometry(0.15, 0.35, 16);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.rotation.x = -Math.PI / 2;
    this.group.add(ring);

    this.impactParticles.push({
      mesh: ring,
      progress: 0,
      duration: 0.5,
      maxScale: 2.2,
      justCreated: true
    });
  }

  removeVoteFromVoter(voterId) {
    // Remove from active animations
    for (let i = this.activeAnimations.length - 1; i >= 0; i--) {
      if (this.activeAnimations[i].voterId === voterId) {
        this.group.remove(this.activeAnimations[i].arrowGroup);
        this.activeAnimations.splice(i, 1);
      }
    }
    // Remove from settled arrows
    for (let j = this.settledArrows.length - 1; j >= 0; j--) {
      if (this.settledArrows[j].voterId === voterId) {
        this.group.remove(this.settledArrows[j].arrowGroup);
        this.settledArrows.splice(j, 1);
      }
    }
  }

  clearVotes() {
    for (let i = 0; i < this.activeAnimations.length; i++) {
      this.group.remove(this.activeAnimations[i].arrowGroup);
    }
    this.activeAnimations = [];

    for (let j = 0; j < this.settledArrows.length; j++) {
      this.group.remove(this.settledArrows[j].arrowGroup);
    }
    this.settledArrows = [];

    for (let k = 0; k < this.impactParticles.length; k++) {
      this.group.remove(this.impactParticles[k].mesh);
    }
    this.impactParticles = [];
  }

  update(delta, elapsed) {
    // 1. Advance in-flight arrows
    for (let i = this.activeAnimations.length - 1; i >= 0; i--) {
      const anim = this.activeAnimations[i];
      anim.progress += delta / anim.duration;

      if (anim.progress >= 1.0) {
        anim.progress = 1.0;
        // Impact!
        this.createImpactBurst(anim.targetPos, anim.color);

        // Convert to settled hovering pointer
        anim.isSettled = true;
        anim.baseY = anim.targetPos.y + 0.6;
        anim.bobPhase = Math.random() * Math.PI * 2;

        // Position arrow pointing down at target
        anim.arrowGroup.position.copy(anim.targetPos).add(new THREE.Vector3(0, 0.7, 0));
        anim.arrowGroup.rotation.set(Math.PI / 2, 0, 0);

        this.settledArrows.push(anim);
        this.activeAnimations.splice(i, 1);
      } else {
        const point = anim.curve.getPointAt(anim.progress);
        const tangent = anim.curve.getTangentAt(anim.progress);

        anim.arrowGroup.position.copy(point);
        anim.arrowGroup.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          tangent.normalize()
        );
      }
    }

    // 2. Animate settled hovering arrows
    for (let j = 0; j < this.settledArrows.length; j++) {
      const settled = this.settledArrows[j];
      const bob = Math.sin(elapsed * 4.0 + settled.bobPhase) * 0.1;
      settled.arrowGroup.position.y = settled.baseY + bob;
      settled.arrowGroup.rotation.y = elapsed * 1.5;
    }

    // 3. Impact Particle fade
    for (let k = this.impactParticles.length - 1; k >= 0; k--) {
      const part = this.impactParticles[k];
      if (part.justCreated) {
        part.justCreated = false;
        continue;
      }
      part.progress += delta / part.duration;
      if (part.progress >= 1.0) {
        this.group.remove(part.mesh);
        this.impactParticles.splice(k, 1);
      } else {
        const s = 1.0 + part.progress * part.maxScale;
        part.mesh.scale.set(s, s, 1);
        part.mesh.material.opacity = (1.0 - part.progress) * 0.9;
      }
    }
  }

  destroy() {
    this.clearVotes();
    this.scene.remove(this.group);
  }
}
