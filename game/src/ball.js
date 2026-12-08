// ball.js — the ball: white with dark patches, a trail at speed, a ground
// shadow that separates from the ball as it rises, and sand physics on
// every bounce and roll. The ball must read at speed and at height.
import { sandDrag, sandBounce } from './sand_physics.js';
import { PITCH } from './config.js';

function ballTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#1c1c22';
  const spots = [[20, 16], [64, 10], [108, 20], [40, 44], [88, 46], [64, 32]];
  for (const [x, y] of spots) {
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#1c1c22';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(20, 16); g.lineTo(64, 10); g.lineTo(108, 20); g.stroke();
  g.beginPath(); g.moveTo(40, 44); g.lineTo(64, 32); g.lineTo(88, 46); g.stroke();
  return new THREE.CanvasTexture(c);
}

export class Ball {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 20, 14),
      new THREE.MeshLambertMaterial({ map: ballTexture(THREE) }),
    );
    this.mesh.castShadow = true;
    scene.add(this.mesh);
    // Blob shadow: stays on the sand, shrinks and fades as the ball rises,
    // so height reads even where the sun shadow is soft.
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.03;
    scene.add(this.shadow);
    // Trail: gold dots along the ball's path, so a shot travels and reads
    // at thumbnail (a 1px line is invisible on bright sand).
    this.trailDots = [];
    const dotGeo = new THREE.SphereGeometry(0.16, 8, 6);
    for (let i = 0; i < 8; i++) {
      const dot = new THREE.Mesh(
        dotGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75 - i * 0.08 }),
      );
      dot.visible = false;
      scene.add(dot);
      this.trailDots.push(dot);
    }
    this.reset();
  }

  get height() { return this.y; }

  reset() {
    this.x = 0; this.y = 0.45; this.z = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.free = true;            // true when no player carries it
    this.graceUntil = 0;         // free-ball grace: last kicker is skipped
    this.lastKicker = null;
    this.trailPoints = [];
    this.syncMesh();
  }

  place(x, z, y = 0.45) {
    this.x = x; this.z = z; this.y = y;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.free = true;
    this.syncMesh();
  }

  // Launch the ball: speed in m/s, direction in the ground plane, up for height.
  launch(vx, vy, vz, kicker, now) {
    this.vx = vx; this.vy = vy; this.vz = vz;
    this.free = true;
    this.lastKicker = kicker;
    this.graceUntil = now + 0.6;
    this.trailPoints = [];
  }

  syncMesh() {
    this.mesh.position.set(this.x, this.y, this.z);
    // The blob shadow stays on the sand under the ball.
    const h = Math.max(0, this.y - 0.45);
    const s = Math.max(0.35, 1 - h * 0.16);
    this.shadow.scale.set(s, s, s);
    this.shadow.material.opacity = Math.max(0.08, 0.35 - h * 0.05);
    this.shadow.position.set(this.x, 0.03, this.z);
    // Trail dots follow only when the ball is moving fast.
    const speed = Math.hypot(this.vx, this.vz);
    if (this.free && speed > 4) {
      this.trailPoints.push([this.x, this.y, this.z]);
      if (this.trailPoints.length > 24) this.trailPoints.shift();
    } else if (this.trailPoints.length > 0) {
      this.trailPoints.shift();
    }
    const n = this.trailPoints.length;
    for (let i = 0; i < this.trailDots.length; i++) {
      const dot = this.trailDots[i];
      if (i < n - 1) {
        const p = this.trailPoints[Math.floor((i / this.trailDots.length) * n)];
        dot.position.set(p[0], p[1], p[2]);
        const s = 1 - (i / this.trailDots.length) * 0.5;
        dot.scale.set(s, s, s);
        dot.visible = true;
      } else {
        dot.visible = false;
      }
    }
  }

  // Free-ball physics: gravity, sand drag on the ground, soft sand bounces.
  step(dt) {
    if (!this.free) return;
    this.vy -= 9.8 * dt * 0.85; // beach gravity, slightly floaty
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.y += this.vy * dt;
    if (this.y < 0.45) {
      this.y = 0.45;
      if (Math.abs(this.vy) > 0.8) {
        this.vy = sandBounce(this.vy);
      } else {
        this.vy = 0;
      }
      const [nx, nz] = sandDrag(this.vx, this.vz, dt);
      this.vx = nx; this.vz = nz;
    }
    // Soft stop on sand: a slow ball dies instead of rolling forever.
    if (this.y <= 0.45 && Math.hypot(this.vx, this.vz) < 0.4) {
      this.vx = 0; this.vz = 0;
    }
    this.syncMesh();
  }

  get outLeft() { return this.x < -PITCH.length / 2; }
  get outRight() { return this.x > PITCH.length / 2; }
  get outNear() { return this.z > PITCH.width / 2; }
  get outFar() { return this.z < -PITCH.width / 2; }
}
