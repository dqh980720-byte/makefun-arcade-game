// Starlight Salvage — per-frame simulation. One clear job: move everything,
// run enemy behaviour, resolve collisions, graze, waves and timers.
import { CONFIG } from './config.js';
import { angleTo, clamp, distance, range } from './random.js';
import {
  addFloater,
  addScore,
  burst,
  collectCore,
  damagePlayer,
  graze,
  killEnemy,
  spawnEnemy,
  startWave,
} from './world.js';

export function update(world, input, sound, dt) {
  world.time += dt;
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  world.shake = Math.max(0, world.shake - CONFIG.SHAKE_DECAY * dt);
  updateParticles(world, dt);
  updateFloaters(world, dt);

  if (world.state === 'title') return;
  if (world.state === 'dying') {
    world.deathTimer -= dt;
    if (world.deathTimer <= 0) {
      world.state = 'gameover';
      world.best = Math.max(world.best, world.score);
      try {
        const saved = Number(window.localStorage.getItem('starlight-salvage-best') || 0);
        if (world.score > saved) window.localStorage.setItem('starlight-salvage-best', String(world.score));
        world.best = Math.max(world.best, saved);
      } catch (err) {
        // Storage may be blocked on hosted pages; the in-memory best still shows.
      }
      if (sound) sound.gameOver();
    }
    return;
  }
  if (world.state !== 'playing') return;

  if (world.multTimer > 0) {
    world.multTimer -= dt;
    if (world.multTimer <= 0 && world.multiplier > 1) {
      world.multiplier = Math.max(1, Math.floor(world.multiplier / 2));
      world.multTimer = CONFIG.MULT_WINDOW / 2;
    }
  }
  if (world.overdriveTimer > 0) world.overdriveTimer -= dt;

  updatePlayer(world, input, sound, dt);
  updateSpawning(world, dt);
  updateEnemies(world, sound, dt);
  updateBullets(world, sound, dt);
  updateEnemyBullets(world, sound, dt);
  updateCores(world, sound, dt);
  updatePowerups(world, sound, dt);

  if (world.waveState === 'spawning' && world.spawnQueue.length === 0 && world.enemies.length === 0) {
    world.waveState = 'clear';
    world.waveClearTimer = 2.2;
    addScore(world, CONFIG.WAVE_CLEAR_BONUS);
    addFloater(world, CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 60, `WAVE BONUS +${CONFIG.WAVE_CLEAR_BONUS * world.multiplier}`, '#ffe066');
    if (sound) sound.waveHorn();
  }
  if (world.waveState === 'clear') {
    world.waveClearTimer -= dt;
    if (world.waveClearTimer <= 0) startWave(world);
  }
}

