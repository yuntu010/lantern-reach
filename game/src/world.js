// Lantern Reach — the world: the star map, the ship, planets, survey sites,
// haven stations, the discovery log and the win / lose rules. Everything the
// renderer paints and the HUD reads comes from this state, and nothing here
// touches the canvas, the keyboard or the speaker.

import {
  WORLD, DAY_SECONDS, DAY_LIMIT, SCAN_DAY_COST, SHIP, UPGRADES,
  PLANET_NAMES, DISCOVERY_KINDS,
} from './config.js';
import { integrateShip, pushOutOfPlanet, thrustFuelCost } from './physics.js';

export const EVENT_NONE = 0;
export const EVENT_SCAN = 1;
export const EVENT_DISCOVERY = 2;
export const EVENT_DOCK = 4;
export const EVENT_WON = 8;
export const EVENT_LOST = 16;
export const EVENT_LOW_FUEL = 32;

/** Small deterministic generator so one seed always builds the same map. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RELIC_LINES = [
  'the old beacon still hums its welcome',
  'a lantern of cold light, waiting for a crew',
  'carved star-charts point home, to a world long gone',
  'its keeper left a single word: keep going',
];

const SITE_LINES = {
  mineral: ['a seam of bright crystal under thin dust', 'crystal veins glow through the dark rock'],
  anomaly: ['a signal that answers back, a half-second late', 'the compass spins here and will not settle'],
  derelict: ['a hull with its lamps still on and no crew aboard', 'cargo pods, sealed and labelled in a dead tongue'],
};

function pickLine(rng, lines) {
  return lines[Math.floor(rng() * lines.length)];
}

/** Build the nine planets on a loose 3 x 3 grid with seeded jitter. */
function buildPlanets(rng) {
  const colours = [
    ['#c96a3b', '#8a3d1e'], ['#4f8f6b', '#274d38'], ['#7a6fd0', '#453a8a'],
    ['#c9a44a', '#7a5c1e'], ['#5aa7c9', '#2a5a78'], ['#b06a9e', '#6b335e'],
    ['#8a94a8', '#4a5266'], ['#d08a4a', '#8a4d1e'], ['#6fc9a8', '#2f7a5c'],
  ];
  const cells = [
    [500, 2050], [1750, 2150], [3050, 2050],
    [600, 1250], [1800, 1300], [3050, 1250],
    [550, 450], [1750, 500], [3050, 450],
  ];
  return cells.map(([cx, cy], i) => {
    const radius = 58 + Math.floor(rng() * 38);
    const x = cx + Math.floor((rng() - 0.5) * 220);
    const y = cy + Math.floor((rng() - 0.5) * 180);
    const siteCount = i === 8 ? 2 : 2 + Math.floor(rng() * 3);
    const sites = [];
    for (let s = 0; s < siteCount; s += 1) {
      const angle = (s / siteCount) * Math.PI * 2 + rng() * 0.9;
      const kind = s === 0 ? 'relic' : pickKind(rng);
      sites.push({
        id: `p${i}s${s}`,
        planet: i,
        kind,
        angle,
        dist: radius + 48,
        surveyed: false,
        line: kind === 'relic' ? pickLine(rng, RELIC_LINES) : pickLine(rng, SITE_LINES[kind]),
      });
    }
    return {
      id: i, name: PLANET_NAMES[i], x, y, radius,
      colour: colours[i][0], dark: colours[i][1],
      ring: rng() > 0.55, ringTilt: (rng() - 0.5) * 0.6,
      sites, charted: false,
    };
  });
}

function pickKind(rng) {
  const roll = rng();
  if (roll < 0.4) return 'mineral';
  if (roll < 0.7) return 'anomaly';
  return 'derelict';
}

function buildHavens() {
  return [
    { id: 0, name: 'Haven Kite', x: 1150, y: 1650 },
    { id: 1, name: 'Haven Brine', x: 2450, y: 900 },
    { id: 2, name: 'Haven Ember', x: 2950, y: 1650 },
  ];
}

export function sitePosition(planet, site) {
  return {
    x: planet.x + Math.cos(site.angle) * site.dist,
    y: planet.y + Math.sin(site.angle) * site.dist,
  };
}

