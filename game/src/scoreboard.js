// scoreboard.js — the HUD: scoreboard, clock, period, stamina strip, crowd
// meter, charge meters, ticker and floating callouts. Every number on a
// shot comes from the game state, so the HUD can never contradict itself.
// Sand is bright — every HUD element sits on a dark panel.
import { TEAMS } from './config.js';
import { staminaEffect } from './heat_stamina.js';

export class Scoreboard {
  constructor(doc) {
    this.d = doc;
    this.el = {
      clock: doc.getElementById('sb-clock'),
      period: doc.getElementById('sb-period'),
      scoreH: doc.getElementById('sb-score-h'),
      scoreA: doc.getElementById('sb-score-a'),
      stamina: doc.getElementById('stamina-rows'),
      crowdBar: doc.getElementById('crowd-bar'),
      crowdNum: doc.getElementById('crowd-num'),
      charge: doc.getElementById('charge-meter'),
      chargeLabel: doc.getElementById('charge-label'),
      chargeBar: doc.getElementById('charge-bar'),
      chargePct: doc.getElementById('charge-pct'),
      ticker: doc.getElementById('ticker-text'),
      banner: doc.getElementById('banner'),
      callouts: doc.getElementById('callouts'),
      confetti: doc.getElementById('confetti'),
    };
  }

  // Score, clock and period — always from the same state object.
  renderMatch(game) {
    this.el.clock.textContent = game.clock.text;
    this.el.period.textContent = `PERIOD ${game.clock.period}`;
    this.el.scoreH.textContent = String(game.score.home);
    this.el.scoreA.textContent = String(game.score.away);
  }

  // Stamina strip: one row per on-court home player, bar + number + label.
  // Variation is the point — a uniform row reads as decoration.
  renderStamina(players) {
    const rows = players.filter((p) => p.team === 'home' && p.onCourt);
    this.el.stamina.innerHTML = rows.map((p) => {
      const st = Math.round(p.stamina);
      const eff = staminaEffect(p.stamina);
      const cls = st < 30 ? 'spent' : st < 60 ? 'tired' : 'fresh';
      const you = p.isControlled ? ' ▸YOU' : '';
      return `<div class="stam-row"><span class="stam-name">${p.name}${you}</span>` +
        `<span class="stam-bar"><span class="stam-fill ${cls}" style="width:${st}%"></span></span>` +
        `<span class="stam-num">ST ${st} ${eff.label}</span></div>`;
    }).join('');
  }

  renderCrowd(level) {
    this.el.crowdBar.style.width = `${Math.round(level)}%`;
    this.el.crowdNum.textContent = `CROWD ${Math.round(level)}`;
  }

  // Charge meter: pass, shot or bicycle kick, mid-charge with the number.
  renderCharge(kind, power) {
    if (!kind) { this.el.charge.classList.add('hidden'); return; }
    this.el.charge.classList.remove('hidden');
    const labels = { pass: 'PASS POWER', shot: 'SHOT POWER', bicycle: 'BICYCLE KICK' };
    this.el.chargeLabel.textContent = labels[kind] || kind;
    this.el.chargeBar.style.width = `${Math.round(power * 100)}%`;
    this.el.chargePct.textContent = `${Math.round(power * 100)}%`;
  }

  setTicker(text) { this.el.ticker.textContent = text; }

  renderBanner(banner) {
    if (!banner) { this.el.banner.classList.add('hidden'); return; }
    this.el.banner.classList.remove('hidden');
    this.el.banner.textContent = banner.text;
  }

  renderConfetti(on) {
    this.el.confetti.classList.toggle('hidden', !on);
  }

  // Floating callouts: projected 3D positions turned into screen labels
  // (PRESSING, H 2.4m, SAND -30% PACE). One code path for live and staged.
  renderCallouts(list, project) {
    this.el.callouts.innerHTML = list.map((c) => {
      const p = project(c.x, c.y, c.z);
      if (!p || p.x < 0 || p.x > 1280 || p.y < 0 || p.y > 720) return '';
      return `<div class="callout ${c.kind || ''}" style="left:${p.x}px;top:${p.y}px">${c.text}</div>`;
    }).join('');
  }
}