function updatePlayer(world, input, sound, dt) {
  const player = world.player;
  if (!player || !player.alive) return;
  if (player.iframes > 0) player.iframes -= dt;
  if (player.dashCooldown > 0) player.dashCooldown -= dt;
  if (player.rapidTimer > 0) player.rapidTimer -= dt;
  if (player.magnetTimer > 0) player.magnetTimer -= dt;
  if (player.fireTimer > 0) player.fireTimer -= dt;

  const move = input.moveVector();
  player.thrust = Math.abs(move.x) + Math.abs(move.y) > 0 ? 1 : 0;

  // Dash: a burst of speed with brief invulnerability.
  if (input.wasPressed('ShiftLeft') || input.wasPressed('ShiftRight')) {
    if (player.dashCooldown <= 0 && player.dashTimer <= 0) {
      const dx = move.x !== 0 || move.y !== 0 ? move.x : Math.cos(player.angle);
      const dy = move.x !== 0 || move.y !== 0 ? move.y : Math.sin(player.angle);
      const len = Math.hypot(dx, dy) || 1;
      player.dashDirX = dx / len;
      player.dashDirY = dy / len;
      player.dashTimer = CONFIG.DASH_TIME;
      player.dashCooldown = CONFIG.DASH_COOLDOWN;
      player.iframes = Math.max(player.iframes, CONFIG.DASH_IFRAMES);
      burst(world, player.x, player.y, 10, '#7df9ff');
      if (sound) sound.dash();
    }
  }

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.vx = player.dashDirX * CONFIG.DASH_SPEED;
    player.vy = player.dashDirY * CONFIG.DASH_SPEED;
  } else {
    player.vx += move.x * CONFIG.PLAYER_ACCEL * dt;
    player.vy += move.y * CONFIG.PLAYER_ACCEL * dt;
    player.vx *= Math.pow(CONFIG.PLAYER_DRAG, dt * 60);
    player.vy *= Math.pow(CONFIG.PLAYER_DRAG, dt * 60);
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > CONFIG.PLAYER_MAX_SPEED) {
      player.vx = (player.vx / speed) * CONFIG.PLAYER_MAX_SPEED;
      player.vy = (player.vy / speed) * CONFIG.PLAYER_MAX_SPEED;
    }
  }
  player.x = clamp(player.x + player.vx * dt, 20, CONFIG.WIDTH - 20);
  player.y = clamp(player.y + player.vy * dt, 20, CONFIG.HEIGHT - 20);
  player.angle = angleTo(player.x, player.y, input.mouseX, input.mouseY);

  // Hold mouse or Space to fire at the cursor.
  if (input.firing && player.fireTimer <= 0) {
    player.fireTimer = player.rapidTimer > 0 ? CONFIG.RAPID_INTERVAL : CONFIG.FIRE_INTERVAL;
    const spread = player.rapidTimer > 0 ? 0.05 : 0.02;
    const aim = player.angle + (world.rand() - 0.5) * spread;
    world.bullets.push({
      x: player.x + Math.cos(player.angle) * 22,
      y: player.y + Math.sin(player.angle) * 22,
      vx: Math.cos(aim) * CONFIG.BULLET_SPEED,
      vy: Math.sin(aim) * CONFIG.BULLET_SPEED,
      radius: CONFIG.BULLET_RADIUS,
      damage: CONFIG.BULLET_DAMAGE,
      life: 1.1,
    });
    world.stats.shotsFired += 1;
    if (sound) sound.shoot();
  }
}

function updateSpawning(world, dt) {
  if (world.spawnQueue.length === 0) return;
  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0) {
    const kind = world.spawnQueue.shift();
    spawnEnemy(world, kind);
    const interval = Math.max(0.35, CONFIG.SPAWN_INTERVAL_BASE - world.wave * 0.06);
    world.spawnTimer = interval * range(world.rand, 0.7, 1.3);
  }
}

function updateEnemies(world, sound, dt) {
  const player = world.player;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    if (enemy.flash > 0) enemy.flash -= dt;
    enemy.angle += enemy.spin * dt;

    if (enemy.kind === 'shard' || enemy.kind === 'shardlet') {
      driftEnemy(world, enemy, dt);
    } else if (enemy.kind === 'mite') {
      chaseEnemy(world, enemy, dt);
    } else if (enemy.kind === 'spinner') {
      strafeEnemy(world, enemy, sound, dt);
    } else if (enemy.kind === 'lancer') {
      lancerEnemy(world, enemy, dt);
    } else if (enemy.kind === 'dread') {
      dreadEnemy(world, enemy, sound, dt);
    }

    // Touching the player hurts; a dashing player smashes through instead.
    if (player && player.alive && player.dashTimer <= 0) {
      const d = distance(enemy.x, enemy.y, player.x, player.y);
      if (d < enemy.radius + player.radius - 2) {
        damagePlayer(world, sound);
        if (enemy.kind !== 'dread') {
          killEnemy(world, enemy, null);
          world.enemies.splice(i, 1);
        }
      }
    }
    // Dashing through an enemy damages it.
    if (player && player.alive && player.dashTimer > 0) {
      const d = distance(enemy.x, enemy.y, player.x, player.y);
      if (d < enemy.radius + player.radius + 6) {
        enemy.hp -= 2;
        enemy.flash = 0.12;
        burst(world, enemy.x, enemy.y, 6, '#7df9ff');
        if (enemy.hp <= 0) {
          killEnemy(world, enemy, sound);
          world.enemies.splice(i, 1);
        }
      }
    }
    if (enemy.x < -120 || enemy.x > CONFIG.WIDTH + 120 || enemy.y < -120 || enemy.y > CONFIG.HEIGHT + 120) {
      if (enemy.state !== 'enter') {
        enemy.x = clamp(enemy.x, 40, CONFIG.WIDTH - 40);
        enemy.y = clamp(enemy.y, 40, CONFIG.HEIGHT - 40);
        enemy.vx *= -0.6;
        enemy.vy *= -0.6;
      }
    }
  }
}

