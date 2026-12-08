// match_clock.js — the beach clock: three 12-minute periods, breaks between
// them, full time at 36:00. The clock is match time (00:00-36:00) and the
// period is derived from it, so the HUD can never disagree with itself.
import { MATCH, periodOf, clockText } from './config.js';

export class MatchClock {
  constructor() {
    this.seconds = 0;          // match seconds, 0 .. 2160
    this.phase = 'play';       // play | break | fulltime
    this.breakNumber = 0;      // 1 after P1, 2 after P2
    this.rate = 1;             // game seconds per real second (fast mode: 120)
  }
  get period() { return periodOf(this.seconds); }
  get text() { return clockText(this.seconds); }
  get periodText() { return clockText(this.seconds - (this.period - 1) * MATCH.periodSeconds); }
  get timeLeft() { return MATCH.fullTimeSeconds - this.seconds; }
  get timeLeftText() { return clockText(Math.max(0, this.timeLeft)); }
  get isFullTime() { return this.seconds >= MATCH.fullTimeSeconds; }

  // Advance the clock. Returns 'break' when a period ends, 'fulltime' at 36:00.
  // Only a genuine FORWARD crossing into the next period is a break: a
  // backwards or non-finite step (stale first-frame timestamp) must never
  // trip it, or the match freezes on the break panel at load.
  tick(dtReal) {
    if (this.phase !== 'play') return null;
    if (!Number.isFinite(dtReal) || dtReal <= 0) return null;
    const prevPeriod = this.period;
    this.seconds += dtReal * this.rate;
    if (this.seconds >= MATCH.fullTimeSeconds) {
      this.seconds = MATCH.fullTimeSeconds;
      this.phase = 'fulltime';
      return 'fulltime';
    }
    if (this.period === prevPeriod + 1) {
      // Crossed into a new period: stop exactly on the boundary for the break.
      this.seconds = prevPeriod * MATCH.periodSeconds;
      this.phase = 'break';
      this.breakNumber = prevPeriod;
      return 'break';
    }
    return null;
  }

  resumeAfterBreak() {
    if (this.phase === 'break') this.phase = 'play';
  }
  skipTo(seconds) {
    this.seconds = Math.min(MATCH.fullTimeSeconds, Math.max(0, seconds));
    this.phase = this.isFullTime ? 'fulltime' : 'play';
  }
}
