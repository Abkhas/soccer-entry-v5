// beach.js — Sunspill Beach itself: white sand with marked areas, two goals,
// a turquoise sea horizon, palms, beach huts, umbrellas and a crowd on the
// sand behind rope lines. Everything the cover needs to read as a PLACE.
import { PITCH } from './config.js';
import { mulberry32, BEACH_SEED } from './random.js';

function sandTexture(THREE) {
  const rnd = mulberry32(BEACH_SEED);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#f0dca6';
  g.fillRect(0, 0, 512, 512);
  // Rake lines: soft parallel strokes across the sand (subtle — the sand
  // must read as sand, not ruled paper).
  g.strokeStyle = 'rgba(190,160,100,0.16)';
  g.lineWidth = 2;
  for (let y = 8; y < 512; y += 26) {
    g.beginPath();
    g.moveTo(0, y + Math.sin(y * 0.05) * 3);
    g.lineTo(512, y + Math.cos(y * 0.04) * 3);
    g.stroke();
  }
  // Speckles: footprints and grains (seeded, so captures are byte-identical).
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * 512, y = rnd() * 512;
    g.fillStyle = rnd() < 0.5 ? 'rgba(120,95,50,0.18)' : 'rgba(255,250,230,0.25)';
    g.fillRect(x, y, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 4);
  return t;
}

function netTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 1.5;
  for (let i = 0; i <= 64; i += 8) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 3);
  return t;
}

function stripe(THREE, w, d, x, z, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.02, z);
  m.receiveShadow = true;
  return m;
}

function palm(THREE, x, z, s) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a6b45 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 4.6 * s, 7), trunkMat);
  trunk.position.y = 2.3 * s;
  trunk.rotation.z = 0.12;
  trunk.castShadow = true;
  g.add(trunk);
  const frondMat = new THREE.MeshLambertMaterial({ color: 0x2f9e4f, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55 * s, 2.6 * s, 4), frondMat);
    const a = (i / 7) * Math.PI * 2;
    frond.position.set(Math.cos(a) * 1.1 * s, 4.7 * s, Math.sin(a) * 1.1 * s);
    frond.rotation.z = Math.PI / 2.6;
    frond.rotation.y = -a;
    frond.castShadow = true;
    g.add(frond);
  }
  g.position.set(x, 0, z);
  return g;
}

function hut(THREE, x, z, color) {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.2, 2.6),
    new THREE.MeshLambertMaterial({ color }),
  );
  walls.position.y = 1.1;
  walls.castShadow = true;
  g.add(walls);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 1.4, 4),
    new THREE.MeshLambertMaterial({ color: 0xd96a3b }),
  );
  roof.position.y = 2.9;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);
  g.position.set(x, 0, z);
  return g;
}

function umbrella(THREE, x, z, color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6),
    new THREE.MeshLambertMaterial({ color: 0xeeeeee }),
  );
  pole.position.y = 1.2;
  g.add(pole);
  const top = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 0.7, 8),
    new THREE.MeshLambertMaterial({ color }),
  );
  top.position.y = 2.5;
  top.castShadow = true;
  g.add(top);
  g.position.set(x, 0, z);
  return g;
}

function goal(THREE, x, facing) {
  // facing: +1 means the goal at +x opens toward -x (mouth faces the pitch).
  const g = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const w = PITCH.goalWidth, h = PITCH.goalHeight, d = PITCH.goalDepth;
  const mkPost = (dz) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 8), postMat);
    p.position.set(0, h / 2, dz);
    p.castShadow = true;
    return p;
  };
  g.add(mkPost(-w / 2));
  g.add(mkPost(w / 2));
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, w + 0.18, 8), postMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, h, 0);
  bar.castShadow = true;
  g.add(bar);
  const netMat = new THREE.MeshBasicMaterial({
    map: netTexture(THREE), transparent: true, side: THREE.DoubleSide, opacity: 0.35,
  });
  // The net sits BEHIND the goal line (facing * depth), never toward the pitch.
  // Back net: spans the goal width (z) and height (y) — rotate Y 90 degrees.
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), netMat);
  back.position.set(facing * d, h / 2, 0);
  back.rotation.y = Math.PI / 2;
  g.add(back);
  // Top net: spans the goal depth (x) and width (z) — lay it flat.
  const top = new THREE.Mesh(new THREE.PlaneGeometry(d, w), netMat);
  top.rotation.x = -Math.PI / 2;
  top.position.set(facing * d / 2, h, 0);
  g.add(top);
  // Side nets: span the goal depth (x) and height (y) — no rotation.
  const sideGeo = new THREE.PlaneGeometry(d, h);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(sideGeo, netMat);
    side.position.set(facing * d / 2, h / 2, s * w / 2);
    g.add(side);
  }
  g.position.set(x, 0, 0);
  return g;
}

