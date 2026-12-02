// Starlight Salvage — screenshot staging. One clear job: drive the real game
// forward with an autopilot from a fixed seed, so each ?shot= scene is a
// genuine render of the rules, never a posed mock-up.
import { CONFIG } from './config.js';
import { angleTo, clamp, distance } from './random.js';
import { spawnEnemy, startRun, startWave } from './world.js';
import { update } from './update.js';

// A virtual input the autopilot writes into; it answers the same calls the
// real Input does, so update() cannot tell them apart.
export function createVirtualInput() {
  return {
    mouseX: CONFIG.WIDTH / 2,
    mouseY: CONFIG.HEIGHT / 2 - 200,
    mouseDown: false,
    keys: new Set(),
    pressedKeys: new Set(),
    moveX: 0,
    moveY: 0,
    down(code) { return this.keys.has(code); },
    wasPressed(code) { return this.pressedKeys.has(code); },
    endFrame() { this.pressedKeys.clear(); },
    moveVector() { return { x: this.moveX, y: this.moveY }; },
    get firing() { return this.mouseDown; },
  };
}

// Steer the ship: chase cores, keep a firing line on the nearest enemy,
// sidestep incoming fire, and dash when a bullet gets too close.
export function autopilot(world, input, mode) {
  const player = world.player;
  if (!player || !player.alive) {
    input.moveX = 0;
    input.moveY = 0;
    input.mouseDown = false;
    return;
  }
  input.mouseDown = mode !== 'reckless';

  // Aim at the nearest enemy, or ahead of the ship when none is near.
  let target = null;
  let targetDist = Infinity;
  for (const enemy of world.enemies) {
    const d = distance(player.x, player.y, enemy.x, enemy.y);
    if (d < targetDist) {
      targetDist = d;
      target = enemy;
    }
  }
  if (target) {
    input.mouseX = target.x;
    input.mouseY = target.y;
  } else {
    input.mouseX = player.x;
    input.mouseY = player.y - 200;
  }

  if (mode === 'reckless') {
    // Stand still and never dash: the run ends the honest way.
    input.moveX = 0;
    input.moveY = 0;
    input.mouseDown = false;
    return;
  }

  let mx = 0;
  let my = 0;
  if (mode === 'graze') {
    // No firing: the point is to weave through the fire, not to clear it.
    // Orbit the arena centre while the spinners ring it and shoot inward,
    // sidestepping any bullet that closes in — close enough to graze it.
    input.mouseDown = false;
    const t = world.time * 1.4;
    const wantX = CONFIG.WIDTH / 2 + Math.cos(t) * 130;
    const wantY = CONFIG.HEIGHT / 2 + Math.sin(t) * 130;
    mx = clamp((wantX - player.x) / 50, -1, 1);
    my = clamp((wantY - player.y) / 50, -1, 1);
    for (const bullet of world.enemyBullets) {
      const d = distance(player.x, player.y, bullet.x, bullet.y);
      if (d < 120) {
        const a = angleTo(bullet.x, bullet.y, player.x, player.y);
        mx += Math.cos(a) * 1.4;
        my += Math.sin(a) * 1.4;
      }
    }
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    input.moveX = mx;
    input.moveY = my;
  } else {
    // Drift toward the nearest core, else toward the nearest enemy.
    let goal = null;
    let goalDist = Infinity;
    for (const core of world.cores) {
      const d = distance(player.x, player.y, core.x, core.y);
      if (d < goalDist) {
        goalDist = d;
        goal = core;
      }
    }
    if (goal) {
      mx = clamp((goal.x - player.x) / 80, -1, 1);
      my = clamp((goal.y - player.y) / 80, -1, 1);
    } else if (target) {
      mx = clamp((target.x - player.x) / 120, -1, 1);
      my = clamp((target.y - player.y) / 120, -1, 1);
    }
    // Flee the nearest enemy bullet.
    for (const bullet of world.enemyBullets) {
      const d = distance(player.x, player.y, bullet.x, bullet.y);
      if (d < 110) {
        const a = angleTo(bullet.x, bullet.y, player.x, player.y);
        mx += Math.cos(a) * 1.2;
        my += Math.sin(a) * 1.2;
      }
    }
    // Stay off the walls.
    if (player.x < 90) mx += 1;
    if (player.x > CONFIG.WIDTH - 90) mx -= 1;
    if (player.y < 110) my += 1;
    if (player.y > CONFIG.HEIGHT - 90) my -= 1;
  }
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  input.moveX = mx;
  input.moveY = my;

  // Dash when a bullet closes in and the dash is ready — except while
  // grazing, where the near miss itself is the point.
  if (mode !== 'graze') {
    for (const bullet of world.enemyBullets) {
      const d = distance(player.x, player.y, bullet.x, bullet.y);
      if (d < 70 && player.dashCooldown <= 0) {
        input.pressedKeys.add('ShiftLeft');
        break;
      }
    }
  }
}

