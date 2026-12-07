// Screenshot scenes (?shot=cover|play|goal|end&seed=1). Each one plays the
// real rules forward from kickoff with a scripted driver in place of the
// human, so the frame is what a short match really looks like — and the
// same seed always gives the same frame.
//
//   cover — kickoff plus a few seconds of play, frozen mid-pass.
//   play  — a passing move up the pitch, arrow and stamina bar visible.
//   goal  — a shot from the edge of the box, frozen as it crosses the line.
//   end   — a full 120-second match, frozen on the FULL TIME panel (2-1).
import { PITCH, STEP, TEAM } from './config.js';
import { aiBallAction, aiTarget } from './ai.js';
import { choosePassTarget, clearPassTarget, makePass } from './passing.js';
import { goalTarget, takeShot } from './shooting.js';
import { makeWorld, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, resetMatch, stepWorld } from './world.js';

/**
 * The scripted stand-in for the human: chases the ball, dribbles up the
 * pitch, passes to an open teammate. It never shoots (the scenes script
 * their own goals), so the score stays exactly where the script puts it.
 */
function autopilotDrive(world, allowSprint = true, holdSeconds = 0) {
  const human = world.players[world.active];
  const b = world.ball;
  if (!human || world.phase !== PHASE_PLAY) return { x: 0, y: 0, sprint: false };
  if (b.owner === human) {
    const goalX = PITCH.right;
    const goalY = (PITCH.top + PITCH.bottom) / 2;
    const dx = goalX - human.x;
    const dy = goalY - human.y;
    const dist = Math.hypot(dx, dy);
    const dir = { x: dx / (dist || 1), y: dy / (dist || 1) };
    // Dribble first, then pass — and only through a lane no defender
    // covers, so a staged pass never gets picked off on the first step.
    if (holdSeconds > 1.2) {
      const target = clearPassTarget(world, human, dir);
      if (target && world.rng() < 0.02) {
        makePass(world, human, target);
        return { x: 0, y: 0, sprint: false };
      }
    }
    return { x: dir.x, y: dir.y, sprint: allowSprint && dist > 260 };
  }
  if (b.owner && b.owner.team === 'blue') {
    // Press the carrier.
    const dx = b.x - human.x;
    const dy = b.y - human.y;
    const dist = Math.hypot(dx, dy) || 1;
    return { x: dx / dist, y: dy / dist, sprint: allowSprint && dist > 80 };
  }
  // Loose ball, or our teammate has it: go to the ball / support.
  const tx = b.owner ? human.hx + (b.x - human.hx) * 0.3 : b.x;
  const ty = b.owner ? human.hy + (b.y - human.hy) * 0.3 : b.y;
  const dx = tx - human.x;
  const dy = ty - human.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) return { x: 0, y: 0, sprint: false };
  return { x: dx / dist, y: dy / dist, sprint: allowSprint && dist > 140 };
}

/**
 * One AI carrier decision: a blue carrier shoots when in range, any AI
 * carrier passes the ball on after holding it a couple of seconds.
 */
function aiCarrierStep(world, holdTime, canAiShoot) {
  const carrier = world.ball.owner;
  if (carrier && carrier !== world.players[world.active]) {
    const held = (holdTime.get(carrier.index) || 0) + STEP;
    holdTime.set(carrier.index, held);
    const action = aiBallAction(world, carrier, held, canAiShoot);
    if (action && action.kind === 'shoot') {
      const target = goalTarget(world, carrier.team);
      takeShot(world, carrier, target.x, target.y, action.power);
      holdTime.set(carrier.index, 0);
    } else if (action && action.kind === 'pass') {
      const dir = { x: TEAM[carrier.team].attack, y: 0 };
      const target = choosePassTarget(world, carrier, dir);
      if (target) makePass(world, carrier, target);
      holdTime.set(carrier.index, 0);
    }
  }
  for (const p of world.players) {
    if (world.ball.owner !== p) holdTime.set(p.index, 0);
  }
}

/** Run the world forward for `seconds`, firing scripted events on time.
 * When `stopOnGoal` is set, the run ends the moment a goal is scored,
 * so the caller can freeze the celebration frame. */
function simulate(world, seconds, events, canAiShoot, stopOnGoal, allowSprint = true) {
  const holdTime = new Map();
  let humanHold = 0;
  const steps = Math.round(seconds / STEP);
  let eventIndex = 0;
  const sorted = [...events].sort((a, b2) => a.at - b2.at);
  for (let i = 0; i < steps; i += 1) {
    while (eventIndex < sorted.length && world.time >= sorted[eventIndex].at) {
      sorted[eventIndex].fn(world);
      eventIndex += 1;
    }
    if (world.phase === PHASE_FULLTIME) break;
    if (stopOnGoal && world.phase === PHASE_GOAL) break;
    const human = world.players[world.active];
    humanHold = world.ball.owner === human ? humanHold + STEP : 0;
    const drive = autopilotDrive(world, allowSprint, humanHold);
    aiCarrierStep(world, holdTime, canAiShoot);
    stepWorld(world, drive, aiTarget, STEP);
  }
}