export function nearestSite(state, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const planet of state.planets) {
    for (const site of planet.sites) {
      if (site.surveyed) continue;
      const p = sitePosition(planet, site);
      const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y);
      if (d < bestD) { bestD = d; best = { planet, site, x: p.x, y: p.y, dist: d }; }
    }
  }
  return best;
}

export function nearestHaven(state, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const haven of state.havens) {
    const d = Math.hypot(state.ship.x - haven.x, state.ship.y - haven.y);
    if (d < bestD) { bestD = d; best = { haven, dist: d }; }
  }
  return best;
}

export function totalSites(state) {
  return state.planets.reduce((n, p) => n + p.sites.length, 0);
}

export function surveyedSites(state) {
  return state.planets.reduce((n, p) => n + p.sites.filter((s) => s.surveyed).length, 0);
}

export function chartedPlanets(state) {
  return state.planets.filter((p) => p.charted).length;
}

/** Buy a Haven upgrade with crystals; returns true when it was installed. */
export function buyUpgrade(state, key) {
  const up = UPGRADES[key];
  if (!up || state.upgrades[key] || state.ship.crystals < up.cost) return false;
  state.ship.crystals -= up.cost;
  state.upgrades[key] = true;
  if (key === 'tank') {
    state.ship.maxFuel += 40;
    state.ship.fuel = state.ship.maxFuel;
  }
  addLog(state, `${up.name} installed at a Haven. ${up.blurb}.`);
  return true;
}

/** A fresh world for `seed`. The ship starts parked beside Lantern Home. */
export function createWorld(seed) {
  const world = { seed, state: null };
  world.reset = function resetWorld() {
    const rng = createRandom(seed);
    const planets = buildPlanets(rng);
    const home = planets[8];
    world.state = {
      seed,
      day: 1,
      dayClock: 0,
      status: 'playing',
      loseReason: '',
      ship: {
        x: home.x + home.radius + 130, y: home.y + 40,
        vx: 0, vy: 0, angle: -Math.PI / 2, fuel: 100, maxFuel: 100,
        data: 0, crystals: 0,
      },
      planets,
      havens: buildHavens(),
      particles: [],
      scan: null,
      target: null,
      log: [],
      toasts: [],
      upgrades: { tank: false, scanner: false, engine: false },
      relics: 0,
      docked: null,
      lowFuelWarned: false,
      elapsed: 0,
    };
    addLog(world.state, 'Day 1 — Lantern Reach leaves Lantern Home. Chart the nine worlds.');
    addLog(world.state, 'Tip: fly to a glowing site, press E to scan. Havens refuel you.');
    return world.state;
  };

  world.reset();

  world.step = function stepWorld(dt, controls) {
    const s = world.state;
    if (s.status !== 'playing' || s.docked) return EVENT_NONE;
    let events = EVENT_NONE;
    s.elapsed += dt;

    // The clock: days pass in flight, and a finished scan costs part of a day.
    s.dayClock += dt;
    if (s.dayClock >= DAY_SECONDS) {
      s.dayClock -= DAY_SECONDS;
      s.day += 1;
      if (s.day > DAY_LIMIT) {
        s.status = 'lost';
        s.loseReason = 'Day 60 ended with the Atlas unfinished.';
        return EVENT_LOST;
      }
    }

    const ship = s.ship;
    const engineMul = s.upgrades.engine ? 1.35 : 1;
    const burnMul = s.upgrades.engine ? 0.75 : 1;

    if (controls.target) s.target = controls.target;

    const thrusting = controls.thrust && ship.fuel > 0;
    if (thrusting) {
      ship.fuel = Math.max(0, ship.fuel - thrustFuelCost(dt, burnMul));
      spawnThrustParticles(s);
      if (ship.fuel <= 20 && !s.lowFuelWarned) {
        s.lowFuelWarned = true;
        events |= EVENT_LOW_FUEL;
        addToast(s, 'Fuel low — head for a Haven', '#ff6b6b');
      }
    }
    integrateShip(ship, dt, thrusting, controls.turn, controls.brake, engineMul);

    // Planets are solid: bounce softly off them instead of passing through.
    for (const planet of s.planets) pushOutOfPlanet(ship, planet);

    updateParticles(s, dt);
    updateToasts(s, dt);

    // Scanning: hold near a site and the scan runs; drift away and it breaks.
    const scanRange = s.upgrades.scanner ? SHIP.scanRange + 70 : SHIP.scanRange;
    const scanTime = s.upgrades.scanner ? SHIP.scanTime / 2 : SHIP.scanTime;
    if (controls.scanPressed && !s.scan) {
      const near = nearestSite(s, scanRange);
      if (near) s.scan = { planet: near.planet, site: near.site, progress: 0, time: scanTime };
      else addToast(s, 'No survey site in range', '#9fb0d0');
    }
    if (s.scan) {
      const p = sitePosition(s.scan.planet, s.scan.site);
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d > scanRange + 30 || s.scan.site.surveyed) {
        s.scan = null;
      } else {
        s.scan.progress += dt / s.scan.time;
        if (s.scan.progress >= 1) {
          events |= finishScan(s, s.scan.planet, s.scan.site);
          s.scan = null;
        }
      }
    }

    // Docking at a Haven refuels the ship and opens the upgrade shop.
    if (controls.dockPressed) {
      const near = nearestHaven(s, 170);
      if (near) {
        s.docked = near.haven;
        ship.fuel = ship.maxFuel;
        s.lowFuelWarned = false;
        events |= EVENT_DOCK;
        addLog(s, `Docked at ${near.haven.name} — tanks refilled.`);
      }
    }

    // Adrift with empty tanks is the end: no fuel, no speed, no rescue.
    if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 10) {
      s.status = 'lost';
      s.loseReason = 'Fuel ran out and Lantern Reach drifted dark.';
      return events | EVENT_LOST;
    }
    return events;
  };

  return world;
}

