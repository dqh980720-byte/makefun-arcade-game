// Starlight Salvage — game state and spawning. One clear job: build the
// world, start runs and waves, spawn enemies and drops, and keep score.
import { CONFIG } from './config.js';
import { clamp, mulberry32, pick, range } from './random.js';

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 170; i++) {
    stars.push({
      x: rand() * CONFIG.WIDTH,
      y: rand() * CONFIG.HEIGHT,
      depth: 0.25 + rand() * 0.75,
      size: 0.6 + rand() * 1.8,
      twinkle: rand() * Math.PI * 2,
    });
  }
  const nebulae = [];
  const hues = [265, 210, 320, 190];
  for (let i = 0; i < 5; i++) {
    nebulae.push({
      x: rand() * CONFIG.WIDTH,
      y: rand() * CONFIG.HEIGHT,
      radius: 220 + rand() * 260,
      hue: hues[i % hues.length],
    });
  }
  return {
    seed,
    rand,
    time: 0,
    state: 'title',
    stars,
    nebulae,
    player: null,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    cores: [],
    powerups: [],
    particles: [],
    floaters: [],
    score: 0,
    best: 0,
    wave: 0,
    lives: CONFIG.PLAYER_LIVES,
    multiplier: 1,
    multTimer: 0,
    comboStep: 0,
    coresCollected: 0,
    kills: 0,
    grazeCount: 0,
    shake: 0,
    waveState: 'idle',
    spawnQueue: [],
    spawnTimer: 0,
    banner: null,
    bannerTimer: 0,
    stats: { shotsFired: 0, shotsHit: 0 },
    overdriveTimer: 0,
    waveClearTimer: 0,
    deathTimer: 0,
  };
}

export function newPlayer(world) {
  return {
    x: CONFIG.WIDTH / 2,
    y: CONFIG.HEIGHT / 2 + 120,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: CONFIG.PLAYER_RADIUS,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: -1,
    iframes: 0,
    shield: false,
    rapidTimer: 0,
    magnetTimer: 0,
    alive: true,
    thrust: 0,
  };
}

export function startRun(world) {
  world.state = 'playing';
  world.score = 0;
  world.wave = 0;
  world.lives = CONFIG.PLAYER_LIVES;
  world.multiplier = 1;
  world.multTimer = 0;
  world.comboStep = 0;
  world.coresCollected = 0;
  world.kills = 0;
  world.grazeCount = 0;
  world.bullets = [];
  world.enemyBullets = [];
  world.enemies = [];
  world.cores = [];
  world.powerups = [];
  world.particles = [];
  world.floaters = [];
  world.overdriveTimer = 0;
  world.stats = { shotsFired: 0, shotsHit: 0 };
  world.player = newPlayer(world);
  world.deathTimer = 0;
  startWave(world);
}

export function startWave(world) {
  world.wave += 1;
  world.waveState = 'spawning';
  world.spawnQueue = buildWaveQueue(world);
  world.spawnTimer = 0.4;
  world.banner = `WAVE ${world.wave}`;
  world.bannerTimer = 2.0;
}

function buildWaveQueue(world) {
  const rand = world.rand;
  const wave = world.wave;
  const queue = [];
  const count = CONFIG.ENEMIES_PER_WAVE_BASE + wave * 2;
  for (let i = 0; i < count; i++) {
    let kind = 'shard';
    const roll = rand();
    if (wave >= 2 && roll < 0.3) kind = 'mite';
    else if (wave >= 3 && roll < 0.5) kind = 'spinner';
    else if (wave >= 4 && roll < 0.65) kind = 'lancer';
    queue.push(kind);
  }
  if (wave >= 5) queue.push('dread');
  if (wave >= 8) queue.push('dread');
  // Shuffle so the wave never arrives in kind order.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

// Spawn one enemy of a kind at a random arena edge.
export function spawnEnemy(world, kind) {
  const rand = world.rand;
  const margin = 60;
  const side = Math.floor(rand() * 4);
  let x;
  let y;
  if (side === 0) { x = range(rand, margin, CONFIG.WIDTH - margin); y = -40; }
  else if (side === 1) { x = range(rand, margin, CONFIG.WIDTH - margin); y = CONFIG.HEIGHT + 40; }
  else if (side === 2) { x = -40; y = range(rand, margin, CONFIG.HEIGHT - margin); }
  else { x = CONFIG.WIDTH + 40; y = range(rand, margin, CONFIG.HEIGHT - margin); }
  const stats = CONFIG.ENEMY[kind];
  const hpScale = 1 + (world.wave - 1) * 0.12;
  const enemy = {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: stats.radius,
    hp: Math.round(stats.hp * hpScale),
    maxHp: Math.round(stats.hp * hpScale),
    speed: stats.speed * (1 + (world.wave - 1) * 0.03),
    score: stats.score,
    coreDrops: stats.core,
    angle: rand() * Math.PI * 2,
    spin: range(rand, -1.4, 1.4),
    shotTimer: range(rand, 1.2, 2.4),
    burstTimer: range(rand, 2, 3.5),
    state: 'enter',
    stateTimer: range(rand, 0.4, 1.0),
    grazed: false,
    flash: 0,
    elite: kind === 'dread',
  };
  world.enemies.push(enemy);
  return enemy;
}

// A destroyed enemy pays its score and drops star cores.
export function killEnemy(world, enemy, sound) {
  world.kills += 1;
  addScore(world, enemy.score);
  burst(world, enemy.x, enemy.y, enemy.kind === 'dread' ? 46 : 18, enemyColor(enemy.kind));
  world.shake = Math.min(14, world.shake + (enemy.kind === 'dread' ? 12 : 4));
  if (sound) sound.explode(enemy.kind === 'dread');
  for (let i = 0; i < enemy.coreDrops; i++) {
    dropCore(world, enemy.x, enemy.y, enemy.kind === 'dread' ? 3 : 1);
  }
  if (enemy.kind === 'shard') {
    for (let i = 0; i < 3; i++) spawnShardlet(world, enemy.x, enemy.y);
  }
  if (enemy.kind === 'dread') {
    dropPowerup(world, enemy.x, enemy.y, pick(world.rand, ['shield', 'rapid', 'magnet', 'overdrive']));
  } else if (world.rand() < CONFIG.POWERUP_CHANCE) {
    dropPowerup(world, enemy.x, enemy.y, pick(world.rand, ['shield', 'rapid', 'magnet', 'overdrive']));
  }
}

export function spawnShardlet(world, x, y) {
  const stats = CONFIG.ENEMY.shardlet;
  const angle = world.rand() * Math.PI * 2;
  world.enemies.push({
    kind: 'shardlet',
    x,
    y,
    vx: Math.cos(angle) * stats.speed,
    vy: Math.sin(angle) * stats.speed,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    speed: stats.speed,
    score: stats.score,
    coreDrops: stats.core,
    angle,
    spin: range(world.rand, -3, 3),
    shotTimer: 0,
    burstTimer: 0,
    state: 'drift',
    stateTimer: 0,
    grazed: false,
    flash: 0,
    elite: false,
  });
}

export function dropCore(world, x, y, value) {
  const angle = world.rand() * Math.PI * 2;
  const speed = range(world.rand, 30, 90);
  world.cores.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    value,
    radius: 9 + value * 2,
    life: CONFIG.CORE_LIFETIME,
    bob: world.rand() * Math.PI * 2,
  });
}

