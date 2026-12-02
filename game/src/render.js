// Starlight Salvage — all drawing. One clear job: turn the world state into
// the picture, including the HUD, title screen and game-over screen.
import { CONFIG } from './config.js';
import { enemyColor } from './world.js';

const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";

export function render(world, ctx) {
  ctx.save();
  ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  if (world.shake > 0.2) {
    const mag = world.shake;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawBackground(world, ctx);
  drawCores(world, ctx);
  drawPowerups(world, ctx);
  drawEnemies(world, ctx);
  drawEnemyBullets(world, ctx);
  if (world.player && world.player.alive && world.state !== 'title') drawPlayer(world, ctx);
  drawBullets(world, ctx);
  drawParticles(world, ctx);
  drawFloaters(world, ctx);
  ctx.restore();

  if (world.state === 'title') {
    drawTitle(world, ctx);
    return;
  }
  drawHud(world, ctx);
  if (world.bannerTimer > 0 && world.banner) drawBanner(world, ctx);
  if (world.state === 'paused') drawPaused(world, ctx);
  if (world.state === 'dying') drawDying(world, ctx);
  if (world.state === 'gameover') drawGameOver(world, ctx);
}

function drawBackground(world, ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.HEIGHT);
  gradient.addColorStop(0, '#070312');
  gradient.addColorStop(0.55, '#0d0524');
  gradient.addColorStop(1, '#12082e');
  ctx.fillStyle = gradient;
  ctx.fillRect(-20, -20, CONFIG.WIDTH + 40, CONFIG.HEIGHT + 40);

  for (const nebula of world.nebulae) {
    const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
    glow.addColorStop(0, `hsla(${nebula.hue}, 80%, 45%, 0.20)`);
    glow.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }

  for (const star of world.stars) {
    const twinkle = 0.5 + 0.5 * Math.sin(world.time * 2 + star.twinkle);
    ctx.globalAlpha = 0.35 + 0.65 * twinkle * star.depth;
    ctx.fillStyle = '#e8f4ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawCores(world, ctx) {
  for (const core of world.cores) {
    if (core.life < 2 && Math.floor(core.life * 6) % 2 === 0) continue;
    const bob = Math.sin(core.bob) * 2;
    const size = core.radius + Math.sin(core.bob * 0.7) * 1.5;
    ctx.save();
    ctx.translate(core.x, core.y + bob);
    ctx.rotate(core.bob * 0.4);
    ctx.shadowColor = '#ffe066';
    ctx.shadowBlur = 14;
    ctx.fillStyle = core.value >= 3 ? '#ffb347' : '#ffe066';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.7, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.45);
    ctx.lineTo(size * 0.3, 0);
    ctx.lineTo(0, size * 0.45);
    ctx.lineTo(-size * 0.3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

const POWERUP_STYLE = {
  shield: { color: '#7df9ff', label: 'S' },
  rapid: { color: '#ff9f43', label: 'R' },
  magnet: { color: '#ff6b9d', label: 'M' },
  overdrive: { color: '#7dff9e', label: '2×' },
};

function drawPowerups(world, ctx) {
  for (const powerup of world.powerups) {
    if (powerup.life < 2 && Math.floor(powerup.life * 6) % 2 === 0) continue;
    const style = POWERUP_STYLE[powerup.kind];
    const bob = Math.sin(powerup.bob) * 3;
    ctx.save();
    ctx.translate(powerup.x, powerup.y + bob);
    ctx.shadowColor = style.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#0d0524';
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, powerup.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = style.color;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.label, 0, 1);
    ctx.restore();
  }
}

function drawEnemies(world, ctx) {
  for (const enemy of world.enemies) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    if (enemy.kind === 'shard' || enemy.kind === 'shardlet') drawShard(enemy, ctx);
    else if (enemy.kind === 'mite') drawMite(enemy, ctx);
    else if (enemy.kind === 'spinner') drawSpinner(enemy, ctx);
    else if (enemy.kind === 'lancer') drawLancer(enemy, ctx);
    else if (enemy.kind === 'dread') drawDread(enemy, ctx);
    ctx.restore();
    if (enemy.elite) drawHealthBar(enemy, ctx);
  }
}

function drawShard(enemy, ctx) {
  ctx.rotate(enemy.angle);
  ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : '#8f7bff';
  ctx.strokeStyle = '#d0c2ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const points = 7;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const r = enemy.radius * (0.78 + 0.22 * Math.sin(i * 2.7 + enemy.angle));
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5a3fd4';
  ctx.beginPath();
  ctx.arc(-enemy.radius * 0.25, -enemy.radius * 0.2, enemy.radius * 0.22, 0, Math.PI * 2);
  ctx.arc(enemy.radius * 0.3, enemy.radius * 0.25, enemy.radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawMite(enemy, ctx) {
  ctx.rotate(Math.atan2(enemy.vy, enemy.vx));
  ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : '#ff5d73';
  ctx.strokeStyle = '#ffb3bd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(enemy.radius + 6, 0);
  ctx.lineTo(-enemy.radius, -enemy.radius * 0.8);
  ctx.lineTo(-enemy.radius * 0.5, 0);
  ctx.lineTo(-enemy.radius, enemy.radius * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(enemy.radius * 0.25, -4, 3, 0, Math.PI * 2);
  ctx.arc(enemy.radius * 0.25, 4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0510';
  ctx.beginPath();
  ctx.arc(enemy.radius * 0.25 + 1, -4, 1.5, 0, Math.PI * 2);
  ctx.arc(enemy.radius * 0.25 + 1, 4, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpinner(enemy, ctx) {
  ctx.rotate(enemy.angle);
  ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : '#ff9f43';
  ctx.strokeStyle = '#ffd9a0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * enemy.radius;
    const py = Math.sin(a) * enemy.radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#7a3c00';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-enemy.radius, 0);
  ctx.lineTo(enemy.radius, 0);
  ctx.moveTo(0, -enemy.radius);
  ctx.lineTo(0, enemy.radius);
  ctx.stroke();
  ctx.fillStyle = '#fff3dd';
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawLancer(enemy, ctx) {
  const winding = enemy.state === 'windup';
  ctx.rotate(enemy.angle);
  ctx.fillStyle = winding && Math.floor(enemy.stateTimer * 14) % 2 === 0 ? '#ffffff' : enemy.flash > 0 ? '#ffffff' : '#ff6b9d';
  ctx.strokeStyle = '#ffc2d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(enemy.radius + 8, 0);
  ctx.lineTo(0, -enemy.radius * 0.75);
  ctx.lineTo(-enemy.radius, 0);
  ctx.lineTo(0, enemy.radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (winding) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#4d0a24';
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawDread(enemy, ctx) {
  ctx.rotate(enemy.angle * 0.4);
  ctx.shadowColor = '#c44dff';
  ctx.shadowBlur = 24;
  ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : '#7a1fa2';
  ctx.strokeStyle = '#e0aaff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Rotating spikes.
  ctx.strokeStyle = '#c44dff';
  ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (enemy.radius - 4), Math.sin(a) * (enemy.radius - 4));
    ctx.lineTo(Math.cos(a) * (enemy.radius + 14), Math.sin(a) * (enemy.radius + 14));
    ctx.stroke();
  }
  // Inner core eye.
  ctx.fillStyle = '#ff2e63';
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius * 0.18, 0, Math.PI * 2);
  ctx.fill();
}

function drawHealthBar(enemy, ctx) {
  const width = 110;
  const x = enemy.x - width / 2;
  const y = enemy.y - enemy.radius - 22;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x - 2, y - 2, width + 4, 10);
  ctx.fillStyle = '#ff2e63';
  ctx.fillRect(x, y, width * (enemy.hp / enemy.maxHp), 6);
  ctx.fillStyle = '#ffb3c8';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('DREADNOUGHT', enemy.x, y - 5);
}

function drawEnemyBullets(world, ctx) {
  for (const bullet of world.enemyBullets) {
    ctx.save();
    ctx.shadowColor = '#ff2e63';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd6e2';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayer(world, ctx) {
  const player = world.player;
  if (player.iframes > 0 && Math.floor(player.iframes * 16) % 2 === 0 && player.dashTimer <= 0) {
    return; // Blink while invulnerable.
  }
  ctx.save();
  ctx.translate(player.x, player.y);
  // Dash trail.
  if (player.dashTimer > 0) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#7df9ff';
    ctx.beginPath();
    ctx.arc(-player.dashDirX * 26, -player.dashDirY * 26, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.rotate(player.angle);
  // Engine flame.
  if (player.thrust > 0 || player.dashTimer > 0) {
    const flame = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.lineTo(-16 - flame, 0);
    ctx.lineTo(-16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(-16, -3);
    ctx.lineTo(-16 - flame * 0.55, 0);
    ctx.lineTo(-16, 3);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a sleek salvage skiff.
  ctx.shadowColor = '#7df9ff';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#19c2d8';
  ctx.strokeStyle = '#d9fbff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-14, -13);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-14, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Cockpit and claw.
  ctx.fillStyle = '#e8fbff';
  ctx.beginPath();
  ctx.arc(6, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(24, -4);
  ctx.lineTo(30, -8);
  ctx.moveTo(24, 4);
  ctx.lineTo(30, 8);
  ctx.stroke();
  ctx.restore();

  // Shield ring.
  if (player.shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Dash cooldown ring under the ship.
  if (player.dashCooldown > 0) {
    const frac = 1 - player.dashCooldown / CONFIG.DASH_COOLDOWN;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 18, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBullets(world, ctx) {
  for (const bullet of world.bullets) {
    ctx.save();
    ctx.shadowColor = '#ffe066';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(world, ctx) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(world, ctx) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(world, ctx) {
  // Top bar: lives in the corner, score at the top, wave number.
  ctx.textBaseline = 'alphabetic';
  // Lives: little skiffs, top-left.
  for (let i = 0; i < world.lives; i++) {
    drawLifeIcon(ctx, 34 + i * 30, 34);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', 24, 62);
  if (world.player && world.player.shield) {
    ctx.fillStyle = '#7df9ff';
    ctx.fillText('SHIELD', 24, 82);
  }

  // Score, top-centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('SCORE', CONFIG.WIDTH / 2, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(String(world.score).padStart(6, '0'), CONFIG.WIDTH / 2, 58);

  // Multiplier bar under the score.
  const multWidth = 150;
  const multX = CONFIG.WIDTH / 2 - multWidth / 2;
  const multY = 70;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(multX, multY, multWidth, 7);
  const multFrac = world.multiplier > 1 ? world.multTimer / CONFIG.MULT_WINDOW : 0;
  ctx.fillStyle = world.multiplier >= 8 ? '#ff9f43' : '#7df9ff';
  ctx.fillRect(multX, multY, multWidth * multFrac, 7);
  ctx.fillStyle = world.multiplier > 1 ? '#ffe066' : 'rgba(255, 255, 255, 0.55)';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`×${world.multiplier}${world.overdriveTimer > 0 ? '  OVERDRIVE 2×' : ''}`, CONFIG.WIDTH / 2, multY + 24);

  // Wave, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('WAVE', CONFIG.WIDTH - 24, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(String(world.wave), CONFIG.WIDTH - 24, 58);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, CONFIG.WIDTH - 24, 82);

  // Active timers, bottom-left.
  let timerY = CONFIG.HEIGHT - 24;
  ctx.textAlign = 'left';
  ctx.font = `bold 14px ${FONT}`;
  if (world.player && world.player.rapidTimer > 0) {
    ctx.fillStyle = '#ff9f43';
    ctx.fillText(`RAPID ${Math.ceil(world.player.rapidTimer)}s`, 24, timerY);
    timerY -= 20;
  }
  if (world.player && world.player.magnetTimer > 0) {
    ctx.fillStyle = '#ff6b9d';
    ctx.fillText(`MAGNET ${Math.ceil(world.player.magnetTimer)}s`, 24, timerY);
    timerY -= 20;
  }
  // Controls reminder, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('WASD move · mouse aim · hold click to fire · SHIFT dash · P pause · M mute', CONFIG.WIDTH - 24, CONFIG.HEIGHT - 24);
}

function drawLifeIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#19c2d8';
  ctx.strokeStyle = '#d9fbff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBanner(world, ctx) {
  const alpha = Math.min(1, world.bannerTimer);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 52px ${FONT}`;
  ctx.shadowColor = '#7df9ff';
  ctx.shadowBlur = 26;
  ctx.fillText(world.banner, CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 80);
  ctx.shadowBlur = 0;
  ctx.font = `18px ${FONT}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fillText('salvage the cores · graze the fire · don\'t get hit', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 44);
  ctx.restore();
}

function drawTitle(world, ctx) {
  ctx.fillStyle = 'rgba(4, 2, 12, 0.55)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7df9ff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('· · · A R C A D E · S A L V A G E · · ·', CONFIG.WIDTH / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 76px ${FONT}`;
  ctx.shadowColor = '#19c2d8';
  ctx.shadowBlur = 34;
  ctx.fillText('STARLIGHT', CONFIG.WIDTH / 2, 252);
  ctx.fillText('SALVAGE', CONFIG.WIDTH / 2, 332);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe066';
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Blast the debris. Catch the star cores. Graze the fire to charge your multiplier.', CONFIG.WIDTH / 2, 384);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = `17px ${FONT}`;
  ctx.fillText('WASD / arrows — fly      Mouse — aim      Hold click / Space — fire', CONFIG.WIDTH / 2, 436);
  ctx.fillText('SHIFT — dash through danger      P — pause      M — mute      R — restart', CONFIG.WIDTH / 2, 464);
  ctx.fillStyle = '#7dff9e';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('Graze enemy fire for ×16 score — the closer you fly, the richer you get.', CONFIG.WIDTH / 2, 500);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', CONFIG.WIDTH / 2, 566);
  ctx.globalAlpha = 1;
  if (world.best > 0) {
    ctx.fillStyle = '#ffe066';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(`BEST  ${world.best}`, CONFIG.WIDTH / 2, 612);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.font = `14px ${FONT}`;
  ctx.fillText('3 lives · waves escalate · a Dreadnought hunts from wave 5', CONFIG.WIDTH / 2, 648);
}

function drawPaused(world, ctx) {
  ctx.fillStyle = 'rgba(4, 2, 12, 0.6)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 48px ${FONT}`;
  ctx.fillText('PAUSED', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 10);
  ctx.font = `18px ${FONT}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fillText('Press P to resume · R to restart', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 30);
}

function drawDying(world, ctx) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 93, 115, 0.9)';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText('SIGNAL LOST…', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 40);
}

function drawGameOver(world, ctx) {
  ctx.fillStyle = 'rgba(4, 2, 12, 0.72)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d73';
  ctx.font = `bold 64px ${FONT}`;
  ctx.shadowColor = '#ff2e63';
  ctx.shadowBlur = 28;
  ctx.fillText('GAME OVER', CONFIG.WIDTH / 2, 196);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('FINAL SCORE', CONFIG.WIDTH / 2, 252);
  ctx.fillStyle = '#ffe066';
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillText(String(world.score), CONFIG.WIDTH / 2, 330);
  const accuracy = world.stats.shotsFired > 0
    ? Math.round((world.stats.shotsHit / world.stats.shotsFired) * 100)
    : 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `20px ${FONT}`;
  ctx.fillText(
    `Wave ${world.wave}   ·   ${world.kills} destroyed   ·   ${world.coresCollected} cores   ·   ${world.grazeCount} grazes   ·   ${accuracy}% accuracy`,
    CONFIG.WIDTH / 2, 392,
  );
  ctx.fillStyle = '#7df9ff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`BEST  ${Math.max(world.best, world.score)}`, CONFIG.WIDTH / 2, 436);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('PRESS R TO FLY AGAIN', CONFIG.WIDTH / 2, 512);
  ctx.globalAlpha = 1;
}
