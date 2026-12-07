// Passing: pick the best teammate for the ball and send it there with a
// lead, so the receiver runs onto it. The arrow the render draws is the
// same line the physics uses — what the player sees is what happens.
import { BALL, TEAM } from './config.js';

/**
 * Choose a pass target for `passer`. `dir` is the direction the human is
 * holding (or the passer's facing when idle): teammates ahead of the ball
 * in that direction score best, and a short safe ball beats a long hopeful
 * one. Returns the teammate or null when nobody is open.
 */
export function choosePassTarget(world, passer, dir) {
  const b = world.ball;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const dx = mate.x - b.x;
    const dy = mate.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    const ux = dx / dist;
    const uy = dy / dist;
    const alignment = ux * dir.x + uy * dir.y; // 1 = straight where aimed
    // Forwards and open lanes score higher; sideways and backwards are safe.
    const forward = TEAM[passer.team].attack * ux;
    let score = alignment * 2 + forward * 0.8 - dist / 620;
    if (mate.role === 'FW') score += 0.25;
    if (mate.role === 'GK') score -= 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * The best pass that is actually on: a teammate at least `minDist` away,
 * up the pitch, with no defender standing in the passing lane. Returns
 * null when every lane is covered — then the carrier should keep the ball.
 */
export function clearPassTarget(world, passer, dir, minDist = 120) {
  const b = world.ball;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const dx = mate.x - b.x;
    const dy = mate.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist < minDist || dist > 620) continue;
    const ux = dx / dist;
    const uy = dy / dist;
    const alignment = ux * dir.x + uy * dir.y;
    const forward = TEAM[passer.team].attack * ux;
    let score = alignment * 2 + forward * 0.8 - dist / 620;
    if (mate.role === 'FW') score += 0.25;
    if (mate.role === 'GK') score -= 0.6;
    // Lane check: no opponent within 50px of the pass line.
    let clear = true;
    for (const foe of world.players) {
      if (foe.team === passer.team) continue;
      const t = Math.max(0, Math.min(1, ((foe.x - b.x) * dx + (foe.y - b.y) * dy) / (dist * dist)));
      const px = b.x + t * dx;
      const py = b.y + t * dy;
      if (Math.hypot(foe.x - px, foe.y - py) < 28) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Send the ball to `target`, leading them by their velocity. */
export function makePass(world, passer, target) {
  const b = world.ball;
  const lead = 0.32;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.passSpeed, 300 + dist * 0.55);
  b.owner = null;
  b.vx = (dx / dist) * speed;
  b.vy = (dy / dist) * speed;
  b.z = 0;
  b.vz = 0;
  b.lastTouch = passer.team;
  world.passArrow = {
    x1: b.x, y1: b.y, x2: tx, y2: ty, left: 0.55,
  };
  return target;
}
