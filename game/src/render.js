// Ember Coast Cup — everything you see: night pitch, stands and crowd,
// players and ball, scoreboard and clock, banners, particles and screens.
// One clear job: draw the world; it never changes it.
import { AWAY, CANVAS_H, CANVAS_W, HOME, MATCH, PALETTE, PITCH, PLAYER } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx, time) {
  // Night sky and stands.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#081120');
  sky.addColorStop(0.55, '#0a1420');
  sky.addColorStop(1, '#0d1b29');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Floodlight glow.
  for (const fx of [140, 640, 1140]) {
    const glow = ctx.createRadialGradient(fx, 30, 4, fx, 30, 260);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.28)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 260, 0, 520, 260);
    ctx.fillStyle = '#fff6cf';
    ctx.fillRect(fx - 26, 18, 52, 8);
    ctx.fillStyle = '#2a3b4d';
    ctx.fillRect(fx - 2, 26, 4, 40);
  }
  // Stands: a ring of crowd dots around the pitch.
  ctx.fillStyle = PALETTE.stand;
  rr(ctx, 28, 66, CANVAS_W - 56, CANVAS_H - 66 - 30, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.standEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Mowing stripes.
  const stripeW = PITCH.w / 12;
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PITCH.stripeA : PITCH.stripeB;
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
  }
  // Touchlines, halfway line, centre circle and spots.
  ctx.strokeStyle = PITCH.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PITCH.line;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), PITCH.y + 110, 150, PITCH.h - 220);
    ctx.strokeRect(Math.min(bx, bx + dir * 62), PITCH.y + 190, 62, PITCH.h - 380);
    ctx.beginPath();
    ctx.arc(bx + dir * 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(bx + dir * 108, PITCH.y + PITCH.h / 2, 76, side === 0 ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1, side === 0 ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(bx, cy, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
  // Goals: posts, net and depth.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    const gy = PITCH.y + PITCH.h / 2 - PITCH.goalMouth / 2;
    ctx.fillStyle = 'rgba(240, 248, 255, 0.16)';
    ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), gy, PITCH.goalDepth, PITCH.goalMouth);
    ctx.strokeStyle = 'rgba(240, 248, 255, 0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i += 1) {
      const ny = gy + (i * PITCH.goalMouth) / 6;
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + dir * PITCH.goalDepth, ny);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 3, gy - 4, 6, PITCH.goalMouth + 8);
    void time;
  }
}

export function drawCrowd(ctx, crowd, excitement) {
  const colors = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];
  for (const person of crowd) {
    const bounce = excitement > 0 ? Math.abs(Math.sin(person.phase + excitement * 6)) * excitement * 5 : 0;
    ctx.fillStyle = colors[person.color];
    ctx.beginPath();
    ctx.arc(person.x, person.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlayers(ctx, players, controlled, time) {
  // Ball shadow and players sorted so the carrier reads on top.
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = p.team === 'home' ? HOME : AWAY;
    const sprinting = p.sprinting && p.stamina > 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER.radius * 0.85, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs: two little strides that animate while running.
    const run = Math.hypot(p.vx, p.vy) > 30 ? Math.sin(time * 14 + p.phase) * 5 : 0;
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(p.x - 5 + run * 0.4, p.y + 12, 3.4, 0, Math.PI * 2);
    ctx.arc(p.x + 5 - run * 0.4, p.y + 12, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Shirt.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Head.
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 2);
    // Role tag above the keeper.
    if (p.role === 'GK') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillText('GK', p.x, p.y - PLAYER.radius - 8);
    }
    // Controlled-player ring + arrow.
    if (p === controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 22);
      ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 12);
      ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 12);
      ctx.closePath();
      ctx.fill();
    }
    if (sprinting) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - p.facing.x * 18, p.y - p.facing.y * 18 - 4);
      ctx.lineTo(p.x - p.facing.x * 30, p.y - p.facing.y * 30 - 4);
      ctx.stroke();
    }
  }
}

