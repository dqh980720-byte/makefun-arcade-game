// Starlight Salvage — bootstrap and main loop. One clear job: size the
// canvas, wire input to state changes, run the fixed-step loop, and host
// the ?shot= staging used for screenshots.
import { CONFIG } from './config.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { createWorld, startRun } from './world.js';
import { update } from './update.js';
import { render } from './render.js';
import { autopilot, createVirtualInput, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const world = createWorld(seed);
try {
  world.best = Number(window.localStorage.getItem('starlight-salvage-best') || 0);
} catch (err) {
  world.best = 0;
}
const sound = new SoundEngine();
const input = new Input(canvas);
const statusEl = document.getElementById('status');

// In shot mode the autopilot drives a virtual input instead of the real one.
let activeInput = input;
let shotMode = null;
let shotLiveTimer = 0;
if (shotName) {
  const virtual = createVirtualInput();
  const staged = stageShot(world, virtual, sound, shotName);
  shotMode = staged.mode;
  shotLiveTimer = staged.liveSeconds;
  activeInput = virtual;
  window.__shotState = () => ({
    shot: shotName,
    state: world.state,
    score: world.score,
    wave: world.wave,
    lives: world.lives,
    multiplier: world.multiplier,
    enemies: world.enemies.length,
    cores: world.cores.length,
    grazes: world.grazeCount,
    kills: world.kills,
  });
}

function resize() {
  const scale = Math.min(window.innerWidth / CONFIG.WIDTH, window.innerHeight / CONFIG.HEIGHT);
  canvas.width = CONFIG.WIDTH;
  canvas.height = CONFIG.HEIGHT;
  canvas.style.width = `${Math.floor(CONFIG.WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.HEIGHT * scale)}px`;
  input.setViewport(scale, (window.innerWidth - CONFIG.WIDTH * scale) / 2, (window.innerHeight - CONFIG.HEIGHT * scale) / 2);
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function startGame() {
  sound.ensure();
  startRun(world);
  sound.stopMusic();
  sound.startMusic(world.wave);
  announce(`Wave 1. Score 0. ${CONFIG.PLAYER_LIVES} lives.`);
}

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += elapsed;

  while (accumulator >= STEP) {
    accumulator -= STEP;
    stepGame(STEP);
  }
  render(world, ctx);
  requestAnimationFrame(frame);
}

function stepGame(dt) {
  // Shot mode: keep the autopilot alive briefly, then flag the screenshot ready.
  // Real keyboard input still works for restart (R / Enter on game over).
  if (shotName) {
    if (world.state === 'gameover' && (input.wasPressed('KeyR') || input.wasPressed('Enter'))) {
      startGame();
    }
    if (shotMode) autopilot(world, activeInput, shotMode);
    if (shotLiveTimer > 0) {
      shotLiveTimer -= dt;
      if (shotLiveTimer <= 0) window.__shotReady = true;
    }
    update(world, activeInput, sound, dt);
    activeInput.endFrame();
    input.endFrame();
    return;
  }

  if (input.wasPressed('KeyM')) {
    sound.setMuted(!sound.muted);
  }
  if (world.state === 'title') {
    if (input.wasPressed('Enter') || input.mouseDown) startGame();
  } else if (world.state === 'playing') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      world.state = 'paused';
      announce('Paused.');
    } else {
      update(world, input, sound, dt);
    }
  } else if (world.state === 'paused') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      world.state = 'playing';
      announce('Resumed.');
    } else if (input.wasPressed('KeyR')) {
      startGame();
    }
  } else if (world.state === 'gameover') {
    if (input.wasPressed('KeyR') || input.wasPressed('Enter')) startGame();
  }
  input.endFrame();
}

// Expose a little state for play-testing and screenshots.
window.__game = {
  world,
  start: startGame,
  state: () => world.state,
  score: () => world.score,
  wave: () => world.wave,
  lives: () => world.lives,
};

requestAnimationFrame(frame);
