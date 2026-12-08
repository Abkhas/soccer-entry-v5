// player.js — a beach footballer: a readable 3D figure in the team's kit,
// with a stamina bar the HUD reads. Five per side, countable at a glance.
import { TEAMS } from './config.js';

const SKIN = 0xd9a066;
const SHORTS = { home: 0x1c3d6e, away: 0xffffff };

export function makePlayerFigure(THREE, teamKey, isKeeper) {
  const team = TEAMS[teamKey];
  const jersey = isKeeper ? team.gkColor : team.color;
  const g = new THREE.Group();
  const jerseyMat = new THREE.MeshLambertMaterial({ color: jersey });
  const shortsMat = new THREE.MeshLambertMaterial({ color: SHORTS[teamKey] });
  const skinMat = new THREE.MeshLambertMaterial({ color: SKIN });
  // Legs.
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 6), skinMat);
    leg.position.set(s * 0.11, 0.25, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  // Shorts.
  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.32), shortsMat);
  shorts.position.y = 0.6;
  shorts.castShadow = true;
  g.add(shorts);
  // Torso (the jersey — the readable colour).
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.62, 8), jerseyMat);
  torso.position.y = 1.0;
  torso.castShadow = true;
  g.add(torso);
  // Arms.
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 6), skinMat);
    arm.position.set(s * 0.36, 1.05, 0);
    arm.rotation.z = s * 0.25;
    arm.castShadow = true;
    g.add(arm);
  }
  // Head.
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), skinMat);
  head.position.y = 1.5;
  head.castShadow = true;
  g.add(head);
  // Hair cap so players read as people, not mannequins.
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x2a1c10 }),
  );
  hair.position.y = 1.53;
  g.add(hair);
  return g;
}

export class Player {
  constructor(def, teamKey) {
    this.name = def.name;
    this.role = def.role;
    this.team = teamKey;
    this.x = def.x; this.z = def.z;
    this.homeX = def.x; this.homeZ = def.z; // formation spot
    this.stamina = def.stamina;
    this.onCourt = true;
    this.speed = 5.2;
    this.pressing = false;
    this.sprinting = false;
    this.figure = null;      // set by main.js after the mesh is built
    this.diveT = 0;          // keeper dive animation timer
    this.celebrateT = 0;     // celebration timer
    this.upsideDown = false; // bicycle-kick freeze pose
  }

  get tired() { return this.stamina < 30; }
  get effectiveSpeed() {
    let s = this.speed * (this.tired ? 0.72 : 1);
    if (this.sprinting) s *= 1.35;
    return s;
  }

  // Move toward a point at the player's effective speed.
  moveToward(tx, tz, dt) {
    const dx = tx - this.x, dz = tz - this.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    const step = Math.min(d, this.effectiveSpeed * dt);
    this.x += (dx / d) * step;
    this.z += (dz / d) * step;
    this.face(dx, dz);
  }

  face(dx, dz) {
    if (this.figure) this.figure.rotation.y = Math.atan2(dx, dz);
  }

  syncFigure() {
    if (!this.figure) return;
    this.figure.position.set(this.x, this.diveT > 0 ? 0.4 : 0, this.z);
    if (this.upsideDown) {
      this.figure.rotation.x = Math.PI;      // frozen upside-down, bicycle kick
      this.figure.position.y = 1.6;
    } else if (this.diveT > 0) {
      this.figure.rotation.z = this.team === 'home' ? 1.2 : -1.2; // keeper dive
    } else if (this.celebrateT > 0) {
      this.figure.rotation.x = -0.25;        // arms-up lean (approximation)
    } else {
      this.figure.rotation.x = 0;
      this.figure.rotation.z = 0;
    }
  }
}
