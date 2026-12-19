// Junk to Jet: constants. Pure module (no DOM, no Three.js).
export const VERSION = '3.0.0';

// Section 2. Tier stats; car level adjusts them in economy.carStats().
export const TIERS = [
  { id: 'crate',      name: 'Crate Cart',  roll: 1.20, drag: 0.0040, top: 0,  thrust: 0,  fuel: 0,  grip: 5.0 },
  { id: 'putter',     name: 'Putter',      roll: 1.30, drag: 0.0032, top: 16, thrust: 3,  fuel: 3,  grip: 5.5 },
  { id: 'tincan',     name: 'Tin Can',     roll: 1.35, drag: 0.0026, top: 22, thrust: 4,  fuel: 5,  grip: 6.0 },
  { id: 'mudpup',     name: 'Mud Pup',     roll: 1.40, drag: 0.0021, top: 28, thrust: 5,  fuel: 7,  grip: 6.5 },
  { id: 'beachbus',   name: 'Beach Bus',   roll: 1.45, drag: 0.0017, top: 36, thrust: 6,  fuel: 9,  grip: 7.0 },
  { id: 'thunderbug', name: 'Thunderbug',  roll: 1.50, drag: 0.0013, top: 46, thrust: 8,  fuel: 11, grip: 7.5 },
  { id: 'dustdevil',  name: 'Dust Devil',  roll: 1.55, drag: 0.0010, top: 58, thrust: 10, fuel: 13, grip: 8.5 },
  { id: 'skylark',    name: 'Skylark',     roll: 1.60, drag: 0.0007, top: 74, thrust: 13, fuel: 16, grip: 9.5 },
];

// Sections 3, 4, 5. Every number the rules use lives here.
export const TUNING = {
  launch: { base: 14, growth: 1.06, maxLevel: 30, minMult: 0.6, perfectAt: 0.9, perfectMult: 1.10, meterPeriod: 1.4, maxPull: 4 },
  coins: { perMeter: 0.6, levelBonus: 0.15, maxLevel: 30, pickupBase: 2, pickupPerTier: 2, airRate: 4 },
  cost: {
    launcher: { base: 15, growth: 1.24 },
    coins: { base: 25, growth: 1.30 },
    car: { base: 20, tierGrowth: 2.3, levelGrowth: 1.35 },
    evolve: { base: 70, growth: 2.5 },
  },
  car: { maxLevel: 4, topPerLevel: 0.08, fuelPerLevel: 0.12, dragPerLevel: 0.05, maxTier: 7 },
  physics: {
    dt: 1 / 60, maxSteps: 4, maxFrame: 0.1, gravity: 20, vmax: 110,
    roadHalf: 6, carHalf: 0.9, steerEase: 8, airGrip: 0.3,
    boostV: 6, rampK: 0.35, rampMaxVy: 14, obstacleKeep: 0.7, coinMaxY: 2.5,
    maxRun: 60, stopV: 0.3,
  },
  world: {
    chunk: 50, lanes: [-3.5, 0, 3.5], coinRowChance: 0.6, coinsPerRow: 5, coinSpacing: 3,
    boostChance: 0.35, boostW: 2.4, boostLen: 4, rampChance: 0.25, rampFromChunk: 2, rampW: 3, rampLen: 5,
    obstacleW: 2, obstacleLen: 1.5, obstacleP0: 0.20, obstacleP1: 0.45, obstacleFullAt: 2000,
    obstacleMax: 2, obstacleGap: 10, boostClear: 5, rampClearAfter: 25, rampClearBefore: 7,
    signEveryNear: 100, signEveryFar: 250, signNearUntil: 1000, blend: 100,
    chunksAhead: 7, chunksBack: 1,
  },
};

export const BIOMES = [
  { id: 'meadow', from: 0,    ground: '#7BC96F', ground2: '#6DBB62', road: '#4F4F5E', sky: '#7EC8F0', fog: '#7EC8F0', tree: '#3FA34D', trunk: '#8A5A2B' },
  { id: 'desert', from: 600,  ground: '#E9C46A', ground2: '#DDB75C', road: '#5E5560', sky: '#F4C28A', fog: '#F4C28A', tree: '#5E9A4A', trunk: '#8A5A2B' },
  { id: 'snow',   from: 1500, ground: '#F1F5F9', ground2: '#E2EAF2', road: '#566070', sky: '#D6E6F2', fog: '#D6E6F2', tree: '#2F6B4F', trunk: '#6B4A2B' },
  { id: 'city',   from: 2500, ground: '#4A3F66', ground2: '#42385D', road: '#2E2E3E', sky: '#D9687A', fog: '#D9687A', tree: '#8E7CC3', trunk: '#4A4A5A' },
];

// Okabe-Ito colors plus UI colors (section 6).
export const PALETTE = {
  coin: '#F0E442', coinRim: '#7A6A00',
  boost: '#0072B2', boost2: '#56B4E9',
  obstacle: '#D55E00', ramp: '#E69F00',
  perfect: '#009E73', affordable: '#009E73', locked: '#6B6B6B',
  players: ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#CC79A7', '#D55E00'],
  shapes: ['circle', 'triangle', 'square', 'star', 'diamond', 'heart'],
  ink: '#1B1B2F', paper: '#FFF8E7', panel: '#2A2A44',
};
