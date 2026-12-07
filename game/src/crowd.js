// The crowd: dots in the stands around the pitch. They sway gently all
// match, and they jump when a goal goes in — the louder the moment, the
// higher the bounce. Purely visual, driven by the match clock so a
// screenshot at a fixed time always looks the same.
import { PITCH, VIEW } from './config.js';
import { makeRng } from './random.js';

const DOT = 5;

// Two stands: one above the pitch, one below it. Each dot keeps its seat
// and a phase, so the sway is a wave, not noise.
function buildStand(seed, yTop, yBottom, count) {
  const rng = makeRng(seed);
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    const x = 60 + rng() * (VIEW.width - 120);
    const top = rng() < 0.5;
    dots.push({
      x,
      y: top ? yTop + rng() * 34 : yBottom + rng() * 34,
      phase: rng() * Math.PI * 2,
      speed: 1.6 + rng() * 1.4,
      // A few home colours, a few away colours, most of them neutral.
      colour: rng() < 0.3 ? '#e53238' : rng() < 0.55 ? '#2456d6' : pickShirt(rng),
    });
  }
  return dots;
}

function pickShirt(rng) {
  const shirts = ['#f2c14e', '#f5f0e6', '#7ac74f', '#e88ca0', '#8ecae6', '#ff9f43'];
  return shirts[Math.floor(rng() * shirts.length)];
}

export function makeCrowd(seed) {
  return { dots: buildStand(seed, 6, 648, 260) };
}

/** Draw the stands. `time` is the match clock, `energy` 0..1 is the goal roar. */
export function drawCrowd(ctx, crowd, time, energy) {
  // Stand boards behind the dots, so the crowd reads as a stand, not dust.
  ctx.fillStyle = '#1d5c33';
  ctx.fillRect(0, 0, VIEW.width, 52);
  ctx.fillRect(0, 668, VIEW.width, 52);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 52, VIEW.width, 4);
  ctx.fillRect(0, 664, VIEW.width, 4);
  for (const d of crowd.dots) {
    const sway = Math.sin(time * d.speed + d.phase) * 1.5;
    const jump = energy > 0 ? Math.abs(Math.sin(time * 9 + d.phase)) * 26 * energy : 0;
    ctx.fillStyle = d.colour;
    ctx.beginPath();
    ctx.arc(d.x + sway, d.y - jump, DOT, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the stands and the pitch.
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(PITCH.left - 12, 58, PITCH.right - PITCH.left + 24, 22);
  ctx.fillRect(PITCH.left - 12, 640, PITCH.right - PITCH.left + 24, 22);
  ctx.fillStyle = '#123f22';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KAMPUNG CUP  •  SEPAK BOLA KAMPUNG  •  MAIN BARENG', VIEW.width / 2, 69);
  ctx.fillText('MERAH vs BIRU  •  5 LAWAN 5  •  90 MENIT', VIEW.width / 2, 651);
}
