// Lantern Reach — the HUD: the resource bar, mission list, discovery log,
// minimap, toasts and the Haven shop. It reads state and paints panels on
// top of the world; it never moves the ship or changes a number.

import { VIEW, WORLD, DAY_LIMIT, UPGRADES, PALETTE, FONT } from './config.js';
import { totalSites, surveyedSites, chartedPlanets, nearestSite, nearestHaven } from './world.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function bar(ctx, x, y, w, h, frac, colour, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

export function drawHud(ctx, state, screen, extras) {
  const ship = state.ship;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // ---- Top resource bar: fuel, data, crystals, day, relics. Always on. ----
  panel(ctx, 0, 0, VIEW.width, 46);
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('LANTERN REACH', 14, 29);
  bar(ctx, 168, 16, 150, 14, ship.fuel / ship.maxFuel, ship.fuel <= 20 ? PALETTE.danger : PALETTE.fuel);
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`FUEL ${Math.ceil(ship.fuel)}/${ship.maxFuel}`, 326, 29);
  ctx.fillStyle = PALETTE.data;
  ctx.fillText(`◆ DATA ${ship.data}`, 470, 29);
  ctx.fillStyle = PALETTE.crystal;
  ctx.fillText(`⬢ CRYSTALS ${ship.crystals}`, 590, 29);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`☀ RELICS ${state.relics}/9`, 760, 29);
  ctx.fillStyle = state.day > DAY_LIMIT - 10 ? PALETTE.danger : PALETTE.text;
  ctx.fillText(`DAY ${state.day}/${DAY_LIMIT}`, 900, 29);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(extras && extras.muted ? 'MUTED (M)' : 'M mute · P pause', 1030, 29);

  // ---- Missions, top left under the bar. ----
  panel(ctx, 12, 56, 250, 92);
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('MISSIONS', 24, 76);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`Find all Lantern Relics  ${state.relics}/9`, 24, 98);
  ctx.fillText(`Chart every planet  ${chartedPlanets(state)}/9`, 24, 120);
  ctx.fillText(`Survey sites  ${surveyedSites(state)}/${totalSites(state)}`, 24, 140);

  // ---- Discovery log, right side: the newest finds on top. ----
  const logX = VIEW.width - 312;
  panel(ctx, logX, 56, 300, 250);
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('DISCOVERY LOG', logX + 12, 76);
  ctx.font = `13px ${FONT}`;
  const entries = state.log.slice(0, 5);
  if (entries.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Nothing found yet — fly to a glowing site.', logX + 12, 100);
  }
  entries.forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? PALETTE.text : PALETTE.muted;
    const wrapped = wrapText(ctx, `D${entry.day}  ${entry.text}`, 276);
    let y = 102 + i * 38;
    ctx.fillText(wrapped[0], logX + 12, y);
    if (wrapped[1]) ctx.fillText(wrapped[1], logX + 12, y + 13);
  });

  // ---- Minimap, bottom left. ----
  const mapX = 12;
  const mapY = VIEW.height - 132;
  const mapW = 210;
  const mapH = 150;
  panel(ctx, mapX, mapY, mapW, mapH);
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;
  for (const planet of state.planets) {
    ctx.fillStyle = planet.charted ? PALETTE.data : planet.colour;
    ctx.beginPath();
    ctx.arc(mapX + planet.x * sx, mapY + planet.y * sy, planet.charted ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const haven of state.havens) {
    ctx.fillStyle = PALETTE.crystal;
    ctx.fillRect(mapX + haven.x * sx - 3, mapY + haven.y * sy - 3, 6, 6);
  }
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(mapX + ship.x * sx - 4, mapY + ship.y * sy - 4, 8, 8);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText('MAP — gold = you, squares = Havens', mapX + 4, mapY + mapH - 8);

  // ---- Context hint: what the nearest site or Haven offers right now. ----
  if (screen === 'play') {
    const near = nearestSite(state, 170);
    const haven = nearestHaven(state, 180);
    let hint = '';
    if (state.scan) hint = `Scanning… ${Math.round(state.scan.progress * 100)}% — hold position`;
    else if (near) hint = `Site in range: ${near.site.kind === 'relic' ? 'LANTERN RELIC' : near.site.kind} — press E to scan`;
    else if (haven) hint = `${haven.haven.name}: press F to dock, refuel and upgrade`;
    else if (state.target) hint = 'Flying to marked target — click a glowing site to survey it';
    if (hint) {
      ctx.font = `700 15px ${FONT}`;
      const w = ctx.measureText(hint).width + 24;
      panel(ctx, (VIEW.width - w) / 2, VIEW.height - 44, w, 30);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(hint, VIEW.width / 2, VIEW.height - 23);
      ctx.textAlign = 'left';
    }
  }

  // ---- Toasts, centre top under the bar. ----
  state.toasts.forEach((toast, i) => {
    ctx.globalAlpha = Math.min(1, toast.ttl);
    ctx.font = `700 16px ${FONT}`;
    const w = ctx.measureText(toast.text).width + 28;
    panel(ctx, (VIEW.width - w) / 2, 56 + i * 36, w, 28);
    ctx.fillStyle = toast.colour;
    ctx.textAlign = 'center';
    ctx.fillText(toast.text, VIEW.width / 2, 56 + i * 36 + 20);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  });
}