export function dropPowerup(world, x, y, kind) {
  world.powerups.push({
    x,
    y,
    vx: 0,
    vy: 26,
    kind,
    radius: 16,
    life: CONFIG.POWERUP_LIFETIME,
    bob: world.rand() * Math.PI * 2,
  });
}

// Score with the multiplier applied; overdrive doubles it again.
export function addScore(world, base) {
  const overdrive = world.overdriveTimer > 0 ? 2 : 1;
  world.score += base * world.multiplier * overdrive;
}

// A core is worth more the hotter the multiplier runs.
export function collectCore(world, core, sound) {
  world.coresCollected += 1;
  world.comboStep += 1;
  addScore(world, CONFIG.CORE_VALUE * core.value);
  raiseMultiplier(world, 1);
  world.multTimer = CONFIG.MULT_WINDOW;
  if (sound) sound.pickup(world.comboStep);
  addFloater(world, core.x, core.y, `+${CONFIG.CORE_VALUE * core.value * world.multiplier}`, '#ffe066');
  burst(world, core.x, core.y, 8, '#ffe066');
}

// A near miss charges the multiplier: risk pays.
export function graze(world, x, y, sound) {
  world.grazeCount += 1;
  addScore(world, CONFIG.GRAZE_VALUE);
  raiseMultiplier(world, 1);
  world.multTimer = CONFIG.MULT_WINDOW;
  if (sound) sound.graze();
  addFloater(world, x, y, 'GRAZE', '#7df9ff');
}

export function raiseMultiplier(world, steps) {
  world.multiplier = clamp(world.multiplier + steps, 1, CONFIG.MULT_MAX);
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 0.9 });
}

export function burst(world, x, y, count, color) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= CONFIG.PARTICLE_MAX) return;
    const angle = world.rand() * Math.PI * 2;
    const speed = range(world.rand, 40, 320);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: range(world.rand, 0.35, 0.8),
      maxLife: 0.8,
      size: range(world.rand, 2, 5),
      color,
    });
  }
}

export function enemyColor(kind) {
  switch (kind) {
    case 'shard': return '#b8a6ff';
    case 'shardlet': return '#d0c2ff';
    case 'mite': return '#ff5d73';
    case 'spinner': return '#ff9f43';
    case 'lancer': return '#ff6b9d';
    case 'dread': return '#c44dff';
    default: return '#ffffff';
  }
}

// The player takes a hit: shield absorbs one, otherwise a life is lost.
export function damagePlayer(world, sound) {
  const player = world.player;
  if (!player || !player.alive || player.iframes > 0 || world.state !== 'playing') return false;
  if (player.shield) {
    player.shield = false;
    player.iframes = 1.2;
    burst(world, player.x, player.y, 22, '#7df9ff');
    world.shake = Math.min(14, world.shake + 6);
    if (sound) sound.hit();
    addFloater(world, player.x, player.y - 30, 'SHIELD DOWN', '#7df9ff');
    return true;
  }
  world.lives -= 1;
  world.multiplier = 1;
  world.multTimer = 0;
  world.comboStep = 0;
  burst(world, player.x, player.y, 40, '#ff5d73');
  world.shake = 14;
  if (sound) sound.hit();
  if (world.lives <= 0) {
    player.alive = false;
    world.state = 'dying';
    world.deathTimer = 1.6;
    if (sound) {
      sound.explode(true);
      sound.stopMusic();
    }
  } else {
    player.iframes = CONFIG.HIT_IFRAMES;
    player.x = CONFIG.WIDTH / 2;
    player.y = CONFIG.HEIGHT / 2 + 120;
    player.vx = 0;
    player.vy = 0;
    // Clear in place so a loop already walking the array sees the empty one.
    world.enemyBullets.length = 0;
  }
  return true;
}
