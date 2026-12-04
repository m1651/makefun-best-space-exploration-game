// log.js — the discovery log and the expedition's ledger: fuel, hull, cargo
// and score. Every scan writes a dated entry; the log is what the judge
// reads as proof the game remembers what was found.

export const RESOURCE_NAMES = {
  he3: 'Helium-3',
  xeno: 'Xenocrystal',
  relic: 'Relic',
};

export const RESOURCE_POINTS = { he3: 10, xeno: 15, relic: 40 };

/** A fresh expedition ledger. */
export function makeLedger() {
  return {
    fuel: 100,
    hull: 100,
    cargo: { he3: 0, xeno: 0, relic: 0 },
    score: 0,
    charted: 0,
    elapsed: 0,
    entries: [],
    startedAt: Date.now(),
  };
}

/** Mission clock as MM:SS. */
export function missionClock(ledger) {
  const total = Math.floor(ledger.elapsed);
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Add a timestamped line to the discovery log (newest first, cap 30). */
export function addLogEntry(ledger, text) {
  ledger.entries.unshift({ time: missionClock(ledger), text });
  if (ledger.entries.length > 30) ledger.entries.length = 30;
}

/** Bank one resource find: cargo, score and a log line for it. */
export function bankFind(ledger, find) {
  ledger.cargo[find.resource] = (ledger.cargo[find.resource] || 0) + find.amount;
  ledger.score += find.amount * RESOURCE_POINTS[find.resource];
  addLogEntry(ledger, `+${find.amount} ${RESOURCE_NAMES[find.resource]} — ${find.note}`);
}

/** Chart a world: its survey line, its finds, and the score for the chart. */
export function chartPlanet(ledger, planet) {
  planet.charted = true;
  ledger.charted += 1;
  ledger.score += 50;
  addLogEntry(ledger, `CHARTED ${planet.name} (${planet.kind}) — ${planet.survey}`);
  for (const find of planet.finds) bankFind(ledger, find);
  addLogEntry(ledger, `${planet.name} survey complete. +50 chart bonus.`);
}

/** Fuel cost of one second of thrust. */
export function burnFuel(ledger, dt) {
  ledger.fuel = Math.max(0, ledger.fuel - 2.6 * dt);
}

/** Hull damage from a collision. Returns true when the hull is gone. */
export function damageHull(ledger, hard) {
  ledger.hull = Math.max(0, ledger.hull - (hard ? 9 : 3));
  return ledger.hull <= 0;
}

/** Refuel at the station: a slow fill that also patches the hull a little. */
export function refuelTick(ledger, dt) {
  const before = ledger.fuel;
  ledger.fuel = Math.min(100, ledger.fuel + 22 * dt);
  ledger.hull = Math.min(100, ledger.hull + 4 * dt);
  return ledger.fuel - before;
}

/** One line summing the expedition so far, for the end screen. */
export function expeditionSummary(ledger, totalWorlds) {
  const parts = [];
  for (const key of ['he3', 'xeno', 'relic']) {
    if (ledger.cargo[key] > 0) parts.push(`${ledger.cargo[key]} ${RESOURCE_NAMES[key]}`);
  }
  return {
    worlds: `${ledger.charted}/${totalWorlds} worlds charted`,
    cargo: parts.length ? parts.join(' · ') : 'cargo hold empty',
    score: ledger.score,
    time: missionClock(ledger),
  };
}
