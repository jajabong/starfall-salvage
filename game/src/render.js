// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Everything is drawn in code: starfield, nebulas, planets with
// bands and rings, the ship with its flame, the HUD and the discovery log.

import { ECONOMY, FIELD, FONT, PALETTE, PLANET_DEFS, STATION_RADIUS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const LOG_PANEL = { x: 958, y: 56, width: 306, height: 380 };
const HUD_HEIGHT = 48;

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

function wrapText(text, maxChars) {
  const lines = [];
  let line = '';
  for (const ch of text) {
    if (line.length >= maxChars) {
      lines.push(line);
      line = '';
    }
    line += ch;
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, color, label, valueText) {
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    text(label, x, y - 6, 13, PALETTE.muted, 'left', 'alphabetic');
    text(valueText, x + width, y - 6, 13, PALETTE.text, 'right', 'alphabetic');
  }

  function drawSky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.nebulas) {
      const glow = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, nebula.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = glow;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.phase);
      context.globalAlpha = twinkle;
      context.fillStyle = PALETTE.star;
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
  }

  function drawAsteroids(state) {
    context.fillStyle = '#6b7280';
    context.strokeStyle = '#4b5563';
    context.lineWidth = 1.5;
    for (const rock of state.asteroids) {
      context.beginPath();
      for (let v = 0; v < rock.verts.length; v += 1) {
        const a = rock.angle + (v / rock.verts.length) * Math.PI * 2;
        const r = rock.radius * rock.verts[v];
        const px = rock.x + Math.cos(a) * r;
        const py = rock.y + Math.sin(a) * r;
        if (v === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
  }

  function drawPlanet(planet) {
    const { def } = planet;
    const dim = planet.discovered ? 1 : 0.55;
    context.save();
    context.globalAlpha = dim;
    if (def.ring) {
      context.strokeStyle = shade(def.color, 1.25);
      context.lineWidth = 4;
      context.beginPath();
      context.ellipse(planet.x, planet.y, def.radius * 1.7, def.radius * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = def.color;
    context.beginPath();
    context.arc(planet.x, planet.y, def.radius, 0, Math.PI * 2);
    context.fill();
    // Bands: darker arcs clipped to the disc, for texture.
    context.save();
    context.beginPath();
    context.arc(planet.x, planet.y, def.radius, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = shade(def.color, 0.62);
    context.fillRect(planet.x - def.radius, planet.y - def.radius * 0.35, def.radius * 2, def.radius * 0.28);
    context.fillRect(planet.x - def.radius, planet.y + def.radius * 0.3, def.radius * 2, def.radius * 0.2);
    context.fillStyle = shade(def.color, 1.3);
    context.beginPath();
    context.arc(planet.x - def.radius * 0.35, planet.y - def.radius * 0.4, def.radius * 0.28, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.restore();
    // Label: name, and a mark once it is found; ore dots while it still holds ore.
    // A dark backing keeps the label readable where it crosses another planet.
    const label = planet.discovered ? `${def.name} ✓` : `${def.name} ？`;
    if (!fonts.has(15)) fonts.set(15, `15px ${FONT}`);
    context.font = fonts.get(15);
    const labelWidth = context.measureText(label).width;
    context.fillStyle = 'rgba(5, 7, 15, 0.65)';
    context.fillRect(planet.x - labelWidth / 2 - 5, planet.y + def.radius + 5, labelWidth + 10, 19);
    text(label, planet.x, planet.y + def.radius + 20, 15,
      planet.discovered ? PALETTE.text : PALETTE.muted, 'center');
    if (planet.discovered && planet.oreLeft > 0) {
      const dots = Math.ceil((planet.oreLeft / def.ore) * 5);
      text('◆'.repeat(dots), planet.x, planet.y + def.radius + 38, 11, PALETTE.ore, 'center');
    }
  }

  function drawStation(state, station) {
    const blink = 0.5 + 0.5 * Math.sin(state.time * 3 + station.x);
    if (state.nearStation === station) {
      context.strokeStyle = 'rgba(142, 202, 230, 0.5)';
      context.setLineDash([8, 8]);
      context.lineWidth = 2;
      context.beginPath();
      context.arc(station.x, station.y, 150, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    context.fillStyle = station.def.color;
    context.fillRect(station.x - 26, station.y - 6, 52, 12);
    context.fillStyle = '#3a4a6b';
    context.fillRect(station.x - 34, station.y - 3, 10, 6);
    context.fillRect(station.x + 24, station.y - 3, 10, 6);
    context.fillStyle = '#eef1f5';
    context.beginPath();
    context.arc(station.x, station.y - 12, 7, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = blink;
    context.fillStyle = '#ff5d5d';
    context.beginPath();
    context.arc(station.x, station.y - 22, 3.5, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    text(station.def.name, station.x, station.y + STATION_RADIUS + 16, 15, PALETTE.text, 'center');
    text('空间站', station.x, station.y + STATION_RADIUS + 34, 12, PALETTE.muted, 'center');
  }

  function drawCargo(state) {
    for (const cargo of state.cargos) {
      const bob = Math.sin(cargo.bob * 2) * 3;
      context.fillStyle = cargo.kind === 'credits' ? PALETTE.credit : PALETTE.ore;
      context.save();
      context.translate(cargo.x, cargo.y + bob);
      context.rotate(Math.sin(cargo.bob) * 0.2);
      context.fillRect(-9, -7, 18, 14);
      context.fillStyle = '#05070f';
      context.fillRect(-5, -3, 10, 6);
      context.restore();
      text('货柜', cargo.x, cargo.y + bob + 24, 12, PALETTE.gold, 'center');
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 12 + Math.sin(state.time * 31) * 5;
      context.fillStyle = '#ff9f43';
      context.beginPath();
      context.moveTo(-12, -5);
      context.lineTo(-12 - flicker, 0);
      context.lineTo(-12, 5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#dfe8f5';
    context.beginPath();
    context.moveTo(16, 0);
    context.lineTo(-10, -10);
    context.lineTo(-5, 0);
    context.lineTo(-10, 10);
    context.closePath();
    context.fill();
    context.fillStyle = '#4fc3f7';
    context.beginPath();
    context.arc(4, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    text('晨星号', ship.x, ship.y + 28, 12, PALETTE.muted, 'center');
  }

  function drawBeam(state) {
    if (!state.beam.active) return;
    context.strokeStyle = PALETTE.beam;
    context.lineWidth = 2;
    context.globalAlpha = 0.8;
    context.beginPath();
    context.moveTo(state.ship.x, state.ship.y);
    context.lineTo(state.beam.x, state.beam.y);
    context.stroke();
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.beam;
    for (let index = 0; index < 3; index += 1) {
      const t = (state.time * 2 + index / 3) % 1;
      const px = state.ship.x + (state.beam.x - state.ship.x) * t;
      const py = state.ship.y + (state.beam.y - state.ship.y) * t;
      context.beginPath();
      context.arc(px, py, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state, discovered) {
    context.fillStyle = 'rgba(5, 7, 15, 0.72)';
    context.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, HUD_HEIGHT + 0.5);
    context.lineTo(FIELD.width, HUD_HEIGHT + 0.5);
    context.stroke();
    bar(24, 26, 150, 10, state.fuel / 100, state.fuel < 25 ? PALETTE.danger : PALETTE.fuel, '燃料', `${Math.ceil(state.fuel)}`);
    bar(220, 26, 150, 10, state.hull / 100, state.hull < 30 ? PALETTE.danger : PALETTE.hull, '船体', `${Math.ceil(state.hull)}`);
    text(`矿石 ${Math.floor(state.ore)}`, 420, 34, 16, PALETTE.ore, 'left', 'alphabetic');
    text(`信用点 ${state.credits}`, 540, 34, 16, PALETTE.credit, 'left', 'alphabetic');
    text(`星系图 ${discovered}/${PLANET_DEFS.length}`, FIELD.width - 260, 34, 16, PALETTE.text, 'left', 'alphabetic');
    text(`分数 ${state.score}`, FIELD.width - 130, 34, 16, PALETTE.text, 'left', 'alphabetic');
    if (state.storm > 0) {
      text(`太阳风暴 ${Math.ceil(state.storm)}s`, FIELD.width / 2, 68, 16, PALETTE.danger, 'center', 'alphabetic');
    }
  }

  function drawLog(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.width, LOG_PANEL.height);
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 1;
    context.strokeRect(LOG_PANEL.x + 0.5, LOG_PANEL.y + 0.5, LOG_PANEL.width, LOG_PANEL.height);
    text('发现日志', LOG_PANEL.x + 16, LOG_PANEL.y + 28, 17, PALETTE.logTitle, 'left', 'alphabetic');
    context.beginPath();
    context.moveTo(LOG_PANEL.x + 16, LOG_PANEL.y + 40);
    context.lineTo(LOG_PANEL.x + LOG_PANEL.width - 16, LOG_PANEL.y + 40);
    context.stroke();
    const entries = state.log.slice(-6);
    let y = LOG_PANEL.y + 66;
    for (let index = 0; index < entries.length; index += 1) {
      const lines = wrapText(entries[index], 19);
      const bright = index === entries.length - 1;
      for (const line of lines) {
        text(line, LOG_PANEL.x + 16, y, 14, bright ? PALETTE.text : PALETTE.muted, 'left', 'alphabetic');
        y += 19;
      }
      y += 6;
    }
  }

  function drawPrompt(state) {
    let prompt = 'WASD / 方向键推进 · 点击星图导航 · 靠近行星按 E 扫描';
    if (state.nearStation) {
      prompt = `${state.nearStation.def.name}：Q 出售矿石 · F 加燃料 ${ECONOMY.fuelPrice}信用点 · R 修船 ${ECONOMY.repairPrice}信用点`;
    } else if (state.nearPlanet && !state.nearPlanet.discovered) {
      prompt = `靠近 ${state.nearPlanet.def.name}：按 E 扫描`;
    } else if (state.nearPlanet && state.nearPlanet.discovered && state.nearPlanet.oreLeft > 0) {
      prompt = `按住 空格 在 ${state.nearPlanet.def.name} 开采矿石（剩余 ${Math.ceil(state.nearPlanet.oreLeft)}）`;
    } else if (state.nearPlanet && state.nearPlanet.discovered) {
      prompt = `${state.nearPlanet.def.name} 的矿脉已采空，去下一颗行星。`;
    }
    text(prompt, 24, FIELD.height - 18, 15, PALETTE.text, 'left', 'alphabetic');
    text('M 静音 · P 暂停', FIELD.width - 24, FIELD.height - 18, 13, PALETTE.muted, 'right', 'alphabetic');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelBorder;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', 'alphabetic');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 118 + index * 32, 19, PALETTE.muted, 'center', 'alphabetic');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 20, PALETTE.gold, 'center', 'alphabetic');
  }

  function statLines(state, discovered) {
    return [
      `分数 ${state.score}　·　发现 ${discovered}/${PLANET_DEFS.length} 颗行星`,
      `开采矿石 ${Math.floor(state.minedTotal)}　·　出售 ${state.soldTotal}　·　用时 ${Math.floor(state.time)} 秒`,
    ];
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const discovered = state.planets.filter((planet) => planet.discovered).length;
    drawSky(state);
    drawAsteroids(state);
    for (const planet of state.planets) drawPlanet(planet);
    for (const station of state.stations) drawStation(state, station);
    drawCargo(state);
    drawBeam(state);
    drawShip(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('STARFALL SALVAGE', [
        '星陨打捞 —— 驾驶晨星号，点亮整幅星系图',
        '靠近行星按 E 扫描，按住 空格 开采矿石',
        '回空间站出售矿石换信用点，买燃料、修船体',
        `发现全部 ${PLANET_DEFS.length} 颗行星即胜利 · 小心小行星，别让燃料耗尽`,
        best > 0 ? `最高分 ${best}` : '',
      ], '按 空格 或点击开始');
      return;
    }
    drawHud(state, discovered);
    drawLog(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('已暂停', ['小行星和太阳风暴都在等你。'], '按 P 继续', PALETTE.panelBorder);
    } else if (screen === SCREEN_WIN) {
      drawPanel('星系图 100% · 打捞完成！', statLines(state, discovered), '按 空格 再来一局', PALETTE.gold);
    } else if (screen === SCREEN_OVER) {
      drawPanel('任务失败', [`${state.loseReason}。`, ...statLines(state, discovered)], '按 空格 再来一局', PALETTE.danger);
    } else {
      drawPrompt(state);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
