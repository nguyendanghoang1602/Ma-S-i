/**
 * Automated Verification Test for 3D Three.js Campfire Experience
 */

import assert from 'node:assert';
import * as THREE from 'three';
import {
  SCENE_CONFIG,
  TIME_PRESETS,
  PLAYER_COLORS,
  ROLE_ICONS,
  Campfire,
  Environment,
  PlayerAvatar,
  VoteEffects,
  CameraController,
  ThreeScene
} from '../client/src/three/index.js';

console.log('🧪 Starting 3D Three.js Component Verification...');

// 1. Constants Verification
console.log('  Testing constants & presets...');
assert(SCENE_CONFIG.SEATING_CAPACITY === 16, 'Seating capacity should be 16');
assert(SCENE_CONFIG.CAMPFIRE_RADIUS > 0, 'Campfire radius should be positive');
assert(TIME_PRESETS.night && TIME_PRESETS.day && TIME_PRESETS.dawn && TIME_PRESETS.dusk, 'All time presets present');
assert(PLAYER_COLORS.length === 16, '16 distinct player colors defined');
assert(ROLE_ICONS.WEREWOLF === '🐺', 'Role icons properly defined');
console.log('  ✅ Constants verified.');

// 2. Campfire Verification
console.log('  Testing Campfire component...');
const scene = new THREE.Scene();
const campfire = new Campfire(scene);
assert(campfire.group instanceof THREE.Group, 'Campfire group created');
assert(campfire.light instanceof THREE.PointLight, 'Flickering PointLight created');
assert(campfire.flameMeshes.length > 0, 'Flame meshes created');
assert(campfire.sparks instanceof THREE.Points, 'Spark particle system created');
assert(campfire.smokeParticles.length > 0, 'Smoke particles created');

// Test update loop
campfire.update(0.016, 1.5);
assert(campfire.light.intensity > 0, 'Light intensity active after update');
campfire.setIntensityMultiplier(0.7);
assert(campfire.intensityMultiplier === 0.7, 'Intensity multiplier updated');
console.log('  ✅ Campfire verified.');

// 3. Environment Verification
console.log('  Testing Environment component...');
const env = new Environment(scene);
assert(env.group instanceof THREE.Group, 'Environment group created');
assert(env.seats.length === 16, '16 wooden seating logs generated');
assert(env.trees.length > 0, 'Forest pine trees generated');
assert(env.rocks.length > 0, 'Low-poly rocks generated');
assert(env.moonLight instanceof THREE.DirectionalLight, 'Moonlight directional light created');
assert(env.sunLight instanceof THREE.DirectionalLight, 'Sunlight directional light created');

// Test seating allocation
const seat1 = env.assignSeat('player-1', 0);
assert(seat1 && seat1.playerId === 'player-1', 'Seat 0 assigned to player-1');
assert(seat1.position instanceof THREE.Vector3, 'Seat position is a Vector3');

const seat2 = env.assignSeat('player-2');
assert(seat2 && seat2.playerId === 'player-2' && seat2.index !== seat1.index, 'Next vacant seat assigned');

env.releaseSeat('player-1');
assert(seat1.playerId === null, 'Seat released properly');

// Test time of day transitions
env.setTimeOfDay('day', 1.0);
assert(env.targetPreset.name === 'day', 'Target preset set to day');
env.update(0.5, 2.0);
env.update(0.6, 2.6);
assert(env.transitionProgress === 1.0, 'Transition completed');
// Test balanced dynamic circle seating for 6 players
env.layoutSeats(6);
assert(env.seats.length === 6, 'Dynamic layoutSeats(6) generates 6 balanced seats');
const angle0 = Math.atan2(env.seats[0].position.z, env.seats[0].position.x);
const angle3 = Math.atan2(env.seats[3].position.z, env.seats[3].position.x);
const dotOpposite = env.seats[0].position.x * env.seats[3].position.x + env.seats[0].position.z * env.seats[3].position.z;
assert(dotOpposite < 0, 'Opposite seats in 6-player circle face each other across the fire');
env.layoutSeats(16); // Restore 16 for remaining checks
console.log('  ✅ Environment verified.');

// 4. PlayerAvatar Verification
console.log('  Testing PlayerAvatar component...');
const dummyPlayerData = {
  id: 'p123',
  name: 'WolfHunter',
  color: '#e74c3c',
  role: 'VILLAGER',
  isAlive: true,
  isSpeaking: false,
  isHost: true
};
const dummySeat = env.seats[3];
const avatar = new PlayerAvatar(dummyPlayerData, dummySeat, scene);

assert(avatar.group instanceof THREE.Group, 'Avatar 3D group created');
assert(avatar.aliveModelGroup.visible === true, 'Alive avatar visible');
assert(avatar.tombstoneGroup.visible === false, 'Tombstone hidden while alive');
assert(avatar.hitboxMesh instanceof THREE.Mesh, 'Click hitbox created');
assert(avatar.hitboxMesh.userData.playerId === 'p123', 'Hitbox tagged with playerId');

// Test update loop
avatar.update(0.016, 1.0, null);

// Test speaking indicator
avatar.setSpeaking(true);
assert(avatar.isSpeaking === true, 'Speaking state set');
avatar.update(0.016, 1.2, null);

// Test death / tombstone transition
avatar.setAlive(false);
assert(avatar.isAlive === false, 'Avatar marked dead');
assert(avatar.aliveModelGroup.visible === false, 'Alive avatar model hidden');
assert(avatar.tombstoneGroup.visible === true, 'Tombstone visible upon death');
avatar.update(0.016, 1.5, null);

// Test highlight
avatar.highlight(0x00ff00, 2.0);
assert(avatar.isHighlighted === true, 'Avatar highlighted');

