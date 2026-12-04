// main.js — Veyl Reach: the game loop, the camera, the scan, the HUD and
// the start / end screens. It ties world, ship, render, audio and log
// together into one playable expedition.

import { buildWorld } from './world.js';
import { makeShip, stepShip, distanceTo, SHIP } from './ship.js';
import { renderScene } from './render.js';
import {
  ensureAudio,
  playScanPing,
  playDiscoveryChime,
  playBump,
  playRefuel,
  playClick,
  setThrustSound,
  toggleMute,
} from './audio.js';
import {
  makeLedger,
  missionClock,
  addLogEntry,
  chartPlanet,
  burnFuel,
  damageHull,
  refuelTick,
  expeditionSummary,
} from './log.js';
import { makeInput, bindKeyboard, drainQueue } from './input.js';

const SCAN_RANGE = 190;
const SCAN_TIME = 1.6;
const DOCK_RANGE = 120;

/** The whole game state, built once at load. */
const world = buildWorld();
const ship = makeShip();
const ledger = makeLedger();
const input = makeInput();
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const game = {
  phase: 'briefing', // briefing | flying | won | stranded
  target: null,
  scanning: null, // the planet being scanned, or null
  scanProgress: 0,
  docked: false,
  muted: false,
  cam: { x: ship.x, y: ship.y, zoom: 1, w: 0, h: 0 },
  time: 0,
  lastFrame: 0,
  lastGrazeLog: -10,
  toast: '',
  toastUntil: 0,
};

// A debug handle for play-testing: the driver reads ship and world state
// through it and steers with real key events. It changes nothing in play.
window.__veyl = { game, world, ship, ledger };

/** Size the canvas to its container and keep the camera centred on the ship. */
function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  game.cam.w = rect.width;
  game.cam.h = rect.height;
  game.cam.zoom = Math.max(0.62, Math.min(1, rect.width / 1500));
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

/** Show a short message over the canvas. */
function showToast(text, seconds = 2.5) {
  game.toast = text;
  game.toastUntil = game.time + seconds;
  const toastEl = document.getElementById('toast');
  toastEl.textContent = text;
  toastEl.classList.add('visible');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toastEl.classList.remove('visible'), seconds * 1000);
}

