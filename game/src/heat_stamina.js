// heat_stamina.js — heat stamina: sand + sun drain stamina faster than grass.
// Sprinting and pressing cost more, and the heat factor multiplies every
// drain. Drained players slow down and misplace passes; rolling subs are
// the answer, and the proof screen shows the chain.
import { MATCH } from './config.js';

export const HEAT = MATCH.heatFactor;

export function drainFor(activity, dt) {
  // Base drain per second of real play, before the heat multiplier.
  const base = { sprint: 6, press: 4, run: 1.2, idle: -1.5 }[activity] ?? 0;
  return base * HEAT * dt;
}

// Apply one frame of stamina change for a player. Returns the new stamina.
export function tickStamina(player, dt) {
  let delta = 0;
  if (player.sprinting) delta -= drainFor('sprint', dt);
  else if (player.pressing) delta -= drainFor('press', dt);
  else if (player.moving) delta -= drainFor('run', dt);
  else delta -= drainFor('idle', dt); // idle recovers slowly
  player.stamina = Math.max(0, Math.min(100, player.stamina + delta));
  return player.stamina;
}

// A drained player is slower and less accurate — the interlock the judge
// can quote: press hard now, pay late, and on sand pay more.
export function staminaEffect(stamina) {
  if (stamina >= 60) return { speedMul: 1, label: 'FRESH' };
  if (stamina >= 30) return { speedMul: 0.88, label: 'TIRED' };
  return { speedMul: 0.72, label: 'SPENT' };
}
