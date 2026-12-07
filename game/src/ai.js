// Team intelligence: where each AI player wants to be. Three situations,
// one rule each — press the ball when defending, spread out and support
// when attacking, chase a loose ball when it is free. Goalkeepers hold
// their line and track the ball's height on the pitch.
import { PITCH, TEAM } from './config.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * The height the keeper tracks: the ball's height a quarter of a second
 * ago. A keeper reacts; they do not mirror the ball. The lag is what
 * lets a placed shot beat them to the corner, while a central shot —
 * where they already stand — still gets parried.
 */
function trackY(world) {
  const history = world.ballYHistory;
  if (!history || history.length === 0) return world.ball.y;
  return history[0];
}

/** The spot a player drifts to when their team owns the ball. */
function supportSpot(world, p) {
  const b = world.ball;
  const dir = TEAM[p.team].attack;
  // Push the whole shape toward the ball, and up the pitch when attacking.
  const push = clamp((b.x - (PITCH.left + PITCH.right) / 2) / (PITCH.right - PITCH.left), -0.5, 0.5);
  let x = p.hx + push * 260 + (p.role === 'FW' ? dir * 90 : 0);
  let y = p.hy + (b.y - p.hy) * 0.28;
  if (p.role === 'FW' && world.ball.owner && world.ball.owner.team === p.team) {
    // The forward makes a run behind the defence while we build.
    x = p.hx + dir * 150 + push * 120;
    y = clamp(b.y + (p.hy > b.y ? -70 : 70), PITCH.top + 60, PITCH.bottom - 60);
  }
  if (p.role === 'GK') return { x: p.hx, y: clamp(trackY(world), PITCH.goalTop - 40, PITCH.goalBottom + 40) };
  return { x: clamp(x, PITCH.left + 40, PITCH.right - 40), y: clamp(y, PITCH.top + 40, PITCH.bottom - 40) };
}

/** The spot a player holds when the other team owns the ball. */
function defendSpot(world, p) {
  const b = world.ball;
  const ownGoalX = p.team === 'red' ? PITCH.left : PITCH.right;
  if (p.role === 'GK') {
    return { x: ownGoalX + (p.team === 'red' ? 26 : -26), y: clamp(b.y, PITCH.goalTop - 50, PITCH.goalBottom + 50) };
  }
  // Goalside: between the ball and our own goal, biased to the home spot.
  const gx = ownGoalX;
  const gy = (PITCH.top + PITCH.bottom) / 2;
  const t = 0.42;
  const x = b.x + (gx - b.x) * t;
  const y = b.y + (gy - b.y) * t;
  return {
    x: clamp(x * 0.55 + p.hx * 0.45, PITCH.left + 40, PITCH.right - 40),
    y: clamp(y * 0.55 + p.hy * 0.45, PITCH.top + 40, PITCH.bottom - 40),
  };
}

/**
 * What an AI ball carrier does with the ball. Blue shoots when close to
 * the red goal; red teammates hold the ball briefly, then pass it on
 * (or shoot when they are right in front of goal). Returns an action
 * {kind:'shoot'|'pass', ...} or null. `hold` is seconds this player has
 * carried the ball; `canShoot` lets the screenshot scenes stage a match
 * without extra goals sneaking in.
 */
export function aiBallAction(world, p, hold, canShoot) {
  const b = world.ball;
  const ownGoalX = p.team === 'red' ? PITCH.right : PITCH.left;
  const distToGoal = Math.hypot(ownGoalX - b.x, (PITCH.top + PITCH.bottom) / 2 - b.y);
  const inFront = p.team === 'red'
    ? b.x > PITCH.right - 430
    : b.x < PITCH.left + 430;
  if (canShoot && hold > 1.0 && inFront && distToGoal < 240) {
    return { kind: 'shoot', power: 0.65 + world.rng() * 0.3 };
  }
  if (hold > 2.2) {
    return { kind: 'pass' };
  }
  return null;
}

/**
 * Where player `p` should run this step. Returns {x, y, sprint}.
 * The nearest outfield defender presses the carrier; everyone else
 * holds shape. A loose ball is chased by the nearest player of each side.
 */
export function aiTarget(world, p) {
  const b = world.ball;
  const carrier = b.owner;
  if (p.role === 'GK') {
    if (!carrier && Math.hypot(b.x - p.x, b.y - p.y) < 150) {
      return { x: b.x, y: b.y, sprint: false }; // rush a loose ball close by
    }
    // A fast ball flying at our goal: dive for where it will cross.
    if (!carrier && Math.hypot(b.vx, b.vy) > 300) {
      const ownLine = p.team === 'red' ? PITCH.left : PITCH.right;
      const flyingAtUs = (p.team === 'red' && b.vx < 0) || (p.team === 'blue' && b.vx > 0);
      if (flyingAtUs) {
        const timeToLine = Math.abs((ownLine - b.x) / (b.vx || 1));
        if (timeToLine < 0.2) {
          const crossY = b.y + b.vy * timeToLine;
          return { x: ownLine + (p.team === 'red' ? 26 : -26), y: clamp(crossY, PITCH.goalTop - 40, PITCH.goalBottom + 40), sprint: true };
        }
      }
    }
    return { ...supportSpot(world, p), sprint: false };
  }
  if (!carrier) {
    // Loose ball: the closest outfielder of each team goes for it.
    let closest = null;
    let closestD = Infinity;
    for (const mate of world.players) {
      if (mate.team !== p.team || mate.role === 'GK') continue;
      const d = Math.hypot(mate.x - b.x, mate.y - b.y);
      if (d < closestD) {
        closestD = d;
        closest = mate;
      }
    }
    if (closest === p) return { x: b.x, y: b.y, sprint: true };
    return { ...supportSpot(world, p), sprint: false };
  }
  if (carrier.team === p.team) {
    // Our ball: support — except the carrier, who dribbles up the pitch
    // toward goal with a little weave, instead of standing still.
    if (world.ball.owner === p) {
      const dir = TEAM[p.team].attack;
      const weave = Math.sin(world.time * 1.3 + p.index * 2.1) * 70;
      return {
        x: p.x + dir * 320,
        y: clamp(p.y + weave, PITCH.top + 50, PITCH.bottom - 50),
        sprint: true,
      };
    }
    return { ...supportSpot(world, p), sprint: false };
  }
  // Their ball: the nearest outfielder presses, the rest hold goalside.
  // In our own defensive third a second man converges too — one presser
  // alone never stops a dribbler running straight at goal.
  let presser = null;
  let pressD = Infinity;
  let second = null;
  let secondD = Infinity;
  for (const mate of world.players) {
    if (mate.team !== p.team || mate.role === 'GK') continue;
    const d = Math.hypot(mate.x - carrier.x, mate.y - carrier.y);
    if (d < pressD) {
      secondD = pressD;
      second = presser;
      pressD = d;
      presser = mate;
    } else if (d < secondD) {
      secondD = d;
      second = mate;
    }
  }
  if (presser === p) {
    // Run at the carrier, not at a point ahead of them: staying glued
    // to them is what lets a tackle land.
    return { x: carrier.x, y: carrier.y, sprint: pressD > 40 };
  }
  const inThird = p.team === 'red'
    ? carrier.x < PITCH.left + 400
    : carrier.x > PITCH.right - 400;
  if (inThird && second === p) {
    return { x: carrier.x, y: carrier.y, sprint: secondD > 40 };
  }
  return { ...defendSpot(world, p), sprint: false };
}
