// Stamina: sprinting drains it, everything else restores it. A tired
// player cannot sprint, which is what makes sprinting a choice instead
// of a button held down all match.
import { STAMINA } from './config.js';

export function makeStamina() {
  return { value: STAMINA.max };
}

/** Advance one player for dt seconds; returns whether sprint is allowed. */
export function stepStamina(st, sprinting, dt) {
  if (sprinting && st.value > 0) {
    st.value = Math.max(0, st.value - STAMINA.drain * dt);
  } else {
    st.value = Math.min(STAMINA.max, st.value + STAMINA.regen * dt);
  }
  return st.value > STAMINA.low;
}

/** Colour of the stamina bar: green while fresh, amber when tired, red when spent. */
export function staminaColour(st) {
  if (st.value > 55) return '#37d67a';
  if (st.value > STAMINA.low) return '#f5b301';
  return '#ef2d2d';
}
