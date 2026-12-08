// team_ai.js — both teams think: teammates make runs into space, opponents
// press in a STATE (with a stamina cost), hold a defensive shape, track back,
// and the goalkeeper dives. The opponent never just chases the ball.
import { PITCH } from './config.js';

export function formationSpot(player, ballX, ballZ, attacking) {
  // Shift the formation toward the ball, but keep the shape: defenders stay
  // goal-side, forwards stay high. Returns the spot this player holds.
  const dir = player.team === 'home' ? 1 : -1; // home attacks +x
  const shift = attacking ? 4 : -2;
  const bx = Math.max(-PITCH.length / 2 + 2, Math.min(PITCH.length / 2 - 2, ballX));
  let x = player.homeX + dir * shift + (bx - player.homeX) * 0.25;
  let z = player.homeZ + (ballZ - player.homeZ) * 0.2;
  if (player.role === 'GK') { x = player.homeX; z = Math.max(-2, Math.min(2, ballZ * 0.5)); }
  if (player.role === 'DF') { x = Math.min(x, player.homeX + 6); }
  return { x, z };
}

// The nearest outfield defender to the ball carrier becomes the presser.
// Pressing is a state with a cost (see heat_stamina.js), not a free chase.
export function pickPresser(defenders, carrier) {
  let best = null, bestD = Infinity;
  for (const p of defenders) {
    if (!p.onCourt || p.role === 'GK') continue;
    const d = Math.hypot(p.x - carrier.x, p.z - carrier.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return bestD < 9 ? best : null;
}

// Keeper positioning: on the goal line, shaded toward the ball, ready to dive.
export function keeperSpot(keeper, ball) {
  const gx = keeper.team === 'home' ? -PITCH.length / 2 + 1.4 : PITCH.length / 2 - 1.4;
  const z = Math.max(-2.2, Math.min(2.2, ball.z * 0.45));
  return { x: gx, z };
}

// Keeper save: a shot on target is saved when the keeper is close to the
// shot line and the dive covers the gap. Returns true when the ball is saved.
export function keeperSaveChance(keeper, ballZ, targetZ, shotSpeed, charge) {
  const gap = Math.abs(keeper.z - targetZ);
  const cover = 1.6 + (charge < 0.5 ? 0.5 : 0); // a weak shot is easier to reach
  const reach = Math.max(0, cover - gap);
  const chance = Math.min(0.85, reach * 0.28 + (shotSpeed < 12 ? 0.15 : 0));
  return Math.random() < chance;
}

export function clampToPitch(p) {
  p.x = Math.max(-PITCH.length / 2 - 1, Math.min(PITCH.length / 2 + 1, p.x));
  p.z = Math.max(-PITCH.width / 2 - 1, Math.min(PITCH.width / 2 + 1, p.z));
}
