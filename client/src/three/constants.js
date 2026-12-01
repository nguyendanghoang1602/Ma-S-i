/**
 * Agrou 3D Campfire Experience - Constants and Presets
 */

export const SCENE_CONFIG = {
  CAMPFIRE_RADIUS: 1.05,
  SEATING_RADIUS: 5.4,
  SEATING_CAPACITY: 16,
  LOG_RADIUS: 0.36,
  LOG_LENGTH: 1.15,
  LOG_HEIGHT: 0.36,
  FOREST_INNER_RADIUS: 8.6,
  FOREST_OUTER_RADIUS: 30.0,
  TREE_COUNT: 85,
  ROCK_COUNT: 42,
  GRASS_PATCH_COUNT: 65,
  TERRAIN_RADIUS: 34.0
};

export const TIME_PRESETS = {
  night: {
    name: 'night',
    skyTop: 0x05091a,
    skyBottom: 0x0f1f38,
    fogColor: 0x091326,
    fogDensity: 0.032,
    ambientColor: 0x1e2f4f,
    ambientIntensity: 0.55,
    moonColor: 0xa3beff,
    moonIntensity: 1.15,
    sunColor: 0x000000,
    sunIntensity: 0.0,
    fireIntensityMult: 1.45,
    starsOpacity: 1.0,
    firefliesOpacity: 1.0
  },
  day: {
    name: 'day',
    skyTop: 0x3b7ec4,
    skyBottom: 0xc2e5f8,
    fogColor: 0x9ac6dc,
    fogDensity: 0.013,
    ambientColor: 0xfff0d8,
    ambientIntensity: 0.9,
    moonColor: 0x000000,
    moonIntensity: 0.0,
    sunColor: 0xfff4d6,
    sunIntensity: 1.55,
    fireIntensityMult: 0.65,
    starsOpacity: 0.0,
    firefliesOpacity: 0.0
  },
  dawn: {
    name: 'dawn',
    skyTop: 0x223254,
    skyBottom: 0xe3815b,
    fogColor: 0x734b56,
    fogDensity: 0.022,
    ambientColor: 0xcf947c,
    ambientIntensity: 0.68,
    moonColor: 0x8091ba,
    moonIntensity: 0.3,
    sunColor: 0xff9442,
    sunIntensity: 1.1,
    fireIntensityMult: 1.0,
    starsOpacity: 0.15,
    firefliesOpacity: 0.25
  },
  dusk: {
    name: 'dusk',
    skyTop: 0x171b36,
    skyBottom: 0xc94e32,
    fogColor: 0x452336,
    fogDensity: 0.026,
    ambientColor: 0x8a5869,
    ambientIntensity: 0.62,
    moonColor: 0x91a6d4,
    moonIntensity: 0.55,
    sunColor: 0xeb6038,
    sunIntensity: 0.9,
    fireIntensityMult: 1.25,
    starsOpacity: 0.45,
    firefliesOpacity: 0.65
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
