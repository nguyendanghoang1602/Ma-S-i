/**
 * CameraController.js - Agrou First-Person Seated POV Camera Controller.
 * Anchors each player to their own seat around the campfire looking across the fire
 * at the other players. Eliminates orbital spinning; allows natural bounded head-look
 * (drag/touch) and slight lean-in zoom, plus smooth gaze focus on speakers/accused.
 */

import * as THREE_MODULE from 'three';
const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : THREE_MODULE;

export class CameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    // Mode: 'seat' (first-person seated POV) or 'lobby' (fixed scenic campfire view)
    this.mode = 'lobby';
    this.enableIdleDrift = false; // Never spin like a top!

    // Seat anchor state
    this.seatPosition = new THREE.Vector3(0, 0.74, 5.4);
    this.campfireCenter = new THREE.Vector3(0, 0.92, 0);

    // Base eye position & base forward look direction (from seat toward campfire)
    this.eyePos = new THREE.Vector3(0, 1.85, 5.15);
    this.baseYaw = 0;
    this.basePitch = -0.06;

    // Bounded head-look offsets (relative to baseYaw / basePitch)
    this.yawOffset = 0;
    this.targetYawOffset = 0;
    this.maxYawOffset = 1.18; // ~68 degrees left/right to scan the whole circle

    this.pitchOffset = 0;
    this.targetPitchOffset = 0;
    this.minPitchOffset = -0.35;
    this.maxPitchOffset = 0.42;

    // Subtle lean-in / FOV zoom
    this.baseFov = 54;
    this.fov = 54;
    this.targetFov = 54;
    this.minFov = 34;
    this.maxFov = 64;

    // Lobby fixed scenic pose (no spinning)
    this.lobbyPos = new THREE.Vector3(0, 3.8, 9.6);
    this.lobbyLookAt = new THREE.Vector3(0, 0.9, 0);

    // Interaction state
    this.isDragging = false;
    this.previousMousePosition = { x: 0, y: 0 };
    this.damping = 0.12;
    this.lastInteractionTime = 0;

    // Smooth look/focus transition
    this.isTransitioning = false;
    this.transitionProgress = 1.0;
    this.transitionDuration = 0.8;
    this.fromYawOffset = 0;
    this.toYawOffset = 0;
    this.fromPitchOffset = 0;
    this.toPitchOffset = 0;

    this.currentTarget = new THREE.Vector3(0, 0.92, 0);

    this.bindEvents();
    this.updateCameraPosition(true);
  }

  /**
   * Anchor the camera to a specific player's seat around the campfire.
   * Each player gets their own fixed first-person perspective looking across the fire.
   * @param {THREE.Vector3} seatPos - The player's seat world position
   * @param {THREE.Vector3} [lookAtCenter] - Campfire center target
   * @param {boolean} [instant=false]
   */
  setSeatAnchor(seatPos, lookAtCenter = null, instant = false) {
    if (!seatPos) return;
    this.mode = 'seat';
    this.seatPosition.copy(seatPos);
    if (lookAtCenter) {
      this.campfireCenter.copy(lookAtCenter);
    }

    // Compute inward direction from seat toward campfire center
    const toFire = new THREE.Vector3(
      this.campfireCenter.x - seatPos.x,
      0,
      this.campfireCenter.z - seatPos.z
    );
    const dist = toFire.length() || 1;
    toFire.divideScalar(dist);

    // Eye position sits right at seated head height, nudged slightly forward
    // so your own log/cloak never clips the near plane
    this.eyePos.set(
      seatPos.x + toFire.x * 0.35,
      seatPos.y + 0.88,
      seatPos.z + toFire.z * 0.35
    );

    // Base yaw facing directly across the fire
    this.baseYaw = Math.atan2(-toFire.x, -toFire.z);
    // Slight downward tilt to keep campfire + all opposite players framed comfortably
    const dy = this.campfireCenter.y - this.eyePos.y;
    this.basePitch = Math.atan2(dy, dist - 0.35);

    if (instant) {
      this.yawOffset = 0;
      this.targetYawOffset = 0;
      this.pitchOffset = 0;
      this.targetPitchOffset = 0;
      this.fov = this.baseFov;
      this.targetFov = this.baseFov;
      this.isTransitioning = false;
      this.updateCameraPosition(true);
    }
  }

  /**
   * Return to fixed scenic lobby view when not seated in a match.
   */
  setLobbyView() {
    this.mode = 'lobby';
    this.yawOffset = 0;
    this.targetYawOffset = 0;
    this.pitchOffset = 0;
    this.targetPitchOffset = 0;
    this.targetFov = 48;
    this.isTransitioning = false;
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

    // Look left/right and up/down naturally within bounded seat limits
    const yawLimit = this.mode === 'seat' ? this.maxYawOffset : 0.65;
    this.targetYawOffset = Math.max(
      -yawLimit,
      Math.min(yawLimit, this.targetYawOffset + deltaX * 0.0042)
    );
    this.targetPitchOffset = Math.max(
      this.minPitchOffset,
      Math.min(this.maxPitchOffset, this.targetPitchOffset - deltaY * 0.0032)
    );

    this.previousMousePosition = { x: e.clientX, y: e.clientY };
    this.lastInteractionTime = performance.now();
  }

  handleMouseUp() {
    this.isDragging = false;
  }

  handleWheel(e) {
    // Lean in / zoom via FOV without leaving your seat!
    this.targetFov = Math.max(
      this.minFov,
      Math.min(this.maxFov, this.targetFov + e.deltaY * 0.025)
    );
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

      const yawLimit = this.mode === 'seat' ? this.maxYawOffset : 0.65;
      this.targetYawOffset = Math.max(
        -yawLimit,
        Math.min(yawLimit, this.targetYawOffset + deltaX * 0.005)
      );
      this.targetPitchOffset = Math.max(
        this.minPitchOffset,
        Math.min(this.maxPitchOffset, this.targetPitchOffset - deltaY * 0.004)
      );

      this.previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      this.lastInteractionTime = performance.now();
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (this.touchDistance) {
        const deltaDist = this.touchDistance - dist;
        this.targetFov = Math.max(
          this.minFov,
          Math.min(this.maxFov, this.targetFov + deltaDist * 0.06)
        );
      }
      this.touchDistance = dist;
    }
  }

  handleTouchEnd() {
    this.isDragging = false;
    this.touchDistance = null;
  }

  /**
   * Smoothly turn your gaze from your own seat toward a target player across the fire.
   * Never teleports your camera out of your seat!
   */
  focusOn(position, lookAt = null, durationSec = 0.8) {
    if (!position) return;

    const targetPoint = lookAt
      ? lookAt.clone()
      : position.clone().add(new THREE.Vector3(0, 0.72, 0));

    const camOrigin = this.mode === 'seat' ? this.eyePos : this.lobbyPos;
    const dir = targetPoint.clone().sub(camOrigin);
    const horizDist = Math.hypot(dir.x, dir.z) || 1;

    // Ignore if focusing on own seat (dist ~ 0)
    if (horizDist < 1.0) {
      this.resetOverview(durationSec);
      return;
    }

    const desiredYaw = Math.atan2(-dir.x, -dir.z);
    const desiredPitch = Math.atan2(dir.y, horizDist);

    const baseYaw = this.mode === 'seat' ? this.baseYaw : 0;
    const basePitch = this.mode === 'seat'
      ? this.basePitch
      : Math.atan2(this.lobbyLookAt.y - this.lobbyPos.y, Math.hypot(this.lobbyLookAt.x - this.lobbyPos.x, this.lobbyLookAt.z - this.lobbyPos.z));

    // Normalize angle difference to [-PI, PI]
    let diffYaw = desiredYaw - baseYaw;
    while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
    while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;

    const yawLimit = this.mode === 'seat' ? this.maxYawOffset : 0.75;
    this.toYawOffset = Math.max(-yawLimit, Math.min(yawLimit, diffYaw));
    this.toPitchOffset = Math.max(
      this.minPitchOffset,
      Math.min(this.maxPitchOffset, desiredPitch - basePitch)
    );

    this.fromYawOffset = this.yawOffset;
    this.fromPitchOffset = this.pitchOffset;
    this.isTransitioning = true;
    this.transitionProgress = 0;
    this.transitionDuration = Math.max(0.25, durationSec);
    this.targetFov = 46; // Slight lean-in focus
  }

  /**
   * Smoothly center gaze back onto the campfire across from your seat.
   */
  resetOverview(durationSec = 0.8) {
    this.fromYawOffset = this.yawOffset;
    this.fromPitchOffset = this.pitchOffset;
    this.toYawOffset = 0;
    this.toPitchOffset = 0;
    this.isTransitioning = true;
    this.transitionProgress = 0;
    this.transitionDuration = Math.max(0.25, durationSec);
    this.targetFov = this.mode === 'seat' ? this.baseFov : 48;
  }

  update(delta) {
    // 1. Programmatic Gaze Transition (still anchored in your seat!)
    if (this.isTransitioning) {
      this.transitionProgress += delta / this.transitionDuration;
      if (this.transitionProgress >= 1.0) {
        this.transitionProgress = 1.0;
        this.isTransitioning = false;
      }

      const p = this.transitionProgress;
      const ease = p * p * (3 - 2 * p);

      this.yawOffset = THREE.MathUtils.lerp(this.fromYawOffset, this.toYawOffset, ease);
      this.pitchOffset = THREE.MathUtils.lerp(this.fromPitchOffset, this.toPitchOffset, ease);
      this.targetYawOffset = this.yawOffset;
      this.targetPitchOffset = this.pitchOffset;
    } else {
      // 2. Smooth Damping to user's look angle (NO idle spinning!)
      this.yawOffset += (this.targetYawOffset - this.yawOffset) * this.damping;
      this.pitchOffset += (this.targetPitchOffset - this.pitchOffset) * this.damping;
    }

    // 3. Smooth FOV lean-in zoom
    if (Math.abs(this.targetFov - this.fov) > 0.05) {
      this.fov += (this.targetFov - this.fov) * this.damping;
      if (this.camera && typeof this.camera.updateProjectionMatrix === 'function') {
        this.camera.fov = this.fov;
        this.camera.updateProjectionMatrix();
      }
    }

    this.updateCameraPosition(false);
  }

  updateCameraPosition(instant = false) {
    if (!this.camera) return;

    if (this.mode === 'seat') {
      this.camera.position.copy(this.eyePos);
      const yaw = this.baseYaw + this.yawOffset;
      const pitch = this.basePitch + this.pitchOffset;

      const cosPitch = Math.cos(pitch);
      const lookDir = new THREE.Vector3(
        -Math.sin(yaw) * cosPitch,
        Math.sin(pitch),
        -Math.cos(yaw) * cosPitch
      );
      this.currentTarget.copy(this.eyePos).add(lookDir.multiplyScalar(6.0));
      this.camera.lookAt(this.currentTarget);
    } else {
      // Fixed cozy scenic campfire view in lobby (no spinning!)
      this.camera.position.copy(this.lobbyPos);
      const baseDir = this.lobbyLookAt.clone().sub(this.lobbyPos);
      const dist = baseDir.length() || 1;
      const baseYaw = Math.atan2(-baseDir.x, -baseDir.z);
      const basePitch = Math.atan2(baseDir.y, Math.hypot(baseDir.x, baseDir.z));

      const yaw = baseYaw + this.yawOffset;
      const pitch = basePitch + this.pitchOffset;
      const cosPitch = Math.cos(pitch);
      const lookDir = new THREE.Vector3(
        -Math.sin(yaw) * cosPitch,
        Math.sin(pitch),
        -Math.cos(yaw) * cosPitch
      );
      this.currentTarget.copy(this.lobbyPos).add(lookDir.multiplyScalar(dist));
      this.camera.lookAt(this.currentTarget);
    }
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
