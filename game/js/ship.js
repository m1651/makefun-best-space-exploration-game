// ship.js — the survey skiff Kestrel: thrust, drift, gravity and bumps.
// The ship flies with real inertia: thrust adds velocity, nothing slows it
// down except a retro burn, so every route is a decision about fuel.

export const SHIP = {
  radius: 14,
  thrust: 260,
  turnRate: 3.4,
  maxSpeed: 420,
  fuelBurn: 2.6,
};

/** A fresh ship, parked beside Wayfarer Station. */
export function makeShip() {
  return {
    x: 700,
    y: -220,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    turning: 0,
    trail: [],
  };
}

function gravityFrom(body, x, y) {
  const dx = body.x - x;
  const dy = body.y - y;
  const distSq = dx * dx + dy * dy;
  const dist = Math.sqrt(distSq) || 1;
  const pull = body.gravity / Math.max(distSq, body.radius * body.radius * 4);
  return { ax: (dx / dist) * pull, ay: (dy / dist) * pull };
}

/**
 * Step the ship one frame. `input` carries the held keys; `world` the star
 * and planets; `fuel` the remaining fuel (0 means no thrust). Returns events
 * the game should react to: 'bump' when the hull kisses a rock or a world.
 */
export function stepShip(ship, input, world, fuel, dt, now = 0) {
  const events = [];
  ship.thrusting = false;
  ship.turning = 0;

  if (input.left) {
    ship.angle -= SHIP.turnRate * dt;
    ship.turning = -1;
  }
  if (input.right) {
    ship.angle += SHIP.turnRate * dt;
    ship.turning = 1;
  }
  if (input.thrust && fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.thrusting = true;
  }

  // Gravity: the star pulls hard, each planet a little.
  const bodies = [world.star, ...world.planets];
  for (const body of bodies) {
    const g = gravityFrom(body, ship.x, ship.y);
    ship.vx += g.ax * dt;
    ship.vy += g.ay * dt;
  }

  // Cap the speed so the map stays readable.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Keep the ship inside the charted region; the edge pushes back gently.
  const edge = 2600;
  const fromCentre = Math.hypot(ship.x, ship.y);
  if (fromCentre > edge) {
    const nx = ship.x / fromCentre;
    const ny = ship.y / fromCentre;
    ship.vx -= nx * 120 * dt;
    ship.vy -= ny * 120 * dt;
  }

  // Collisions: planets and the star bounce the ship off and cost hull.
  for (const body of bodies) {
    const dx = ship.x - body.x;
    const dy = ship.y - body.y;
    const dist = Math.hypot(dx, dy);
    const min = body.radius + SHIP.radius;
    if (dist < min && dist > 0) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = body.x + nx * min;
      ship.y = body.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
        events.push({ type: 'bump', body: body.name, hard: -into > 120 });
      }
    }
  }

  // Asteroids: a graze costs hull, a hard hit costs more. One rock can only
  // hurt the ship once every 1.5 s, so brushing past a rock is one scare,
  // not a shredding.
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const min = rock.radius + SHIP.radius - 2;
    if (dist < min && dist > 0) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.4 * into * nx;
        ship.vy -= 1.4 * into * ny;
        if (now - rock.lastHitAt >= 1.5) {
          rock.lastHitAt = now;
          events.push({ type: 'rock', hard: -into > 100 });
        }
      }
    }
  }

  // Engine trail, for the renderer to draw.
  if (ship.thrusting) {
    ship.trail.push({ x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16, life: 0.5 });
  }
  for (let i = ship.trail.length - 1; i >= 0; i--) {
    ship.trail[i].life -= dt;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }
  if (ship.trail.length > 40) ship.trail.splice(0, ship.trail.length - 40);

  return events;
}

/** Distance from the ship to a point, in map units. */
export function distanceTo(ship, x, y) {
  return Math.hypot(x - ship.x, y - ship.y);
}
