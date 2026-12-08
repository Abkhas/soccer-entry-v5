// crowd.js — the crowd on the sand: a noise meter driven by match events
// (rises on shots, spikes on goals, falls on dull passages) and a visible
// reaction when the ball crosses the line — banner, confetti, camera flashes.

export class Crowd {
  constructor() {
    this.level = 42;      // 0-100, the meter the HUD shows
    this.banner = null;   // { text, until } — GOAL! / SAVED! / FULL TIME
    this.confettiUntil = 0;
    this.flashUntil = 0;
  }
  get excitement() { return this.level / 100; }

  tick(dt, now) {
    // Dull passages cool the crowd; it never drops below a murmur.
    this.level = Math.max(18, this.level - dt * 1.1);
    if (this.banner && now > this.banner.until) this.banner = null;
  }
  onShot() { this.level = Math.min(100, this.level + 9); }
  onSave() { this.level = Math.min(100, this.level + 14); this.flashUntil = performance.now() + 900; }
  onGoal(now) {
    this.level = 98;
    this.banner = { text: 'GOAL!', until: now + 2600 };
    this.confettiUntil = now + 3200;
    this.flashUntil = now + 1600;
  }
  onBicycleKick(now) {
    this.level = Math.min(100, this.level + 18);
    this.banner = { text: 'BICYCLE KICK!', until: now + 2000 };
  }
  onFullTime(now) {
    this.level = 95;
    this.banner = { text: 'FULL TIME', until: now + 60000 };
    this.confettiUntil = now + 8000;
  }
  get confetti() { return performance.now() < this.confettiUntil; }
  get flashing() { return performance.now() < this.flashUntil; }
}
