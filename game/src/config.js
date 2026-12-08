// config.js — every number that defines the beach game: pitch, teams, players, rules.
// SANDHAVEN vs DUNEFORD — The Tide Cup Final, Sunspill Beach. All names invented.
export const PITCH = {
  length: 36,          // x: goals at +/-18
  width: 26,           // z: touchlines at +/-13
  goalWidth: 5.6,      // z span of the mouth
  goalHeight: 2.2,
  goalDepth: 1.6,
  penaltyDepth: 8,     // penalty box depth from each goal line
  penaltyWidth: 16,    // penalty box width
  centerRadius: 3.2,
};

export const MATCH = {
  periods: 3,
  periodSeconds: 720,        // 12:00 per period
  fullTimeSeconds: 2160,     // 36:00
  heatFactor: 1.5,           // sand + sun multiply every stamina drain
  sandPaceLoss: 0.30,        // SAND -30% PACE on every pass and shot
  sandBounce: 0.55,          // soft sand eats the bounce
  freeBallGrace: 0.6,        // seconds after a release the last kicker is skipped
  pickupRange: 1.1,
  subCount: 2,               // rolling subs on the bench per side
};

// Sun-yellow home, deep-purple away — readable at thumbnail on white sand.
export const TEAMS = {
  home: {
    key: 'home', name: 'SANDHAVEN', short: 'SAN', color: 0xffc81e, trim: 0xffffff,
    css: '#ffc81e', darkCss: '#8a6d00', gkColor: 0x0e9aa8, gkCss: '#0e9aa8',
  },
  away: {
    key: 'away', name: 'DUNEFORD', short: 'DUN', color: 0x5b2d8e, trim: 0xffffff,
    css: '#7b4fd0', darkCss: '#3d1f63', gkColor: 0xd43d2a, gkCss: '#d43d2a',
  },
};

// Five on the sand per side, two on the bench. Stamina 0-100.
export const SQUADS = {
  home: [
    { name: 'COVE',   role: 'GK',  x: -16.4, z: 0,    stamina: 96 },
    { name: 'REEF',   role: 'DF',  x: -8,    z: -6,   stamina: 58 },
    { name: 'MARLIN', role: 'MF',  x: -4,    z: 5,    stamina: 91 },
    { name: 'SHELL',  role: 'FW',  x: 2,     z: -4,   stamina: 74 },
    { name: 'TIDE',   role: 'FW',  x: 4,     z: 6,    stamina: 83 },
  ],
  homeBench: [
    { name: 'SURF',  role: 'MF', stamina: 100 },
    { name: 'PEARL', role: 'FW', stamina: 100 },
  ],
  away: [
    { name: 'CLIFF',  role: 'GK',  x: 16.4,  z: 0,    stamina: 94 },
    { name: 'MOOR',   role: 'DF',  x: 8,     z: 6,    stamina: 71 },
    { name: 'FERN',   role: 'MF',  x: 4,     z: -5,   stamina: 66 },
    { name: 'STONE',  role: 'FW',  x: -2,    z: 4,    stamina: 80 },
    { name: 'HEATH',  role: 'FW',  x: -4,    z: -6,   stamina: 77 },
  ],
  awayBench: [
    { name: 'GRAVEL', role: 'DF', stamina: 100 },
    { name: 'WOLD',   role: 'FW', stamina: 100 },
  ],
};

// The match story every shot tells, in order. Scorer minute = match minute.
export const STORY = {
  goals: [
    { minute: 15, scorer: 'SHELL', team: 'home', note: 'SHELL volleys in off the sand' },
    { minute: 26, scorer: 'MOOR',  team: 'away', note: 'MOOR heads home at the far post' },
    { minute: 34, scorer: 'TIDE',  team: 'home', note: 'TIDE bicycle kick wins the cup' },
  ],
};

// Period-break tactic fork: three shapes, the choice re-shapes the five on the sand.
export const SHAPES = [
  { id: '2-2',   label: '2-2 ATTACK',   desc: 'Two up front, press high, chase the winner' },
  { id: '1-2-1', label: '1-2-1 BALANCED', desc: 'One pivot, two runners, one striker' },
  { id: '3-1',   label: '3-1 HOLD',     desc: 'Three back, protect the lead, hit on the break' },
];

export function periodOf(matchSeconds) {
  return Math.min(MATCH.periods, Math.floor(matchSeconds / MATCH.periodSeconds) + 1);
}

export function clockText(matchSeconds) {
  const total = Math.floor(matchSeconds);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function periodClockText(matchSeconds) {
  const inPeriod = matchSeconds - (periodOf(matchSeconds) - 1) * MATCH.periodSeconds;
  return clockText(inPeriod);
}
