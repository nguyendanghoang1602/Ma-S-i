/**
 * Agrou 3D Campfire Experience - Constants and Presets
 */

export const SCENE_CONFIG = {
  CAMPFIRE_RADIUS: 1.2,
  SEATING_RADIUS: 7.2,
  SEATING_CAPACITY: 16,
  LOG_RADIUS: 0.42,
  LOG_LENGTH: 1.25,
  LOG_HEIGHT: 0.38,
  FOREST_INNER_RADIUS: 11.5,
  FOREST_OUTER_RADIUS: 34.0,
  TREE_COUNT: 70,
  ROCK_COUNT: 38,
  GRASS_PATCH_COUNT: 55,
  TERRAIN_RADIUS: 38.0
};

export const TIME_PRESETS = {
  night: {
    name: 'night',
    skyTop: 0x040817,
    skyBottom: 0x0d1b2a,
    fogColor: 0x08101e,
    fogDensity: 0.028,
    ambientColor: 0x18243b,
    ambientIntensity: 0.5,
    moonColor: 0x9db4e8,
    moonIntensity: 0.9,
    sunColor: 0x000000,
    sunIntensity: 0.0,
    fireIntensityMult: 1.35,
    starsOpacity: 1.0
  },
  day: {
    name: 'day',
    skyTop: 0x3d7ebd,
    skyBottom: 0xbfe3f7,
    fogColor: 0x9ec7db,
    fogDensity: 0.012,
    ambientColor: 0xffedd5,
    ambientIntensity: 0.85,
    moonColor: 0x000000,
    moonIntensity: 0.0,
    sunColor: 0xfff3d1,
    sunIntensity: 1.5,
    fireIntensityMult: 0.65,
    starsOpacity: 0.0
  },
  dawn: {
    name: 'dawn',
    skyTop: 0x1f2e4d,
    skyBottom: 0xde7a56,
    fogColor: 0x6e4852,
    fogDensity: 0.02,
    ambientColor: 0xc48c77,
    ambientIntensity: 0.65,
    moonColor: 0x7c8cb5,
    moonIntensity: 0.25,
    sunColor: 0xff8e3c,
    sunIntensity: 1.0,
    fireIntensityMult: 0.95,
    starsOpacity: 0.15
  },
  dusk: {
    name: 'dusk',
    skyTop: 0x181c38,
    skyBottom: 0xcc5233,
    fogColor: 0x482739,
    fogDensity: 0.024,
    ambientColor: 0x825464,
    ambientIntensity: 0.58,
    moonColor: 0x8ea0cc,
    moonIntensity: 0.45,
    sunColor: 0xe85d38,
    sunIntensity: 0.85,
    fireIntensityMult: 1.15,
    starsOpacity: 0.4
  }
};

export const PLAYER_COLORS = [
  0xe74c3c, // Crimson
  0x3498db, // Azure
  0x2ecc71, // Emerald
  0xf39c12, // Amber
  0x9b59b6, // Amethyst
  0x1abc9c, // Teal
  0xe67e22, // Orange
  0xe91e63, // Ruby
  0x34495e, // Slate
  0x16a085, // Dark Teal
  0x8e44ad, // Violet
  0xd35400, // Rust
  0x27ae60, // Forest Green
  0x2980b9, // Cobalt
  0xf1c40f, // Sunflower Yellow
  0xa0aec0  // Silver Grey
];

export const ROLE_ICONS = {
  VILLAGER: '🧑‍🌾',
  WEREWOLF: '🐺',
  SEER: '🔮',
  WITCH: '🧙‍♀️',
  GUARD: '🛡️',
  HUNTER: '🏹',
  CUPID: '💘'
};
