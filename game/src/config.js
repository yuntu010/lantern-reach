// Lantern Reach — every tuning number, colour and name in one place.
// The star map is a fixed 3600 x 2600 world; the camera follows the ship and
// the renderer scales the 1280 x 720 view to the window, so no rule below
// depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3600, height: 2600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One in-game day passes every 8 seconds of flight; a scan adds 0.4 days. */
export const DAY_SECONDS = 8;
export const DAY_LIMIT = 60;
export const SCAN_DAY_COST = 0.4;

export const SHIP = {
  radius: 14,
  thrust: 240,
  turn: 3.4,
  brake: 120,
  maxSpeed: 320,
  drag: 0.12,
  fuelBurn: 2.2,
  scanRange: 150,
  scanTime: 1.6,
};

export const UPGRADES = {
  tank: { name: 'Long-Range Tank', cost: 12, blurb: 'Fuel tank 100 -> 140' },
  scanner: { name: 'Deep Scanner', cost: 15, blurb: 'Scan range +70, scan twice as fast' },
  engine: { name: 'Ion Engine', cost: 18, blurb: 'Thrust +35%, fuel burn -25%' },
};

export const PLANET_NAMES = [
  'Emberwash', 'Tallowmere', 'Vireo', 'Kestrel Deep', 'Morrow',
  'Pale Choir', 'Sable Fen', 'Ivo', 'Lantern Home',
];

export const DISCOVERY_KINDS = {
  relic: { label: 'Lantern Relic', data: 30, crystals: 8, colour: '#ffd76a' },
  mineral: { label: 'Crystal Seam', data: 12, crystals: 6, colour: '#7fe3c3' },
  anomaly: { label: 'Signal Anomaly', data: 22, crystals: 3, colour: '#c9a7ff' },
  derelict: { label: 'Derelict Hull', data: 18, crystals: 10, colour: '#ffb08a' },
};

export const PALETTE = {
  space: '#070a18',
  nebulaA: '#1b2a5e',
  nebulaB: '#3d1f4d',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#3d5a8a',
  text: '#eef3ff',
  muted: '#9fb0d0',
  gold: '#ffd76a',
  fuel: '#ffb347',
  data: '#7fe3c3',
  crystal: '#8ecbff',
  danger: '#ff6b6b',
  ship: '#ffe9a8',
  shipHull: '#dfe9ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'lantern-reach.best-relics';
