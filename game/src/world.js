// The game's rules and state, with no drawing and no browser in it: the ship, the
// procedurally generated star system, scanning, mining, trading, hazards, random
// events and the win/lose conditions. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.

import {
  ASTEROIDS, DOCK_RANGE, ECONOMY, EVENTS, FIELD, MINE_RANGE, PLANET_DEFS,
  SCAN_RANGE, SHIP, STATION_DEFS, STATION_RADIUS, START,
} from './config.js';
import { int, pick, range } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_SCAN = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_SELL = 16;
export const EVENT_CARGO = 32;

const LOG_MAX = 9;
/** The log panel's rectangle: planets are kept out of it so nothing hides behind it. */
const PANEL_RECT = { x: 950, y: 56, width: 310, height: 380 };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function overlapsPanel(x, y, margin) {
  return x > PANEL_RECT.x - margin && x < PANEL_RECT.x + PANEL_RECT.width + margin
    && y > PANEL_RECT.y - margin && y < PANEL_RECT.y + PANEL_RECT.height + margin;
}

export function createWorld(random) {
  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, invulnerable: 0 };
  const planets = [];
  const stations = [];
  const asteroids = [];
  const cargos = [];
  const stars = [];
  const nebulas = [];
  const log = [];
  const beam = { active: false, x: 0, y: 0 };
  const state = {
    ship, planets, stations, asteroids, cargos, stars, nebulas, log, beam,
    fuel: START.fuel, hull: START.hull, ore: START.ore, credits: START.credits,
    score: 0, time: 0, eventTimer: EVENTS.firstIn, storm: 0,
    status: 'playing', loseReason: '', minedTotal: 0, soldTotal: 0,
    nearPlanet: null, nearStation: null,
  };

  function pushLog(text) {
    log.push(text);
    if (log.length > LOG_MAX) log.shift();
  }

  function placePlanets() {
    planets.length = 0;
    for (const def of PLANET_DEFS) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 200 && !ok; tries += 1) {
        x = range(random, 90, FIELD.width - 90);
        y = range(random, 100, FIELD.height - 70);
        ok = !overlapsPanel(x, y, def.radius + 30);
        for (const other of planets) {
          if (dist(x, y, other.x, other.y) < def.radius + other.radius + 150) ok = false;
        }
        for (const station of stations) {
          if (dist(x, y, station.x, station.y) < def.radius + STATION_RADIUS + 140) ok = false;
        }
      }
      planets.push({ def, x, y, discovered: false, oreLeft: def.ore });
    }
  }

  function placeStations() {
    stations.length = 0;
    stations.push({ def: STATION_DEFS[0], x: 170, y: FIELD.height - 130 });
    stations.push({ def: STATION_DEFS[1], x: FIELD.width - 200, y: 130 });
  }

  function placeAsteroids() {
    asteroids.length = 0;
    for (let index = 0; index < ASTEROIDS.count; index += 1) {
      const radius = range(random, ASTEROIDS.minRadius, ASTEROIDS.maxRadius);
      const angle = random() * Math.PI * 2;
      const speed = range(random, ASTEROIDS.minSpeed, ASTEROIDS.maxSpeed);
      const verts = [];
      for (let v = 0; v < 7; v += 1) verts.push(range(random, 0.7, 1.15));
      asteroids.push({
        x: range(random, 40, FIELD.width - 40), y: range(random, 90, FIELD.height - 40),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius, angle: random() * Math.PI * 2, spin: range(random, -0.4, 0.4), verts,
      });
    }
  }

  function placeSky() {
    stars.length = 0;
    for (let index = 0; index < 170; index += 1) {
      stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: range(random, 0.5, 1.9), phase: random() * Math.PI * 2 });
    }
    nebulas.length = 0;
    const colors = ['rgba(124, 77, 255, 0.10)', 'rgba(46, 160, 190, 0.09)', 'rgba(232, 120, 60, 0.07)'];
    for (let index = 0; index < 3; index += 1) {
      nebulas.push({ x: range(random, 150, FIELD.width - 150), y: range(random, 120, FIELD.height - 120), r: range(random, 180, 320), color: colors[index] });
    }
  }

  function reset() {
    ship.x = FIELD.width / 2;
    ship.y = FIELD.height / 2 + 60;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    ship.invulnerable = 0;
    state.fuel = START.fuel;
    state.hull = START.hull;
    state.ore = START.ore;
    state.credits = START.credits;
    state.score = 0;
    state.time = 0;
    state.eventTimer = EVENTS.firstIn;
    state.storm = 0;
    state.status = 'playing';
    state.loseReason = '';
    state.minedTotal = 0;
    state.soldTotal = 0;
    state.nearPlanet = null;
    state.nearStation = null;
    beam.active = false;
    cargos.length = 0;
    log.length = 0;
    placeStations();
    placePlanets();
    placeAsteroids();
    placeSky();
    pushLog('晨星号进入未知星系，星系图等待点亮。');
    pushLog('靠近行星按 E 扫描，发现 10 颗行星即完成任务。');
  }

  function discoveredCount() {
    let count = 0;
    for (const planet of planets) if (planet.discovered) count += 1;
    return count;
  }

  function nearestPlanet() {
    let best = null;
    let bestDist = Infinity;
    for (const planet of planets) {
      const d = dist(ship.x, ship.y, planet.x, planet.y) - planet.def.radius;
      if (d < bestDist) {
        bestDist = d;
        best = planet;
      }
    }
    return best;
  }

  function fireEvent() {
    if (random() < 0.5) {
      state.storm = EVENTS.stormSeconds;
      pushLog('太阳风暴来袭！推进效率下降 8 秒。');
    } else {
      const kind = random() < 0.5 ? 'credits' : 'ore';
      cargos.push({
        x: range(random, 120, FIELD.width - 120), y: range(random, 120, FIELD.height - 120),
        vx: range(random, -6, 6), vy: range(random, -6, 6), kind, bob: random() * Math.PI * 2,
      });
      pushLog('探测器发现一个漂流货柜，去捡回来。');
    }
    state.eventTimer = range(random, EVENTS.gapMin, EVENTS.gapMax);
  }

  /**
   * One fixed step. `input` carries the thrust vector (tx, ty in -1..1), the held
   * mine flag, one-shot scan/sell/buyFuel/repair flags, and an optional click
   * navigation target {x, y}. With `ambient` set (the title screen's backdrop)
   * the world drifts but nothing scores and nothing can hurt the ship.
   */
  function step(dt, input, ambient) {
    let events = 0;
    state.time += dt;
    if (state.storm > 0) state.storm = Math.max(0, state.storm - dt);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Steering: keys first, otherwise steer toward a click target, then damp.
    let tx = input.tx || 0;
    let ty = input.ty || 0;
    if ((tx === 0 && ty === 0) && input.target) {
      const dx = input.target.x - ship.x;
      const dy = input.target.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d > 24) {
        const brake = Math.hypot(ship.vx, ship.vy) > 120 && d < 140;
        tx = brake ? -ship.vx / 340 : dx / d;
        ty = brake ? -ship.vy / 340 : dy / d;
      }
    }
    const thrust = Math.hypot(tx, ty);
    ship.thrusting = false;
    if (thrust > 0.05 && state.fuel > 0 && !ambient) {
      const power = SHIP.accel * (state.storm > 0 ? 0.5 : 1);
      ship.vx += (tx / Math.max(1, thrust)) * power * dt;
      ship.vy += (ty / Math.max(1, thrust)) * power * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.thrustFuel * dt);
      ship.thrusting = true;
    }
    const damp = Math.exp(-SHIP.damping * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 56) { ship.y = 56; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.4; }
    if (speed > 24) ship.angle = Math.atan2(ship.vy, ship.vx);

    // Asteroids drift, wrap, and hurt on contact.
    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < -40) rock.x = FIELD.width + 40;
      if (rock.x > FIELD.width + 40) rock.x = -40;
      if (rock.y < -40) rock.y = FIELD.height + 40;
      if (rock.y > FIELD.height + 40) rock.y = -40;
      if (!ambient && ship.invulnerable === 0 && dist(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius) {
        state.hull = Math.max(0, state.hull - ASTEROIDS.hitDamage);
        ship.invulnerable = SHIP.invulnerable;
        ship.vx += ((ship.x - rock.x) / Math.max(1, dist(ship.x, ship.y, rock.x, rock.y))) * 160;
        ship.vy += ((ship.y - rock.y) / Math.max(1, dist(ship.x, ship.y, rock.x, rock.y))) * 160;
        pushLog(`撞上小行星！船体 -${ASTEROIDS.hitDamage}。`);
        events |= EVENT_HIT;
        if (state.hull === 0) {
          state.status = 'lost';
          state.loseReason = '船体损毁';
          events |= EVENT_OVER;
          return events;
        }
      }
    }

    // Random events and drifting cargo.
    if (!ambient) {
      state.eventTimer -= dt;
      if (state.eventTimer <= 0) fireEvent();
    }
    for (let index = cargos.length - 1; index >= 0; index -= 1) {
      const cargo = cargos[index];
      cargo.x += cargo.vx * dt;
      cargo.y += cargo.vy * dt;
      cargo.bob += dt;
      if (!ambient && dist(ship.x, ship.y, cargo.x, cargo.y) < 30) {
        if (cargo.kind === 'credits') {
          state.credits += ECONOMY.cargoCredits;
          state.score += ECONOMY.cargoCredits;
          pushLog(`捡到漂流货柜：+${ECONOMY.cargoCredits} 信用点。`);
        } else {
          state.ore += ECONOMY.cargoOre;
          pushLog(`捡到漂流货柜：+${ECONOMY.cargoOre} 矿石。`);
        }
        cargos.splice(index, 1);
        events |= EVENT_CARGO;
      }
    }

    // What the ship is next to, for prompts and docking actions.
    state.nearPlanet = null;
    state.nearStation = null;
    let bestPlanet = Infinity;
    for (const planet of planets) {
      const d = dist(ship.x, ship.y, planet.x, planet.y) - planet.def.radius;
      if (d < SCAN_RANGE && d < bestPlanet) {
        bestPlanet = d;
        state.nearPlanet = planet;
      }
    }
    for (const station of stations) {
      if (dist(ship.x, ship.y, station.x, station.y) < DOCK_RANGE) state.nearStation = station;
    }

    // Scan, mine, sell, refuel, repair.
    beam.active = false;
    if (!ambient && input.scan && state.nearPlanet && !state.nearPlanet.discovered) {
      const planet = state.nearPlanet;
      planet.discovered = true;
      state.score += ECONOMY.scanScore;
      pushLog(`发现：${planet.def.name}——${planet.def.blurb}`);
      events |= EVENT_SCAN;
      if (discoveredCount() === PLANET_DEFS.length) {
        state.status = 'won';
        state.score += ECONOMY.winBonus + Math.round(state.fuel) + state.credits;
        pushLog('星系图 100%！全部行星已点亮。');
        events |= EVENT_WIN;
        return events;
      }
    }
    if (!ambient && input.mine && state.nearPlanet && state.nearPlanet.discovered
      && dist(ship.x, ship.y, state.nearPlanet.x, state.nearPlanet.y) - state.nearPlanet.def.radius < MINE_RANGE
      && state.nearPlanet.oreLeft > 0 && state.fuel > 0) {
      const planet = state.nearPlanet;
      const got = Math.min(ECONOMY.mineRate * dt, planet.oreLeft);
      planet.oreLeft -= got;
      state.ore += got;
      state.minedTotal += got;
      state.fuel = Math.max(0, state.fuel - ECONOMY.mineFuel * dt);
      beam.active = true;
      beam.x = planet.x;
      beam.y = planet.y;
      if (planet.oreLeft === 0) pushLog(`${planet.def.name} 的矿脉采空了。`);
    }
    if (!ambient && state.nearStation) {
      const station = state.nearStation;
      if (input.sell && state.ore > 0) {
        const whole = Math.floor(state.ore);
        const paid = whole * ECONOMY.orePrice;
        state.credits += paid;
        state.score += paid;
        state.soldTotal += whole;
        state.ore -= whole;
        pushLog(`在${station.def.name}出售 ${whole} 矿石，+${paid} 信用点。`);
        events |= EVENT_SELL;
      }
      if (input.buyFuel && state.credits >= ECONOMY.fuelPrice && state.fuel < 100) {
        state.credits -= ECONOMY.fuelPrice;
        state.fuel = Math.min(100, state.fuel + ECONOMY.fuelPack);
        pushLog(`加注燃料 +${ECONOMY.fuelPack}（-${ECONOMY.fuelPrice} 信用点）。`);
      }
      if (input.repair && state.credits >= ECONOMY.repairPrice && state.hull < 100) {
        state.credits -= ECONOMY.repairPrice;
        state.hull = Math.min(100, state.hull + ECONOMY.repairPack);
        pushLog(`船体修复 +${ECONOMY.repairPack}（-${ECONOMY.repairPrice} 信用点）。`);
      }
    }

    // Stranded: out of fuel away from any station.
    if (!ambient && state.fuel <= 0 && !state.nearStation) {
      state.status = 'lost';
      state.loseReason = '燃料耗尽，漂流在深空';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, discoveredCount };
}
