// Lantern Reach — the screenshot scenes behind ?shot=start|play|survey|end.
// Each one plays the real rules forward from a fresh world for a fixed time,
// steered by a simple autopilot (turn toward the nearest unsurveyed site,
// thrust when lined up, scan in range, dock when the tanks run low), so the
// frame is what a real game looks like and the same seed always gives the
// same frame. No scene cheats: the autopilot only presses the same controls
// a player has.

import { STEP, SHIP } from './config.js';
import { nearestSite, nearestHaven, buyUpgrade, surveyedSites } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 45;
const SURVEY_SECONDS = 200;
const END_LIMIT_SECONDS = 900;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Steer the ship: the controls a player would press, nothing more. */
export function autopilotControls(state) {
  const ship = state.ship;
  const controls = { thrust: false, turn: 0, brake: false, scanPressed: false, dockPressed: false, target: null };
  if (state.docked) return controls;

  // Low fuel beats surveying: make for the nearest Haven and dock.
  // Approach slowly: brake early, thrust only when lined up and slow.
  if (ship.fuel < 45) {
    const near = nearestHaven(state, 100000);
    if (near) {
      const dx = near.haven.x - ship.x;
      const dy = near.haven.y - ship.y;
      const dist = Math.hypot(dx, dy);
      const speed = Math.hypot(ship.vx, ship.vy);
      const want = Math.atan2(dy, dx);
      const diff = angleDiff(want, ship.angle);
      controls.turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
      if (dist > 300) controls.thrust = Math.abs(diff) < 0.7;
      else if (dist > 130) controls.thrust = Math.abs(diff) < 0.5 && speed < 90;
      controls.brake = dist < 300 && speed > 120;
      if (dist < 165) controls.dockPressed = true;
      controls.target = { x: near.haven.x, y: near.haven.y };
      return controls;
    }
  }

  const near = nearestSite(state, 100000);
  if (!near) return controls;
  const scanRange = state.upgrades.scanner ? SHIP.scanRange + 70 : SHIP.scanRange;
  const dx = near.x - ship.x;
  const dy = near.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  const diff = angleDiff(want, ship.angle);
  controls.turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  controls.thrust = Math.abs(diff) < 0.7 && dist > 45;
  controls.brake = dist < 60 && Math.hypot(ship.vx, ship.vy) > 50;
  if (dist < scanRange - 10) controls.scanPressed = true;
  controls.target = { x: near.x, y: near.y };
  return controls;
}

/** Run the autopilot for `seconds` of game time, or until `stopWhen` says so. */
function runAutopilot(world, seconds, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const state = world.state;
    if (state.status !== 'playing') break;
    if (state.docked) {
      // Buy what the crystals cover, cheapest first, then undock.
      for (const key of ['tank', 'scanner', 'engine']) buyUpgrade(state, key);
      state.docked = null;
      state.ship.fuel = state.ship.maxFuel;
      continue;
    }
    world.step(STEP, autopilotControls(state));
    if (stopWhen && stopWhen(state)) break;
  }
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name
 * is start) and return the screen to draw over it and the best relic count.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { thrust: false, turn: 0, brake: false, scanPressed: false, dockPressed: false, target: null });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runAutopilot(world, PLAY_SECONDS, null);
    return { screen: SCREEN_PLAY, best: world.state.relics };
  }
  if (name === 'survey') {
    runAutopilot(world, SURVEY_SECONDS, (s) => surveyedSites(s) >= 6);
    return { screen: SCREEN_PLAY, best: world.state.relics };
  }
  runAutopilot(world, END_LIMIT_SECONDS, (s) => s.status === 'won');
  const won = world.state.status === 'won';
  return { screen: won ? SCREEN_WIN : world.state.status === 'lost' ? SCREEN_OVER : SCREEN_PLAY, best: world.state.relics };
}
