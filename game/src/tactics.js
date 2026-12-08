// tactics.js — the period-break fork and rolling subs. At each 12-minute
// break the manager picks a shape (2-2 / 1-2-1 / 3-1) and named substitutes;
// the choice changes which five are on the sand and how they stand. Rolling
// subs swap a drained player for a fresh one WITHOUT stopping play.
import { SHAPES } from './config.js';

export class Tactics {
  constructor() {
    this.shape = '1-2-1';       // the shape the team starts in
    this.chosenShape = '1-2-1';
    this.subsUsed = { home: 0, away: 0 };
  }
  shapes() { return SHAPES; }
  chooseShape(id) {
    if (SHAPES.some((s) => s.id === id)) {
      this.chosenShape = id;
      this.shape = id;
      return true;
    }
    return false;
  }
}

// Rolling sub: the most drained on-court outfield player leaves, the
// freshest bench player enters at the same spot. No stoppage, no whistle.
export function rollingSub(players, bench, teamKey) {
  const onCourt = players.filter((p) => p.team === teamKey && p.onCourt && p.role !== 'GK');
  const off = onCourt.sort((a, b) => a.stamina - b.stamina)[0];
  const fresh = bench.filter((b) => b.team === teamKey && !b.onCourt)
    .sort((a, b) => b.stamina - a.stamina)[0];
  if (!off || !fresh) return null;
  const spot = { x: off.x, z: off.z, homeX: off.homeX, homeZ: off.homeZ };
  off.onCourt = false;
  off.figure.visible = false;
  fresh.onCourt = true;
  fresh.x = spot.x; fresh.z = spot.z;
  fresh.homeX = spot.homeX; fresh.homeZ = spot.homeZ;
  fresh.figure.visible = true;
  fresh.syncFigure();
  return { out: off, in: fresh };
}

// Re-shape the formation spots for a chosen shape: the same five players
// stand differently, so the fork changes what the next move can be.
export function applyShape(players, shapeId, teamKey) {
  const dir = teamKey === 'home' ? 1 : -1;
  const onCourt = players.filter((p) => p.team === teamKey && p.onCourt && p.role !== 'GK');
  const layouts = {
    '2-2':   [[-6, -5], [-6, 5], [6, -4], [6, 4]],
    '1-2-1': [[-9, 0], [-2, -5], [-2, 5], [8, 0]],
    '3-1':   [[-10, -5], [-10, 5], [-5, 0], [9, 0]],
  };
  const spots = layouts[shapeId] || layouts['1-2-1'];
  onCourt.forEach((p, i) => {
    const [x, z] = spots[i % spots.length];
    p.homeX = dir * x;
    p.homeZ = z;
  });
}
