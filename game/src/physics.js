// Lantern Reach — pure ship physics: thrust, turning, drag, drift and the
// soft bounce off a planet. Nothing here knows about planets, scans or the
// HUD; the world calls these with numbers and gets numbers back.

import { WORLD, SHIP } from './config.js';

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Advance the ship one step. `thrusting` is already gated on fuel by the
 * caller. Returns nothing; the ship object is moved in place.
 */
export function integrateShip(ship, dt, thrusting, turn, brake, engineMul) {
  if (turn !== 0) ship.angle += turn * SHIP.turn * dt;
  if (thrusting) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * engineMul * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * engineMul * dt;
  }
  if (brake) {
    const f = Math.min(1, (SHIP.brake * dt) / 60);
    ship.vx -= ship.vx * f;
    ship.vy -= ship.vy * f;
  }
  ship.vx *= 1 - SHIP.drag * dt;
  ship.vy *= 1 - SHIP.drag * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x + ship.vx * dt));
  ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y + ship.vy * dt));
}

/** Push the ship out of a planet it overlaps and reflect its radial speed. */
export function pushOutOfPlanet(ship, planet) {
  const dx = ship.x - planet.x;
  const dy = ship.y - planet.y;
  const d = Math.hypot(dx, dy);
  const min = planet.radius + SHIP.radius;
  if (d >= min || d <= 0.01) return false;
  ship.x = planet.x + (dx / d) * min;
  ship.y = planet.y + (dy / d) * min;
  const radial = (ship.vx * dx + ship.vy * dy) / d;
  if (radial < 0) {
    ship.vx -= 1.6 * radial * (dx / d);
    ship.vy -= 1.6 * radial * (dy / d);
  }
  return true;
}

/** How much fuel one step of thrust burns, before the engine upgrade. */
export function thrustFuelCost(dt, burnMul) {
  return SHIP.fuelBurn * burnMul * dt;
}
