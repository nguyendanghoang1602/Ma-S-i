/**
 * CameraController.js - Smooth orbital camera controls tailored for Agrou campfire scene.
 * Supports mouse drag, touch swipe/pinch zoom, smooth damping, cinematic focus transitions,
 * and idle drift.
 */

import * as THREE_MODULE from 'three';
const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : THREE_MODULE;

export class CameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    // Spherical coordinates
    this.radius = 13.8;
    this.targetRadius = 13.8;
    this.minRadius = 6.0;
    this.maxRadius = 26.0;

    this.theta = 0.6; // Azimuthal
    this.targetTheta = 0.6;

    this.phi = Math.PI / 4.8; // Polar
    this.targetPhi = Math.PI / 4.8;
    this.minPhi = 0.15;
    this.maxPhi = Math.PI / 2.3;

    // LookAt center target
    this.target = new THREE.Vector3(0, 0.8, 0);
    this.currentTarget = new THREE.Vector3(0, 0.8, 0);

    // Interaction flags
    this.isDragging = false;
    this.previousMousePosition = { x: 0, y: 0 };
    this.damping = 0.08;
    this.enableIdleDrift = true;
    this.lastInteractionTime = 0;

    // Focus transition
    this.isTransitioning = false;
    this.transitionProgress = 1.0;
    this.transitionDuration = 1.5;
    this.fromCamPos = new THREE.Vector3();
    this.toCamPos = new THREE.Vector3();
    this.fromTarget = new THREE.Vector3();
    this.toTarget = new THREE.Vector3();

    this.bindEvents();
    this.updateCameraPosition(true);
  }

  bindEvents() {
    if (typeof window === 'undefined' || !this.domElement) return;

    this.onMouseDown = this.handleMouseDown.bind(this);
    this.onMouseMove = this.handleMouseMove.bind(this);
    this.onMouseUp = this.handleMouseUp.bind(this);
    this.onWheel = this.handleWheel.bind(this);

    this.onTouchStart = this.handleTouchStart.bind(this);
    this.onTouchMove = this.handleTouchMove.bind(this);
    this.onTouchEnd = this.handleTouchEnd.bind(this);

    const el = this.domElement;
    el.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    el.addEventListener('wheel', this.onWheel, { passive: true });

    el.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: true });
    window.addEventListener('touchend', this.onTouchEnd);
  }

  handleMouseDown(e) {
    if (e.button === 0 || e.button === 2) {
      this.isDragging = true;
      this.previousMousePosition = { x: e.clientX, y: e.clientY };
      this.lastInteractionTime = performance.now();
      this.isTransitioning = false;
    }
  }

  handleMouseMove(e) {
    if (!this.isDragging) return;

    const deltaX = e.clientX - this.previousMousePosition.x;
    const deltaY = e.clientY - this.previousMousePosition.y;

    this.targetTheta -= deltaX * 0.005;
    this.targetPhi += deltaY * 0.004;

    this.targetPhi = Math.max(this.minPhi, Math.min(this.maxPhi, this.targetPhi));

    this.previousMousePosition = { x: e.clientX, y: e.clientY };
    this.lastInteractionTime = performance.now();
  }

  handleMouseUp() {
    this.isDragging = false;
  }

  handleWheel(e) {
    this.targetRadius += e.deltaY * 0.012;
    this.targetRadius = Math.max(this.minRadius, Math.min(this.maxRadius, this.targetRadius));
    this.lastInteractionTime = performance.now();
    this.isTransitioning = false;
  }

  handleTouchStart(e) {
    if (e.touches.length === 1) {
      this.isDragging = true;
      this.previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      this.lastInteractionTime = performance.now();
      this.isTransitioning = false;
    } else if (e.touches.length === 2) {
      this.touchDistance = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }

  handleTouchMove(e) {
    if (e.touches.length === 1 && this.isDragging) {
      const deltaX = e.touches[0].clientX - this.previousMousePosition.x;
      const deltaY = e.touches[0].clientY - this.previousMousePosition.y;

      this.targetTheta -= deltaX * 0.006;
      this.targetPhi += deltaY * 0.005;
      this.targetPhi = Math.max(this.minPhi, Math.min(this.maxPhi, this.targetPhi));

      this.previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      this.lastInteractionTime = performance.now();
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (this.touchDistance) {
        const deltaDist = this.touchDistance - dist;
        this.targetRadius += deltaDist * 0.03;
        this.targetRadius = Math.max(this.minRadius, Math.min(this.maxRadius, this.targetRadius));
      }
      this.touchDistance = dist;
    }
  }

  handleTouchEnd() {
    this.isDragging = false;
    this.touchDistance = null;
  }

  focusOn(position, lookAt = null, durationSec = 1.2) {
    this.isTransitioning = true;
    this.transitionProgress = 0;
    this.transitionDuration = Math.max(0.3, durationSec);

    this.fromCamPos.copy(this.camera.position);
    this.fromTarget.copy(this.currentTarget);

    if (lookAt) {
      this.toTarget.copy(lookAt);
    } else {
      this.toTarget.copy(position).add(new THREE.Vector3(0, 0.4, 0));
    }

    // Camera offset slightly back and elevated from target
    const offset = new THREE.Vector3(0, 1.8, 3.8);
    this.toCamPos.copy(position).add(offset);
  }

  resetOverview(durationSec = 1.4) {
    this.isTransitioning = true;
    this.transitionProgress = 0;
    this.transitionDuration = Math.max(0.3, durationSec);

    this.fromCamPos.copy(this.camera.position);
    this.fromTarget.copy(this.currentTarget);

    this.targetRadius = 13.8;
    this.targetPhi = Math.PI / 4.8;
    this.toTarget.set(0, 0.8, 0);

    // Compute spherical target position
    const sinPhi = Math.sin(this.targetPhi);
    const cosPhi = Math.cos(this.targetPhi);
    const sinTheta = Math.sin(this.targetTheta);
    const cosTheta = Math.cos(this.targetTheta);

    this.toCamPos.set(
      this.targetRadius * sinPhi * sinTheta,
      this.targetRadius * cosPhi + 0.8,
      this.targetRadius * sinPhi * cosTheta
    );
  }

  update(delta) {
    // 1. Programmatic Transition
    if (this.isTransitioning) {
      this.transitionProgress += delta / this.transitionDuration;
      if (this.transitionProgress >= 1.0) {
        this.transitionProgress = 1.0;
        this.isTransitioning = false;
      }

      const p = this.transitionProgress;
      const ease = p * p * (3 - 2 * p); // smoothstep

      this.camera.position.lerpVectors(this.fromCamPos, this.toCamPos, ease);
      this.currentTarget.lerpVectors(this.fromTarget, this.toTarget, ease);
      this.camera.lookAt(this.currentTarget);
      return;
    }

    // 2. Idle Drift when inactive
    const timeSinceInteraction = (performance.now() - this.lastInteractionTime) / 1000;
    if (this.enableIdleDrift && !this.isDragging && timeSinceInteraction > 3.0) {
      this.targetTheta += delta * 0.04;
    }

    // 3. Smooth Damping to target angles & radius
    this.theta += (this.targetTheta - this.theta) * this.damping;
    this.phi += (this.targetPhi - this.phi) * this.damping;
    this.radius += (this.targetRadius - this.radius) * this.damping;
    this.currentTarget.lerp(this.target, this.damping);

    this.updateCameraPosition(false);
  }

  updateCameraPosition(instant = false) {
    const sinPhi = Math.sin(this.phi);
    const cosPhi = Math.cos(this.phi);
    const sinTheta = Math.sin(this.theta);
    const cosTheta = Math.cos(this.theta);

    const x = this.radius * sinPhi * sinTheta + this.currentTarget.x;
    const y = this.radius * cosPhi + this.currentTarget.y;
    const z = this.radius * sinPhi * cosTheta + this.currentTarget.z;

    if (instant) {
      this.camera.position.set(x, y, z);
    } else {
      this.camera.position.set(x, y, z);
    }
    this.camera.lookAt(this.currentTarget);
  }

  destroy() {
    const el = this.domElement;
    if (typeof window === 'undefined' || !el) return;

    el.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    el.removeEventListener('wheel', this.onWheel);

    el.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchmove', this.onTouchMove);
    window.removeEventListener('touchend', this.onTouchEnd);
  }
}
