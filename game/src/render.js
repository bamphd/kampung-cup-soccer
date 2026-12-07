// Drawing: the pitch, the goals, the players, the ball and every cue the
// player reads mid-match — pass arrows, the shot power bar, stamina bars
// and the active-player marker. Nothing here changes the match; it only
// shows it, so a screenshot is a faithful frame of real play.
import { BALL, PITCH, PLAYER, TEAM, VIEW } from './config.js';
import { staminaColour } from './stamina.js';

function stripePitch(ctx) {
  const stripes = 10;
  const w = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.left + i * w, PITCH.top, w + 1, PITCH.bottom - PITCH.top);
  }
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawMarkings(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  line(ctx, (PITCH.left + PITCH.right) / 2, PITCH.top, (PITCH.left + PITCH.right) / 2, PITCH.bottom);
  ctx.beginPath();
  ctx.arc((PITCH.left + PITCH.right) / 2, (PITCH.top + PITCH.bottom) / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc((PITCH.left + PITCH.right) / 2, (PITCH.top + PITCH.bottom) / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.top + 92, dir * 148, PITCH.bottom - PITCH.top - 184);
    ctx.strokeRect(x0, PITCH.top + 178, dir * 62, PITCH.bottom - PITCH.top - 356);
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, (PITCH.top + PITCH.bottom) / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const cx of [PITCH.left, PITCH.right]) {
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  const x0 = side === 'left' ? PITCH.left - PITCH.goalDepth : PITCH.right;
  // Net: light mesh inside the frame.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let y = PITCH.goalTop + 12; y < PITCH.goalBottom; y += 12) {
    line(ctx, x0, y, x0 + PITCH.goalDepth, y);
  }
  for (let x = x0 + 8; x < x0 + PITCH.goalDepth; x += 8) {
    line(ctx, x, PITCH.goalTop, x, PITCH.goalBottom);
  }
  // Posts and crossbar: thick white, so the mouth reads at small size.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(side === 'left' ? PITCH.left : PITCH.right, PITCH.goalTop, 5, 0, Math.PI * 2);
  ctx.arc(side === 'left' ? PITCH.left : PITCH.right, PITCH.goalBottom, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPassArrow(ctx, arrow) {
  if (!arrow) return;
  ctx.save();
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.globalAlpha = 0.95;
  line(ctx, arrow.x1, arrow.y1, arrow.x2, arrow.y2);
  // Arrowhead at the receiver.
  const ang = Math.atan2(arrow.y2 - arrow.y1, arrow.x2 - arrow.x1);
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath();
  ctx.moveTo(arrow.x2, arrow.y2);
  ctx.lineTo(arrow.x2 - 16 * Math.cos(ang - 0.45), arrow.y2 - 16 * Math.sin(ang - 0.45));
  ctx.lineTo(arrow.x2 - 16 * Math.cos(ang + 0.45), arrow.y2 - 16 * Math.sin(ang + 0.45));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, world, p, isActive) {
  const team = TEAM[p.team];
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + PLAYER.radius - 2, PLAYER.radius, PLAYER.radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Active-player marker: a gold triangle above the head.
  if (isActive) {
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 16);
    ctx.lineTo(p.x - 8, p.y - PLAYER.radius - 28);
    ctx.lineTo(p.x + 8, p.y - PLAYER.radius - 28);
    ctx.closePath();
    ctx.fill();
  }
  // Kit: coloured disc, white ring, big readable number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isActive ? '#ffe14d' : '#ffffff';
  ctx.lineWidth = isActive ? 4 : 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 1);
  // Stamina bar under the active player only, so the eye knows where to look.
  if (isActive) {
    const w = 44;
    const h = 6;
    const x = p.x - w / 2;
    const y = p.y + PLAYER.radius + 6;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = staminaColour(p.stamina);
    ctx.fillRect(x, y, (w * p.stamina.value) / 100, h);
  }
  // Sprint flash: a white wisp behind a sprinting player.
  if (p.speedFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(p.speedFlash * 0.35).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.x - p.faceX * 18, p.y - p.faceY * 18, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Trail: the ball's last positions, fading — the read of a fast ball.
  for (let i = 0; i < b.trail.length; i += 1) {
    const t = b.trail[i];
    const f = (i + 1) / b.trail.length;
    ctx.fillStyle = `rgba(255,255,255,${(f * 0.28).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL.radius * (0.4 + f * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the ground; the ball rises above it on a shot.
  const lift = b.z;
  const r = BALL.radius + lift * 0.045;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, r, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // The black patches that make a ball a ball, even at speed.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x, by, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x - r * 0.55, by - r * 0.45, r * 0.2, 0, Math.PI * 2);
  ctx.arc(b.x + r * 0.55, by + r * 0.4, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

/** The shot power bar, shown while Space is held. */
function drawPowerBar(ctx, world) {
  if (!world.charging) return;
  const w = 150;
  const h = 12;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height - 96;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 4, y - 18, w + 8, h + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TEMBAKAN', VIEW.width / 2, y - 6);
  ctx.fillStyle = '#333333';
  ctx.fillRect(x, y, w, h);
  const power = world.shotPower;
  ctx.fillStyle = power < 0.5 ? '#37d67a' : power < 0.8 ? '#f5b301' : '#ef2d2d';
  ctx.fillRect(x, y, w * power, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

/** Draw one frame of the match. `time` is the wall clock for crowd sway. */
export function drawWorld(ctx, world, time) {
  ctx.fillStyle = '#1d5c33';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  stripePitch(ctx);
  drawMarkings(ctx);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
  drawPassArrow(ctx, world.passArrow);
  // Players, sorted so lower ones overlap upper ones.
  const sorted = [...world.players].sort((a, b2) => a.y - b2.y);
  for (const p of sorted) {
    drawPlayer(ctx, world, p, world.players[world.active] === p && world.phase !== 'title');
  }
  drawBall(ctx, world);
  drawPowerBar(ctx, world);
}
