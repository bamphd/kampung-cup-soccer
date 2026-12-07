// Kampung Cup 5v5 — entry point. Wires input to the world, runs the
// fixed-step loop, and renders. When the page opens with ?shot=..., it
// stages that screenshot scene instead and draws exactly one frame.
import { STEP, VIEW } from './config.js';
import { aiBallAction, aiTarget } from './ai.js';
import { attachInput, endFrameInput, makeInput, moveVector } from './input.js';
import { choosePassTarget, makePass } from './passing.js';
import { drawCrowd, makeCrowd } from './crowd.js';
import { drawWorld } from './render.js';
import { drawUi } from './ui.js';
import { chargeStep, goalTarget, takeShot } from './shooting.js';
import { stageShot } from './shots.js';
import { ensureAudio, soundClick, soundGoal, soundKick, soundPass, soundWhistle } from './audio.js';
import {
  EVENT_FULLTIME, EVENT_GOAL, PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE,
  makeWorld, resetMatch, stepWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;
const crowd = makeCrowd(seed);

if (shotName) {
  // Screenshot mode: one staged frame, then stop. The crowd is drawn
  // after the pitch so the stands are not painted over.
  const world = stageShot(shotName, seed);
  drawWorld(ctx, world, world.time);
  drawCrowd(ctx, crowd, world.time, world.crowdEnergy);
  drawUi(ctx, world);
  document.title = `Kampung Cup — ${shotName}`;
} else {
  startLiveGame();
}

function startLiveGame() {
  const world = makeWorld(seed);
  const input = makeInput();
  attachInput(input, canvas);
  let lastTime = 0;
  let accumulator = 0;
  let carryHold = 0; // seconds the current AI carrier has held the ball
  let lastCarrier = null;

  function humanShoot(power, towardMouse) {
    const human = world.players[world.active];
    if (!human || world.ball.owner !== human) return;
    ensureAudio();
    if (towardMouse) {
      takeShot(world, human, input.mouseX, input.mouseY, power);
    } else {
      const target = goalTarget(world, 'red');
      takeShot(world, human, target.x, target.y, power);
    }
    soundKick();
  }

  function humanPass() {
    const human = world.players[world.active];
    if (!human || world.ball.owner !== human) return;
    const dir = moveVector(input);
    const aim = dir.x === 0 && dir.y === 0
      ? { x: human.faceX, y: human.faceY }
      : dir;
    const target = choosePassTarget(world, human, aim);
    if (target) {
      ensureAudio();
      makePass(world, human, target);
      soundPass();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastTime) / 1000 || 0);
    lastTime = now;
    accumulator += dt;

    // Title screen: any start input kicks off.
    if (world.phase === PHASE_TITLE) {
      world.phaseT += dt;
      if (input.start) {
        ensureAudio();
        soundClick();
        resetMatch(world);
        soundWhistle(false);
      }
      drawWorld(ctx, world, world.phaseT);
      drawCrowd(ctx, crowd, world.phaseT, 0);
      drawUi(ctx, world);
      endFrameInput(input);
      return;
    }

    // Full time: R restarts.
    if (world.phase === PHASE_FULLTIME) {
      world.phaseT += dt;
      if (input.restart) {
        ensureAudio();
        soundClick();
        resetMatch(world);
        soundWhistle(false);
      }
      drawWorld(ctx, world, world.time);
      drawCrowd(ctx, crowd, world.time, 0);
      drawUi(ctx, world);
      endFrameInput(input);
      return;
    }

    // Fixed-step play, with the human's actions applied before each step.
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const human = world.players[world.active];
      const hasBall = world.ball.owner === human;
      if (hasBall) {
        if (input.shootHeld) {
          world.charging = true;
          chargeStep(world, STEP);
        }
        if (input.shootReleased && world.charging) {
          humanShoot(Math.max(0.25, world.shotPower), false);
        }
        if (input.mouseShoot) humanShoot(0.75, true);
        if (input.pass) humanPass();
      } else {
        world.charging = false;
        world.shotPower = 0;
      }
      if (input.restart) {
        resetMatch(world);
        soundWhistle(false);
      }

      // AI carriers act: pass on, or shoot when they are in range.
      const carrier = world.ball.owner;
      if (carrier && carrier !== human) {
        carryHold = carrier === lastCarrier ? carryHold + STEP : STEP;
        const action = aiBallAction(world, carrier, carryHold, true);
        if (action && action.kind === 'shoot') {
          const target = goalTarget(world, carrier.team);
          takeShot(world, carrier, target.x, target.y, action.power);
          soundKick();
          carryHold = 0;
        } else if (action && action.kind === 'pass') {
          const dir = { x: carrier.faceX, y: carrier.faceY };
          const target = choosePassTarget(world, carrier, dir);
          if (target) {
            makePass(world, carrier, target);
            soundPass();
          }
          carryHold = 0;
        }
      } else {
        carryHold = 0;
      }
      lastCarrier = carrier;

      const drive = moveVector(input);
      const events = stepWorld(
        world,
        { x: drive.x, y: drive.y, sprint: input.sprint },
        aiTarget,
        STEP,
      );
      if (events & EVENT_GOAL) {
        soundGoal();
        soundWhistle(false);
      }
      if (events & EVENT_FULLTIME) soundWhistle(true);
    }

    drawWorld(ctx, world, world.time);
    drawCrowd(ctx, crowd, world.time, world.crowdEnergy);
    drawUi(ctx, world);
    endFrameInput(input);
  }

  requestAnimationFrame(frame);
}
