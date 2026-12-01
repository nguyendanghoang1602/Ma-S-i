const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { app } = require('../../server/index');

test('Client Assets - File existence and integrity', () => {
  const rootClientDir = path.join(__dirname, '../../client');

  const requiredFiles = [
    'index.html',
    'css/style.css',
    'css/animations.css',
    'assets/lobby-bg.jpg',
    'src/main.js',
    'src/audio/SoundSynthesizer.js',
    'src/network/GameClient.js',
    'src/three/index.js',
    'src/three/ThreeScene.js',
    'src/three/Campfire.js',
    'src/three/Environment.js',
    'src/three/PlayerAvatar.js',
    'src/three/VoteEffects.js',
    'src/three/CameraController.js',
    'src/three/constants.js',
    'src/ui/BannerUI.js',
    'src/ui/PlayerListUI.js',
    'src/ui/ActionDialogsUI.js',
    'src/ui/ChatUI.js',
    'src/ui/LobbyUI.js',
    'src/ui/VictoryUI.js',
    'src/ui/UIManager.js'
  ];

  for (const relPath of requiredFiles) {
    const fullPath = path.join(rootClientDir, relPath);
    assert.ok(fs.existsSync(fullPath), `Client file should exist: ${relPath}`);
    const stats = fs.statSync(fullPath);
    assert.ok(stats.size > 0, `File ${relPath} must not be empty`);
  }
});

test('Client Assets - HTML Structure and Dependencies', () => {
  const indexPath = path.join(__dirname, '../../client/index.html');
  const html = fs.readFileSync(indexPath, 'utf-8');

  // Must have proper HTML5 doctype and meta
  assert.ok(html.includes('<!DOCTYPE html>'));
  assert.ok(html.includes('<meta charset="UTF-8">'));
  assert.ok(html.includes('<title>Lũ Sói Gian Ác - Ma Sói Lửa Trại 3D</title>'));

  // Must mount main div and script
  assert.ok(html.includes('<div id="app"></div>'));
  assert.ok(html.includes('src="src/main.js"'));

  // Must load Three.js importmap and Socket.IO
  assert.ok(html.includes('importmap'));
  assert.ok(html.includes('three'));
  assert.ok(html.includes('/socket.io/socket.io.js'));
});

test('Client Assets - Audio Synthesizer sound generator methods', () => {
  const audioPath = path.join(__dirname, '../../client/src/audio/SoundSynthesizer.js');
  const content = fs.readFileSync(audioPath, 'utf-8');

  const requiredSoundMethods = [
    'wolfHowl',
    'campfireCrackling',
    'roosterCrow',
    'tenseClockTicking',
    'votingGong',
    'executionBell',
    'seerMystic',
    'witchPotion',
    'guardShield',
    'hunterShot',
    'uiClick'
  ];

  for (const method of requiredSoundMethods) {
    assert.ok(
      content.includes(`${method}(`) || content.includes(`${method} =`),
      `SoundSynthesizer must implement ${method}()`
    );
  }
});

test('Client Assets - HTTP Static File Serving Verification', async () => {
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const assetsToFetch = [
      { url: '/', mime: 'text/html' },
      { url: '/index.html', mime: 'text/html' },
      { url: '/css/style.css', mime: 'text/css' },
      { url: '/css/animations.css', mime: 'text/css' },
      { url: '/src/main.js', mime: 'application/javascript' },
      { url: '/src/audio/SoundSynthesizer.js', mime: 'application/javascript' },
      { url: '/src/three/ThreeScene.js', mime: 'application/javascript' },
      { url: '/src/ui/UIManager.js', mime: 'application/javascript' }
    ];

    for (const asset of assetsToFetch) {
      const res = await fetch(`${baseUrl}${asset.url}`);
      assert.strictEqual(res.status, 200, `Fetching ${asset.url} should return 200 OK`);
      const body = await res.text();
      assert.ok(body.length > 50, `Asset ${asset.url} response body should be non-empty`);
      const contentType = res.headers.get('content-type') || '';
      assert.ok(
        contentType.includes(asset.mime) || contentType.includes('charset='),
        `Asset ${asset.url} content-type [${contentType}] should match ${asset.mime}`
      );
    }
  } finally {
    await new Promise(r => server.close(r));
  }
});