function driftEnemy(world, enemy, dt) {
  if (enemy.state === 'enter') {
    enemy.stateTimer -= dt;
    const cx = CONFIG.WIDTH / 2;
    const cy = CONFIG.HEIGHT / 2;
    const a = angleTo(enemy.x, enemy.y, cx, cy);
    enemy.vx = Math.cos(a) * enemy.speed;
    enemy.vy = Math.sin(a) * enemy.speed;
    if (enemy.stateTimer <= 0) enemy.state = 'drift';
  }
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  // Shards bounce softly off the arena walls.
  if (enemy.x < enemy.radius || enemy.x > CONFIG.WIDTH - enemy.radius) enemy.vx *= -1;
  if (enemy.y < enemy.radius || enemy.y > CONFIG.HEIGHT - enemy.radius) enemy.vy *= -1;
  enemy.x = clamp(enemy.x, enemy.radius, CONFIG.WIDTH - enemy.radius);
  enemy.y = clamp(enemy.y, enemy.radius, CONFIG.HEIGHT - enemy.radius);
}

function chaseEnemy(world, enemy, dt) {
  const player = world.player;
  if (!player || !player.alive) return;
  const a = angleTo(enemy.x, enemy.y, player.x, player.y);
  enemy.vx += Math.cos(a) * 900 * dt;
  enemy.vy += Math.sin(a) * 900 * dt;
  const speed = Math.hypot(enemy.vx, enemy.vy);
  if (speed > enemy.speed) {
    enemy.vx = (enemy.vx / speed) * enemy.speed;
    enemy.vy = (enemy.vy / speed) * enemy.speed;
  }
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
}

function strafeEnemy(world, enemy, sound, dt) {
  const player = world.player;
  if (!player || !player.alive) return;
  const a = angleTo(enemy.x, enemy.y, player.x, player.y);
  const d = distance(enemy.x, enemy.y, player.x, player.y);
  // Keep a firing distance: close in when far, back off when near, strafe sideways.
  const radial = d > 320 ? 1 : d < 220 ? -1 : 0;
  enemy.vx += (Math.cos(a) * radial + Math.cos(a + Math.PI / 2) * 0.7) * 420 * dt;
  enemy.vy += (Math.sin(a) * radial + Math.sin(a + Math.PI / 2) * 0.7) * 420 * dt;
  const speed = Math.hypot(enemy.vx, enemy.vy);
  if (speed > enemy.speed) {
    enemy.vx = (enemy.vx / speed) * enemy.speed;
    enemy.vy = (enemy.vy / speed) * enemy.speed;
  }
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  // Keep spinners out of the HUD band so the score stays readable.
  enemy.x = clamp(enemy.x, 20, CONFIG.WIDTH - 20);
  enemy.y = clamp(enemy.y, 100, CONFIG.HEIGHT - 20);
  enemy.shotTimer -= dt;
  if (enemy.shotTimer <= 0 && d < 560) {
    enemy.shotTimer = CONFIG.SPINNER_SHOT_INTERVAL * range(world.rand, 0.85, 1.15);
    const aim = angleTo(enemy.x, enemy.y, player.x, player.y);
    world.enemyBullets.push({
      x: enemy.x,
      y: enemy.y,
      vx: Math.cos(aim) * CONFIG.SPINNER_BULLET_SPEED,
      vy: Math.sin(aim) * CONFIG.SPINNER_BULLET_SPEED,
      radius: 7,
      life: 4,
    });
    if (sound) sound.enemyShoot();
  }
}