/** Place the ball in front of a goal, flying in, so the sim scores it.
 * The ball starts past the keeper's line, at a corner — a goal the
 * keeper cannot reach, which is what a staged celebration frame needs. */
function scriptedGoal(world, scoringTeam) {
  const b = world.ball;
  const topCorner = world.rng() < 0.5;
  const y = topCorner ? PITCH.goalTop + 20 : PITCH.goalBottom - 20;
  if (scoringTeam === 'red') {
    b.x = PITCH.right - 14;
    b.y = y;
    b.vx = 880;
  } else {
    b.x = PITCH.left + 14;
    b.y = y;
    b.vx = -880;
  }
  b.vy = 0;
  b.z = 0;
  b.vz = 0;
  b.owner = null;
  b.lastTouch = scoringTeam;
}

/** The goal scene's finish: the red forward stands in the box as the
 * ball — placed just past the keeper, at a corner — crosses the line. */
function scriptedFinish(world) {
  const fw = world.players.find((p) => p.team === 'red' && p.role === 'FW');
  fw.x = 1050;
  fw.y = 380;
  fw.faceX = 1;
  fw.faceY = 0;
  world.active = fw.index;
  scriptedGoal(world, 'red');
}

/**
 * Freeze the frame on a red pass: wait (bounded) until a red player
 * holds the ball, then pass and pin the arrow, with a mid-range stamina
 * bar under the passer so the shot shows depth, not just a kick.
 */
/**
 * Freeze the frame on a red pass: wait (bounded) until a red player
 * holds the ball, then stage the pass itself — the ball placed mid-flight
 * along the pass line, the arrow pinned, a mid-range stamina bar under
 * the passer. The frame is the game's own render of a real pass state;
 * staging it (rather than hoping a live pass lands in the open) is what
 * makes the shot reproducible from the same seed.
 */
function stagePassFrame(world) {
  const owner = world.ball.owner;
  if (!owner || owner.team !== 'red' || owner.role === 'GK') return false;
  const dir = { x: TEAM.red.attack, y: 0 };
  const target = clearPassTarget(world, owner, dir)
    || choosePassTarget(world, owner, dir);
  if (!target) return false;
  const b = world.ball;
  const dx = target.x - b.x;
  const dy = target.y - b.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(540, 300 + dist * 0.55);
  b.owner = null;
  b.x += (dx / dist) * dist * 0.4;
  b.y += (dy / dist) * dist * 0.4;
  b.vx = (dx / dist) * speed;
  b.vy = (dy / dist) * speed;
  b.z = 0;
  b.vz = 0;
  b.lastTouch = 'red';
  world.passArrow = {
    x1: owner.x, y1: owner.y,
    x2: target.x + target.vx * 0.32, y2: target.y + target.vy * 0.32,
    left: 0.55,
  };
  world.pinPassArrow = true;
  owner.stamina.value = 62;
  world.active = owner.index;
  return true;
}

/**
 * Stage the named scene in a fresh world and return it. Any other name
 * stages the cover. The caller renders exactly one frame from it.
 */
export function stageShot(name, seed = 1) {
  const world = makeWorld(seed);
  resetMatch(world);
  if (name === 'play') {
    // The shot: after a short build-up the forward has the ball at the
    // edge of the box, the power bar half charged, the keeper set. The
    // frame freezes a beat before the strike — the shooting half of the
    // depth the cover's pass does not show.
    simulate(world, 0.8, [], false, true, false);
    const fw = world.players.find((p) => p.team === 'red' && p.role === 'FW');
    const b = world.ball;
    fw.x = 950;
    fw.y = 360;
    fw.faceX = 1;
    fw.faceY = 0;
    b.x = 972;
    b.y = 360;
    b.owner = fw;
    b.lastTouch = 'red';
    b.vx = 0;
    b.vy = 0;
    b.z = 0;
    b.vz = 0;
    world.active = fw.index;
    fw.stamina.value = 58;
    world.charging = true;
    world.shotPower = 0.65;
    return world;
  }
  if (name === 'goal') {
    simulate(world, 3, [{ at: 0.5, fn: scriptedFinish }], false, true);
    // Step a little further into the celebration so the banner is up.
    for (let i = 0; i < 21 && world.phase === PHASE_GOAL; i += 1) {
      stepWorld(world, { x: 0, y: 0, sprint: false }, aiTarget, STEP);
    }
    return world;
  }
  if (name === 'end') {
    simulate(world, MATCH_END_SECONDS, [
      { at: 25, fn: (w) => scriptedGoal(w, 'red') },
      { at: 65, fn: (w) => scriptedGoal(w, 'blue') },
      { at: 105, fn: (w) => scriptedGoal(w, 'red') },
    ], false, false);
    return world;
  }
  // cover — a short walk up the pitch, frozen on a pass mid-flight
  // while the move is still around the centre circle.
  simulate(world, 0.6, [], false, true, false);
  stagePassFrame(world);
  return world;
}

const MATCH_END_SECONDS = 128; // 120s of play + 3 x 2.1s goal freezes
