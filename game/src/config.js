// Starlight Salvage — tuning constants. One clear job: every number the
// game balances on lives here, so tuning never hides inside logic files.
export const CONFIG = {
  // Arena (logical pixels; the canvas scales to fit the window).
  WIDTH: 1280,
  HEIGHT: 720,

  // Player skiff.
  PLAYER_RADIUS: 16,
  PLAYER_ACCEL: 2600,
  PLAYER_MAX_SPEED: 340,
  PLAYER_DRAG: 0.86,
  PLAYER_LIVES: 3,
  FIRE_INTERVAL: 0.14,
  BULLET_SPEED: 720,
  BULLET_RADIUS: 5,
  BULLET_DAMAGE: 1,
  DASH_SPEED: 900,
  DASH_TIME: 0.16,
  DASH_COOLDOWN: 2.2,
  DASH_IFRAMES: 0.30,
  HIT_IFRAMES: 2.0,
  RAPID_INTERVAL: 0.07,

  // Scoring: cores pay the multiplier, kills pay flat points.
  CORE_VALUE: 50,
  GRAZE_VALUE: 25,
  MULT_MAX: 16,
  MULT_WINDOW: 5.0,
  CORE_LIFETIME: 9.0,

  // Graze: how close a hazard must pass without hitting to count.
  GRAZE_RADIUS: 46,

  // Waves.
  WAVE_CLEAR_BONUS: 250,
  SPAWN_INTERVAL_BASE: 1.15,
  ENEMIES_PER_WAVE_BASE: 6,

  // Enemy stats, by kind.
  ENEMY: {
    shard:   { hp: 3, radius: 30, speed: 55,  score: 100, core: 2 },
    shardlet:{ hp: 1, radius: 14, speed: 130, score: 50,  core: 1 },
    mite:    { hp: 2, radius: 15, speed: 185, score: 150, core: 1 },
    spinner: { hp: 4, radius: 20, speed: 95,  score: 200, core: 2 },
    lancer:  { hp: 3, radius: 17, speed: 70,  score: 250, core: 2 },
    dread:   { hp: 60, radius: 54, speed: 42, score: 2000, core: 8 },
  },
  SPINNER_SHOT_INTERVAL: 2.4,
  SPINNER_BULLET_SPEED: 210,
  DREAD_BURST_INTERVAL: 3.2,
  DREAD_BULLET_SPEED: 170,
  LANCER_WINDUP: 0.7,
  LANCER_LUNGE_SPEED: 520,

  // Power-ups.
  POWERUP_LIFETIME: 10,
  POWERUP_CHANCE: 0.12,
  OVERDRIVE_TIME: 10,

  // Feel.
  SHAKE_DECAY: 26,
  PARTICLE_MAX: 420,
};
