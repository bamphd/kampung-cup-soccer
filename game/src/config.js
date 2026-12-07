// Kampung Cup 5v5 — fixed tuning for the whole game.
// One place for every number the other files share, so a balance tweak
// never means hunting through render or physics code.
export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  left: 96,
  top: 96,
  right: 1184,
  bottom: 624,
  goalTop: 290,
  goalBottom: 430,
  goalDepth: 26,
};

export const MATCH_SECONDS = 120; // real seconds; shown as a 90:00 match
export const STEP = 1 / 60; // fixed simulation step

export const TEAM = {
  red: {
    name: 'MERAH',
    kit: '#e53238',
    trim: '#ffffff',
    dark: '#8f1418',
    attack: 1, // attacks the right-hand goal
  },
  blue: {
    name: 'BIRU',
    kit: '#2456d6',
    trim: '#ffffff',
    dark: '#122a6b',
    attack: -1, // attacks the left-hand goal
  },
};

export const GK_DIVE_SPEED = 380;

export const PLAYER = {
  radius: 15,
  walk: 175,
  sprint: 265,
  carryWalk: 138,
  carrySprint: 208,
  accel: 2100,
  trapRadius: 26,
  tackleRadius: 24,
  tackleTime: 0.26,
};

export const BALL = {
  radius: 7,
  friction: 0.55, // per second, exponential damping while rolling free
  passSpeed: 540,
  shotMin: 430,
  shotMax: 940,
  gravity: 620, // pulls the ball's height back to the ground
  maxSpeed: 980,
};

export const STAMINA = {
  max: 100,
  drain: 30, // per second while sprinting
  regen: 15, // per second while not sprinting
  low: 25, // below this the bar turns red and sprint is blocked
};

export const SHOT_CHARGE_SECONDS = 0.9;

// Home spots, as fractions of the pitch, for each role. Red attacks right;
// blue mirrors the same spots across the centre line.
export const FORMATION = {
  GK: [0.045, 0.5],
  DF: [0.24, 0.22],
  DF2: [0.24, 0.78],
  MF: [0.44, 0.5],
  FW: [0.62, 0.5],
};

export const ROLES = ['GK', 'DF', 'DF2', 'MF', 'FW'];
export const NUMBERS = { GK: 1, DF: 2, DF2: 3, MF: 8, FW: 9 };

// How long each celebration / break lasts, in seconds.
export const TIMING = {
  goalBanner: 2.1,
  kickoffPause: 0.6,
  crowdJump: 1.6,
};
