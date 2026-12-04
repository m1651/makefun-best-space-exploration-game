// world.js — the Veyl Reach star system: its star, planets, station and
// asteroid belt. Everything is generated from one fixed seed, so the map is
// the same on every load and every play-through can be reproduced.

/** A tiny deterministic random generator (mulberry32). */
export function makeSeededRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The star at the middle of the map. */
export const STAR = {
  name: 'Veyl',
  x: 0,
  y: 0,
  radius: 90,
  color: '#ffb347',
  core: '#fff3c4',
  gravity: 26000,
};

/** Wayfarer Station: the only place to refuel. */
export const STATION = {
  name: 'Wayfarer Station',
  x: 620,
  y: -140,
  radius: 34,
};

/**
 * The six worlds worth reaching. Each one carries its own survey: what a
 * scan finds there, what it is worth, and the flavour the log records.
 */
export const PLANETS = [
  {
    id: 'thessa',
    name: 'Thessa',
    kind: 'Desert world',
    x: 1050,
    y: 420,
    radius: 62,
    color: '#d98a4b',
    dark: '#8a4f24',
    detail: '#f2c184',
    gravity: 5200,
    orbitRing: false,
    survey: 'Wind-carved dunes hide a buried riverbed. Water ice confirmed under the sand.',
    finds: [{ resource: 'he3', amount: 3, note: 'Helium-3 venting from dune fissures' }],
  },
  {
    id: 'mirell',
    name: 'Mirell',
    kind: 'Ocean world',
    x: -1150,
    y: 380,
    radius: 74,
    color: '#3f8fd2',
    dark: '#1d4e7d',
    detail: '#8ec8ef',
    gravity: 6800,
    orbitRing: false,
    survey: 'A single world-ocean. Bioluminescent plankton blooms glow at night.',
    finds: [{ resource: 'xeno', amount: 2, note: 'Xenocrystal reefs growing on the seabed' }],
  },
  {
    id: 'aureline',
    name: 'Aureline',
    kind: 'Ringed giant',
    x: -420,
    y: -980,
    radius: 110,
    color: '#e3c07a',
    dark: '#9a7a3d',
    detail: '#f7e3ae',
    gravity: 11000,
    orbitRing: true,
    survey: 'Its rings are shattered moonlets. A derelict probe drifts in the ring gap.',
    finds: [
      { resource: 'he3', amount: 4, note: 'Helium-3 scooped from the upper clouds' },
      { resource: 'relic', amount: 1, note: 'Derelict probe recovered: star-chart fragment' },
    ],
  },
  {
    id: 'varkesh',
    name: 'Varkesh',
    kind: 'Volcanic world',
    x: 1420,
    y: -760,
    radius: 56,
    color: '#c94f38',
    dark: '#6e1f14',
    detail: '#ff9a6a',
    gravity: 4600,
    orbitRing: false,
    survey: 'Lava rivers run between black basalt plains. The crust hums with heat.',
    finds: [{ resource: 'xeno', amount: 3, note: 'Xenocrystals crystallised in a lava tube' }],
  },
  {
    id: 'ilyra',
    name: 'Ilyra',
    kind: 'Ice world',
    x: -1560,
    y: -420,
    radius: 66,
    color: '#bfe3ea',
    dark: '#6d9aa8',
    detail: '#ffffff',
    gravity: 5400,
    orbitRing: false,
    survey: 'Glaciers over a buried ocean. Geysers vent along the equator.',
    finds: [{ resource: 'he3', amount: 2, note: 'Helium-3 trapped in the glacier ice' }],
  },
  {
    id: 'solmarr',
    name: 'Solmarr',
    kind: 'Jungle world',
    x: 480,
    y: 1180,
    radius: 70,
    color: '#5da85a',
    dark: '#2c5e2a',
    detail: '#a5dd8f',
    gravity: 6200,
    orbitRing: false,
    survey: 'Canopy seas and floating spores. Something sings at dawn.',
    finds: [
      { resource: 'xeno', amount: 2, note: 'Xenocrystal spores drifting on the wind' },
      { resource: 'relic', amount: 1, note: 'A stone beacon, older than any chart' },
    ],
  },
];

/** The Shattered Belt: drifting rocks between the inner and outer worlds. */
export function makeAsteroids(random) {
  const rocks = [];
  for (let i = 0; i < 64; i++) {
    const angle = random() * Math.PI * 2;
    const dist = 760 + random() * 260;
    rocks.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist * 0.85,
      radius: 5 + random() * 11,
      spin: (random() - 0.5) * 0.6,
      angle: random() * Math.PI * 2,
      shade: 0.55 + random() * 0.4,
      lastHitAt: -10,
    });
  }
  return rocks;
}

/** The far starfield, three layers of parallax. */
export function makeStars(random) {
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const stars = [];
    const count = 90 - layer * 20;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: (random() - 0.5) * 5200,
        y: (random() - 0.5) * 5200,
        size: 0.6 + random() * (1.6 - layer * 0.4),
        twinkle: random() * Math.PI * 2,
        warm: random() < 0.25,
      });
    }
    layers.push(stars);
  }
  return layers;
}

/** Soft nebula clouds that give the map its colour. */
export function makeNebulae(random) {
  const clouds = [];
  const hues = ['#2a1a5e', '#0d3a4d', '#4d1a3a', '#123f2e'];
  for (let i = 0; i < 9; i++) {
    clouds.push({
      x: (random() - 0.5) * 4200,
      y: (random() - 0.5) * 4200,
      radius: 420 + random() * 520,
      color: hues[i % hues.length],
    });
  }
  return clouds;
}

/** Build the whole system once, from the fixed seed. */
export function buildWorld() {
  const random = makeSeededRandom(20261204);
  return {
    star: STAR,
    station: STATION,
    planets: PLANETS.map((p) => ({ ...p, charted: false, finds: p.finds.map((f) => ({ ...f })) })),
    asteroids: makeAsteroids(random),
    stars: makeStars(random),
    nebulae: makeNebulae(random),
  };
}
