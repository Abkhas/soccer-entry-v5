// sand_physics.js — how the ball behaves on sand. Every pass and shot pays the
// sand tax, and every bounce comes back soft. Pure functions: the numbers on
// screen (SAND -30% PACE) come from here, and so does the ball's motion.
import { MATCH } from './config.js';

// A rolling ball on sand loses pace fast: strong quadratic-ish drag.
export function sandDrag(vx, vz, dt) {
  const speed = Math.hypot(vx, vz);
  if (speed < 0.05) return [0, 0];
  // Drag grows with speed, so a hard shot still travels but a soft pass dies.
  const loss = 1 - Math.min(0.9, (0.9 + speed * 0.045) * dt);
  return [vx * loss, vz * loss];
}

// The sand tax on a struck ball: a pass or shot leaves the foot 30% slower
// than the same strike on grass. Returns the taxed speed.
export function sandPace(speed) {
  return speed * (1 - MATCH.sandPaceLoss);
}

// A bounce on sand comes back at 55% of the incoming vertical speed and
// dies after two hops — the ball sits up for a volley instead of skidding on.
export function sandBounce(vy) {
  const out = -vy * MATCH.sandBounce;
  return Math.abs(out) < 0.4 ? 0 : out;
}

// Where a rolling ball stops on sand: integrate the drag forward so the
// pass lane can draw the true end point, not the grass one.
export function sandRollDistance(speed) {
  let d = 0, v = speed;
  for (let i = 0; i < 240 && v > 0.05; i++) {
    d += v * 0.05;
    v *= (1 - Math.min(0.9, (0.9 + v * 0.045) * 0.05));
  }
  return d;
}

// A drained passer misplaces more: error grows as stamina falls below 40.
export function passErrorFor(stamina) {
  if (stamina >= 40) return 0.15;
  return 0.15 + (40 - stamina) * 0.02;
}