/** The Haven shop: three upgrades, bought with crystals, clicked by mouse. */
export function drawShop(ctx, state) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const boxW = 560;
  const boxH = 380;
  const boxX = (VIEW.width - boxW) / 2;
  const boxY = (VIEW.height - boxH) / 2;
  panel(ctx, boxX, boxY, boxW, boxH);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText(`${state.docked ? state.docked.name.toUpperCase() : 'HAVEN'} — SUPPLY DOCK`, VIEW.width / 2, boxY + 44);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Tanks refilled. Spend crystals on ship upgrades, then fly on.', VIEW.width / 2, boxY + 74);
  ctx.fillStyle = PALETTE.crystal;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(`Your crystals: ${state.ship.crystals}`, VIEW.width / 2, boxY + 100);
  const keys = ['tank', 'scanner', 'engine'];
  keys.forEach((key, i) => {
    const up = UPGRADES[key];
    const owned = state.upgrades[key];
    const afford = state.ship.crystals >= up.cost;
    const y = boxY + 126 + i * 62;
    ctx.fillStyle = owned ? 'rgba(127,227,195,0.16)' : afford ? 'rgba(142,203,255,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(boxX + 24, y, boxW - 48, 50);
    ctx.strokeStyle = owned ? PALETTE.data : PALETTE.panelEdge;
    ctx.strokeRect(boxX + 24.5, y + 0.5, boxW - 49, 49);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(up.name, boxX + 40, y + 21);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(up.blurb, boxX + 40, y + 41);
    ctx.textAlign = 'right';
    ctx.fillStyle = owned ? PALETTE.data : afford ? PALETTE.gold : PALETTE.muted;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(owned ? 'INSTALLED ✓' : `${up.cost} crystals`, boxX + boxW - 40, y + 31);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = PALETTE.text;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Click an upgrade to buy it · Press F or Enter to undock and fly on', VIEW.width / 2, boxY + boxH - 22);
  ctx.textAlign = 'left';
}

/** Which shop row, if any, a click at screen point (x, y) hits. */
export function shopRowAt(x, y) {
  const boxW = 560;
  const boxH = 380;
  const boxX = (VIEW.width - boxW) / 2;
  const boxY = (VIEW.height - boxH) / 2;
  const keys = ['tank', 'scanner', 'engine'];
  for (let i = 0; i < keys.length; i += 1) {
    const rowY = boxY + 126 + i * 62;
    if (x >= boxX + 24 && x <= boxX + boxW - 24 && y >= rowY && y <= rowY + 50) return keys[i];
  }
  return null;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    const test = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && lines[lines.length - 1]) lines.push(word);
    else lines[lines.length - 1] = test;
  }
  return lines.slice(0, 2);
}
