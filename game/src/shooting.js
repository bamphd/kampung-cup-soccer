// Shooting: hold Space to charge, release to strike. Power sets the ball's
// speed and how high it rises — a full-power shot visibly arcs and dips.
// A mouse click shoots straight at the cursor instead, at a fixed power.
import { BALL, PITCH, SHOT_CHARGE_SECONDS, TEAM } from './config.js';

export function chargeStep(world, dt) {
  world.shotPower = Math.min(1, world.shotPower + dt / SHOT_CHARGE_SECONDS);
}

/** Strike the ball from `shooter` toward (tx, ty) at `power` 0..1.
 * The rise is solved from the flight time, so the ball arcs visibly in
 * the air and still arrives under the bar — a hard shot from close in
 * stays a driven shot, a long shot climbs and dips. */
export function takeShot(world, shooter, tx, ty, power) {
  const b = world.ball;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * power;
  const flight = dist / speed;
  const arriveHeight = 14;
  const rise = (arriveHeight + 0.5 * BALL.gravity * flight * flight) / flight;
  b.owner = null;
  b.vx = (dx / dist) * speed;
  b.vy = (dy / dist) * speed;
  b.z = 0.1;
  b.vz = rise;
  b.lastTouch = shooter.team;
  shooter.kickClock = 0.45;
  world.shotPower = 0;
  world.charging = false;
  world.passArrow = null;
  return speed;
}

/**
 * Where to aim: the corner farthest from the keeper, so a shot is a
 * choice — central shots get parried, placed shots find the corner.
 * Aim error grows with distance, so a long shot is a hope and a close
 * finish is a decision. A little seeded error keeps it human.
 */
export function goalTarget(world, team) {
  const attackingRight = TEAM[team].attack === 1;
  const gx = attackingRight ? PITCH.right + 30 : PITCH.left - 30;
  const keeper = world.players.find((p) => p.role === 'GK'
    && p.team !== team);
  const keeperY = keeper ? keeper.y : (PITCH.goalTop + PITCH.goalBottom) / 2;
  const midY = (PITCH.goalTop + PITCH.goalBottom) / 2;
  // Far corner from the keeper, inset from the post.
  const farTop = keeperY > midY;
  let gy = farTop
    ? PITCH.goalTop + 22 + world.rng() * 26
    : PITCH.goalBottom - 22 - world.rng() * 26;
  // Distance-scaled error: a 300px shot can drift ~25px off the corner.
  const dist = Math.abs(gx - world.ball.x);
  gy += (dist / 4) * (world.rng() - 0.5);
  return { x: gx, y: gy };
}
