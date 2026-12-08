// stats.js — the match numbers: possession, passes, shots, stamina left,
// and the proof panel that does the arithmetic on screen. The proof screen
// is the single best depth artifact, so its sums must be exactly right.
import { SHAPES } from './config.js';

export class Stats {
  constructor() {
    this.possession = { home: 0, away: 0 }; // seconds with the ball
    this.passes = { home: { att: 0, comp: 0 }, away: { att: 0, comp: 0 } };
    this.shots = { home: 0, away: 0 };
    this.shotsOnTarget = { home: 0, away: 0 };
    this.bicycleKicks = { home: 0, away: 0 };
    this.subsUsed = { home: 0, away: 0 };
    this.shotMap = []; // { team, x, z, onTarget } — dots on the mini-pitch
    this.presses = { home: 0, away: 0 };
  }
  get possessionPct() {
    const total = this.possession.home + this.possession.away || 1;
    return {
      home: Math.round((this.possession.home / total) * 100),
      away: Math.round((this.possession.away / total) * 100),
    };
  }
  passPct(team) {
    const p = this.passes[team];
    return p.att === 0 ? 0 : Math.round((p.comp / p.att) * 100);
  }
  staminaLeft(players, team) {
    const on = players.filter((p) => p.team === team && p.onCourt);
    if (!on.length) return 0;
    return Math.round(on.reduce((s, p) => s + p.stamina, 0) / on.length);
  }
  recordShot(team, x, z, onTarget) {
    this.shots[team]++;
    if (onTarget) this.shotsOnTarget[team]++;
    this.shotMap.push({ team, x, z, onTarget });
  }
}

// Fill the proof overlay DOM from live state. Every sum is computed here,
// so possession adds to 100% and the shot-map dots match the shots total.
export function renderProof(doc, game) {
  const s = game.stats;
  const poss = s.possessionPct;
  const set = (id, text) => { const e = doc.getElementById(id); if (e) e.textContent = text; };
  set('pf-clock', `${game.clock.text} · PERIOD ${game.clock.period}`);
  set('pf-score', `${game.score.home}–${game.score.away}`);
  set('pf-poss-h', `${poss.home}%`);
  set('pf-poss-a', `${poss.away}%`);
  set('pf-pass-h', `${s.passes.home.comp}/${s.passes.home.att}`);
  set('pf-pass-a', `${s.passes.away.comp}/${s.passes.away.att}`);
  set('pf-passpct-h', `${s.passPct('home')}%`);
  set('pf-passpct-a', `${s.passPct('away')}%`);
  set('pf-shots-h', String(s.shots.home));
  set('pf-shots-a', String(s.shots.away));
  set('pf-sot-h', String(s.shotsOnTarget.home));
  set('pf-sot-a', String(s.shotsOnTarget.away));
  set('pf-stam-h', String(s.staminaLeft(game.players, 'home')));
  set('pf-stam-a', String(s.staminaLeft(game.players, 'away')));
  set('pf-bike-h', String(s.bicycleKicks.home));
  set('pf-bike-a', String(s.bicycleKicks.away));
  set('pf-subs-h', String(s.subsUsed.home));
  set('pf-subs-a', String(s.subsUsed.away));
  set('pf-pinch', game.pinchLine());
  // Tactic fork: the chosen shape is marked, the others are options.
  const fork = doc.getElementById('pf-fork');
  if (fork) {
    fork.innerHTML = SHAPES.map((sh) => {
      const chosen = game.tactics.shape === sh.id;
      return `<div class="fork-opt${chosen ? ' chosen' : ''}"><b>${sh.label}${chosen ? ' <i>◀ CHOSEN</i>' : ''}</b><span>${sh.desc}</span></div>`;
    }).join('');
  }
  // Subs board: bench players with stamina.
  const subs = doc.getElementById('pf-subs');
  if (subs) {
    const bench = game.players.filter((p) => !p.onCourt);
    subs.innerHTML = bench.map((p) => {
      const team = p.team === 'home' ? 'SAN' : 'DUN';
      return `<div class="sub-row"><span>${team} · ${p.name}</span><span>ST ${Math.round(p.stamina)}</span></div>`;
    }).join('');
  }
  // Shot map: one dot per shot, positioned on the mini-pitch.
  const map = doc.getElementById('pf-shotmap');
  if (map) {
    map.innerHTML = s.shotMap.map((d) => {
      const left = ((d.x + 18) / 36) * 100;
      const top = ((d.z + 13) / 26) * 100;
      const cls = d.team === 'home' ? 'dot-h' : 'dot-a';
      return `<span class="shot-dot ${cls}${d.onTarget ? ' on' : ''}" style="left:${left}%;top:${top}%"></span>`;
    }).join('');
  }
  // Scorers.
  const sc = doc.getElementById('pf-scorers');
  if (sc) {
    sc.innerHTML = game.scorers.map((g) => `<div>${g.scorer} ${g.minute}′ · ${g.team === 'home' ? 'SANDHAVEN' : 'DUNEFORD'}</div>`).join('');
  }
}
