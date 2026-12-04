// render.js — everything the player sees: the starfield, the worlds, the
// ship and its flame, and the little labels that make the map readable.
// All art is drawn with the canvas itself; no image files are loaded.

import { SHIP } from './ship.js';

const LABEL_FONT = '600 13px "Segoe UI", system-ui, sans-serif';
const TITLE_FONT = '700 15px "Segoe UI", system-ui, sans-serif';

/** Draw the far starfield with a slow twinkle, in parallax layers. */
function drawStars(ctx, world, cam, time) {
  for (let layer = 0; layer < world.stars.length; layer++) {
    const parallax = 0.25 + layer * 0.2;
    for (const star of world.stars[layer]) {
      const sx = (star.x - cam.x * parallax) * cam.zoom + cam.w / 2;
      const sy = (star.y - cam.y * parallax) * cam.zoom + cam.h / 2;
      if (sx < -4 || sx > cam.w + 4 || sy < -4 || sy > cam.h + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.3 + star.twinkle);
      ctx.globalAlpha = tw * (0.5 + layer * 0.2);
      ctx.fillStyle = star.warm ? '#ffe9b0' : '#cfe4ff';
      ctx.fillRect(sx, sy, star.size, star.size);
    }
  }
  ctx.globalAlpha = 1;
}

