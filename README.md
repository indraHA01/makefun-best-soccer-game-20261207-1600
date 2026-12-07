[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/indraHA01/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/indraHA01/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Ember Coast Cup — 5v5 Soccer Under the Lights

**Ember Coast Cup** is an original soccer game built for the [make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600) **best-soccer-game-20261207-1600** bounty ("Make the best soccer game"). It plays offline in desktop Chrome from static files — no build step, no network request, no library. Every pixel is drawn in code and every sound is synthesized with WebAudio.

## The idea

Night football on a harbour-side pitch: the **Ember Foxes** (amber) against the **Tide Wolves** (cyan), 5 v 5 under floodlights, with a crowd ringing the ground and a commentary ticker calling the game. A full 90-minute match — one real second is one match minute — and if it ends level, a penalty shootout decides the cup.

- **A match that reads at a glance.** Scoreboard and clock top-centre, stamina bar bottom-left, live commentary ticker along the bottom, and a crowd that bounces when a goal goes in.
- **Passing is the skill.** X (or a mouse click) passes to the teammate best aligned with your run; Z slips a through ball behind the defence; Space shoots, aimed with your movement. Sprint on Shift, but it drains stamina — a tired winger gets caught.
- **A team that plays with you.** Control switches to the Fox nearest the ball, teammates hold their shape and make support runs, the keeper tracks the ball and rushes a close one, and the Wolves press, dribble and shoot back.
- **Feel and polish.** Shots rise and curl, tackles crunch the ball loose, goals freeze the game for a slow celebration with confetti and a horn, and the crowd noise swells under everything.
- **A match that can end.** Full-time screen with the result — or penalties: aim left, centre or right with the arrow keys, shoot with Space, and hold your nerve while the Wolves take theirs.

## Controls

WASD / arrow keys — move · **Shift** — sprint (drains stamina) · **X** or click — pass · **Z** — through ball · **Space** — shoot · **P** — pause · **R** — restart · **M** — mute · **Enter** — kick off / rematch.

## How it is built

Plain ES modules under `game/src/`, one file per job: `config.js` (pitch, teams, rules), `physics.js` (ball, passing, shooting, goals), `ai.js` (teammates, opponents, keeper, autopilot), `render.js` (pitch, crowd, players, screens), `audio.js` (synthesized whistle, kicks, crowd, horn), `input.js` (keyboard + mouse), `shots.js` (the screenshot scenes, which play the real rules forward), and `main.js` (the match state machine, penalties and loop). `main.ts` hands the game in with the kit's vendored `buildDossier`.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are real renders of the game's own code (`?shot=start|action|goal|fulltime`), taken in headless Chrome.
