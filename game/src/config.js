// Ember Coast Cup — shared constants: pitch, teams, match rules, palette.
// One clear job: every number the rest of the game agrees on lives here.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch sits inside the stands; HUD lives above it, ticker below it.
export const PITCH = {
  x: 70, y: 96, w: 1140, h: 540,
  goalDepth: 34, goalMouth: 150,
  line: '#eef6ee', stripeA: '#2e8b46', stripeB: '#2a7d3f',
};

export const MATCH = {
  minutes: 90,            // a full match lasts 90 real seconds: 1 second = 1 minute
  step: 1 / 60,           // fixed simulation step
  goalCelebrateSeconds: 3,
  countdownSeconds: 3,
  penaltyRounds: 5,
};

export const BALL = { radius: 9, friction: 0.4, maxSpeed: 780, dribbleGap: 15 };
export const PLAYER = {
  radius: 15, walkSpeed: 215, sprintSpeed: 315, accel: 2400,
  staminaMax: 100, sprintDrain: 26, staminaRegen: 13, tackleRange: 24,
  passSpeed: 430, shootSpeed: 720, throughSpeed: 560,
};

export const HOME = {
  key: 'home', name: 'Ember Foxes', short: 'EMB',
  shirt: '#ff8c1a', shorts: '#1c2733', socks: '#ff8c1a', trim: '#ffd166',
};
export const AWAY = {
  key: 'away', name: 'Tide Wolves', short: 'TID',
  shirt: '#19b8c4', shorts: '#10222b', socks: '#19b8c4', trim: '#e8f6ff',
};

// Formation anchors as fractions of the pitch (x across, y down), from each
// team's own left. GK, two defenders, a midfielder, a forward.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.24 },
  { role: 'DF', x: 0.26, y: 0.76 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.74, y: 0.5 },
];

export const PALETTE = {
  night: '#0a1420', stand: '#12283a', standEdge: '#1d3a52',
  crowdA: '#ffd166', crowdB: '#ff6b6b', crowdC: '#7bdff2', crowdD: '#f7f7f7',
  hud: '#0d1b29', hudLine: '#274b63', gold: '#ffd166', white: '#f4f8f4',
  banner: '#ffcf3d', danger: '#ff5964',
};

export const COMMENTARY = {
  kickoff: ['The floodlights hum, the crowd rises — Ember Coast Cup is under way!'],
  pass: ['Foxes string a pass together down the wing.', 'Tide Wolves recycle it at the back.'],
  shot: ['A shot! The crowd holds its breath…', 'He strikes it — the keeper scrambles!'],
  goalHome: ['GOAL! The Ember Foxes light up the coast!', 'The home end erupts — what a finish!'],
  goalAway: ['GOAL! The Tide Wolves silence the harbour!', 'A cool finish — the away fans find their voice!'],
  save: ['What a save! The keeper gets a strong hand to it.'],
  tackle: ['A crunching tackle wins it back.', 'He nicks it away — turnover!'],
  fulltime: ['Full time on the coast. What a match.'],
  penalties: ['Dead level after ninety minutes — penalties will decide it.'],
};
