// Ember Coast Cup — ball physics and the verbs that move it: dribble, pass,
// shoot, through ball, tackle, goal detection and kickoff resets.
// One clear job: the ball's truth, nothing about drawing or AI.
import { BALL, MATCH, PITCH, PLAYER } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_TACKLE = 2;
export const EVENT_SAVE = 4;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A fresh ball at the centre spot, still. */
export function freshBall() {
  return {
    x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2,
    vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null,
  };
}

/** Move the ball one step: friction, height arc, walls, goal mouths. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.exp(-BALL.friction * dt * 2.2);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.h - BALL.radius;
  const mouthTop = PITCH.y + PITCH.h / 2 - PITCH.goalMouth / 2;
  const mouthBottom = PITCH.y + PITCH.h / 2 + PITCH.goalMouth / 2;
  // Top and bottom touchlines always bounce: arcade rules keep the game flowing.
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.72; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.72; }
  const left = PITCH.x + BALL.radius;
  const right = PITCH.x + PITCH.w - BALL.radius;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
  if (ball.x < left && !inMouth) { ball.x = left; ball.vx = Math.abs(ball.vx) * 0.72; }
  if (ball.x > right && !inMouth) { ball.x = right; ball.vx = -Math.abs(ball.vx) * 0.72; }
}

/** Which goal, if any, the ball has crossed: 'home' means the home team's net. */
export function goalScored(ball) {
  if (ball.x < PITCH.x - PITCH.goalDepth * 0.6) return 'home';
  if (ball.x > PITCH.x + PITCH.w + PITCH.goalDepth * 0.6) return 'away';
  return null;
}

/** Glue a slow ball to its carrier's feet so dribbling feels attached. */
export function dribble(ball, carrier, facing) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) return;
  ball.owner = carrier;
  ball.x = carrier.x + facing.x * (PLAYER.radius + BALL.dribbleGap);
  ball.y = carrier.y + facing.y * (PLAYER.radius + BALL.dribbleGap);
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
}

/** The nearest player who can take a loose ball, within reach. */
export function nearestToBall(players, ball, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Pass to the teammate best aligned with `dir`; returns the receiver or null. */
export function choosePassTarget(passer, mates, dir) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === passer || m.role === 'GK') continue;
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * dir.x + dy * dir.y) / d;
    const score = align * 2 - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function kickBall(ball, from, tx, ty, speed, lift) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.z = 0;
  ball.vz = lift || 0;
  ball.lastTouch = from;
}

/** A shot at the opponent's goal, aimed off-centre by `aim` (-1..1). */
export function shootAtGoal(ball, shooter, attackingRight, aim) {
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const targetY = cy + aim * (PITCH.goalMouth / 2 - 14);
  const curl = (Math.random() - 0.5) * 60;
  kickBall(ball, shooter, goalX, targetY + curl, PLAYER.shootSpeed, 170);
}

/** Line every player up for a kickoff; conceding team gets the ball. */
export function resetKickoff(players, ball, concedingTeam) {
  const fresh = freshBall();
  Object.assign(ball, fresh);
  for (const p of players) {
    const anchor = p.anchor;
    // Mirror the anchor for the away team so both shapes face each other.
    const ax = p.team === 'home' ? anchor.x : 1 - anchor.x;
    p.x = PITCH.x + ax * PITCH.w;
    p.y = PITCH.y + anchor.y * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.facing = { x: p.team === 'home' ? 1 : -1, y: 0 };
    p.tackleCooldown = 0;
  }
  // The conceding team's forward takes the kickoff.
  const taker = players.find((p) => p.team === concedingTeam && p.role === 'FW');
  if (taker) {
    taker.x = ball.x - 22;
    taker.y = ball.y;
    ball.owner = taker;
  }
  // Everyone else stays outside the centre circle, as the laws require —
  // without this the opposing midfielder spawns on top of the taker.
  for (const p of players) {
    if (p === taker) continue;
    const dx = p.x - ball.x;
    const dy = p.y - ball.y;
    const d = Math.hypot(dx, dy);
    if (d < 100) {
      const push = 100 / (d || 1);
      p.x = ball.x + dx * push;
      p.y = ball.y + dy * push;
    }
  }
  return taker;
}

export { MATCH };
