// Everything the player sees, painted on one canvas in the fixed 1280x720
// field: the garden beds with crops at every growth stage, the watering can
// in hand at the cursor, the seed and harvest inventories, the season's
// calendar strip, and the title, pause and season-report screens.
import {
  BED, CROPS, FIELD, FONT, MOISTURE_MIN, PALETTE, SEASONS, SEASON_DAYS, TOTAL_DAYS,
  GOAL_COINS, TOOLS, WEATHER,
} from './config.js';
import { seasonOf } from './world.js';
import { toolButtons } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Plot rectangles, shared by the renderer and the click handler. */
export function plotRect(col, row) {
  return {
    x: BED.x + col * (BED.plot + BED.gap),
    y: BED.y + row * (BED.plot + BED.gap),
    w: BED.plot,
    h: BED.plot,
  };
}

/** The pond the watering can refills from. */
export function pondRect() {
  return { x: 1020, y: 560, w: 220, h: 110 };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let time = 0;

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(str, x, y, size, color, align, weight) {
    ctx.fillStyle = color;
    ctx.font = `${weight || 400} ${size}px ${FONT}`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  /** Draw a \n-separated string one line at a time. Canvas fillText ignores \n. */
  function multiline(str, x, y, size, color, leading) {
    str.split('\n').forEach((line, i) => text(line, x, y + i * (leading || size + 4), size, color));
  }
  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
  }

  /** Draw one crop at growth 0..1, centred at (cx, baseY), sized s. */
  function drawCrop(crop, growth, cx, baseY, s, wilted, pest) {
    const stage = growth >= 1 ? 3 : growth >= 0.66 ? 2 : growth >= 0.33 ? 1 : 0;
    const sway = Math.sin(time * 1.6 + cx * 0.05) * 2;
    ctx.save();
    ctx.translate(cx + sway, baseY);
    if (wilted) {
      ctx.strokeStyle = '#8a6d3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-6, -14 * s); ctx.moveTo(0, 0); ctx.lineTo(5, -10 * s);
      ctx.stroke();
      ctx.restore();
      return;
    }
    // Stem.
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16 * s * (0.4 + growth * 0.6));
    ctx.stroke();
    if (stage === 0) {
      // Two tiny sprout leaves.
      ctx.fillStyle = crop.sprout;
      ctx.beginPath(); ctx.ellipse(-5 * s, -4 * s, 5 * s, 2.5 * s, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5 * s, -4 * s, 5 * s, 2.5 * s, 0.5, 0, Math.PI * 2); ctx.fill();
    } else if (stage === 1) {
      ctx.fillStyle = crop.leaf;
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(dir * 8 * s, -10 * s, 9 * s, 4.5 * s, dir * 0.6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (stage === 2) {
      ctx.fillStyle = crop.leaf;
      for (const dir of [-1, 0, 1]) {
        ctx.beginPath(); ctx.ellipse(dir * 9 * s, -13 * s, 9 * s, 5 * s, dir * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(0, -20 * s, 3.5 * s, 0, Math.PI * 2); ctx.fill();
    } else {
      // Mature: the crop's own fruit, drawn per shape.
      ctx.fillStyle = crop.leaf;
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(dir * 10 * s, -12 * s, 10 * s, 5 * s, dir * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = crop.fruit;
      if (crop.shape === 'flower') {
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(Math.cos(a) * 8 * s, -24 * s + Math.sin(a) * 8 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.arc(0, -24 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
      } else if (crop.shape === 'pumpkin') {
        ctx.beginPath(); ctx.ellipse(0, -14 * s, 13 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d14e00'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, -14 * s, 7 * s, 11 * s, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (crop.shape === 'stalk') {
        ctx.fillStyle = '#ffe066';
        roundRect(-6 * s, -34 * s, 12 * s, 20 * s, 5 * s); ctx.fill();
        ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 1;
        for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(-6 * s, (-30 + i * 6) * s); ctx.lineTo(6 * s, (-30 + i * 6) * s); ctx.stroke(); }
      } else if (crop.shape === 'berry') {
        for (const [dx, dy] of [[-6, -22], [5, -26], [0, -18]]) {
          ctx.fillStyle = crop.fruit;
          ctx.beginPath(); ctx.arc(dx * s, dy * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(dx * s - 1.5, dy * s - 1.5, 1.5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (crop.shape === 'root') {
        ctx.fillStyle = '#ff8c42';
        ctx.beginPath(); ctx.moveTo(-6 * s, -8 * s); ctx.lineTo(6 * s, -8 * s); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
      } else {
        // Leafy: a full head of leaves.
        ctx.fillStyle = crop.fruit;
        ctx.beginPath(); ctx.arc(0, -16 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = crop.leaf;
        ctx.beginPath(); ctx.arc(-6 * s, -12 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(6 * s, -12 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    if (pest) {
      // Aphids: two dark dots with legs, hopping on the leaves.
      ctx.fillStyle = '#222';
      const hop = Math.abs(Math.sin(time * 6 + cx)) * 4;
      ctx.beginPath(); ctx.arc(cx - 8, baseY - 26 * s - hop, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 9, baseY - 20 * s - hop, 3, 0, Math.PI * 2); ctx.fill();
      text('!', cx + 16, baseY - 34, 16, '#e5534b', 'center', 700);
    }
  }

  /** The watering can held at the cursor, tilted when watering. */
  function drawCan(x, y, watering) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(watering ? -0.5 : -0.15);
    ctx.fillStyle = '#3f8fbf';
    roundRect(-16, -12, 30, 22, 6); ctx.fill();
    ctx.fillStyle = '#2f6f9f';
    ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(30, -14); ctx.lineTo(32, -8); ctx.lineTo(14, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2f6f9f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-18, -1, 8, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    if (watering) {
      ctx.strokeStyle = 'rgba(79,195,247,0.9)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const dx = 34 + i * 5;
        ctx.beginPath(); ctx.moveTo(dx, -10); ctx.lineTo(dx + 4, 14 + i * 4); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCalendar(state, world) {
    const x0 = 300;
    const y0 = 96;
    const cw = 19;
    text('SEASON CALENDAR', x0, y0 - 12, 12, PALETTE.muted, 'left', 700);
    for (let d = 1; d <= TOTAL_DAYS; d += 1) {
      const s = seasonOf(d);
      const x = x0 + (d - 1) * (cw + 2);
      ctx.fillStyle = SEASONS[s].color;
      ctx.globalAlpha = d < state.day ? 0.35 : 1;
      roundRect(x, y0, cw, 22, 4); ctx.fill();
      ctx.globalAlpha = 1;
      if (d === state.day) {
        ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 2.5;
        roundRect(x - 1.5, y0 - 1.5, cw + 3, 25, 5); ctx.stroke();
      }
      if (state.weather[d - 1] === 2) text('☂', x + cw / 2, y0 + 12, 11, '#1d5f8a', 'center');
      else if (state.weather[d - 1] === 1) text('☁', x + cw / 2, y0 + 12, 11, '#555', 'center');
      if (d === 1 || d === 11 || d === 21) text(SEASONS[s].name.slice(0, 3), x, y0 + 34, 10, PALETTE.muted, 'left', 700);
    }
    const w = world.weatherToday();
    const shownDay = Math.min(state.day, TOTAL_DAYS);
    text(`${w.icon} Today: ${w.name}  •  Day ${shownDay} of ${TOTAL_DAYS}  •  ${SEASONS[seasonOf(state.day)].name}`, 940, y0 + 11, 13, PALETTE.text, 'left', 600);
  }

  function drawHUD(state, world, tool, cropIndex) {
    // Top bar.
    ctx.fillStyle = 'rgba(255,248,231,0.95)';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 64, FIELD.width, 2);
    text('🌻 Mallowmere Garden', 24, 24, 22, PALETTE.text, 'left', 800);
    text('Grow, water, harvest — reach the season goal!', 24, 48, 12, PALETTE.muted);
    text(`🪙 ${state.coins}`, 560, 32, 22, '#8a6d00', 'left', 800);
    text(`Goal ${GOAL_COINS}  •  Score ${world.score()}`, 700, 32, 15, PALETTE.text, 'left', 600);
    // Energy bar.
    text('Energy', 940, 24, 12, PALETTE.muted, 'left', 700);
    ctx.fillStyle = '#e0d5bd';
    roundRect(940, 32, 140, 12, 6); ctx.fill();
    ctx.fillStyle = state.energy > 6 ? '#69b455' : '#e5534b';
    roundRect(940, 32, 140 * (state.energy / 24), 12, 6); ctx.fill();
    text(`${state.energy}/24`, 1088, 38, 12, PALETTE.text);
    // Sleep button.
    ctx.fillStyle = '#3f6fb5';
    roundRect(1150, 16, 106, 32, 8); ctx.fill();
    text('🌙 Sleep (N)', 1203, 33, 14, '#fff', 'center', 700);

    drawCalendar(state, world);

    // Left: tools.
    text('TOOLS', 24, 132, 12, PALETTE.muted, 'left', 700);
    for (const b of toolButtons()) {
      const t = TOOLS.find((v) => v.id === b.tool);
      const active = tool === b.tool;
      ctx.fillStyle = active ? '#ffe9a8' : PALETTE.panel;
      ctx.strokeStyle = active ? '#e07840' : PALETTE.panelEdge;
      ctx.lineWidth = active ? 3 : 2;
      roundRect(b.x, b.y, b.w, b.h, 8); ctx.fill(); ctx.stroke();
      const icon = b.tool === 'plant' ? '🌱' : b.tool === 'can' ? '🚰' : b.tool === 'harvest' ? '🧺' : b.tool === 'hoe' ? '⛏️' : '✨';
      text(`${icon} ${t.name}`, b.x + 10, b.y + 25, 13, PALETTE.text, 'left', active ? 700 : 400);
      text(`[${t.key}]`, b.x + b.w - 10, b.y + 25, 11, PALETTE.muted, 'right');
    }
    // Seed shop.
    text('SEED SHOP — click to buy', 24, 452, 12, PALETTE.muted, 'left', 700);
    CROPS.forEach((crop, i) => {
      const y = 466 + i * 34;
      const selected = tool === 'plant' && cropIndex === i;
      ctx.fillStyle = selected ? '#ffe9a8' : PALETTE.panel;
      ctx.strokeStyle = selected ? '#e07840' : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 3 : 1.5;
      roundRect(24, y, 236, 30, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(40, y + 15, 6, 0, Math.PI * 2); ctx.fill();
      text(`${i + 1} ${crop.name}`, 54, y + 16, 13, PALETTE.text, 'left', selected ? 700 : 400);
      text(`have ${state.seeds[crop.id] || 0} · ${crop.cost}🪙`, 250, y + 16, 12, PALETTE.muted, 'right');
    });
    text('Fertilizer: have ' + state.fertilizer + ' · 6🪙 each — click to buy', 24, 684, 12, PALETTE.muted, 'left', 600);

    // Right: harvest basket.
    panel(1000, 150, 256, 300);
    text('🧺 HARVEST BASKET', 1020, 172, 13, PALETTE.text, 'left', 800);
    let hy = 198;
    let any = false;
    for (const crop of CROPS) {
      const n = state.harvest[crop.id] || 0;
      if (n > 0) {
        any = true;
        ctx.fillStyle = crop.fruit;
        ctx.beginPath(); ctx.arc(1032, hy, 6, 0, Math.PI * 2); ctx.fill();
        text(`${crop.name} ×${n}`, 1046, hy, 13, PALETTE.text);
        text(`${n * crop.sell}🪙`, 1236, hy, 13, PALETTE.muted, 'right');
        hy += 24;
      }
    }
    if (!any) multiline('Nothing harvested yet.\nHarvest ripe crops, then sell.', 1020, 204, 13, PALETTE.muted, 18);
    const value = world.harvestValue();
    ctx.fillStyle = '#3f6fb5';
    roundRect(1020, 400, 216, 32, 8); ctx.fill();
    text(`Sell all — ${value}🪙 (S)`, 1128, 417, 14, '#fff', 'center', 700);
    multiline('Ripe crops glow gold.\nOut-of-season crops grow\nhalf as fast and may wilt\nif left dry.', 1020, 456, 12, PALETTE.muted, 17);
    // Log.
    state.log.forEach((line, i) => {
      text(line, 300, 640 + i * 18, 12, i === 0 ? PALETTE.text : PALETTE.muted, 'left', i === 0 ? 600 : 400);
    });
  }

  function drawGarden(state, world, input, tool) {
    // Grass, path and pond.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 64, FIELD.width, FIELD.height - 64);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const x = ((i * 173) % 1240) + 20;
      const y = 90 + ((i * 97) % 560);
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    }
    const pond = pondRect();
    ctx.fillStyle = PALETTE.pond;
    roundRect(pond.x, pond.y, pond.w, pond.h, 40); ctx.fill();
    ctx.fillStyle = '#8fd0f0';
    roundRect(pond.x + 14, pond.y + 12, pond.w - 28, pond.h - 50, 30); ctx.fill();
    text('💧 Pond — click to refill can', pond.x + pond.w / 2, pond.y + pond.h - 14, 12, '#1d5f8a', 'center', 700);
    ctx.fillStyle = '#3f9e4d';
    ctx.beginPath(); ctx.ellipse(pond.x + 60, pond.y + 32, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(pond.x + 150, pond.y + 44, 11, 5, 0, 0, Math.PI * 2); ctx.fill();

    // Beds.
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const plot = state.plots[row * 8 + col];
        const r = plotRect(col, row);
        const wet = plot.moisture > MOISTURE_MIN;
        ctx.fillStyle = plot.crop < 0 ? '#a9713f' : wet ? PALETTE.soilWet : PALETTE.soilDry;
        roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 2;
        roundRect(r.x, r.y, r.w, r.h, 10); ctx.stroke();
        // Moisture dots.
        ctx.fillStyle = wet ? '#4fc3f7' : '#d9c49a';
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath(); ctx.arc(r.x + 12 + i * 8, r.y + r.h - 8, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        if (plot.weed) {
          ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 2;
          for (const dx of [-14, 0, 14]) {
            ctx.beginPath(); ctx.moveTo(r.x + r.w / 2 + dx, r.y + r.h - 12);
            ctx.lineTo(r.x + r.w / 2 + dx - 4, r.y + r.h - 30); ctx.moveTo(r.x + r.w / 2 + dx, r.y + r.h - 12);
            ctx.lineTo(r.x + r.w / 2 + dx + 4, r.y + r.h - 28); ctx.stroke();
          }
          text('weed!', r.x + r.w / 2, r.y + 12, 10, '#e8f5e9', 'center', 700);
        }
        if (plot.crop >= 0) {
          const crop = CROPS[plot.crop];
          const mature = world.isMature(plot);
          if (mature) {
            ctx.fillStyle = 'rgba(255,217,59,0.35)';
            roundRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12); ctx.fill();
          }
          drawCrop(crop, plot.growth, r.x + r.w / 2, r.y + r.h - 14, 1, plot.wilted, plot.pest);
          if (plot.sparkle > 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            ctx.beginPath(); ctx.arc(r.x + 14, r.y + 14, 3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(r.x + r.w - 16, r.y + 20, 2, 0, Math.PI * 2); ctx.fill();
          }
          if (!world.inSeason(crop) && !plot.wilted) text('❄ out of season', r.x + r.w / 2, r.y + 12, 9, '#fff', 'center', 700);
        }
      }
    }

    // Hover highlight + the tool in hand.
    const p = input.state;
    const hover = plotFromPoint(p.x, p.y);
    if (hover) {
      const r = plotRect(hover.col, hover.row);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      roundRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12); ctx.stroke();
      const plot = state.plots[hover.row * 8 + hover.col];
      const info = plot.crop >= 0
        ? `${CROPS[plot.crop].name} — ${plot.wilted ? 'wilted' : world.isMature(plot) ? 'RIPE! harvest it' : `${Math.floor(plot.growth * 100)}% grown`} · water ${Math.round(plot.moisture)}%`
        : plot.weed ? 'Weeds — hoe them away' : 'Empty soil — plant a seed';
      text(info, r.x + r.w / 2, r.y - 10, 12, '#fff', 'center', 700);
    }
    if (tool === 'can') drawCan(p.x, p.y, p.down);
    else if (tool === 'harvest') { ctx.font = '28px serif'; ctx.fillText('🧺', p.x - 14, p.y + 10); }
    else if (tool === 'hoe') { ctx.font = '28px serif'; ctx.fillText('⛏️', p.x - 14, p.y + 10); }
    else if (tool === 'fertilizer') { ctx.font = '28px serif'; ctx.fillText('✨', p.x - 14, p.y + 10); }
    else if (tool === 'plant') {
      const crop = CROPS[input.state.crop];
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
      text(crop.name, p.x + 14, p.y, 12, '#fff', 'left', 700);
    }
    // Can gauge.
    text(`🚰 Can ${state.can}/${12}`, 1020, 540, 13, PALETTE.text, 'left', 700);
    ctx.fillStyle = '#e0d5bd';
    roundRect(1020, 548, 120, 8, 4); ctx.fill();
    ctx.fillStyle = PALETTE.water;
    roundRect(1020, 548, 120 * (state.can / 12), 8, 4); ctx.fill();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = '#1d4d2b';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#2e7d32';
    for (let i = 0; i < 24; i += 1) {
      const x = (i * 97) % 1280;
      ctx.beginPath(); ctx.ellipse(x, 700, 60, 26, 0, 0, Math.PI * 2); ctx.fill();
    }
    text('🌻', 640, 150, 90, '#fff', 'center');
    text('Mallowmere Garden', 640, 250, 56, '#fff8e7', 'center', 800);
    text('A season of planting, watering and harvesting', 640, 300, 20, '#c8e6c9', 'center');
    text('Plant seeds in the beds, keep the soil wet with your watering can,', 640, 350, 16, '#e8f5e9', 'center');
    text('shoo pests, pull weeds — and reach 200 coins before Autumn ends.', 640, 374, 16, '#e8f5e9', 'center');
    ctx.fillStyle = '#fff8e7';
    roundRect(490, 410, 300, 56, 12); ctx.fill();
    text('▶  Click or press Enter to play', 640, 439, 18, '#2e7d32', 'center', 700);
    text('Mouse to tend the garden  •  1–6 seeds  •  7 can  •  8 harvest  •  9 hoe  •  0 fertilizer', 640, 500, 14, '#a5d6a7', 'center');
    text('N sleep  •  S sell harvest  •  P pause  •  M mute', 640, 526, 14, '#a5d6a7', 'center');
    if (best > 0) text(`Best score so far: ${best} coins`, 640, 580, 16, '#ffd93b', 'center', 700);
    text('An original garden — no borrowed names, art or music.', 640, 640, 12, '#81c784', 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,30,20,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('Paused', 640, 320, 48, '#fff', 'center', 800);
    text('Press P or Esc to keep gardening', 640, 380, 18, '#e8f5e9', 'center');
  }

  function drawOver(state, world, best) {
    ctx.fillStyle = 'rgba(20,30,20,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(390, 150, 500, 420);
    text(state.won ? '🎉 Season Complete!' : '🍂 Season Over', 640, 200, 34, PALETTE.text, 'center', 800);
    text(`Rank: ${state.rank}`, 640, 250, 22, '#2e7d32', 'center', 700);
    text(`Coins: ${state.coins}   •   Unsold harvest value: ${world.harvestValue()}`, 640, 296, 16, PALETTE.text, 'center');
    text(`Final score: ${world.score()}  (goal was ${GOAL_COINS})`, 640, 326, 18, PALETTE.text, 'center', 700);
    text(`Crops planted: ${state.plantedTotal}   •   Crops harvested: ${state.harvestedTotal}`, 640, 360, 15, PALETTE.muted, 'center');
    text(`Coins earned from selling: ${state.earnedTotal}`, 640, 388, 15, PALETTE.muted, 'center');
    if (world.score() > best) text('★ New best score!', 640, 424, 18, '#e07840', 'center', 700);
    ctx.fillStyle = '#2e7d32';
    roundRect(490, 460, 300, 52, 12); ctx.fill();
    text('↻  Play again (Enter)', 640, 487, 18, '#fff', 'center', 700);
  }

  function draw(state, world, input, screen, best, tool, cropIndex, dt) {
    time += dt;
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) { drawTitle(state, best); return; }
    drawGarden(state, world, input, tool);
    drawHUD(state, world, tool, cropIndex);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, world, best);
  }

  return { draw, plotRect, pondRect };
}

/** Which plot a logical point falls on, or null. */
export function plotFromPoint(x, y) {
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const r = plotRect(col, row);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return { col, row };
    }
  }
  return null;
}

/** Which seed-shop row a point falls on, or -1. */
export function shopRowAt(x, y) {
  for (let i = 0; i < CROPS.length; i += 1) {
    const ry = 466 + i * 34;
    if (x >= 24 && x < 260 && y >= ry && y < ry + 30) return i;
  }
  return -1;
}
