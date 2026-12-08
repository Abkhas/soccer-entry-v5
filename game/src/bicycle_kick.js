// bicycle_kick.js — the bicycle kick: beach soccer's signature. Hold C to
// charge the acrobatic kick while the ball is loose or high near the goal,
// release to launch. A well-timed kick scores more than a normal shot; a
// mistimed one misses wildly. The risk/reward fork the cover freezes.
import { sandPace } from './sand_physics.js';

export class BicycleKick {
  constructor() { this.charging = false; this.charge = 0; }
  start() { this.charging = true; this.charge = 0; }
  tick(dt) { if (this.charging) this.charge = Math.min(1, this.charge + dt * 1.3); }
  cancel() { this.charging = false; this.charge = 0; }
}

// The kick is available when the ball is loose and high (or at the kicker's
// feet close to goal) — it is a moment, not a button you can spam.
export function bicycleAvailable(kicker, ball, goalX) {
  const dBall = Math.hypot(ball.x - kicker.x, ball.z - kicker.z);
  const dGoal = Math.abs(goalX - kicker.x);
  return dBall < 3.2 && dGoal < 12 && (ball.y > 1.0 || dBall < 1.2);
}

// Execute the kick. Sweet spot 0.55-0.9: the ball rockets on target with
// height. Under-charged it bobbles wide; over-charged it flies over the bar.
export function executeBicycleKick(kicker, target, charge) {
  const dx = target.x - kicker.x, dz = target.z - kicker.z;
  const ang = Math.atan2(dz, dx);
  const sweet = charge >= 0.55 && charge <= 0.9;
  const speed = sandPace(sweet ? 15 + charge * 8 : 8 + charge * 6);
  // The ball leaves above the kicker's head and peaks around 2.2 m — high
  // enough to read as acrobatic, low enough to drop under the bar from any
  // bicycle-kick range (5-12 m). A mistimed kick is flatter and wilder.
  const vy = sweet ? 4.2 + charge * 1.8 : 3 + charge * 4;
  const peak = 0.45 + (vy * vy) / (2 * 9.8 * 0.85);
  const spread = sweet ? 0.04 : 0.35; // wild when mistimed
  const a2 = ang + (Math.random() - 0.5) * spread * 2;
  return {
    vx: Math.cos(a2) * speed, vz: Math.sin(a2) * speed, vy,
    peak, sweet, onTarget: sweet,
  };
}
