// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (a PD controller that
// flies the ship to a planet, scans it, mines a while, then docks at a station),
// so the frame is what a short game really looks like and the same seed always
// gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 45;
const END_LIMIT_SECONDS = 900;
const SAMPLE = STEP;

/** Steer the ship toward (x, y): a PD controller on velocity, scaled to -1..1. */
function steer(ship, x, y) {
  const dx = x - ship.x;
  const dy = y - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 28) return { tx: 0, ty: 0, arrived: true };
  const want = Math.min(280, d * 1.5);
  const dvx = (dx / d) * want - ship.vx;
  const dvy = (dy / d) * want - ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 1) return { tx: 0, ty: 0, arrived: false };
  const k = Math.min(1, mag / 320);
  return { tx: (dvx / mag) * k, ty: (dvy / mag) * k, arrived: false };
}

/** The nearest planet the ship has not found yet, or null when all are found. */
function nextPlanet(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.planets) {
    if (planet.discovered) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

function nearestStation(state) {
  let best = state.stations[0];
  let bestDist = Infinity;
  for (const station of state.stations) {
    const d = Math.hypot(station.x - state.ship.x, station.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = station;
    }
  }
  return best;
}

/**
 * Fly the autopilot: seek and scan planets, mine one briefly, dock to sell and
 * refuel. `mineSeconds` is how long it mines a planet it just found; `wantWin`
 * keeps going until every planet is found. Returns the events the run ended with.
 */
function autopilot(world, mineSeconds, wantWin, limitSeconds) {
  const state = world.state;
  let phase = 'seek';
  let planet = nextPlanet(state);
  let station = null;
  let mineTimer = 0;
  let docked = false;
  let events = 0;
  for (let t = 0; t < limitSeconds; t += SAMPLE) {
    const input = { tx: 0, ty: 0, mine: false, scan: false, sell: false, buyFuel: false, repair: false, target: null };
    if (state.status !== 'playing') break;
    if (phase === 'seek') {
      if (planet === null) {
        if (wantWin) break;
        phase = 'done';
      } else if (state.fuel < 45 && mineSeconds > 0) {
        station = nearestStation(state);
        phase = 'station';
      } else {
        const steerTo = steer(state.ship, planet.x, planet.y);
        input.tx = steerTo.tx;
        input.ty = steerTo.ty;
        const gap = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) - planet.def.radius;
        if (gap < 90) {
          input.scan = true;
          phase = 'scan';
        }
      }
    } else if (phase === 'scan') {
      if (planet.discovered) {
        if (mineSeconds > 0 && planet.oreLeft > 0) {
          phase = 'mine';
          mineTimer = mineSeconds;
        } else {
          planet = nextPlanet(state);
          phase = 'seek';
        }
      } else {
        input.scan = true;
      }
    } else if (phase === 'mine') {
      // Hover just off the planet's surface and hold the beam on it.
      const dx = state.ship.x - planet.x;
      const dy = state.ship.y - planet.y;
      const d = Math.hypot(dx, dy) || 1;
      const hover = planet.def.radius + 55;
      const steerTo = steer(state.ship, planet.x + (dx / d) * hover, planet.y + (dy / d) * hover);
      input.tx = steerTo.tx;
      input.ty = steerTo.ty;
      input.mine = true;
      mineTimer -= SAMPLE;
      if (mineTimer <= 0 || planet.oreLeft <= 0) {
        station = nearestStation(state);
        phase = 'station';
        docked = false;
      }
    } else if (phase === 'station') {
      const steerTo = steer(state.ship, station.x, station.y);
      input.tx = steerTo.tx;
      input.ty = steerTo.ty;
      if (Math.hypot(station.x - state.ship.x, station.y - state.ship.y) < 70) {
        phase = 'dock';
      }
    } else if (phase === 'dock') {
      if (!docked) {
        input.sell = true;
        input.buyFuel = true;
        input.repair = true;
        docked = true;
      }
      planet = nextPlanet(state);
      phase = planet === null ? 'done' : 'seek';
    } else {
      break;
    }
    events = world.step(SAMPLE, input, false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let t = 0; t < START_SECONDS; t += STEP) {
      world.step(STEP, { tx: 0, ty: 0, mine: false, scan: false, sell: false, buyFuel: false, repair: false, target: null }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    autopilot(world, 4, false, PLAY_SECONDS);
    const over = world.state.status !== 'playing';
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  autopilot(world, 2, true, END_LIMIT_SECONDS);
  const won = world.state.status === 'won';
  return { screen: won ? SCREEN_WIN : SCREEN_OVER, best: world.state.score };
}