// Test updateData
avatar.updateData({ name: 'WolfHunter_Revived', isAlive: true, role: 'HUNTER' });
assert(avatar.isAlive === true, 'Revived successfully');
assert(avatar.player.role === 'HUNTER', 'Role updated to HUNTER');

// Test Agrou sleep, wolf mode, pointing, and local player hiding
avatar.setSleeping(true);
assert(avatar.isSleeping === true, 'Avatar sleeping state set');
avatar.update(0.05, 1.8, null);

avatar.setWolfMode(true);
assert(avatar.isWolfMode === true, 'Werewolf glowing red eyes mode enabled');
assert(avatar.wolfEarsGroup.visible === true, 'Werewolf ears visible in wolf mode');

avatar.pointAt(new THREE.Vector3(-4, 0.5, -3));
assert(avatar.isPointing === true, 'Avatar pointing at target');
avatar.update(0.1, 2.0, null);
avatar.clearPointing();
assert(avatar.isPointing === false, 'Avatar pointing cleared');

avatar.setIsLocalPlayer(true);
assert(avatar.aliveModelGroup.visible === false, 'Local player avatar hidden for unobstructed first-person POV');
avatar.setPiPVisible(true);
assert(avatar.aliveModelGroup.visible === true, 'Local player avatar revealed during top-left Self-View PiP pass');
avatar.setPiPVisible(false);
avatar.setIsLocalPlayer(false);
assert(avatar.aliveModelGroup.visible === true, 'Non-local avatar visible again');

avatar.updateData({ votesReceived: 2.5, isMayor: true });
assert(avatar.player.votesReceived === 2.5, 'Vote count (including 1.5 mayor weight) stored on avatar');
assert(avatar.player.isMayor === true, 'Mayor status stored on avatar');

avatar.setWolfAlly(true);
assert(avatar.player.isWolfAlly === true, 'Werewolf ally red nameplate flag set');
avatar.setWolfAlly(false);
assert(avatar.player.isWolfAlly === false, 'Werewolf ally flag cleared');
console.log('  ✅ PlayerAvatar verified.');

// 4b. CameraController Fixed Seat POV Verification
console.log('  Testing CameraController fixed seat POV...');
const testCam = new THREE.PerspectiveCamera(54, 1.6, 0.1, 200);
const camCtrl = new CameraController(testCam, null);
assert(camCtrl.enableIdleDrift === false, 'Idle orbital spinning must be disabled');
const initCamPos = testCam.position.clone();
camCtrl.update(2.0);
assert(testCam.position.distanceTo(initCamPos) < 0.001, 'Camera remains stationary without spinning');

camCtrl.setSeatAnchor(env.seats[0].position, new THREE.Vector3(0, 0.92, 0), true);
assert(camCtrl.mode === 'seat', 'Camera anchored to player seat');
const seatCamPos = testCam.position.clone();
camCtrl.update(3.0);
assert(testCam.position.distanceTo(seatCamPos) < 0.001, 'Seated player POV stays fixed at own seat');
camCtrl.focusOn(env.seats[8].position, null, 0.5);
camCtrl.update(0.6);
assert(testCam.position.distanceTo(seatCamPos) < 0.001, 'Focusing turns gaze without leaving seat');
console.log('  ✅ CameraController fixed seat POV verified.');

// 5. VoteEffects Verification
console.log('  Testing VoteEffects component...');
const voteEffects = new VoteEffects(scene);
const vPos = new THREE.Vector3(5, 0.5, 5);
const tPos = new THREE.Vector3(-5, 0.5, -5);

const anim = voteEffects.playVoteAnimation(vPos, tPos, 'voter1', 'target1', 0xff0000);
assert(voteEffects.activeAnimations.length === 1, 'Active vote animation registered');
assert(anim.arrowGroup instanceof THREE.Group, 'Vote arrow 3D mesh built');

// Advance flight animation in steps
voteEffects.update(0.6, 1.0);
assert(voteEffects.activeAnimations.length === 1, 'Arrow is currently in flight');

voteEffects.update(0.6, 1.6);
assert(voteEffects.settledArrows.length === 1, 'Arrow settled upon target impact');
assert(voteEffects.impactParticles.length === 1, 'Impact particle ring created');

// Advance past particle duration (0.5s)
voteEffects.update(0.6, 2.2);
assert(voteEffects.impactParticles.length === 0, 'Impact particle faded out over time');

voteEffects.clearVotes();
assert(voteEffects.activeAnimations.length === 0, 'Active animations cleared');
assert(voteEffects.settledArrows.length === 0, 'Settled arrows cleared');
console.log('  ✅ VoteEffects verified.');

// 6. ThreeScene Controller Interface Verification
console.log('  Testing ThreeScene Controller methods and exports...');
assert(typeof ThreeScene === 'function', 'ThreeScene is a class constructor');

const requiredMethods = [
  'init',
  'setLocalPlayer',
  'setWolfPackMembers',
  'setSelfPipElement',
  'updateVoteCounts',
  'updatePlayers',
  'setTimeOfDay',
  'highlightPlayer',
  'playVoteAnimation',
  'clearVotes',
  'setSpeaking',
  'focusCameraOn',
  'resetCamera',
  'applyVotes',
  'onPhaseChange',
  'onPlayerClick',
  'onResize',
  'destroy'
];

for (const m of requiredMethods) {
  assert(typeof ThreeScene.prototype[m] === 'function', `ThreeScene.${m} method is defined`);
}
console.log('  ✅ All ThreeScene controller methods verified.');

console.log('\n🎉 ALL 3D THREE.JS TESTS PASSED SUCCESSFULLY! 🚀');
