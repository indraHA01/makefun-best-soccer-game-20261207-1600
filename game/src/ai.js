// Ember Coast Cup — the brains: teammate support runs, opponent pressing,
// goalkeeper positioning, and the autopilot that plays the screenshot scenes.
// One clear job: decide where every non-controlled player wants to be.
import { FORMATION, PITCH, PLAYER } from './config.js';
import { clamp, dist } from './physics.js';

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const s = Math.min(speed, (d / dt) * 0.9);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facing = { x: dx / d, y: dy / d };
}

/** Formation spot for a player, shifted toward the ball like a real team shape. */
export function formationSpot(p, ball) {
  const anchor = FORMATION[p.index];
  const shift = clamp((ball.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2), -1, 1);
  // Mirror the anchor for the away team so both shapes face each other.
  const ax = p.team === 'home' ? anchor.x : 1 - anchor.x;
  const px = PITCH.x + (ax + shift * 0.14) * PITCH.w;
  const py = PITCH.y + anchor.y * PITCH.h + shift * 12 * (p.role === 'FW' ? 1 : 0);
  return { x: clamp(px, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(py, PITCH.y + 20, PITCH.y + PITCH.h - 20) };
}

/** Keepers hug their line, track the ball, and rush a ball that gets close. */
export function updateGoalkeeper(p, ball, dt) {
  const ownGoalX = p.team === 'home' ? PITCH.x + 18 : PITCH.x + PITCH.w - 18;
  const cy = PITCH.y + PITCH.h / 2;
  const ballNear = dist(ball.x, ball.y, ownGoalX, cy) < 260;
  const tx = ballNear ? ball.x * 0.55 + ownGoalX * 0.45 : ownGoalX;
  const ty = ballNear ? clamp(ball.y, cy - 90, cy + 90) : clamp(ball.y, cy - 70, cy + 70);
  moveToward(p, tx, ty, PLAYER.walkSpeed * 0.9, dt);
}

/**
 * One AI step for a non-controlled outfield player.
 * `attackingRight` says which way this team shoots; `hasBall` says the team owns it.
 */
export function updateOutfieldAI(p, mates, foes, ball, dt, attackingRight) {
  const teamHasBall = ball.owner && ball.owner.team === p.team;
  const loose = !ball.owner;
  const myGoalX = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const dBall = dist(p.x, p.y, ball.x, ball.y);
  // Nearest outfield mate to the ball presses it when defending or chasing loose.
  let presser = null;
  let pressD = Infinity;
  for (const m of mates) {
    if (m.role === 'GK' || m.controlled) continue;
    const d = dist(m.x, m.y, ball.x, ball.y);
    if (d < pressD) {
      pressD = d;
      presser = m;
    }
  }
  if ((!teamHasBall || loose) && presser === p && dBall < 420) {
    // Chase, but cut off the ball's path rather than running straight at it.
    const lead = 0.25;
    moveToward(p, ball.x + ball.vx * lead, ball.y + ball.vy * lead, PLAYER.walkSpeed * 1.02, dt);
    return;
  }
  if (teamHasBall && p === ball.owner) {
    // Carrier: dribble toward goal, veering away from the nearest foe.
    let foe = null;
    let foeD = Infinity;
    for (const f of foes) {
      const d = dist(f.x, f.y, p.x, p.y);
      if (d < foeD) {
        foeD = d;
        foe = f;
      }
    }
    const gx = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
    let ax = gx - p.x;
    let ay = (PITCH.y + PITCH.h / 2) - p.y;
    if (foe && foeD < 90) {
      ax += (p.x - foe.x) * 1.4;
      ay += (p.y - foe.y) * 1.4;
    }
    const d = Math.hypot(ax, ay) || 1;
    moveToward(p, p.x + (ax / d) * 60, p.y + (ay / d) * 60, PLAYER.walkSpeed * 0.95, dt);
    return;
  }
  if (teamHasBall) {
    // Support: push up into space ahead of the ball.
    const spot = formationSpot(p, ball);
    const ahead = attackingRight ? 70 : -70;
    moveToward(p, spot.x + ahead * 0.5, spot.y, PLAYER.walkSpeed * 0.85, dt);
    return;
  }
  // Defending shape: fall back between ball and own goal.
  const spot = formationSpot(p, ball);
  const back = p.team === 'home' ? -50 : 50;
  moveToward(p, spot.x + back * 0.4, spot.y, PLAYER.walkSpeed * 0.85, dt);
}

/**
 * The autopilot: a simple brain that plays the game for the screenshot scenes
 * and for the away team when nobody is driving it. Returns {x, y, pass, shoot}.
 */
export function autopilotInput(me, mates, foes, ball, attackingRight) {
  const out = { x: 0, y: 0, pass: false, shoot: false, through: false, sprint: false };
  const gx = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const goalDist = Math.hypot(gx - me.x, (PITCH.y + PITCH.h / 2) - me.y);
  const carrier = ball.owner === me;
  if (carrier) {
    if (goalDist < 300 && Math.random() < 0.06) {
      out.shoot = true;
      return out;
    }
    let foe = null;
    let foeD = Infinity;
    for (const f of foes) {
      const d = dist(f.x, f.y, me.x, me.y);
      if (d < foeD) {
        foeD = d;
        foe = f;
      }
    }
    if (foe && foeD < 55 && Math.random() < 0.25) {
      out.pass = true;
      return out;
    }
    const ax = gx - me.x;
    const ay = (PITCH.y + PITCH.h / 2) - me.y;
    const d = Math.hypot(ax, ay) || 1;
    out.x = ax / d;
    out.y = ay / d;
    out.sprint = goalDist > 200;
    return out;
  }
  // Chase the ball when it is loose or ours to win.
  const tx = ball.x - me.x;
  const ty = ball.y - me.y;
  const d = Math.hypot(tx, ty) || 1;
  out.x = tx / d;
  out.y = ty / d;
  out.sprint = d > 160;
  return out;
}