export function buildBeach(THREE, scene) {
  const world = { crowdBodies: null, crowdHeads: null, crowdBase: [] };

  // Sky + sun: bright daytime, warm directional light with shadows.
  scene.background = new THREE.Color(0x8ecfec);
  scene.fog = new THREE.Fog(0x8ecfec, 70, 160);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.35);
  sun.position.set(18, 30, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
  sun.shadow.camera.far = 90;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));

  // Sand: one big plane, the whole beach.
  const sand = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 90),
    new THREE.MeshLambertMaterial({ map: sandTexture(THREE) }),
  );
  sand.rotation.x = -Math.PI / 2;
  sand.receiveShadow = true;
  scene.add(sand);

  // The sea: a turquoise plane beyond the far crowd, with a white surf edge
  // at the shoreline. The crowd stands on sand in front of it, never in it.
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 30),
    new THREE.MeshLambertMaterial({ color: 0x1fa8b8 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, 0.01, -40);
  scene.add(sea);
  const surf = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 1.2),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
  );
  surf.rotation.x = -Math.PI / 2;
  surf.position.set(0, 0.03, -24.5);
  scene.add(surf);

  // Pitch markings: white lines on the sand.
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const L = PITCH.length / 2, W = PITCH.width / 2;
  const marks = new THREE.Group();
  marks.add(stripe(THREE, PITCH.length + 0.3, 0.25, 0, -W, lineMat));   // far touchline
  marks.add(stripe(THREE, PITCH.length + 0.3, 0.25, 0, W, lineMat));    // near touchline
  marks.add(stripe(THREE, 0.25, PITCH.width, -L, 0, lineMat));          // goal line left
  marks.add(stripe(THREE, 0.25, PITCH.width, L, 0, lineMat));           // goal line right
  marks.add(stripe(THREE, 0.25, PITCH.width, 0, 0, lineMat));           // halfway line
  // Centre circle.
  const circle = new THREE.Mesh(
    new THREE.RingGeometry(PITCH.centerRadius - 0.12, PITCH.centerRadius + 0.12, 48),
    lineMat,
  );
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.02;
  marks.add(circle);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), lineMat);
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.02;
  marks.add(spot);
  // Penalty boxes: three strips each side.
  for (const s of [-1, 1]) {
    const gx = s * L;
    const bx = gx - s * PITCH.penaltyDepth / 2;
    marks.add(stripe(THREE, PITCH.penaltyDepth, 0.25, bx, -PITCH.penaltyWidth / 2, lineMat));
    marks.add(stripe(THREE, PITCH.penaltyDepth, 0.25, bx, PITCH.penaltyWidth / 2, lineMat));
    marks.add(stripe(THREE, 0.25, PITCH.penaltyWidth, gx - s * PITCH.penaltyDepth, 0, lineMat));
    // Penalty spot.
    const pspot = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), lineMat);
    pspot.rotation.x = -Math.PI / 2;
    pspot.position.set(gx - s * 5.5, 0.02, 0);
    marks.add(pspot);
  }
  // Corner arcs.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1.12, 12, 1, 0, Math.PI / 2),
      lineMat,
    );
    arc.rotation.x = -Math.PI / 2;
    arc.rotation.z = sx * sz > 0 ? 0 : Math.PI / 2;
    arc.position.set(sx * L, 0.02, sz * W);
    marks.add(arc);
  }
  scene.add(marks);

  // Goals.
  scene.add(goal(THREE, -L, -1));
  scene.add(goal(THREE, L, 1));

  // Rope lines + crowd on the sand behind them, both long sides.
  const ropeMat = new THREE.MeshLambertMaterial({ color: 0xd8c49a });
  for (const s of [-1, 1]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, PITCH.length + 4, 6), ropeMat);
    rope.rotation.z = Math.PI / 2;
    rope.position.set(0, 0.9, s * (W + 1.6));
    scene.add(rope);
    for (let x = -PITCH.length / 2 - 2; x <= PITCH.length / 2 + 2; x += 4) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), ropeMat);
      post.position.set(x, 0.45, s * (W + 1.6));
      scene.add(post);
    }
  }

  // Crowd: instanced figures — bodies + heads, varied shirt colours.
  const crowdCount = 150;
  const bodyGeo = new THREE.CylinderGeometry(0.22, 0.3, 0.95, 6);
  const headGeo = new THREE.SphereGeometry(0.2, 8, 6);
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const headMat = new THREE.MeshLambertMaterial({ color: 0xd9a066 });
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, crowdCount);
  const heads = new THREE.InstancedMesh(headGeo, headMat, crowdCount);
  bodies.castShadow = true;
  const shirtColors = [0xe84a3f, 0x2f7fd0, 0xffd23f, 0x4caf50, 0xff8c42, 0xffffff, 0x9b59b6];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const crnd = mulberry32(BEACH_SEED + 7);
  let i = 0;
  for (const s of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      for (let k = 0; k < 25; k++) {
        if (i >= crowdCount) break;
        const x = -17 + k * 1.45 + (crnd() - 0.5) * 0.5;
        const z = s * (W + 3.2 + r * 1.3) + (crnd() - 0.5) * 0.4;
        const y = 0.48 + r * 0.12;
        dummy.position.set(x, y, z);
        dummy.rotation.y = s > 0 ? Math.PI : 0;
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        col.setHex(shirtColors[(i * 7 + r * 3 + k) % shirtColors.length]);
        bodies.setColorAt(i, col);
        dummy.position.set(x, y + 0.72, z);
        dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);
        world.crowdBase.push({ x, y: y + 0.72, z, phase: (i % 10) * 0.6 });
        i++;
      }
    }
  }
  bodies.count = i; heads.count = i;
  scene.add(bodies);
  scene.add(heads);
  world.crowdBodies = bodies;
  world.crowdHeads = heads;

  // Umbrellas dotted through the crowd.
  const umbColors = [0xe84a3f, 0x2f7fd0, 0xffd23f, 0x4caf50];
  for (let k = 0; k < 8; k++) {
    const s = k % 2 === 0 ? -1 : 1;
    scene.add(umbrella(THREE, -15 + k * 4.4, s * (W + 5.6), umbColors[k % 4]));
  }

  // Palms at the ends and the far corners — kept out of the near foreground
  // so they frame the pitch instead of blocking it.
  scene.add(palm(THREE, -21, -9, 1.15));
  scene.add(palm(THREE, -22, 8, 1.0));
  scene.add(palm(THREE, 21, -10, 1.2));
  scene.add(palm(THREE, 22, 9, 0.9));
  scene.add(palm(THREE, -19, 21, 0.85));
  scene.add(palm(THREE, 19, 21, 0.85));
  scene.add(hut(THREE, -24, -14, 0x3fa7c4));
  scene.add(hut(THREE, 24, -15, 0xe8a33f));
  scene.add(hut(THREE, 0, -18, 0xc45f7a));

  // Bunting: coloured flags on a line across the FAR end, above the rope
  // line and in front of the crowd — a festive backdrop, never on the pitch.
  const flagColors = [0xe84a3f, 0xffd23f, 0x2f7fd0, 0x4caf50];
  const flagGeo = new THREE.ConeGeometry(0.28, 0.7, 3);
  for (let k = 0; k < 16; k++) {
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshLambertMaterial({ color: flagColors[k % 4], side: THREE.DoubleSide }),
    );
    const x = -12 + k * 1.6;
    flag.position.set(x, 5.0 - Math.abs(x) * 0.02, -15.8);
    flag.rotation.x = Math.PI;
    scene.add(flag);
  }
  const line = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 26, 4),
    new THREE.MeshBasicMaterial({ color: 0x333333 }),
  );
  line.rotation.z = Math.PI / 2;
  line.position.set(0, 5.2, -15.8);
  scene.add(line);

  return world;
}

// Crowd excitement: heads bob when the crowd meter is high.
export function animateCrowd(world, THREE, time, excitement) {
  if (!world.crowdHeads) return;
  const dummy = new THREE.Object3D();
  const n = world.crowdHeads.count;
  for (let i = 0; i < n; i++) {
    const b = world.crowdBase[i];
    const hop = excitement > 0.5 ? Math.abs(Math.sin(time * 6 + b.phase)) * 0.35 * excitement : 0;
    dummy.position.set(b.x, b.y + hop, b.z);
    dummy.updateMatrix();
    world.crowdHeads.setMatrixAt(i, dummy.matrix);
  }
  world.crowdHeads.instanceMatrix.needsUpdate = true;
}
