// Lantern Reach — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between title, play, shop, paused, won and lost.
//
// ?seed=N fixes the star map. ?shot=start|play|survey|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom, createWorld, EVENT_DISCOVERY, EVENT_DOCK, EVENT_WON, EVENT_LOST, EVENT_LOW_FUEL, buyUpgrade, nearestSite } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, ACTION_DOCK, ACTION_MUTE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { drawHud, drawShop, shopRowAt } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best count then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__debugState = () => ({
    screen: scene.screen, relics: world.state.relics, day: world.state.day,
    status: world.state.status, log: world.state.log.length,
    sites: world.state.planets.reduce((n, p) => n + p.sites.filter((s) => s.surveyed).length, 0),
    fuel: Math.round(world.state.ship.fuel),
  });
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { time: 12, best: scene.best });
    if (scene.screen === SCREEN_PLAY || scene.screen === SCREEN_WIN || scene.screen === SCREEN_OVER) {
      drawHud(renderer.ctx, world.state, scene.screen, { muted: false });
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;
  let thrustingNow = false;
  window.__debugState = () => {
    const near = nearestSite(world.state, 100000);
    return {
      screen, relics: world.state.relics, day: world.state.day,
      status: world.state.status, log: world.state.log.length,
      sites: world.state.planets.reduce((n, p) => n + p.sites.filter((s) => s.surveyed).length, 0),
      fuel: Math.round(world.state.ship.fuel), x: Math.round(world.state.ship.x), y: Math.round(world.state.ship.y),
      angle: world.state.ship.angle, speed: Math.round(Math.hypot(world.state.ship.vx, world.state.ship.vy)),
      camX: Math.round(renderer.camera.x), camY: Math.round(renderer.camera.y),
      nearSite: near ? { x: Math.round(near.x), y: Math.round(near.y), dist: Math.round(near.dist), kind: near.site.kind } : null,
      havens: world.state.havens.map((h) => ({ x: h.x, y: h.y, name: h.name })),
      docked: world.state.docked ? world.state.docked.name : null,
      crystals: world.state.ship.crystals,
      upgrades: world.state.upgrades,
    };
  };
  // One-shot actions read once per frame, then handed to the first step.
  let pendingScan = false;
  let pendingDock = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    pendingScan = false;
    pendingDock = false;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Find the nine Lantern Relics before Day 60.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.relics > best) {
      best = world.state.relics;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.lose();
    announce(won ? 'Atlas complete.' : `Game over. ${world.state.loseReason}`);
  }

  function undock() {
    world.state.docked = null;
    screen = SCREEN_PLAY;
    announce('Undocked. Fly on.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (screen === SCREEN_SHOP) {
      if (actions & (ACTION_DOCK | ACTION_CONFIRM)) undock();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // Scan and dock are one-shot presses for the next world step.
    pendingScan = Boolean(actions & ACTION_SCAN);
    pendingDock = Boolean(actions & ACTION_DOCK);
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      startGame();
      return;
    }
    if (screen === SCREEN_SHOP) {
      const row = shopRowAt(click.x, click.y);
      if (row) {
        if (buyUpgrade(world.state, row)) audio.buy();
        else audio.denied();
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const worldPoint = renderer.screenToWorld(click.x, click.y);
    world.state.target = worldPoint;
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    thrustingNow = input.thrust();
    const events = world.step(STEP, {
      thrust: thrustingNow,
      turn: input.turn(),
      brake: input.brake(),
      scanPressed: pendingScan,
      dockPressed: pendingDock,
      target: null,
    });
    pendingScan = false;
    pendingDock = false;
    if (events & EVENT_DISCOVERY) audio.discovery();
    if (events & EVENT_DOCK) {
      audio.dock();
      screen = SCREEN_SHOP;
      announce('Docked. Buy upgrades, then undock.');
    }
    if (events & EVENT_WON) endGame(true);
    else if (events & EVENT_LOST) endGame(false);
    else if (events & EVENT_LOW_FUEL) audio.denied();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    time = now / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      thrustingNow = false;
    }
    renderer.draw(world.state, screen, { time, thrusting: thrustingNow, best });
    if (screen === SCREEN_PLAY || screen === SCREEN_WIN || screen === SCREEN_OVER || screen === SCREEN_PAUSED) {
      drawHud(renderer.ctx, world.state, screen, { muted: audio.isMuted() });
    }
    if (screen === SCREEN_SHOP) drawShop(renderer.ctx, world.state);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Reach. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
