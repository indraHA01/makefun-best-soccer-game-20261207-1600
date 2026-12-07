// Ember Coast Cup — the match itself: state machine, player control, tackling,
// penalties, crowd, particles and the frame loop. One clear job: run the game.
import { AWAY, BALL, CANVAS_H, CANVAS_W, COMMENTARY, FORMATION, HOME, MATCH, PITCH, PLAYER } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { autopilotInput, updateGoalkeeper, updateOutfieldAI } from './ai.js';
import { choosePassTarget, dribble, freshBall, goalScored, kickBall, nearestToBall, resetKickoff, shootAtGoal, stepBall } from './physics.js';
import { drawBall, drawCrowd, drawFullTime, drawCenterText, drawParticles, drawPitch, drawPlayers, drawScoreboard, drawStamina, drawTicker, drawTitle } from './render.js';
import { stageShot } from './shots.js';

const $ = (id) => document.getElementById(id);

function makePlayers() {
  const players = [];
  for (const team of [HOME, AWAY]) {
    for (let i = 0; i < 5; i += 1) {
      const anchor = { x: FORMATION[i].x, y: FORMATION[i].y };
      players.push({
        team: team.key, index: i, role: FORMATION[i].role,
        number: team.key === 'home' ? [1, 4, 5, 8, 9][i] : [1, 2, 3, 7, 10][i],
        x: 0, y: 0, vx: 0, vy: 0, anchor, facing: { x: team.key === 'home' ? 1 : -1, y: 0 },
        stamina: PLAYER.staminaMax, sprinting: false, tackleCooldown: 0,
        controlled: false, phase: Math.random() * Math.PI * 2,
      });
    }
  }
  return players;
}

