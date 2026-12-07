// The match itself: state, ball and player physics, possession, tackles,
// goals, the clock and kickoffs. No drawing here — render.js owns that.
// Everything runs on the fixed step from config.js, driven by a seeded
// RNG, so a recorded input stream always replays the same match.
import {
  BALL, FORMATION, GK_DIVE_SPEED, MATCH_SECONDS, NUMBERS, PITCH, PLAYER, ROLES, STAMINA, STEP, TEAM, TIMING,
} from './config.js';
import { makeRng, range } from './random.js';
import { stepStamina } from './stamina.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_OUT = 4;

function homeSpot(team, role) {
  const [fx, fy] = FORMATION[role];
  const x = team === 'red'
    ? PITCH.left + fx * (PITCH.right - PITCH.left)
    : PITCH.right - fx * (PITCH.right - PITCH.left);
  const y = PITCH.top + fy * (PITCH.bottom - PITCH.top);
  return { x, y };
}

function makePlayer(team, role, index) {
  const spot = homeSpot(team, role);
  return {
    team,
    role,
    num: NUMBERS[role],
    index,
    x: spot.x,
    y: spot.y,
    hx: spot.x,
    hy: spot.y,
    vx: 0,
    vy: 0,
    faceX: TEAM[team].attack,
    faceY: 0,
    stamina: { value: STAMINA.max },
    canSprint: true,
    tackleClock: 0,
    kickClock: 0,
    speedFlash: 0,
  };
}

export function makeWorld(seed) {
  const rng = makeRng(seed);
  const players = [];
  for (const team of ['red', 'blue']) {
    for (let i = 0; i < ROLES.length; i += 1) players.push(makePlayer(team, ROLES[i], players.length));
  }
  const world = {
    seed,
    rng,
    players,
    ball: {
      x: (PITCH.left + PITCH.right) / 2,
      y: (PITCH.top + PITCH.bottom) / 2,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      owner: null, // player object, or null while the ball is loose
      lastTouch: 'red',
      trail: [],
    },
    score: { red: 0, blue: 0 },
    time: 0,
    phase: PHASE_TITLE,
    phaseT: 0,
    active: 3, // index into players: the red midfielder, controlled by the human
    shotPower: 0,
    charging: false,
    passArrow: null, // {x1,y1,x2,y2,left} while a pass is flying / just made
    goalScorer: null,
    crowdEnergy: 0,
    message: '',
    outFlash: 0,
    ballYHistory: [], // last ~0.3s of ball heights, for the keeper's reaction lag
    // Scripted helpers for the screenshot scenes: a shot scene may pin the
    // ball to a player or freeze the pass arrow so the frame stays readable.
    pinPassArrow: false,
  };
  resetPositions(world, 'red');
  return world;
}

/** Put every player on their home spot and the ball at the centre spot. */
export function resetPositions(world, kickoffTeam) {
  for (const p of world.players) {
    p.x = p.hx;
    p.y = p.hy;
    p.vx = 0;
    p.vy = 0;
    p.faceX = TEAM[p.team].attack;
    p.faceY = 0;
    p.tackleClock = 0;
    p.kickClock = 0;
  }
  const b = world.ball;
  b.x = (PITCH.left + PITCH.right) / 2;
  b.y = (PITCH.top + PITCH.bottom) / 2;
  b.vx = 0;
  b.vy = 0;
  b.z = 0;
  b.vz = 0;
  b.trail.length = 0;
  const kicker = world.players.find((p) => p.team === kickoffTeam && p.role === 'MF');
  b.owner = kicker;
  b.lastTouch = kickoffTeam;
  world.active = world.players.findIndex((p) => p.team === 'red' && p.role === 'MF');
  world.passArrow = null;
  world.shotPower = 0;
  world.charging = false;
}

export function resetMatch(world) {
  world.score.red = 0;
  world.score.blue = 0;
  world.time = 0;
  world.phase = PHASE_PLAY;
  world.phaseT = 0;
  world.crowdEnergy = 0;
  world.message = '';
  resetPositions(world, 'red');
}

/** Match clock as the scoreboard shows it: 120 real seconds = 90:00. */
export function clockText(world) {
  const shown = Math.min(90, Math.floor((world.time / MATCH_SECONDS) * 90));
  const secs = Math.floor(((world.time / MATCH_SECONDS) * 90 - shown) * 60);
  const mm = String(shown).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return `${mm}:${ss}`;
}

function goalMouth(y) {
  return y > PITCH.goalTop && y < PITCH.goalBottom;
}

function clampToPitch(p, margin) {
  p.x = Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, p.x));
  p.y = Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, p.y));
}