function finishScan(s, planet, site) {
  site.surveyed = true;
  planet.charted = true;
  const kind = DISCOVERY_KINDS[site.kind];
  s.ship.data += kind.data;
  s.ship.crystals += kind.crystals;
  s.dayClock += SCAN_DAY_COST * DAY_SECONDS;
  // Log lines are kept short on purpose: the log panel shows two lines each.
  let text = `${kind.label} on ${planet.name} — ${site.line}.`;
  if (site.kind === 'relic') {
    s.relics += 1;
    text = `LANTERN RELIC ${s.relics}/9 on ${planet.name} — ${site.line}.`;
    addToast(s, `Relic found! ${s.relics}/9`, '#ffd76a');
  } else {
    addToast(s, `${kind.label} — +${kind.data} data, +${kind.crystals} crystals`, kind.colour);
  }
  addLog(s, text);
  if (s.relics >= 9) {
    s.status = 'won';
    addLog(s, `Atlas complete on Day ${s.day}. All nine Lantern Relics are home.`);
    return EVENT_DISCOVERY | EVENT_WON;
  }
  return EVENT_DISCOVERY | EVENT_SCAN;
}

function addLog(s, text) {
  s.log.unshift({ day: s.day, text });
  if (s.log.length > 30) s.log.length = 30;
}

function addToast(s, text, colour) {
  s.toasts.push({ text, colour: colour || '#eef3ff', ttl: 3.2 });
  if (s.toasts.length > 4) s.toasts.shift();
}

function spawnThrustParticles(s) {
  const ship = s.ship;
  const back = ship.angle + Math.PI;
  for (let i = 0; i < 2; i += 1) {
    s.particles.push({
      x: ship.x + Math.cos(back) * 16 + (Math.random() - 0.5) * 6,
      y: ship.y + Math.sin(back) * 16 + (Math.random() - 0.5) * 6,
      vx: Math.cos(back) * 90 + (Math.random() - 0.5) * 40,
      vy: Math.sin(back) * 90 + (Math.random() - 0.5) * 40,
      life: 0.45, maxLife: 0.45,
      size: 2 + Math.random() * 2.5,
    });
  }
  if (s.particles.length > 240) s.particles.splice(0, s.particles.length - 240);
}

function updateParticles(s, dt) {
  for (let i = s.particles.length - 1; i >= 0; i -= 1) {
    const p = s.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) s.particles.splice(i, 1);
  }
}

function updateToasts(s, dt) {
  for (let i = s.toasts.length - 1; i >= 0; i -= 1) {
    s.toasts[i].ttl -= dt;
    if (s.toasts[i].ttl <= 0) s.toasts.splice(i, 1);
  }
}