/** The nearest uncharted world, for the T key and the auto-target button. */
function nearestUncharted() {
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.planets) {
    if (planet.charted) continue;
    const d = distanceTo(ship, planet.x, planet.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

/** Pick a target by clicking on the map: a planet, the station or the star. */
function pickTargetAt(sx, sy) {
  const wx = (sx - game.cam.w / 2) / game.cam.zoom + game.cam.x;
  const wy = (sy - game.cam.h / 2) / game.cam.zoom + game.cam.y;
  const candidates = [
    ...world.planets,
    world.station,
    { ...world.star, name: world.star.name, kind: 'Star' },
  ];
  let best = null;
  let bestDist = Infinity;
  for (const body of candidates) {
    const d = Math.hypot(wx - body.x, wy - body.y) - body.radius;
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  if (best && bestDist < 90) {
    game.target = best;
    playClick();
    showToast(`Target: ${best.name}`);
    updateTargetLabel();
  }
}

/** Start a scan when a world is in range; a scan takes SCAN_TIME seconds. */
function tryScan() {
  if (game.phase !== 'flying' || game.scanning) return;
  for (const planet of world.planets) {
    const d = distanceTo(ship, planet.x, planet.y) - planet.radius;
    if (d <= SCAN_RANGE) {
      if (planet.charted) {
        showToast(`${planet.name} is already charted.`);
        return;
      }
      game.scanning = planet;
      game.scanProgress = 0;
      playScanPing();
      showToast(`Scanning ${planet.name}… hold steady`);
      return;
    }
  }
  showToast('No world in scan range — fly closer to a planet.');
}

/** Finish a scan: chart the world, bank its finds, check for the win. */
function finishScan() {
  const planet = game.scanning;
  game.scanning = null;
  game.scanProgress = 0;
  chartPlanet(ledger, planet);
  playDiscoveryChime();
  if (ledger.charted >= world.planets.length) {
    endGame(true);
  }
}

/** End the expedition, won or stranded, and fill the end screen. */
function endGame(won) {
  game.phase = won ? 'won' : 'stranded';
  setThrustSound(false);
  const summary = expeditionSummary(ledger, world.planets.length);
  document.getElementById('end-title').textContent = won
    ? 'EXPEDITION COMPLETE'
    : 'KESTREL STRANDED';
  document.getElementById('end-story').textContent = won
    ? 'All six worlds of the Veyl Reach are charted. The survey skiff Kestrel turns for home with a full hold.'
    : 'The Kestrel is out of fuel or hull, adrift in the Reach. The survey is over — but the charts you made remain.';
  document.getElementById('end-worlds').textContent = summary.worlds;
  document.getElementById('end-cargo').textContent = summary.cargo;
  document.getElementById('end-score').textContent = `Score ${summary.score}  ·  ${summary.time}`;
  document.getElementById('end-screen').classList.remove('hidden');
  document.getElementById('hud').classList.add('dimmed');
}

/** One frame of the expedition. */
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - game.lastFrame) / 1000 || 0.016));
  game.lastFrame = now;
  game.time += dt;

  // One-shot actions first.
  for (const action of drainQueue(input)) {
    if (action === 'start') {
      if (game.phase === 'briefing') startExpedition();
      continue;
    }
    if (action === 'mute') {
      game.muted = toggleMute();
      showToast(game.muted ? 'Sound off' : 'Sound on');
      continue;
    }
    if (game.phase !== 'flying') continue;
    if (action === 'scan') tryScan();
    else if (action === 'target') {
      game.target = nearestUncharted();
      if (game.target) {
        playClick();
        showToast(`Target: ${game.target.name}`);
        updateTargetLabel();
      } else {
        showToast('Every world is charted.');
      }
    } else if (action && action.type === 'click') {
      pickTargetAt(action.x, action.y);
    }
  }

  if (game.phase === 'flying') {
    ledger.elapsed += dt;

    // Fly the ship; fuel burns only while thrusting.
    const events = stepShip(ship, input, world, ledger.fuel, dt, game.time);
    if (input.thrust && ledger.fuel > 0) burnFuel(ledger, dt);
    setThrustSound(input.thrust && ledger.fuel > 0 && !game.scanning);
    for (const event of events) {
      playBump(event.hard);
      if (damageHull(ledger, event.hard)) {
        addLogEntry(ledger, event.type === 'rock' ? 'Hull breached on a rock — Kestrel lost.' : `Hull breached on ${event.body} — Kestrel lost.`);
        endGame(false);
      } else if (event.hard || game.time - game.lastGrazeLog > 4) {
        // Hard hits always make the log; grazes at most one line per 4 s,
        // so a rough crossing does not flood the discovery log.
        game.lastGrazeLog = game.time;
        addLogEntry(ledger, event.type === 'rock' ? 'Hull grazed an asteroid.' : `Hull kissed ${event.body}.`);
      }
    }

    // Docking: near the station the ship refuels and the hull patches.
    const dockDist = distanceTo(ship, world.station.x, world.station.y);
    const wasDocked = game.docked;
    game.docked = dockDist < DOCK_RANGE;
    if (game.docked) {
      if (!wasDocked) {
        playRefuel();
        addLogEntry(ledger, 'Docked at Wayfarer Station — refuelling.');
      }
      refuelTick(ledger, dt);
      // A docked ship rests: damp the drift so it stays put.
      ship.vx *= 1 - 2.4 * dt;
      ship.vy *= 1 - 2.4 * dt;
    }

    // Scanning: the ship must stay in range; drifting out cancels it.
    if (game.scanning) {
      const d = distanceTo(ship, game.scanning.x, game.scanning.y) - game.scanning.radius;
      if (d > SCAN_RANGE + 40) {
        game.scanning = null;
        game.scanProgress = 0;
        showToast('Scan lost — you drifted out of range.');
      } else {
        game.scanProgress += dt / SCAN_TIME;
        if (game.scanProgress >= 1) finishScan();
      }
    }

    // Out of fuel with no way home: the expedition strands.
    if (ledger.fuel <= 0 && !game.docked) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed < 4) {
        addLogEntry(ledger, 'Fuel exhausted — Kestrel drifts, out of reach of the station.');
        endGame(false);
      }
    }

    // Camera follows the ship, gently.
    game.cam.x += (ship.x - game.cam.x) * Math.min(1, 4 * dt);
    game.cam.y += (ship.y - game.cam.y) * Math.min(1, 4 * dt);
  }

  renderScene(ctx, world, ship, game.cam, game.time, game.target, game.scanning);
  updateHud();
  requestAnimationFrame(frame);
}

