/**
 * Unified Test Runner & Verification Suite for Agrou 3D Werewolf
 */

const { spawnSync } = require('child_process');
const path = require('path');

const testSuites = [
  { name: 'Unit - Role System', file: 'tests/unit/role-system.test.js', isNodeTest: true },
  { name: 'Unit - Bot AI Engine', file: 'tests/unit/bot-ai.test.js', isNodeTest: true },
  { name: 'Unit - Room Manager & Lobby', file: 'tests/unit/room-manager.test.js', isNodeTest: true },
  { name: 'Unit - Game Engine State Machine', file: 'tests/unit/game-engine.test.js', isNodeTest: true },
  { name: 'Integration - Game Simulations & Bot Playthroughs', file: 'tests/integration/game-simulation.test.js', isNodeTest: true },
  { name: 'Integration - Server REST & Socket.IO APIs', file: 'tests/integration/socket-api.test.js', isNodeTest: true },
  { name: 'Client - Static Assets & Client Architecture', file: 'tests/client/client-assets.test.js', isNodeTest: true },
  { name: 'Client - 3D Three.js Campfire Experience', file: 'tests/test_three_components.js', isNodeTest: false },
  { name: 'Server - Server Core Verification', file: 'server/tests/server.test.js', isNodeTest: true }
];

console.log('================================================================');
console.log('🐺 AGROU 3D WEREWOLF - MASTER VERIFICATION & INTEGRATION SUITE');
console.log('================================================================\n');

let totalPassed = 0;
let totalFailed = 0;
const results = [];
const startTime = Date.now();

for (const suite of testSuites) {
  process.stdout.write(`⏳ Running [${suite.name}] (${suite.file})... `);
  const args = suite.isNodeTest ? ['--test', suite.file] : [suite.file];
  
  const result = spawnSync(process.execPath, args, {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf-8',
    stdio: 'pipe'
  });

  const success = result.status === 0;
  if (success) {
    console.log('✅ PASSED');
    totalPassed++;
    results.push({ name: suite.name, status: 'PASS', output: result.stdout });
  } else {
    console.log('❌ FAILED');
    totalFailed++;
    results.push({
      name: suite.name,
      status: 'FAIL',
      output: result.stdout + '\n' + result.stderr
    });
  }
}

const duration = ((Date.now() - startTime) / 1000).toFixed(2);

console.log('\n================================================================');
console.log(`📊 TEST SUITE SUMMARY (Completed in ${duration}s)`);
console.log('================================================================');
console.log(`Total Suites : ${testSuites.length}`);
console.log(`Passed Suites: ${totalPassed} ✅`);
console.log(`Failed Suites: ${totalFailed} ${totalFailed > 0 ? '❌' : ''}`);
console.log('----------------------------------------------------------------');

for (const r of results) {
  const icon = r.status === 'PASS' ? '✅' : '❌';
  console.log(`${icon} ${r.status.padEnd(5)} | ${r.name}`);
  if (r.status === 'FAIL') {
    console.log('--- Failure Details ---');
    console.log(r.output);
    console.log('-----------------------');
  }
}

console.log('================================================================\n');

if (totalFailed > 0) {
  process.exit(1);
} else {
  console.log('🌟 ALL AUTOMATED SIMULATION & INTEGRATION TESTS PASSED 100%! 🌟\n');
  process.exit(0);
}
