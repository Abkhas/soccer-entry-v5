// shooting.js — charged shooting: hold to power, aim with the mouse, release
// to shoot. The ball rises — height reads in the shadow separation — and the
// keeper reacts. A shot is a commitment: full power from distance sails over.
import { sandPace } from './sand_physics.js';
import { PITCH } from './config.js';

export class ShotCharge {
  constructor() { this.charging = false; this.power = 0; }
  start() { this.charging = true; this.power = 0; }
  tick(dt) { if (this.charging) this.power = Math.min(1, this.power + dt * 1.4); }
  cancel() { this.charging = false; this.power = 0; }
}

// Aim point: the mouse ray hits the sand, clamped inside the goal mouth's
// neighbourhood so a wild aim still reads as a shot, not a throw-in.
export function aimPoint(mouseX, mouseZ, attackingDir) {
  const gx = attackingDir > 0 ? PITCH.length / 2 : -PITCH.length / 2;
  const z = Math.max(-PITCH.goalWidth / 2 - 1.5, Math.min(PITCH.goalWidth / 2 + 1.5, mouseZ));
  return { x: gx, z, mouseX, mouseZ };
}

// Execute a shot. Returns velocity, height peak and whether it is on target.
// Elevation: the ball is struck to ARRIVE at the goal at hip height — a
// driven shot up close, a rising shot from distance. A clean strike never
// balloons over the bar; a wild aim misses wide instead.
export function executeShot(shooter, target, power) {
  const dx = target.x - shooter.x, dz = target.z - shooter.z;
  const dist = Math.hypot(dx, dz);
  const speed = sandPace(8 + power * 16);
  const ang = Math.atan2(dz, dx);
  const onTarget = Math.abs(target.z) <= PITCH.goalWidth / 2;
  const g = 9.8 * 0.85;
  const t = Math.max(0.15, dist / speed);
  const vy = (0.9 - 0.45 + 0.5 * g * t * t) / t;
  const peak = 0.45 + (vy * vy) / (2 * g);
  return {
    vx: Math.cos(ang) * speed, vz: Math.sin(ang) * speed, vy,
    peak, onTarget, overBar: false, dist,
  };
}