function lancerEnemy(world, enemy, dt) {
  const player = world.player;
  if (!player || !player.alive) return;
  enemy.stateTimer -= dt;
  if (enemy.state === 'enter' || enemy.state === 'stalk') {
    const a = angleTo(enemy.x, enemy.y, player.x, player.y);
    enemy.vx = Math.cos(a) * enemy.speed;
    enemy.vy = Math.sin(a) * enemy.speed;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.stateTimer <= 0) {
      enemy.state = 'windup';
      enemy.stateTimer = CONFIG.LANCER_WINDUP;
    }
  } else if (enemy.state === 'windup') {
    // Telegraph: hold still, flash, then lunge at the player's position.
    enemy.vx *= 0.9;
    enemy.vy *= 0.9;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.stateTimer <= 0) {
      enemy.state = 'lunge';
      enemy.stateTimer = 0.45;
      const a = angleTo(enemy.x, enemy.y, player.x, player.y);
      enemy.vx = Math.cos(a) * CONFIG.LANCER_LUNGE_SPEED;
      enemy.vy = Math.sin(a) * CONFIG.LANCER_LUNGE_SPEED;
    }
  } else if (enemy.state === 'lunge') {
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.stateTimer <= 0) {
      enemy.state = 'stalk';
      enemy.stateTimer = range(world.rand, 1.2, 2.0);
    }
  }
}

function dreadEnemy(world, enemy, sound, dt) {
  const player = world.player;
  if (!player || !player.alive) return;
  const a = angleTo(enemy.x, enemy.y, player.x, player.y);
  enemy.vx = Math.cos(a) * enemy.speed;
  enemy.vy = Math.sin(a) * enemy.speed;
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.burstTimer -= dt;
  if (enemy.burstTimer <= 0) {
    enemy.burstTimer = CONFIG.DREAD_BURST_INTERVAL;
    const arms = 10;
    for (let k = 0; k < arms; k++) {
      const shotAngle = (k / arms) * Math.PI * 2 + world.time * 0.3;
      world.enemyBullets.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(shotAngle) * CONFIG.DREAD_BULLET_SPEED,
        vy: Math.sin(shotAngle) * CONFIG.DREAD_BULLET_SPEED,
        radius: 7,
        life: 5,
      });
    }
    if (sound) sound.enemyShoot();
  }
}

function updateBullets(world, sound, dt) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const bullet = world.bullets[i];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    let dead = bullet.life <= 0;
    dead = dead || bullet.x < -20 || bullet.x > CONFIG.WIDTH + 20 || bullet.y < -20 || bullet.y > CONFIG.HEIGHT + 20;
    if (!dead) {
      for (let j = world.enemies.length - 1; j >= 0; j--) {
        const enemy = world.enemies[j];
        if (distance(bullet.x, bullet.y, enemy.x, enemy.y) < enemy.radius + bullet.radius) {
          enemy.hp -= bullet.damage;
          enemy.flash = 0.1;
          world.stats.shotsHit += 1;
          burst(world, bullet.x, bullet.y, 4, '#ffe066');
          dead = true;
          if (enemy.hp <= 0) {
            killEnemy(world, enemy, sound);
            world.enemies.splice(j, 1);
          }
          break;
        }
      }
    }
    if (dead) world.bullets.splice(i, 1);
  }
}