/** Begin the expedition from the briefing screen. */
function startExpedition() {
  ensureAudio();
  game.phase = 'flying';
  document.getElementById('briefing').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  addLogEntry(ledger, 'Expedition launched from Wayfarer Station. Chart all six worlds.');
  addLogEntry(ledger, 'Fuel is limited — refuel at the station. T targets the nearest uncharted world.');
  showToast('Chart all six worlds — T to target, E to scan');
}

/** The HUD numbers and bars, refreshed every frame. */
const fuelBar = document.getElementById('fuel-bar');
const fuelText = document.getElementById('fuel-text');
const hullBar = document.getElementById('hull-bar');
const hullText = document.getElementById('hull-text');
const cargoText = document.getElementById('cargo-text');
const scoreText = document.getElementById('score-text');
const worldsText = document.getElementById('worlds-text');
const clockText = document.getElementById('clock-text');
const logList = document.getElementById('log-list');
const scanWrap = document.getElementById('scan-wrap');
const scanBar = document.getElementById('scan-bar');
const scanLabel = document.getElementById('scan-label');
const dockBadge = document.getElementById('dock-badge');
const targetLabel = document.getElementById('target-label');
let lastLogLength = -1;

function updateHud() {
  if (game.phase === 'briefing') return;
  fuelBar.style.width = `${ledger.fuel}%`;
  fuelBar.classList.toggle('low', ledger.fuel < 25);
  fuelText.textContent = `FUEL ${Math.ceil(ledger.fuel)}%`;
  hullBar.style.width = `${ledger.hull}%`;
  hullBar.classList.toggle('low', ledger.hull < 30);
  hullText.textContent = `HULL ${Math.ceil(ledger.hull)}%`;
  cargoText.textContent = `He-3 ${ledger.cargo.he3}  ·  Xeno ${ledger.cargo.xeno}  ·  Relic ${ledger.cargo.relic}`;
  scoreText.textContent = `SCORE ${ledger.score}`;
  worldsText.textContent = `WORLDS ${ledger.charted}/${world.planets.length}`;
  clockText.textContent = missionClock(ledger);
  dockBadge.classList.toggle('hidden', !game.docked);
  if (game.scanning) {
    scanWrap.classList.remove('hidden');
    scanBar.style.width = `${Math.min(100, game.scanProgress * 100)}%`;
    scanLabel.textContent = `SCANNING ${game.scanning.name.toUpperCase()}…`;
  } else {
    scanWrap.classList.add('hidden');
  }
  if (ledger.entries.length !== lastLogLength) {
    lastLogLength = ledger.entries.length;
    logList.innerHTML = '';
    for (const entry of ledger.entries) {
      const li = document.createElement('li');
      const time = document.createElement('span');
      time.className = 'log-time';
      time.textContent = entry.time;
      li.appendChild(time);
      li.appendChild(document.createTextNode(entry.text));
      logList.appendChild(li);
    }
  }
}

function updateTargetLabel() {
  targetLabel.textContent = game.target ? `TARGET ${game.target.name.toUpperCase()}` : 'TARGET —';
}

/** Buttons on the briefing and HUD. */
document.getElementById('start-button').addEventListener('click', () => {
  ensureAudio();
  startExpedition();
});
document.getElementById('restart-button').addEventListener('click', () => window.location.reload());
document.getElementById('scan-button').addEventListener('click', () => {
  ensureAudio();
  if (game.phase === 'flying') tryScan();
});
document.getElementById('target-button').addEventListener('click', () => {
  ensureAudio();
  if (game.phase !== 'flying') return;
  game.target = nearestUncharted();
  if (game.target) {
    playClick();
    showToast(`Target: ${game.target.name}`);
    updateTargetLabel();
  }
});
document.getElementById('mute-button').addEventListener('click', () => {
  ensureAudio();
  game.muted = toggleMute();
  document.getElementById('mute-button').textContent = game.muted ? 'SOUND OFF' : 'SOUND ON';
});

bindKeyboard(input, canvas);
updateTargetLabel();
requestAnimationFrame(frame);