function movePlayer(world, p, tx, ty, dt, sprintWanted) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  const hasBall = world.ball.owner === p;
  const wantSprint = sprintWanted && p.canSprint && dist > 4;
  const top = hasBall
    ? wantSprint ? PLAYER.carrySprint : PLAYER.carryWalk
    : p.role === 'GK' && wantSprint ? GK_DIVE_SPEED
      : wantSprint ? PLAYER.sprint : PLAYER.walk;
  p.canSprint = stepStamina(p.stamina, wantSprint, dt);
  if (dist < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
  } else {
    const ux = dx / dist;
    const uy = dy / dist;
    p.vx += ux * PLAYER.accel * dt;
    p.vy += uy * PLAYER.accel * dt;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > top) {
      p.vx = (p.vx / speed) * top;
      p.vy = (p.vy / speed) * top;
    }
    p.faceX = ux;
    p.faceY = uy;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Goalkeepers stay near their own line; outfielders stay on the pitch.
  if (p.role === 'GK') {
    const line = p.team === 'red' ? PITCH.left + 26 : PITCH.right - 26;
    p.x = Math.max(line - 46, Math.min(line + 46, p.x));
    p.y = Math.max(PITCH.goalTop - 70, Math.min(PITCH.goalBottom + 70, p.y));
  } else {
    clampToPitch(p, PLAYER.radius);
  }
}

function carryBall(world, dt) {
  const b = world.ball;
  const owner = b.owner;
  if (!owner) return;
  const ahead = 20;
  const tx = owner.x + owner.faceX * ahead;
  const ty = owner.y + owner.faceY * ahead;
  b.x += (tx - b.x) * Math.min(1, dt * 14);
  b.y += (ty - b.y) * Math.min(1, dt * 14);
  // A carried ball can never cross the goal line on its own: only a
  // struck ball scores, never a dribble along the boards.
  b.x = Math.max(PITCH.left + BALL.radius, Math.min(PITCH.right - BALL.radius, b.x));
  b.y = Math.max(PITCH.top + BALL.radius, Math.min(PITCH.bottom - BALL.radius, b.y));
  b.z = 0;
  b.vz = 0;
}

function stepBall(world, dt) {
  const b = world.ball;
  if (b.owner) {
    carryBall(world, dt);
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z > 0) b.vz -= BALL.gravity * dt;
  if (b.z <= 0) {
    b.z = 0;
    if (b.vz < 0) b.vz = 0;
  }
  const damp = Math.exp(-BALL.friction * dt);
  b.vx *= damp;
  b.vy *= damp;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > BALL.maxSpeed) {
    b.vx = (b.vx / speed) * BALL.maxSpeed;
    b.vy = (b.vy / speed) * BALL.maxSpeed;
  }

  // Goal or out: the ball crosses a goal line. There is no wall on the
  // goal lines — a struck ball either scores, or goes out for a goal kick.
  // (The top and bottom boards below still bounce the ball back in.)
  if (b.x <= PITCH.left) {
    if (goalMouth(b.y) && b.z < 26) return 'goal-blue';
    return 'out-left';
  }
  if (b.x >= PITCH.right) {
    if (goalMouth(b.y) && b.z < 26) return 'goal-red';
    return 'out-right';
  }
  // Top and bottom boards: the ball bounces back in.
  if (b.y < PITCH.top + BALL.radius) {
    b.y = PITCH.top + BALL.radius;
    b.vy = Math.abs(b.vy) * 0.55;
  }
  if (b.y > PITCH.bottom - BALL.radius) {
    b.y = PITCH.bottom - BALL.radius;
    b.vy = -Math.abs(b.vy) * 0.55;
  }
  return null;
}

function nearestPlayer(world, x, y, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (team && p.team !== team) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

function tryTrap(world) {
  const b = world.ball;
  if (b.owner) return;
  if (Math.hypot(b.vx, b.vy) > 560) return; // too hot to control first time
  const { player, dist } = nearestPlayer(world, b.x, b.y, null);
  if (player && dist < PLAYER.trapRadius) {
    b.owner = player;
    b.lastTouch = player.team;
    b.vx = 0;
    b.vy = 0;
    b.z = 0;
    b.vz = 0;
    if (player.team === 'red') world.active = player.index;
  }
}

/**
 * The keeper's save: a fast ball heading for their goal gets parried
 * when the keeper is close to its line — otherwise every hard shot
 * would score and the match would end 30-0. The parry sends the ball
 * back out at an angle, slower, for anyone to chase.
 */
function tryKeeperSave(world) {
  const b = world.ball;
  if (b.owner) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 300 || b.z >= 30) return;
  const headingRight = b.vx > 0;
  const gk = world.players.find((p) => p.role === 'GK'
    && ((headingRight && p.team === 'blue') || (!headingRight && p.team === 'red')));
  if (!gk || gk.kickClock > 0) return;
  const d = Math.hypot(gk.x - b.x, gk.y - b.y);
  if (d > 34) return;
  const away = headingRight ? -1 : 1;
  // Parry it WIDE, toward the nearest touchline — a parry back into
  // the shooter's feet is just another shot on goal.
  const midY = (PITCH.goalTop + PITCH.goalBottom) / 2;
  const side = b.y < midY ? -1 : 1;
  const ns = speed * 0.55;
  b.vx = away * ns * 0.35;
  b.vy = side * ns * 0.85 + (world.rng() - 0.5) * 80;
  b.z = 0;
  b.vz = 0;
  gk.kickClock = 0.6;
}

