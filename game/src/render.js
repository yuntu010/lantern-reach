// Lantern Reach — the renderer: parallax starfield, nebulae, planets with
// atmospheres and rings, havens, the ship with thrust flame, scan pulses and
// the title / pause / end screens. It paints state; it never changes it.

import { VIEW, WORLD, SHIP, PALETTE, FONT } from './config.js';
import { sitePosition } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SHOP = 'shop';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const rng = mulberry(20261207);
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: 0.6 + rng() * 1.7, depth: 0.25 + rng() * 0.75,
      twinkle: rng() * Math.PI * 2, warm: rng() > 0.75,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: 380 + rng() * 420,
      colour: rng() > 0.5 ? PALETTE.nebulaA : PALETTE.nebulaB,
    });
  }
  const camera = { x: 0, y: 0 };
  let titlePan = 0;

  function centreCamera(state) {
    const ship = state.ship;
    camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
    camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
  }

  function drawBackground(time) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const n of nebulae) {
      const nx = n.x - camera.x * 0.5;
      const ny = n.y - camera.y * 0.5;
      const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      g.addColorStop(0, n.colour);
      g.addColorStop(1, 'rgba(7,10,24,0)');
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = g;
      ctx.fillRect(nx - n.r, ny - n.r, n.r * 2, n.r * 2);
    }
    ctx.globalAlpha = 1;
    for (const s of stars) {
      const sx = (((s.x - camera.x * s.depth) % WORLD.width) + WORLD.width) % WORLD.width;
      const sy = (((s.y - camera.y * s.depth) % WORLD.height) + WORLD.height) % WORLD.height;
      if (sx > VIEW.width || sy > VIEW.height) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.warm ? '#ffe9c4' : '#dfe9ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(planet, time) {
    const x = planet.x - camera.x;
    const y = planet.y - camera.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(x, y, planet.radius * 0.7, x, y, planet.radius * 1.45);
    glow.addColorStop(0, planet.colour + '55');
    glow.addColorStop(1, 'rgba(7,10,24,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();
    // Body with a shaded limb.
    const body = ctx.createRadialGradient(
      x - planet.radius * 0.35, y - planet.radius * 0.35, planet.radius * 0.1,
      x, y, planet.radius,
    );
    body.addColorStop(0, planet.colour);
    body.addColorStop(1, planet.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    // Bands.
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 5;
    for (let b = -1; b <= 1; b += 1) {
      ctx.beginPath();
      ctx.arc(x, y + b * planet.radius * 0.35, planet.radius * 0.82, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    if (planet.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(planet.ringTilt);
      ctx.strokeStyle = 'rgba(238,243,255,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.radius * 1.6, planet.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Name and charted mark.
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(planet.name.toUpperCase(), x, y - planet.radius - 14);
    if (planet.charted) {
      ctx.fillStyle = PALETTE.data;
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText('CHARTED ✓', x, y - planet.radius - 32);
    }
    // Survey sites: gold diamonds for relics, cyan for the rest.
    for (const site of planet.sites) {
      const p = sitePosition(planet, site);
      const sx = p.x - camera.x;
      const sy = p.y - camera.y;
      if (site.surveyed) {
        ctx.fillStyle = 'rgba(127,227,195,0.55)';
        ctx.font = `700 13px ${FONT}`;
        ctx.fillText('✓', sx, sy + 5);
        continue;
      }
      const pulse = 1 + 0.25 * Math.sin(time * 3 + site.angle * 4);
      const colour = site.kind === 'relic' ? PALETTE.gold : PALETTE.data;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = colour;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(-6 * pulse, -6 * pulse, 12 * pulse, 12 * pulse);
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 15 + 4 * Math.sin(time * 3), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawHaven(haven, time) {
    const x = haven.x - camera.x;
    const y = haven.y - camera.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(142,203,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 170, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.4);
    ctx.strokeStyle = PALETTE.crystal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x - x, y - y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#cfe4ff';
    ctx.beginPath();
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x + 18, y - 6);
    ctx.lineTo(x + 18, y + 10);
    ctx.lineTo(x, y + 20);
    ctx.lineTo(x - 18, y + 10);
    ctx.lineTo(x - 18, y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.crystal;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${haven.name.toUpperCase()} — HAVEN`, x, y + 52);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('Dock: press F — refuel + upgrades', x, y + 70);
  }

  function drawShip(state, time, thrusting) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    // Target line and marker.
    if (state.target) {
      ctx.strokeStyle = 'rgba(255,215,106,0.55)';
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(state.target.x - camera.x, state.target.y - camera.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const tx = state.target.x - camera.x;
      const ty = state.target.y - camera.y;
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tx - 18, ty); ctx.lineTo(tx - 6, ty);
      ctx.moveTo(tx + 6, ty); ctx.lineTo(tx + 18, ty);
      ctx.moveTo(tx, ty - 18); ctx.lineTo(tx, ty - 6);
      ctx.moveTo(tx, ty + 6); ctx.lineTo(tx, ty + 18);
      ctx.stroke();
    }
    // Thrust particles.
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Scan pulse: a ring racing from the ship to the site.
    if (state.scan) {
      const p = sitePosition(state.scan.planet, state.scan.site);
      const sx = p.x - camera.x;
      const sy = p.y - camera.y;
      const frac = state.scan.progress;
      const rx = x + (sx - x) * frac;
      const ry = y + (sy - y) * frac;
      ctx.strokeStyle = 'rgba(127,227,195,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 8 + frac * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(sx, sy);
      ctx.strokeStyle = 'rgba(127,227,195,0.35)';
      ctx.stroke();
      ctx.strokeStyle = PALETTE.data;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy, 22, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${Math.round(frac * 100)}%`, sx, sy - 34);
    }
    // The ship: a lantern-nosed survey hull you can spot in a thumbnail.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (thrusting) {
      const flame = 16 + Math.random() * 14;
      const g = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
      g.addColorStop(0, '#ffd76a');
      g.addColorStop(1, 'rgba(255,107,107,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-13, -6);
      ctx.lineTo(-14 - flame, 0);
      ctx.lineTo(-13, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.shipHull;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(8, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8fa8d8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent || PALETTE.gold;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText(title, VIEW.width / 2, 218);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 272 + i * 30);
    });
  }

  return {
    ctx,
    camera,
    screenToWorld(sx, sy) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = VIEW.width / rect.width;
      const scaleY = VIEW.height / rect.height;
      return {
        x: sx * scaleX + camera.x,
        y: sy * scaleY + camera.y,
      };
    },
    draw(state, screen, extras) {
      const time = (extras && extras.time) || 0;
      const thrusting = Boolean(extras && extras.thrusting);
      if (screen === SCREEN_TITLE) {
        titlePan += 0.0006;
        const home = state.planets[8];
        camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, home.x - VIEW.width / 2 + Math.sin(titlePan * 40) * 60));
        camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, home.y - VIEW.height / 2));
      } else {
        centreCamera(state);
      }
      drawBackground(time);
      for (const planet of state.planets) drawPlanet(planet, time);
      for (const haven of state.havens) drawHaven(haven, time);
      drawShip(state, time, thrusting && screen === SCREEN_PLAY);

      if (screen === SCREEN_TITLE) {
        overlayPanel('LANTERN REACH', [
          'Nine worlds. Nine Lantern Relics. Sixty days.',
          'Pilot the survey ship Lantern Reach, scan every world,',
          'and bring the Atlas home before the light runs out.',
          '',
          'W / ↑ thrust    A D / ← → steer    S / ↓ brake',
          'Click a site to mark it    E scan    F dock at a Haven',
          'P pause    M mute    Enter launch',
          '',
          'Press Enter or click to launch',
        ]);
        if (extras && extras.best > 0) {
          ctx.fillStyle = PALETTE.muted;
          ctx.font = `15px ${FONT}`;
          ctx.fillText(`Best so far: ${extras.best}/9 relics`, VIEW.width / 2, 560);
        }
      } else if (screen === SCREEN_PAUSED) {
        overlayPanel('PAUSED', ['The ship holds station. The stars wait.', '', 'Press P or Enter to keep flying'], PALETTE.crystal);
      } else if (screen === SCREEN_OVER) {
        overlayPanel('THE LIGHT WENT OUT', [
          state.loseReason || 'The Atlas was never finished.',
          `Relics found: ${state.relics}/9    Sites surveyed: ${state.planets.reduce((n, p) => n + p.sites.filter((s) => s.surveyed).length, 0)}`,
          `Survey data banked: ${state.ship.data}`,
          '',
          'Press Enter to fly again',
        ], PALETTE.danger);
      } else if (screen === SCREEN_WIN) {
        overlayPanel('ATLAS COMPLETE', [
          `All nine Lantern Relics found on Day ${state.day}.`,
          `Survey data: ${state.ship.data}    Crystals: ${state.ship.crystals}`,
          'Lantern Reach comes home with the whole sky charted.',
          '',
          'Press Enter to fly a new map',
        ]);
      }
    },
  };
}