// Run the simulation forward with the autopilot for `seconds` of game time.
function fastForward(world, input, sound, mode, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    autopilot(world, input, mode);
    update(world, input, sound, 1 / 60);
    input.endFrame();
    if (world.state === 'gameover') break;
  }
}

// Stage one named scene. Returns { mode, liveSeconds } — the live loop keeps
// the autopilot running for liveSeconds more seconds, then flags ready.
export function stageShot(world, input, sound, name) {
  const silent = { shoot() {}, enemyShoot() {}, explode() {}, pickup() {}, graze() {}, dash() {}, hit() {}, powerup() {}, waveHorn() {}, gameOver() {}, startMusic() {}, stopMusic() {}, setMuted() {} };
  startRun(world);
  if (name === 'play') {
    // Jump to wave 2 so mites join the shards on the cover.
    world.wave = 1;
    world.enemies = [];
    world.spawnQueue = [];
    startWave(world);
    fastForward(world, input, silent, 'play', 11);
    return { mode: 'play', liveSeconds: 1.2 };
  }
  if (name === 'graze') {
    // Ring the arena centre with spinners so near misses come thick and fast.
    world.spawnQueue = [];
    const cx = CONFIG.WIDTH / 2;
    const cy = CONFIG.HEIGHT / 2;
    for (let i = 0; i < 6; i++) {
      const enemy = spawnEnemy(world, 'spinner');
      const a = (i / 6) * Math.PI * 2;
      enemy.x = cx + Math.cos(a) * 280;
      enemy.y = cy + Math.sin(a) * 280;
    }
    world.player.x = cx;
    world.player.y = cy;
    fastForward(world, input, silent, 'graze', 18);
    return { mode: 'graze', liveSeconds: 1.2 };
  }
  if (name === 'elite') {
    // Jump to wave 5: the Dreadnought's wave.
    world.wave = 4;
    world.enemies = [];
    world.spawnQueue = [];
    startWave(world);
    // Bring the Dreadnought to the front of the queue so the scene shows it.
    const dreadAt = world.spawnQueue.indexOf('dread');
    if (dreadAt > 0) {
      world.spawnQueue.splice(dreadAt, 1);
      world.spawnQueue.unshift('dread');
    }
    // Wait until the Dreadnought has entered the arena.
    for (let i = 0; i < 60 * 12; i++) {
      autopilot(world, input, 'play');
      update(world, input, silent, 1 / 60);
      input.endFrame();
      if (world.enemies.some((e) => e.kind === 'dread')) break;
    }
    fastForward(world, input, silent, 'play', 6);
    return { mode: 'play', liveSeconds: 1.2 };
  }
  if (name === 'end') {
    // One life, a swarm on top of the ship, no dodging: a real death.
    world.lives = 1;
    world.player.iframes = 0;
    for (let i = 0; i < 10; i++) {
      const enemy = spawnEnemy(world, 'mite');
      enemy.x = world.player.x + (world.rand() - 0.5) * 260;
      enemy.y = world.player.y + (world.rand() - 0.5) * 260;
    }
    for (let i = 0; i < 60 * 30; i++) {
      autopilot(world, input, 'reckless');
      update(world, input, silent, 1 / 60);
      input.endFrame();
      if (world.state === 'gameover') break;
    }
    return { mode: null, liveSeconds: 0.6 };
  }
  return { mode: 'play', liveSeconds: 1.2 };
}
