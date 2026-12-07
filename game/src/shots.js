// Ember Coast Cup — the screenshot scenes behind ?shot=start|action|goal|fulltime.
// Each one plays the real rules forward from a fresh kickoff, steered by the
// autopilot, with a seeded random stream so the same seed always gives the
// same frame. The frame is what a short game really looks like.
import { MATCH, PITCH } from './config.js';
import { shootAtGoal } from './physics.js';

const STEP = MATCH.step;

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Run the match forward `seconds`, stopping early if play leaves the pitch. */
function playFor(game, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.phase !== 'play') break;
    game.step(STEP);
  }
}

/** Force a goal the honest way: home forward on the ball, shooting for real. */
function forceGoal(game) {
  const fw = game.teamOf('home').find((p) => p.role === 'FW');
  const gk = game.teamOf('away').find((p) => p.role === 'GK');
  for (let attempt = 0; attempt < 4 && game.phase !== 'goal'; attempt += 1) {
    game.phase = 'play';
    // Stage the keeper up at the top post so the shot has a real lane low
    // to the opposite corner; the ball still has to cross the line itself.
    gk.x = PITCH.x + PITCH.w - 20;
    gk.y = PITCH.y + 70;
    fw.x = 1000 + attempt * 15;
    fw.y = 300 + attempt * 40;
    fw.facing = { x: 1, y: 0 };
    game.ball.owner = fw;
    // Park the ball just outside the 30px claim radius, or the next step
    // hands it straight back to the shooter before it can fly.
    game.ball.x = fw.x + 34;
    game.ball.y = fw.y;
    game.ball.vx = 0;
    game.ball.vy = 0;
    shootAtGoal(game.ball, fw, true, -0.9);
    let guard = 0;
    while (game.phase === 'play' && guard < 240) {
      game.step(STEP);
      guard += 1;
    }
  }
}

/**
 * Set the game to the named scene and return the screen to draw over it.
 * Scenes: start (kickoff), action (mid-match), goal (celebration),
 * fulltime (the result screen).
 */
export function stageShot(name, game) {
  const realRandom = Math.random;
  Math.random = mulberry(20261207);
  try {
    game.pilot = true;
    game.phase = 'play';
    game.phaseT = 0;
    if (name === 'start') {
      playFor(game, 0.6);
      return { phase: 'play', phaseT: 0 };
    }
    if (name === 'action') {
      playFor(game, 19);
      if (game.phase === 'goal') game.phaseT = 1.2;
      return { phase: game.phase, phaseT: game.phaseT, result: game.result };
    }
    if (name === 'goal') {
      playFor(game, 55);
      if (game.phase !== 'goal') forceGoal(game);
      if (game.phase === 'goal') game.phaseT = 1.1;
      return { phase: game.phase, phaseT: game.phaseT, result: game.result };
    }
    // fulltime: play the whole match, then any shootout, to the result screen.
    let guard = 0;
    while (game.phase === 'play' && guard < 12000) {
      game.step(STEP);
      guard += 1;
    }
    guard = 0;
    while (game.phase === 'penalties' && guard < 6000) {
      const st = game.penState;
      if (st && st.turn === 'home' && !st.done) {
        game.penaltyKick('home', Math.random() < 0.5 ? -1 : 1);
        st.turn = 'away';
        st.waitT = 0;
      }
      game.updatePenalties(STEP);
      guard += 1;
    }
    return { phase: game.phase, phaseT: 0, result: game.result };
  } finally {
    Math.random = realRandom;
    game.pilot = false;
  }
}
