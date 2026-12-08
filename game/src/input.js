// input.js — keyboard + mouse. WASD moves, Space passes (hold to charge),
// X shoots (hold to charge), C bicycle kick (hold to charge), Shift sprints,
// T presses, Q switches player, U rolling sub, P proof panel, Enter resumes
// after a period break. The mouse aims passes and shots and clicks UI.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, z: 0, sx: 0, sy: 0, clicked: false };
    this.pressed = new Set(); // edge-triggered keys, consumed by the loop
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.sx = e.clientX - r.left;
      this.mouse.sy = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.sx = e.clientX - r.left;
      this.mouse.sy = e.clientY - r.top;
      this.mouse.clicked = true;
    });
  }
  down(code) { return this.keys.has(code); }
  // True once per physical press; the game loop consumes it each frame.
  hit(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }
  moveVector() {
    let x = 0, z = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) z -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) z += 1;
    const len = Math.hypot(x, z) || 1;
    return { x: x / len, z: z / len, active: x !== 0 || z !== 0 };
  }
  get sprint() { return this.down('ShiftLeft') || this.down('ShiftRight'); }
  get press() { return this.down('KeyT'); }
  consumeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }
}