export function drawBall(ctx, ball) {
  const lift = ball.z * 0.55;
  // Shadow stays on the grass; the ball rises with its arc.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS * 0.8, 10 - Math.min(4, ball.z / 40), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const x = ball.x;
  const y = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches, spinning with travel.
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
  const spin = (ball.x + ball.y) / 40;
  for (let i = 0; i < 5; i += 1) {
    const a = spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 6.4, y + Math.sin(a) * 6.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

const BALL_RADIUS = 9;

export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

export function drawScoreboard(ctx, score, clockMinutes, period, pens) {
  const cx = CANVAS_W / 2;
  const w = 470;
  const x = cx - w / 2;
  ctx.fillStyle = '#0d1b29';
  rr(ctx, x, 10, w, 46, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = HOME.shirt;
  ctx.fillText(HOME.short, x + 52, 33);
  ctx.fillStyle = PALETTE.white;
  ctx.fillText(`${score.home}  -  ${score.away}`, cx - 28, 33);
  ctx.fillStyle = AWAY.shirt;
  ctx.fillText(AWAY.short, x + w - 118, 33);
  // Clock chip on the right of the board.
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`${clockMinutes}'`, x + w - 44, 33);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(period, cx - 28, 47);
  if (pens) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`PENALTIES  ${pens.home} - ${pens.away}`, cx, 66);
  }
}

export function drawStamina(ctx, player, muted) {
  const x = 24;
  const y = CANVAS_H - 58;
  ctx.fillStyle = '#0d1b29';
  rr(ctx, x - 8, y - 8, 240, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#9fc3d8';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPRINT  (hold SHIFT)', x, y + 2);
  ctx.fillStyle = '#1d3a52';
  rr(ctx, x + 118, y - 5, 100, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.stamina > 25 ? '#7bd88a' : '#ff5964';
  rr(ctx, x + 118, y - 5, Math.max(6, 100 * (player.stamina / 100)), 10, 5);
  ctx.fill();
  ctx.fillStyle = '#9fc3d8';
  ctx.fillText(muted ? 'M — sound off' : 'M — mute', x, y + 20);
}

export function drawTicker(ctx, line) {
  ctx.fillStyle = 'rgba(8, 17, 32, 0.9)';
  ctx.fillRect(0, CANVAS_H - 26, CANVAS_W, 26);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶  ', 14, CANVAS_H - 13);
  ctx.fillStyle = '#d7e6ef';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(line, 40, CANVAS_H - 13);
}

export function drawCenterText(ctx, big, small, color) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8, 17, 32, 0.72)';
  const w = ctx.measureText(big).width + 90;
  rr(ctx, CANVAS_W / 2 - w / 2 - 40, CANVAS_H / 2 - 92, w + 80, 150, 16);
  ctx.fill();
  ctx.fillStyle = color || PALETTE.gold;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(big, CANVAS_W / 2, CANVAS_H / 2 - 28);
  if (small) {
    ctx.fillStyle = PALETTE.white;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(small, CANVAS_W / 2, CANVAS_H / 2 + 34);
  }
}

export function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(8, 17, 32, 0.66)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bob = Math.sin(time * 2) * 6;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('MAKE.FUN  •  BEST SOCCER GAME', CANVAS_W / 2, 168);
  ctx.fillStyle = PALETTE.white;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('EMBER COAST CUP', CANVAS_W / 2, 250 + bob * 0.3);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('Ember Foxes  vs  Tide Wolves  •  5 v 5 under the lights', CANVAS_W / 2, 318);
  ctx.fillStyle = '#d7e6ef';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('A full 90-minute match: pass, sprint, shoot — win it, or settle it from the spot.', CANVAS_W / 2, 366);
  ctx.fillText('WASD / arrows — move    SHIFT — sprint    X / click — pass    SPACE — shoot    Z — through ball', CANVAS_W / 2, 402);
  ctx.fillStyle = '#ffffff';
  rr(ctx, CANVAS_W / 2 - 150, 448, 300, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#0d1b29';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('▶  KICK OFF', CANVAS_W / 2, 477);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click  •  P pause  •  R restart  •  M mute', CANVAS_W / 2, 548);
}

export function drawFullTime(ctx, score, pens, result) {
  ctx.fillStyle = 'rgba(8, 17, 32, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 170);
  ctx.fillStyle = PALETTE.white;
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText(`${HOME.short} ${score.home}  —  ${score.away} ${AWAY.short}`, CANVAS_W / 2, 250);
  ctx.fillStyle = result.includes('Foxes') ? '#ffb347' : '#7bdff2';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(result, CANVAS_W / 2, 330);
  if (pens) {
    ctx.fillStyle = '#d7e6ef';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Penalties: Foxes ${pens.home} — ${pens.away} Wolves`, CANVAS_W / 2, 372);
  }
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press R to play again  •  ENTER for a rematch', CANVAS_W / 2, 440);
}
