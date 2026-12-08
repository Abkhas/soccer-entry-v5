// passing.js — charged passing: hold to power, release to pass. The pass
// lane is drawn to the aimed receiver, the sand tax is printed on screen,
// and completion is counted. A drained passer misplaces more.
import { sandPace, sandRollDistance, passErrorFor } from './sand_physics.js';

export class PassCharge {
  constructor() { this.charging = false; this.power = 0; this.target = null; }
  start() { this.charging = true; this.power = 0; }
  tick(dt) { if (this.charging) this.power = Math.min(1, this.power + dt * 1.1); }
  cancel() { this.charging = false; this.power = 0; this.target = null; }
}

// Pick the receiver: the teammate best aligned with the aim direction.
export function pickReceiver(passer, teammates, aimX, aimZ) {
  let best = null, bestScore = -Infinity;
  for (const p of teammates) {
    if (p === passer || !p.onCourt) continue;
    const dx = p.x - passer.x, dz = p.z - passer.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.5 || d > 22) continue;
    const dot = (dx * aimX + dz * aimZ) / (d * Math.hypot(aimX, aimZ) || 1);
    const score = dot * 2 - d * 0.03;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  // No teammate lines up with the aim: pass to the nearest teammate instead
  // of to nobody — a pass always has a receiver.
  if (!best) {
    let nearest = null, nearestD = Infinity;
    for (const p of teammates) {
      if (p === passer || !p.onCourt) continue;
      const d = Math.hypot(p.x - passer.x, p.z - passer.z);
      if (d < nearestD) { nearestD = d; nearest = p; }
    }
    return nearest;
  }
  return best;
}

// Execute a pass: speed from charge, taxed by sand, error from the passer's
// stamina. Returns the launch velocity and whether the pass was on target.
export function executePass(passer, receiver, power) {
  const dx = receiver.x - passer.x, dz = receiver.z - passer.z;
  const dist = Math.hypot(dx, dz);
  const rawSpeed = 6 + power * 12;
  const speed = sandPace(rawSpeed);
  const err = passErrorFor(passer.stamina);
  const errAngle = (Math.random() - 0.5) * err * 2;
  const ang = Math.atan2(dz, dx) + errAngle;
  // The ball must actually reach the receiver on sand: if the roll distance
  // falls short, the pass dies in the sand and can be cut out.
  const reaches = sandRollDistance(speed) >= dist * 0.92;
  return {
    vx: Math.cos(ang) * speed, vz: Math.sin(ang) * speed,
    reaches, onTarget: Math.abs(errAngle) < 0.06,
  };
}
