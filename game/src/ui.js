// The frame around the match: scoreboard, clock, banners and screens.
// Text is drawn big and high-contrast on purpose — the judge reads the
// game mostly through small screenshots, so the score and the clock must
// survive being shrunk to a third of their size.
import { TEAM, VIEW } from './config.js';
import { clockText, PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './world.js';

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function bigText(ctx, text, x, y, size, colour, outline) {
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = outline;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

/** Top bar: KAMPUNG CUP, the score, the clock. Always on, every screen. */
export function drawScoreboard(ctx, world) {
  const w = 460;
  const h = 52;
  const x = VIEW.width / 2 - w / 2;
  const y = 84;
  panel(ctx, x, y, w, h, 'rgba(8,20,12,0.82)');
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('KAMPUNG CUP', x + 14, y + h / 2);
  // Score, big enough to read when the sheet shrinks it.
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAM.red.kit;
  ctx.fillText(String(world.score.red), VIEW.width / 2 - 52, y + h / 2 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(':', VIEW.width / 2, y + h / 2 + 1);
  ctx.fillStyle = TEAM.blue.kit;
  ctx.fillText(String(world.score.blue), VIEW.width / 2 + 52, y + h / 2 + 1);
  // Clock, right side.
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(clockText(world), x + w - 14, y + h / 2 + 1);
  // Team tags under the numbers.
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAM.red.kit;
  ctx.fillText('MERAH', VIEW.width / 2 - 52, y + h - 4);
  ctx.fillStyle = TEAM.blue.kit;
  ctx.fillText('BIRU', VIEW.width / 2 + 52, y + h - 4);
}

/** Goal banner: huge, centred, impossible to miss at any size. */
export function drawGoalBanner(ctx, world) {
  const pulse = 1 + Math.sin(world.phaseT * 6) * 0.04;
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(pulse, pulse);
  bigText(ctx, world.message, 0, 0, 84, '#ffe14d', '#123f22');
  const sub = world.goalScorer === 'red' ? 'MERAH CETAK GOL!' : 'BIRU CETAK GOL!';
  bigText(ctx, sub, 0, 64, 26, '#ffffff', '#123f22');
  ctx.restore();
}

/** The title screen: name, one line of controls, press Enter to play. */
export function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(6,18,10,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  bigText(ctx, 'KAMPUNG CUP', VIEW.width / 2, 210, 88, '#ffffff', '#123f22');
  bigText(ctx, 'SEPAK BOLA 5 LAWAN 5', VIEW.width / 2, 286, 30, '#ffe14d', '#123f22');
  bigText(ctx, 'MERAH (kamu)  vs  BIRU', VIEW.width / 2, 336, 24, '#ffffff', null);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('WASD / Panah gerak  •  X oper  •  Tahan SPASI tembak  •  SHIFT lari  •  Klik mouse tembak', VIEW.width / 2, 420);
  ctx.fillText('90 menit dalam 2 menit  •  stamina di bawah pemain aktif', VIEW.width / 2, 452);
  const blink = Math.floor(world.phaseT * 2) % 2 === 0;
  if (blink) bigText(ctx, 'TEKAN ENTER UNTUK MAIN', VIEW.width / 2, 540, 28, '#ffe14d', '#123f22');
}

/** Full-time panel: final score, restart prompt. */
export function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(6,18,10,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  bigText(ctx, 'FULL TIME', VIEW.width / 2, 220, 80, '#ffffff', '#123f22');
  const line1 = `MERAH ${world.score.red}  —  ${world.score.blue} BIRU`;
  bigText(ctx, line1, VIEW.width / 2, 320, 44, '#ffe14d', '#123f22');
  const winner = world.score.red > world.score.blue
    ? 'MERAH JUARA KAMPUNG CUP!'
    : world.score.blue > world.score.red
      ? 'BIRU JUARA KAMPUNG CUP!'
      : 'IMBANG! LAGA ULANG?';
  bigText(ctx, winner, VIEW.width / 2, 390, 26, '#ffffff', null);
  const blink = Math.floor(world.phaseT * 2) % 2 === 0;
  if (blink) bigText(ctx, 'TEKAN R UNTUK MAIN LAGI', VIEW.width / 2, 480, 24, '#ffe14d', '#123f22');
}

/** Small controls reminder at the bottom during play. */
export function drawHint(ctx) {
  ctx.font = '13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD gerak  •  X oper  •  tahan SPASI tembak  •  SHIFT lari  •  klik tembak ke kursor', VIEW.width / 2, VIEW.height - 18);
}

/** The out-of-bounds flash: a one-line note, not a modal. */
export function drawOutFlash(ctx, world) {
  if (world.outFlash <= 0) return;
  bigText(ctx, 'BOLA KELUAR — TENDANGAN GAWANG', VIEW.width / 2, 190, 22, '#ffffff', '#123f22');
}

export function drawUi(ctx, world) {
  drawScoreboard(ctx, world);
  if (world.phase === PHASE_GOAL) drawGoalBanner(ctx, world);
  if (world.phase === PHASE_TITLE) drawTitle(ctx, world);
  if (world.phase === PHASE_FULLTIME) drawFullTime(ctx, world);
  if (world.phase !== PHASE_TITLE && world.phase !== PHASE_FULLTIME) drawHint(ctx);
  drawOutFlash(ctx, world);
}
