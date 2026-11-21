const test = require('node:test');
const assert = require('node:assert');
const { ROLES, TEAMS, PHASES, DEATH_REASONS } = require('../../server/src/constants');
const { RoleSystem, ROLE_DEFINITIONS } = require('../../server/src/game/RoleSystem');

test('RoleSystem - Role definitions integrity', () => {
  const allRoles = RoleSystem.getAllRoles();
  assert.strictEqual(allRoles.length, 7, 'Should support exactly 7 distinct roles');

  const requiredRoles = [
    ROLES.VILLAGER,
    ROLES.WEREWOLF,
    ROLES.SEER,
    ROLES.WITCH,
    ROLES.GUARD,
    ROLES.HUNTER,
    ROLES.CUPID
  ];

  for (const roleId of requiredRoles) {
    const roleDef = RoleSystem.getRoleDefinition(roleId);
    assert.ok(roleDef, `Role definition for ${roleId} must exist`);
    assert.strictEqual(roleDef.id, roleId);
    assert.ok(roleDef.name, `Role ${roleId} must have English name`);
    assert.ok(roleDef.viName, `Role ${roleId} must have Vietnamese name`);
    assert.ok(roleDef.team, `Role ${roleId} must belong to a team`);
    assert.ok(roleDef.icon, `Role ${roleId} must have an icon`);
    assert.ok(roleDef.description, `Role ${roleId} must have an English description`);
    assert.ok(roleDef.viDescription, `Role ${roleId} must have a Vietnamese description`);
  }
});

test('RoleSystem - Recommended roles scaling for different player counts', () => {
  // 4 players
  const roles4 = RoleSystem.getRecommendedRoles(4);
  assert.strictEqual(roles4.length, 4);
  assert.ok(roles4.includes(ROLES.WEREWOLF));
  assert.ok(roles4.includes(ROLES.SEER));

  // 6 players
  const roles6 = RoleSystem.getRecommendedRoles(6);
  assert.strictEqual(roles6.length, 6);
  assert.strictEqual(roles6.filter(r => r === ROLES.WEREWOLF).length, 2);
  assert.ok(roles6.includes(ROLES.SEER));
  assert.ok(roles6.includes(ROLES.WITCH));
  assert.ok(roles6.includes(ROLES.GUARD));

  // 8 players
  const roles8 = RoleSystem.getRecommendedRoles(8);
  assert.strictEqual(roles8.length, 8);
  assert.strictEqual(roles8.filter(r => r === ROLES.WEREWOLF).length, 2);
  assert.ok(roles8.includes(ROLES.HUNTER));
  assert.ok(roles8.includes(ROLES.CUPID));

  // 12 players
  const roles12 = RoleSystem.getRecommendedRoles(12);
  assert.strictEqual(roles12.length, 12);
  assert.strictEqual(roles12.filter(r => r === ROLES.WEREWOLF).length, 3);
});

test('RoleSystem - Assign roles to players', () => {
  const players = [
    { id: 'p1', name: 'Player 1' },
    { id: 'p2', name: 'Player 2' },
    { id: 'p3', name: 'Player 3' },
    { id: 'p4', name: 'Player 4' },
    { id: 'p5', name: 'Player 5' },
    { id: 'p6', name: 'Player 6' }
  ];

  const assigned = RoleSystem.assignRoles(players);
  assert.strictEqual(assigned.length, 6);

  for (const player of assigned) {
    assert.ok(player.role, `Player ${player.id} should have an assigned role`);
    assert.ok(player.team, `Player ${player.id} should have an assigned team`);
    assert.strictEqual(player.isAlive, true);
    assert.strictEqual(player.loverId, null);
    assert.strictEqual(player.protectedByGuard, false);
    assert.strictEqual(player.deathReason, null);

    if (player.role === ROLES.WITCH) {
      assert.deepStrictEqual(player.potions, { heal: true, poison: true });
    }
  }

  // Custom role counts
  const custom = RoleSystem.assignRoles(players, {
    [ROLES.WEREWOLF]: 2,
    [ROLES.SEER]: 1,
    [ROLES.WITCH]: 1,
    [ROLES.GUARD]: 1,
    [ROLES.HUNTER]: 1
  });
  const wolfCount = custom.filter(p => p.role === ROLES.WEREWOLF).length;
  assert.strictEqual(wolfCount, 2);
});

test('RoleSystem - Win conditions: Villager victory', () => {
  const players = [
    { id: 'p1', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p2', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p3', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p4', isAlive: false, team: TEAMS.WEREWOLF },
    { id: 'p5', isAlive: false, team: TEAMS.WEREWOLF }
  ];

  const result = RoleSystem.checkWinCondition(players, false);
  assert.strictEqual(result.gameOver, true);
  assert.strictEqual(result.winnerTeam, TEAMS.VILLAGER);
  assert.ok(result.reason.includes('Toàn bộ Ma Sói đã bị tiêu diệt') || result.reason.includes('werewolves'));
});

test('RoleSystem - Win conditions: Werewolf victory', () => {
  // Equal wolves and villagers -> wolves win
  const players = [
    { id: 'p1', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p2', isAlive: true, team: TEAMS.WEREWOLF },
    { id: 'p3', isAlive: false, team: TEAMS.VILLAGER }
  ];

  const result = RoleSystem.checkWinCondition(players, false);
  assert.strictEqual(result.gameOver, true);
  assert.strictEqual(result.winnerTeam, TEAMS.WEREWOLF);

  // Wolves outnumber villagers
  const players2 = [
    { id: 'p1', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p2', isAlive: true, team: TEAMS.WEREWOLF },
    { id: 'p3', isAlive: true, team: TEAMS.WEREWOLF }
  ];
  const result2 = RoleSystem.checkWinCondition(players2, false);
  assert.strictEqual(result2.gameOver, true);
  assert.strictEqual(result2.winnerTeam, TEAMS.WEREWOLF);
});

test('RoleSystem - Win conditions: Lovers victory', () => {
  // Cupid bound a wolf and a villager as lovers
  // All other players are dead, only the 2 lovers survive
  const players = [
    { id: 'p1', isAlive: true, team: TEAMS.VILLAGER, loverId: 'p2' },
    { id: 'p2', isAlive: true, team: TEAMS.WEREWOLF, loverId: 'p1' },
    { id: 'p3', isAlive: false, team: TEAMS.VILLAGER },
    { id: 'p4', isAlive: false, team: TEAMS.WEREWOLF }
  ];

  const result = RoleSystem.checkWinCondition(players, true);
  assert.strictEqual(result.gameOver, true);
  assert.strictEqual(result.winnerTeam, TEAMS.LOVERS);
  assert.ok(result.reason.includes('Đôi Tình Nhân') || result.reason.includes('Lovers'));
});

test('RoleSystem - Win conditions: Game continues while conditions are unmet', () => {
  const players = [
    { id: 'p1', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p2', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p3', isAlive: true, team: TEAMS.VILLAGER },
    { id: 'p4', isAlive: true, team: TEAMS.WEREWOLF }
  ];

  const result = RoleSystem.checkWinCondition(players, false);
  assert.strictEqual(result.gameOver, false);
  assert.strictEqual(result.winnerTeam, null);
});
