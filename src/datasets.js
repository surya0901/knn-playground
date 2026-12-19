// Sample datasets. Each generator takes a seeded random source so that the
// same preset always produces the same points (and the tests can rely on it).

// mulberry32: tiny seeded PRNG. Math.random cannot be seeded.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Box-Muller: two uniform samples in, one normally distributed sample out.
function gaussian(rand) {
  const u = 1 - rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const clamp = (n) => Math.min(0.98, Math.max(0.02, n));
const pt = (x, y, label) => ({ x: clamp(x), y: clamp(y), label });

// Three overlapping clusters. The easy case.
export function blobs(rand, perClass = 30) {
  const centres = [
    [0.28, 0.3],
    [0.72, 0.34],
    [0.5, 0.72],
  ];
  return centres.flatMap(([cx, cy], label) =>
    Array.from({ length: perClass }, () => pt(cx + gaussian(rand) * 0.13, cy + gaussian(rand) * 0.13, label)),
  );
}

// Two interlocking crescents. No straight line separates them.
export function moons(rand, perClass = 45) {
  const out = [];
  for (let i = 0; i < perClass; i++) {
    const t = Math.PI * rand();
    const noise = () => gaussian(rand) * 0.05;
    out.push(pt(0.38 + 0.24 * Math.cos(t) + noise(), 0.58 - 0.26 * Math.sin(t) + noise(), 0));
    out.push(pt(0.62 - 0.24 * Math.cos(t) + noise(), 0.42 + 0.26 * Math.sin(t) + noise(), 1));
  }
  return out;
}

// A cluster inside a ring inside a ring.
export function rings(rand, perClass = 36) {
  const radii = [0.07, 0.24, 0.4];
  return radii.flatMap((r, label) =>
    Array.from({ length: perClass }, () => {
      const angle = 2 * Math.PI * rand();
      const rr = label === 0 ? Math.abs(gaussian(rand)) * r : r + gaussian(rand) * 0.035;
      return pt(0.5 + rr * Math.cos(angle), 0.5 + rr * Math.sin(angle), label);
    }),
  );
}

export const PRESETS = { blobs, moons, rings };