function tryTackles(world, dt) {
  const b = world.ball;
  const carrier = b.owner;
  if (!carrier) return;
  for (const p of world.players) {
    if (p.team === carrier.team) continue;
    if (p.kickClock > 0) continue;
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    if (d < PLAYER.tackleRadius) {
      p.tackleClock += dt;
      if (p.tackleClock >= PLAYER.tackleTime) {
        // The ball pops loose toward the tackler's own half, with a
        // small seeded wobble, and the tackler takes a short breather.
        const back = -TEAM[carrier.team].attack;
        const ang = Math.atan2(back * 0.4, back) + range(world.rng, -0.5, 0.5);
        b.owner = null;
        b.vx = Math.cos(ang) * 260;
        b.vy = Math.sin(ang) * 260;
        b.z = 0;
        p.kickClock = 0.8;
        p.tackleClock = 0;
        return;
      }
    } else {
      p.tackleClock = 0;
    }
  }
}

function onGoal(world, scoringTeam) {
  world.score[scoringTeam] += 1;
  world.phase = PHASE_GOAL;
  world.phaseT = 0;
  world.goalScorer = scoringTeam;
  world.crowdEnergy = 1;
  world.message = scoringTeam === 'red' ? 'GOOOL! MERAH!' : 'GOOOL! BIRU!';
  world.ball.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
}

function onOut(world, side) {
  // Ball out past a goal line outside the mouth: goal kick for the
  // defending team, taken from their keeper's spot.
  const defending = side === 'out-left' ? 'red' : 'blue';
  const keeper = world.players.find((p) => p.team === defending && p.role === 'GK');
  const b = world.ball;
  b.x = keeper.x + TEAM[defending].attack * 60;
  b.y = keeper.y;
  b.vx = 0;
  b.vy = 0;
  b.z = 0;
  b.owner = keeper;
  b.lastTouch = defending;
  world.outFlash = 0.8;
  if (defending === 'red') world.active = keeper.index;
}

function kickoffAfterGoal(world) {
  const conceding = world.goalScorer === 'red' ? 'blue' : 'red';
  resetPositions(world, conceding);
  world.phase = PHASE_PLAY;
  world.phaseT = 0;
  world.message = '';
}

/** One fixed step. `drive` moves the human player ({x,y} unit vector, or null)
 *  and carries the edge-triggered actions; `aiMove` decides every AI
 *  player's target. Returns an event bitmask. */
export function stepWorld(world, drive, aiMove, dt = STEP) {
  let events = 0;
  world.phaseT += dt;
  if (world.crowdEnergy > 0) world.crowdEnergy = Math.max(0, world.crowdEnergy - dt / TIMING.crowdJump);
  if (world.outFlash > 0) world.outFlash -= dt;
  if (world.passArrow && !world.pinPassArrow) {
    world.passArrow.left -= dt;
    if (world.passArrow.left <= 0) world.passArrow = null;
  }

  if (world.phase === PHASE_GOAL) {
    if (world.phaseT >= TIMING.goalBanner) kickoffAfterGoal(world);
    return events;
  }
  if (world.phase === PHASE_FULLTIME || world.phase === PHASE_TITLE) return events;

  world.time += dt;
  if (world.time >= MATCH_SECONDS) {
    world.phase = PHASE_FULLTIME;
    world.phaseT = 0;
    world.message = 'FULL TIME';
    world.ball.owner = null;
    return events | EVENT_FULLTIME;
  }

  // Human player.
  const human = world.players[world.active];
  if (drive && human) {
    const sprint = drive.sprint === true;
    const tx = human.x + drive.x * 60;
    const ty = human.y + drive.y * 60;
    movePlayer(world, human, tx, ty, dt, sprint);
    if (drive.x !== 0 || drive.y !== 0) {
      human.faceX = drive.x;
      human.faceY = drive.y;
    }
  }

  // Everyone else: AI targets.
  for (const p of world.players) {
    if (p === human) continue;
    if (p.kickClock > 0) p.kickClock -= dt;
    const target = aiMove(world, p);
    movePlayer(world, p, target.x, target.y, dt, target.sprint === true);
  }
  if (human && human.kickClock > 0) human.kickClock -= dt;

  // Ball.
  const outcome = stepBall(world, dt);
  if (outcome === 'goal-red') {
    onGoal(world, 'red');
    return events | EVENT_GOAL;
  }
  if (outcome === 'goal-blue') {
    onGoal(world, 'blue');
    return events | EVENT_GOAL;
  }
  if (outcome === 'out-left' || outcome === 'out-right') {
    onOut(world, outcome);
    events |= EVENT_OUT;
  }
  tryTrap(world);
  tryKeeperSave(world);
  tryTackles(world, dt);

  // Ball trail, for the motion read at speed.
  const b = world.ball;
  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > 14) b.trail.shift();
  // Keeper's reaction lag: the ball's height a quarter of a second ago.
  world.ballYHistory.push(b.y);
  if (world.ballYHistory.length > 15) world.ballYHistory.shift();
  return events;
}