function makeCrowd(rng) {
  const crowd = [];
  const colors = [0, 1, 2, 3];
  // Ring the pitch: top and bottom stands plus the ends.
  for (let x = 48; x < CANVAS_W - 48; x += 13) {
    crowd.push({ x, y: 78 + rng() * 8, color: colors[Math.floor(rng() * 4)], phase: rng() * Math.PI * 2 });
    crowd.push({ x, y: CANVAS_H - 40 + rng() * 6, color: colors[Math.floor(rng() * 4)], phase: rng() * Math.PI * 2 });
  }
  for (let y = 96; y < CANVAS_H - 60; y += 13) {
    crowd.push({ x: 42 + rng() * 8, y, color: colors[Math.floor(rng() * 4)], phase: rng() * Math.PI * 2 });
    crowd.push({ x: CANVAS_W - 42 - rng() * 8, y, color: colors[Math.floor(rng() * 4)], phase: rng() * Math.PI * 2 });
  }
  return crowd;
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  constructor(canvas, shotName) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = new SoundBank();
    this.input = new Input(canvas);
    this.shotName = shotName || null;
    this.rng = mulberry(7);
    this.players = makePlayers();
    this.crowd = makeCrowd(this.rng);
    this.ball = freshBall();
    this.score = { home: 0, away: 0 };
    this.clock = 0; // real seconds elapsed; 1 second = 1 match minute
    this.phase = 'title';
    this.phaseT = 0;
    this.countdown = MATCH.countdownSeconds;
    this.controlled = null;
    this.particles = [];
    this.excitement = 0;
    this.ticker = COMMENTARY.kickoff[0];
    this.tickerT = 0;
    this.goalScorer = null;
    this.pens = null;
    this.penState = null;
    this.result = '';
    this.last = performance.now();
    this.acc = 0;
    this.time = 0;
    this.shotReady = false;
    resetKickoff(this.players, this.ball, 'home'); // the Foxes kick off
    this.kickoffGrace = 1.2; // no tackles until the taker has had a touch
    this.setControlled(this.players.find((p) => p.team === 'home' && p.role === 'FW'));
    if (this.shotName) {
      const staged = stageShot(this.shotName, this);
      this.phase = staged.phase;
      this.phaseT = staged.phaseT || 0;
      this.result = staged.result || '';
      this.shotReady = true;
    }
    window.__shotReady = this.shotName ? true : false;
  }

  setControlled(p) {
    for (const q of this.players) q.controlled = false;
    if (p) {
      p.controlled = true;
      this.controlled = p;
    }
  }

  teamOf(key) {
    return this.players.filter((p) => p.team === key);
  }

  attackingRight(teamKey) {
    return teamKey === 'home';
  }

  say(lines) {
    this.ticker = lines[Math.floor(Math.random() * lines.length)];
    this.tickerT = 0;
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120,
        life: 0, maxLife: 0.9 + Math.random() * 0.7,
        size: 3 + Math.random() * 4, color,
      });
    }
  }

  goalBurst(teamKey) {
    const color = teamKey === 'home' ? '#ffb347' : '#7bdff2';
    const gx = teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
    for (let i = 0; i < 5; i += 1) {
      this.burst(gx, PITCH.y + PITCH.h / 2 + (Math.random() - 0.5) * 120, color, 26, 260);
    }
    this.burst(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, '#ffd166', 40, 320);
  }

  scoreGoal(net) {
    const scoringTeam = net === 'away' ? 'home' : 'away';
    this.score[scoringTeam] += 1;
    this.goalScorer = scoringTeam;
    this.phase = 'goal';
    this.phaseT = 0;
    this.excitement = 1;
    this.goalBurst(scoringTeam);
    this.sound.cheer(true);
    this.say(scoringTeam === 'home' ? COMMENTARY.goalHome : COMMENTARY.goalAway);
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.owner = null;
  }

  switchControlToReceiver(receiver) {
    if (receiver && receiver.team === 'home') this.setControlled(receiver);
  }

  autoSwitchControl() {
    // When defending or the ball is loose, drive the home player nearest the ball.
    const home = this.teamOf('home').filter((p) => p.role !== 'GK');
    let best = null;
    let bestD = Infinity;
    for (const p of home) {
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && best !== this.controlled) this.setControlled(best);
  }

  /** Shared movement: apply an axis + sprint to a player for one step. */
  drivePlayer(me, ax, ay, sprint, dt) {
    const wantSprint = sprint && me.stamina > 1 && (ax !== 0 || ay !== 0);
    me.sprinting = wantSprint;
    if (wantSprint) me.stamina = Math.max(0, me.stamina - PLAYER.sprintDrain * dt);
    else me.stamina = Math.min(PLAYER.staminaMax, me.stamina + PLAYER.staminaRegen * dt);
    const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    me.vx = ax * speed;
    me.vy = ay * speed;
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    me.x = Math.max(PITCH.x + 16, Math.min(PITCH.x + PITCH.w - 16, me.x));
    me.y = Math.max(PITCH.y + 16, Math.min(PITCH.y + PITCH.h - 16, me.y));
    if (ax !== 0 || ay !== 0) me.facing = { x: ax, y: ay };
  }

  controlPlayer(dt) {
    const me = this.controlled;
    if (!me) return;
    // Screenshot autopilot: the pilot drives the controlled player with the
    // same brain the away forward uses, so shots show a real played match.
    if (this.pilot) {
      const input = autopilotInput(me, this.teamOf('home'), this.teamOf('away'), this.ball, true);
      this.drivePlayer(me, input.x, input.y, input.sprint, dt);
      if (this.ball.owner === me) {
        if (input.shoot) {
          shootAtGoal(this.ball, me, true, (Math.random() - 0.5) * 1.2);
          this.sound.kick(1);
          this.autoSwitchControl();
        } else if (input.pass) {
          this.passTo(input.x, input.y);
        }
      }
      return;
    }
    const ax = this.input.axis();
    this.drivePlayer(me, ax.x, ax.y, this.input.sprint, dt);
    if (this.ball.owner !== me) return;
    // Mouse click: pass toward the clicked spot's best teammate.
    if (this.input.mouse.clicked) {
      const dir = { x: this.input.mouse.clickX - me.x, y: this.input.mouse.clickY - me.y };
      const d = Math.hypot(dir.x, dir.y) || 1;
      this.passTo(dir.x / d, dir.y / d);
      return;
    }
    if (this.input.passPressed) {
      this.passTo(me.facing.x, me.facing.y);
    } else if (this.input.throughPressed) {
      this.throughBall();
    } else if (this.input.shootPressed) {
      const aim = me.facing.y !== 0 ? Math.sign(me.facing.y) * 0.7 : (Math.random() - 0.5) * 0.8;
      shootAtGoal(this.ball, me, this.attackingRight('home'), aim);
      this.sound.kick(1);
      this.say(COMMENTARY.shot);
      this.autoSwitchControl();
    }
  }

  passTo(dx, dy) {
    const me = this.controlled;
    const receiver = choosePassTarget(me, this.teamOf('home'), { x: dx, y: dy });
    if (!receiver) return;
    const lead = 0.35;
    const tx = receiver.x + receiver.vx * lead;
    const ty = receiver.y + receiver.vy * lead;
    kickBall(this.ball, me, tx, ty, PLAYER.passSpeed, 0);
    this.sound.pass();
    this.say(COMMENTARY.pass);
    this.switchControlToReceiver(receiver);
  }

  throughBall() {
    const me = this.controlled;
    const fw = this.teamOf('home').find((p) => p.role === 'FW' && p !== me);
    if (!fw) return;
    const attacking = this.attackingRight('home');
    const tx = fw.x + (attacking ? 130 : -130);
    const ty = fw.y;
    kickBall(this.ball, me, tx, ty, PLAYER.throughSpeed, 0);
    this.sound.pass();
    this.say(COMMENTARY.pass);
    this.switchControlToReceiver(fw);
  }

  /** Steal attempts: a defender close to the carrier wins the ball. */
  tackles(dt) {
    const carrier = this.ball.owner;
    if (!carrier || this.kickoffGrace > 0) return;
    for (const p of this.players) {
      if (p.team === carrier.team || p.role === 'GK') continue;
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      if (p.tackleCooldown > 0) continue;
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      if (d < PLAYER.tackleRange) {
        p.tackleCooldown = 1.1;
        carrier.tackleCooldown = 0.4;
        this.ball.owner = p;
        this.ball.x = p.x + p.facing.x * 20;
        this.ball.y = p.y + p.facing.y * 20;
        this.ball.vx = p.vx * 0.4;
        this.ball.vy = p.vy * 0.4;
        this.sound.kick(0.3);
        this.say(COMMENTARY.tackle);
        if (p.team === 'home') this.setControlled(p);
        else this.autoSwitchControl();
        return;
      }
    }
  }

  aiTurn(dt) {
    for (const p of this.players) {
      if (p.controlled) continue;
      if (p === this.ball.owner) {
        // An AI carrier decides for itself: shoot in range, pass when pressed,
        // else dribble at goal. Keepers just clear it to a defender.
        if (p.role === 'GK') {
          const out = this.teamOf(p.team).find((m) => m.role === 'DF');
          if (out) kickBall(this.ball, p, out.x, out.y, PLAYER.passSpeed * 0.8, 0);
          continue;
        }
        const mates = this.teamOf(p.team);
        const foes = this.teamOf(p.team === 'home' ? 'away' : 'home');
        const input = autopilotInput(p, mates, foes, this.ball, this.attackingRight(p.team));
        if (input.shoot) {
          shootAtGoal(this.ball, p, this.attackingRight(p.team), (Math.random() - 0.5) * 1.4);
          this.sound.kick(1);
          this.say(COMMENTARY.shot);
          if (p.team === 'home') this.autoSwitchControl();
        } else if (input.pass) {
          const receiver = choosePassTarget(p, mates, { x: input.x, y: input.y });
          if (receiver) {
            kickBall(this.ball, p, receiver.x, receiver.y, PLAYER.passSpeed, 0);
            this.sound.pass();
            if (p.team === 'home') this.switchControlToReceiver(receiver);
          }
        } else {
          p.vx = input.x * PLAYER.walkSpeed * (input.sprint ? 1.35 : 0.95);
          p.vy = input.y * PLAYER.walkSpeed * (input.sprint ? 1.35 : 0.95);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, p.x));
          p.y = Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.h - 14, p.y));
          p.facing = { x: input.x || p.facing.x, y: input.y || p.facing.y };
        }
        continue;
      }
      if (p.role === 'GK') updateGoalkeeper(p, this.ball, dt);
      else updateOutfieldAI(p, this.teamOf(p.team), this.teamOf(p.team === 'home' ? 'away' : 'home'), this.ball, dt, this.attackingRight(p.team));
      p.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, p.x));
      p.y = Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.h - 14, p.y));
    }
  }

  updatePlay(dt) {
    this.clock += dt;
    this.kickoffGrace = Math.max(0, (this.kickoffGrace || 0) - dt);
    this.tickerT += dt;
    if (this.tickerT > 6) {
      this.say(this.ball.owner ? COMMENTARY.pass : COMMENTARY.kickoff);
      this.tickerT = 0;
    }
    this.excitement = Math.max(0, this.excitement - dt * 0.25);
    this.controlPlayer(dt);
    this.aiTurn(dt);
    this.tackles(dt);
    // A loose ball is claimed by whoever reaches it first.
    if (!this.ball.owner) {
      const taker = nearestToBall(this.players, this.ball, PLAYER.radius + BALL.radius + 6);
      if (taker) {
        this.ball.owner = taker;
        if (taker.team === 'home') this.setControlled(taker);
      }
    }
    if (this.ball.owner) {
      dribble(this.ball, this.ball.owner, this.ball.owner.facing);
    } else {
      stepBall(this.ball, dt);
    }
    const net = goalScored(this.ball);
    if (net) {
      this.scoreGoal(net);
      return;
    }
    // Keeper save: a fast ball into the keeper's hands dies.
    const gkHome = this.teamOf('home').find((p) => p.role === 'GK');
    const gkAway = this.teamOf('away').find((p) => p.role === 'GK');
    for (const gk of [gkHome, gkAway]) {
      const speed = Math.hypot(this.ball.vx, this.ball.vy);
      if (!this.ball.owner && speed > 380 && Math.hypot(gk.x - this.ball.x, gk.y - this.ball.y) < 26) {
        this.ball.owner = gk;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.say(COMMENTARY.save);
        this.sound.kick(0.2);
        const mates = this.teamOf(gk.team);
        const out = mates.find((m) => m.role === 'DF');
        if (out) kickBall(this.ball, gk, out.x, out.y, PLAYER.passSpeed * 0.8, 0);
      }
    }
    if (this.clock >= MATCH.minutes) this.endMatch();
  }

  endMatch() {
    if (this.score.home === this.score.away) {
      this.phase = 'penalties';
      this.phaseT = 0;
      this.pens = { home: 0, away: 0 };
      this.penState = { round: 1, turn: 'home', kicks: { home: 0, away: 0 }, aim: 0, done: false };
      this.say(COMMENTARY.penalties);
      this.sound.whistle(3);
    } else {
      this.phase = 'fulltime';
      this.phaseT = 0;
      this.result = this.score.home > this.score.away
        ? 'Ember Foxes take the Coast Cup!'
        : 'Tide Wolves steal it on the coast!';
      this.sound.whistle(3);
      this.say(COMMENTARY.fulltime);
    }
  }

  /** One penalty kick: `aim` -1 left, 0 centre, 1 right; returns scored bool. */
  penaltyKick(teamKey, aim) {
    const dive = Math.random() < 0.62 ? (Math.random() < 0.5 ? -1 : 1) : 0;
    const scored = aim !== dive && Math.random() > 0.08;
    if (scored) this.pens[teamKey] += 1;
    this.penState.kicks[teamKey] += 1;
    const gx = teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
    this.burst(gx, PITCH.y + PITCH.h / 2, scored ? '#ffd166' : '#9fc3d8', scored ? 30 : 8, 240);
    if (scored) this.sound.cheer(false);
    else this.sound.kick(0.4);
    return scored;
  }

  updatePenalties(dt) {
    this.phaseT += dt;
    const st = this.penState;
    if (!st || st.done) return;
    // Player's kick: aim with left/right, SPACE to shoot. Away kicks are automatic.
    if (st.turn === 'home') {
      const ax = this.input.axis();
      if (ax.x < -0.3) st.aim = -1;
      else if (ax.x > 0.3) st.aim = 1;
      else if (this.input.pressed('arrowdown') || this.input.pressed('s')) st.aim = 0;
      if (this.input.shootPressed || this.input.confirmPressed) {
        this.penaltyKick('home', st.aim);
        st.turn = 'away';
        st.waitT = 0;
      }
    } else {
      st.waitT = (st.waitT || 0) + dt;
      if (st.waitT > 1.1) {
        this.penaltyKick('away', Math.random() < 0.5 ? -1 : 1);
        st.turn = 'home';
        st.round += 1;
      }
    }
    const h = this.penState.kicks.home;
    const a = this.penState.kicks.away;
    let winner = null;
    if (h <= MATCH.penaltyRounds && a <= MATCH.penaltyRounds) {
      // Inside the first five rounds a lead bigger than the kicks left ends it.
      if (this.pens.home > this.pens.away + (MATCH.penaltyRounds - a)) winner = 'home';
      if (this.pens.away > this.pens.home + (MATCH.penaltyRounds - h)) winner = 'away';
    }
    // Sudden death: only after both sides have taken the same number of kicks.
    if (!winner && h >= MATCH.penaltyRounds && a >= MATCH.penaltyRounds && h === a && this.pens.home !== this.pens.away) {
      winner = this.pens.home > this.pens.away ? 'home' : 'away';
    }
    if (winner) {
      st.done = true;
      this.phase = 'fulltime';
      this.phaseT = 0;
      this.result = winner === 'home'
        ? 'Foxes win the shootout — Coast Cup champions!'
        : 'Wolves win the shootout — heartbreak on the coast.';
      this.sound.whistle(3);
      if (winner === 'home') this.sound.cheer(true);
    }
  }

  step(dt) {
    this.time += dt;
    // Particles always drift, whatever the screen.
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i];
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
    }
    if (this.input.anyGesture) this.sound.unlock();
    if (this.input.pressed('m')) this.sound.setMuted(!this.sound.muted);
    if (this.input.pressed('p') && (this.phase === 'play' || this.phase === 'paused')) {
      this.phase = this.phase === 'play' ? 'paused' : 'play';
      this.sound.click();
    }
    if (this.input.pressed('r') && this.phase !== 'title') this.restart();
    if (this.phase === 'title') {
      if (this.input.confirmPressed || this.input.pressed('enter')) {
        this.phase = 'countdown';
        this.phaseT = 0;
        this.countdown = MATCH.countdownSeconds;
        this.sound.whistle(1);
        this.sound.click();
      }
      return;
    }
    if (this.phase === 'countdown') {
      this.phaseT += dt;
      const left = Math.ceil(MATCH.countdownSeconds - this.phaseT);
      if (left !== this.countdown) {
        this.countdown = left;
        if (left > 0) this.sound.click();
      }
      if (this.phaseT >= MATCH.countdownSeconds) {
        this.phase = 'play';
        this.phaseT = 0;
        this.sound.whistle(1);
      }
      return;
    }
    if (this.phase === 'play') {
      this.updatePlay(dt);
      return;
    }
    if (this.phase === 'goal') {
      this.phaseT += dt;
      this.excitement = Math.max(0.6, this.excitement - dt * 0.2);
      if (this.phaseT >= MATCH.goalCelebrateSeconds) {
        const conceding = this.goalScorer === 'home' ? 'away' : 'home';
        resetKickoff(this.players, this.ball, conceding);
        this.kickoffGrace = 1.2;
        this.setControlled(this.players.find((p) => p.team === 'home' && p.role === 'FW'));
        this.phase = 'play';
        this.phaseT = 0;
        this.excitement = 0;
      }
      return;
    }
    if (this.phase === 'penalties') {
      this.updatePenalties(dt);
      return;
    }
    if (this.phase === 'fulltime') {
      this.phaseT += dt;
      if (this.input.pressed('enter') || this.input.confirmPressed) this.restart();
    }
  }

  restart() {
    this.score = { home: 0, away: 0 };
    this.clock = 0;
    this.pens = null;
    this.penState = null;
    this.result = '';
    this.particles = [];
    this.excitement = 0;
    resetKickoff(this.players, this.ball, 'home'); // the Foxes kick off again
    this.kickoffGrace = 1.2;
    this.setControlled(this.players.find((p) => p.team === 'home' && p.role === 'FW'));
    this.phase = 'countdown';
    this.phaseT = 0;
    this.countdown = MATCH.countdownSeconds;
    this.sound.whistle(1);
  }

  draw() {
    const ctx = this.ctx;
    drawPitch(ctx, this.time);
    drawCrowd(ctx, this.crowd, this.excitement);
    if (this.phase !== 'title') {
      drawPlayers(ctx, this.players, this.controlled, this.time);
      drawBall(ctx, this.ball);
    }
    drawParticles(ctx, this.particles);
    const minutes = Math.min(MATCH.minutes, Math.floor(this.clock));
    const period = this.phase === 'penalties' ? 'PENALTIES' : minutes < 45 ? '1ST HALF' : '2ND HALF';
    drawScoreboard(ctx, this.score, minutes, period, this.pens);
    if (this.phase !== 'title') drawStamina(ctx, this.controlled || this.players[4], this.sound.muted);
    drawTicker(ctx, this.ticker);
    if (this.phase === 'title') drawTitle(ctx, this.time);
    else if (this.phase === 'countdown') drawCenterText(ctx, String(Math.max(1, this.countdown)), 'Get ready…', '#ffffff');
    else if (this.phase === 'paused') drawCenterText(ctx, 'PAUSED', 'Press P to resume', '#ffffff');
    else if (this.phase === 'goal') {
      const team = this.goalScorer === 'home' ? HOME : AWAY;
      drawCenterText(ctx, 'GOAL!', `${team.name} — ${this.score.home} : ${this.score.away}`, team.shirt);
    } else if (this.phase === 'penalties') {
      const st = this.penState;
      const line = st.turn === 'home'
        ? `Your kick — aim ${st.aim === -1 ? 'LEFT' : st.aim === 1 ? 'RIGHT' : 'CENTRE'} with ← →, then SPACE`
        : 'Tide Wolves to take theirs…';
      drawCenterText(ctx, 'PENALTIES', line, PALETTE.gold);
    } else if (this.phase === 'fulltime') {
      drawFullTime(ctx, this.score, this.pens, this.result);
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    this.acc += dt;
    while (this.acc >= MATCH.step) {
      this.step(MATCH.step);
      this.acc -= MATCH.step;
    }
    this.draw();
    this.input.endFrame();
    if (!this.shotName) window.__shotReady = true;
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => {
      this.last = t;
      this.frame(t);
    });
  }
}

const canvas = $('game');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const game = new Game(canvas, shot);
window.__game = game; // handle for playtesting and debugging from the console
if (shot) {
  // Screenshot mode: draw one settled frame and stop the loop.
  game.draw();
  window.__shotReady = true;
} else {
  game.start();
}