function updateEnemyBullets(world, sound, dt) {
  const player = world.player;
  const bullets = world.enemyBullets;
  // The length is re-checked each step: a hit can clear the array mid-loop.
  for (let i = bullets.length - 1; i >= 0 && i < bullets.length; i--) {
    const bullet = bullets[i];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    let dead = bullet.life <= 0;
    dead = dead || bullet.x < -30 || bullet.x > CONFIG.WIDTH + 30 || bullet.y < -30 || bullet.y > CONFIG.HEIGHT + 30;
    if (!dead && player && player.alive) {
      const d = distance(bullet.x, bullet.y, player.x, player.y);
      if (d < player.radius + bullet.radius - 2) {
        damagePlayer(world, sound);
        dead = true;
      } else if (!bullet.grazed && d < CONFIG.GRAZE_RADIUS + bullet.radius && player.iframes <= 0) {
        // A near miss: the bullet is spent as a graze and cannot graze twice.
        bullet.grazed = true;
        graze(world, bullet.x, bullet.y, sound);
        burst(world, bullet.x, bullet.y, 3, '#7df9ff');
      }
    }
    if (dead) bullets.splice(i, 1);
  }
}

function updateCores(world, sound, dt) {
  const player = world.player;
  for (let i = world.cores.length - 1; i >= 0; i--) {
    const core = world.cores[i];
    core.life -= dt;
    core.bob += dt * 5;
    if (player && player.alive && player.magnetTimer > 0) {
      const a = angleTo(core.x, core.y, player.x, player.y);
      const d = distance(core.x, core.y, player.x, player.y);
      const pull = d < 320 ? 520 : 0;
      core.vx += Math.cos(a) * pull * dt;
      core.vy += Math.sin(a) * pull * dt;
    }
    core.vx *= Math.pow(0.92, dt * 60);
    core.vy *= Math.pow(0.92, dt * 60);
    core.x += core.vx * dt;
    core.y += core.vy * dt;
    if (core.life <= 0) {
      world.cores.splice(i, 1);
      continue;
    }
    if (player && player.alive) {
      const d = distance(core.x, core.y, player.x, player.y);
      if (d < player.radius + core.radius + 6) {
        collectCore(world, core, sound);
        world.cores.splice(i, 1);
      }
    }
  }
}

function updatePowerups(world, sound, dt) {
  const player = world.player;
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const powerup = world.powerups[i];
    powerup.life -= dt;
    powerup.bob += dt * 4;
    powerup.y += powerup.vy * dt;
    if (powerup.y > CONFIG.HEIGHT - 30) powerup.vy = -26;
    if (powerup.y < 30) powerup.vy = 26;
    if (powerup.life <= 0) {
      world.powerups.splice(i, 1);
      continue;
    }
    if (player && player.alive) {
      const d = distance(powerup.x, powerup.y, player.x, player.y);
      if (d < player.radius + powerup.radius + 4) {
        applyPowerup(world, powerup, sound);
        world.powerups.splice(i, 1);
      }
    }
  }
}

function applyPowerup(world, powerup, sound) {
  const player = world.player;
  if (!player) return;
  if (powerup.kind === 'shield') player.shield = true;
  if (powerup.kind === 'rapid') player.rapidTimer = 8;
  if (powerup.kind === 'magnet') player.magnetTimer = 10;
  if (powerup.kind === 'overdrive') world.overdriveTimer = CONFIG.OVERDRIVE_TIME;
  addScore(world, 100);
  addFloater(world, player.x, player.y - 34, powerup.kind.toUpperCase() + '!', '#7dff9e');
  if (sound) sound.powerup();
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.94, dt * 60);
    p.vy *= Math.pow(0.94, dt * 60);
    if (p.life <= 0) world.particles.splice(i, 1);
  }
}

function updateFloaters(world, dt) {
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= 42 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}
