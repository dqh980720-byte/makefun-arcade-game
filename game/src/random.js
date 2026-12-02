// Starlight Salvage — deterministic random numbers. One clear job: a small
// seeded generator so screenshot scenes replay exactly from a seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Range helper: rand(10) -> [0, 10), rand(4, 9) -> [4, 9).
export function range(rand, min, max) {
  if (max === undefined) {
    max = min;
    min = 0;
  }
  return min + rand() * (max - min);
}

// Pick one element of an array.
export function pick(rand, array) {
  return array[Math.floor(rand() * array.length)];
}

// Clamp a value into [min, max].
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

// Distance between two points.
export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

// Angle from (ax, ay) to (bx, by).
export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