/** Draw the soft nebula clouds behind everything. */
function drawNebulae(ctx, world, cam) {
  for (const cloud of world.nebulae) {
    const sx = (cloud.x - cam.x) * cam.zoom + cam.w / 2;
    const sy = (cloud.y - cam.y) * cam.zoom + cam.h / 2;
    const r = cloud.radius * cam.zoom;
    if (sx < -r || sx > cam.w + r || sy < -r || sy > cam.h + r) continue;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    grad.addColorStop(0, cloud.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function toScreen(x, y, cam) {
  return { x: (x - cam.x) * cam.zoom + cam.w / 2, y: (y - cam.y) * cam.zoom + cam.h / 2 };
}

/** Draw the star Veyl with its glow and a slow flare. */
function drawStar(ctx, world, cam, time) {
  const s = toScreen(world.star.x, world.star.y, cam);
  const r = world.star.radius * cam.zoom;
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.2, s.x, s.y, r * 4.2);
  glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 140, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 4.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x - r * 0.25, s.y - r * 0.25, 0, s.x, s.y, r);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.6, '#ffb347');
  body.addColorStop(1, '#e07b1f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  // A slow solar flare arc.
  ctx.strokeStyle = 'rgba(255, 220, 130, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const flare = 0.5 + 0.5 * Math.sin(time * 0.7);
  ctx.arc(s.x, s.y, r * (1.25 + flare * 0.35), time * 0.2, time * 0.2 + 1.1);
  ctx.stroke();
  drawLabel(ctx, s.x, s.y - r - 12, 'VEYL  ·  STAR', '#ffd98a');
}

/** Draw one planet: a shaded disc, surface marks, a ring when it has one. */
function drawPlanet(ctx, planet, cam, time, scanned) {
  const s = toScreen(planet.x, planet.y, cam);
  const r = planet.radius * cam.zoom;
  if (s.x < -r - 200 || s.x > cam.w + r + 200 || s.y < -r - 200 || s.y > cam.h + r + 200) return;
  if (planet.orbitRing) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(230, 200, 130, 0.75)';
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230, 200, 130, 0.35)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.15, r * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const grad = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.35, r * 0.1, s.x, s.y, r);
  grad.addColorStop(0, planet.detail);
  grad.addColorStop(0.55, planet.color);
  grad.addColorStop(1, planet.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks: a few darker patches and a bright polar cap.
  ctx.fillStyle = planet.dark;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(s.x - r * 0.3, s.y + r * 0.2, r * 0.42, r * 0.22, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s.x + r * 0.35, s.y - r * 0.35, r * 0.3, r * 0.18, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = planet.detail;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y - r * 0.82, r * 0.55, r * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  // A scan ring while this world is being surveyed.
  if (scanned) {
    ctx.strokeStyle = `rgba(110, 231, 183, ${0.45 + 0.35 * Math.sin(time * 4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 10 + 4 * Math.sin(time * 2), 0, Math.PI * 2);
    ctx.stroke();
  }
  const tag = planet.charted ? 'CHARTED ✓' : 'UNCHARTED';
  const color = planet.charted ? '#6ee7b7' : '#ffd98a';
  drawLabel(ctx, s.x, s.y - r - 12, `${planet.name.toUpperCase()}  ·  ${tag}`, color, true);
  drawLabel(ctx, s.x, s.y + r + 16, planet.kind, 'rgba(226, 232, 240, 0.75)');
}

/** Draw Wayfarer Station: a small ring habitat with docking lights. */
function drawStation(ctx, station, cam, time) {
  const s = toScreen(station.x, station.y, cam);
  const r = station.radius * cam.zoom;
  ctx.strokeStyle = '#9db8d6';
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#33415c';
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(s.x - r * 1.25, s.y);
  ctx.lineTo(s.x + r * 1.25, s.y);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + time * 0.15;
    const blink = 0.5 + 0.5 * Math.sin(time * 3 + i * 1.7);
    ctx.fillStyle = `rgba(125, 211, 252, ${0.4 + 0.6 * blink})`;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawLabel(ctx, s.x, s.y - r - 12, 'WAYFARER STATION  ·  REFUEL', '#7dd3fc', true);
}

/** Draw the asteroid belt as tumbling grey rocks. */
function drawAsteroids(ctx, world, cam) {
  for (const rock of world.asteroids) {
    const s = toScreen(rock.x, rock.y, cam);
    const r = rock.radius * cam.zoom;
    if (s.x < -r - 10 || s.x > cam.w + r + 10 || s.y < -r - 10 || s.y > cam.h + 10) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rock.angle);
    const shade = Math.floor(90 + rock.shade * 70);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.4);
    ctx.lineTo(-r * 0.3, -r);
    ctx.lineTo(r * 0.8, -r * 0.5);
    ctx.lineTo(r, r * 0.4);
    ctx.lineTo(r * 0.2, r * 0.9);
    ctx.lineTo(-r * 0.7, r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Draw the Kestrel: a slim survey skiff with a visible engine flame. */
function drawShip(ctx, ship, cam) {
  const s = toScreen(ship.x, ship.y, cam);
  // Engine trail.
  for (const puff of ship.trail) {
    const p = toScreen(puff.x, puff.y, cam);
    ctx.fillStyle = `rgba(255, 170, 60, ${puff.life * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5 * puff.life + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 10 + Math.random() * 8;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick - 8, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 50, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flick - 8, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart with swept wings, amber stripe down the spine.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-10, 0);
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A centred label with a soft dark backing so it reads over the stars. */
function drawLabel(ctx, x, y, text, color, bold = false) {
  ctx.font = bold ? TITLE_FONT : LABEL_FONT;
  const w = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(2, 8, 23, 0.62)';
  ctx.fillRect(x - w / 2 - 6, y - 11, w + 12, 17);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 2);
}

/** Draw the nav line from the ship to its target, if one is set. */
function drawNavLine(ctx, ship, target, cam) {
  if (!target) return;
  const a = toScreen(ship.x, ship.y, cam);
  const b = toScreen(target.x, target.y, cam);
  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
  const dist = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
  drawLabel(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2 - 12, `${dist} km`, '#7dd3fc');
}

/** Draw the whole scene for one frame. */
export function renderScene(ctx, world, ship, cam, time, target, scannedPlanet) {
  ctx.clearRect(0, 0, cam.w, cam.h);
  ctx.fillStyle = '#04081a';
  ctx.fillRect(0, 0, cam.w, cam.h);
  drawNebulae(ctx, world, cam);
  drawStars(ctx, world, cam, time);
  drawAsteroids(ctx, world, cam);
  drawStar(ctx, world, cam, time);
  for (const planet of world.planets) {
    drawPlanet(ctx, planet, cam, time, scannedPlanet === planet);
  }
  drawStation(ctx, world.station, cam, time);
  drawNavLine(ctx, ship, target, cam);
  drawShip(ctx, ship, cam);
}
