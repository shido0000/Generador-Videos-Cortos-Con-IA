import { ENVIRONMENT_PALETTES } from './presets';
import {
  BASE_HEIGHT,
  BASE_WIDTH,
  CameraType,
  EnvironmentType,
  FPS,
  IRIS_TRANSITION_SEC,
  MoodType,
  OverlayType,
  PropType,
  ScenePalette,
  SceneSpec,
  VideoProject,
  computeTimings,
} from './types';

const TAU = Math.PI * 2;

let cachedSubtitleFont: string | null = null;
function getSubtitleFontFamily(): string {
  if (cachedSubtitleFont) return cachedSubtitleFont;
  if (typeof window !== 'undefined' && typeof getComputedStyle === 'function') {
    const val = getComputedStyle(document.documentElement)
      .getPropertyValue('--font-subtitle')
      .trim();
    if (val) {
      cachedSubtitleFont = `${val}, Poppins, sans-serif`;
      return cachedSubtitleFont;
    }
  }
  return 'Poppins, ui-sans-serif, system-ui, sans-serif';
}

function clamp(v: number, a = 0, b = 1): number {
  return Math.max(a, Math.min(b, v));
}

function ease(v: number): number {
  const x = clamp(v);
  return x * x * (3 - 2 * x);
}

function back(v: number): number {
  const x = clamp(v) - 1;
  return 1 + x * x * (2.7 * x + 1.7);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgba(hex: string, a = 1): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${clamp(a)})`;
}

function seededRandom(seed: number): () => number {
  let s = (Math.floor(seed * 10000) || 1) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circ(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  hex: string,
  a = 1
) {
  if (r <= 0.1 || a <= 0.005) return;
  ctx.fillStyle = rgba(hex, a);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  hex: string,
  a = 0.8
) {
  if (r <= 0.5 || a <= 0.005) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(hex, a));
  g.addColorStop(1, rgba(hex, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function gradRect(
  ctx: CanvasRenderingContext2D,
  y0: number,
  y1: number,
  topHex: string,
  bottomHex: string
) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, topHex);
  g.addColorStop(1, bottomHex);
  ctx.fillStyle = g;
  ctx.fillRect(-350, y0, BASE_WIDTH + 700, y1 - y0);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

type Pt = [number, number];

function bez(p: [Pt, Pt, Pt, Pt], u: number): Pt {
  const [a, b, d, e] = p;
  const v = 1 - u;
  return [
    v ** 3 * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * d[0] + u ** 3 * e[0],
    v ** 3 * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * d[1] + u ** 3 * e[1],
  ];
}

function drawBezPath(
  ctx: CanvasRenderingContext2D,
  p: [Pt, Pt, Pt, Pt],
  u: number,
  w: number,
  hex: string,
  a = 1
) {
  if (u <= 0.01 || a <= 0.005) return;
  ctx.strokeStyle = rgba(hex, a);
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0][0], p[0][1]);
  const steps = 40;
  for (let i = 1; i <= steps; i++) {
    const pt = bez(p, (u * i) / steps);
    ctx.lineTo(pt[0], pt[1]);
  }
  ctx.stroke();
}

function applyCamera(
  ctx: CanvasRenderingContext2D,
  cam: CameraType,
  p: number
) {
  const e = ease(p);
  if (cam === 'zoom_out') {
    const z = 1.32 - 0.32 * ease(p * 1.25);
    ctx.translate(540, 960);
    ctx.scale(z, z);
    ctx.translate(-540, -(740 + 220 * e));
  } else if (cam === 'pan_down') {
    const z = 1.26 - 0.26 * ease(p * 1.35);
    ctx.translate(540, 960);
    ctx.scale(z, z);
    ctx.translate(-540, -(1040 - 80 * ease(p * 1.35)));
  } else if (cam === 'pan_up') {
    const z = 1.18 - 0.14 * e;
    ctx.translate(540, 960);
    ctx.scale(z, z);
    ctx.translate(-540, -(860 + 100 * e));
  } else if (cam === 'gentle_drift') {
    const z = 1.02 + 0.03 * Math.sin(p * Math.PI);
    ctx.translate(540, 960);
    ctx.scale(z, z);
    ctx.translate(-540, -960);
  } else {
    // zoom_in
    const z = 1 + 0.075 * e;
    ctx.translate(540, 960);
    ctx.scale(z, z);
    ctx.translate(-540, -960);
  }
}

/* ==================== ENVIRONMENTS ==================== */

function drawClouds(
  ctx: CanvasRenderingContext2D,
  t: number,
  color = '#FFFFFF',
  alpha = 0.85
) {
  const defs: Array<[number, number, number]> = [
    [100, 300, 1],
    [600, 520, 0.7],
    [950, 130, 0.85],
  ];
  defs.forEach(([bx, by, s], i) => {
    const x = ((bx + t * (14 + i * 7)) % 1500) - 200;
    const puffs: Array<[number, number, number]> = [
      [0, 0, 60],
      [65, -28, 75],
      [140, 0, 58],
      [70, 14, 70],
    ];
    for (const [dx, dy, r] of puffs) {
      circ(ctx, x + dx * s, by + dy * s, r * s, color, alpha);
    }
  });
}

function drawHills(
  ctx: CanvasRenderingContext2D,
  gy: number,
  colors: [string, string],
  offsets: [number, number],
  amps: [number, number]
) {
  for (let k = 0; k < 2; k++) {
    ctx.fillStyle = colors[k];
    ctx.beginPath();
    ctx.moveTo(-350, gy + 12);
    for (let x = -350; x <= BASE_WIDTH + 350; x += 32) {
      const y = gy - offsets[k] + amps[k] * Math.sin(x / 190 + k * 2.4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(BASE_WIDTH + 350, gy + 12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGrass(ctx: CanvasRenderingContext2D, gy: number, t: number) {
  const r = seededRandom(9);
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  for (let i = 0; i < 110; i++) {
    const x = -60 + r() * (BASE_WIDTH + 120);
    const h = 20 + r() * 38;
    const s = Math.sin(t * 2.2 + x / 120) * 9;
    ctx.strokeStyle = i % 2 ? '#5AAA38' : '#86D152';
    ctx.beginPath();
    ctx.moveTo(x, gy + 8);
    ctx.bezierCurveTo(x, gy - h * 0.5, x + s * 0.4, gy - h * 0.8, x + s, gy - h);
    ctx.stroke();
  }
}

function drawEnvironment(
  ctx: CanvasRenderingContext2D,
  env: EnvironmentType,
  gy: number,
  t: number,
  pal: ScenePalette
) {
  // Sky
  gradRect(ctx, -900, gy + 12, pal.skyTop, pal.skyBottom);

  if (env === 'forest') {
    glow(ctx, 860, 260, 330, '#FFF2A8', 0.9);
    circ(ctx, 860, 260, 90, '#FFE566');
    drawClouds(ctx, t, '#FFFFFF', 0.85);
    drawHills(ctx, gy, ['#8FCF9B', '#62B277'], [260, 150], [70, 55]);
  } else if (env === 'night_sky' || env === 'space') {
    const r = seededRandom(env === 'space' ? 42 : 77);
    for (let i = 0; i < (env === 'space' ? 95 : 55); i++) {
      const sx = -200 + r() * (BASE_WIDTH + 400);
      const sy = -200 + r() * (gy + 120);
      const sr = 2 + r() * 5.5;
      const tw = 0.45 + 0.55 * Math.sin(t * 2.4 + i * 1.9);
      circ(ctx, sx, sy, sr, i % 5 === 0 ? '#FFEFA8' : '#FFFFFF', tw);
    }
    if (env === 'space') {
      glow(ctx, 260, 340, 420, '#7B3CFF', 0.35);
      glow(ctx, 880, 620, 360, '#14DCC8', 0.22);
      // Distant ringed planet
      ctx.save();
      ctx.translate(870, 260);
      ctx.rotate(-0.25);
      circ(ctx, 0, 0, 74, '#F4A261', 0.9);
      circ(ctx, -20, -18, 42, '#FFD29E', 0.35);
      ctx.strokeStyle = rgba('#FFE5B4', 0.65);
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, 128, 28, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    } else {
      glow(ctx, 840, 250, 260, '#DDE7FF', 0.55);
      circ(ctx, 840, 250, 76, '#F4F7FF');
      circ(ctx, 872, 232, 62, pal.skyTop, 0.85);
      drawHills(ctx, gy, ['#303667', '#20264C'], [240, 130], [65, 48]);
    }
  } else if (env === 'ocean') {
    glow(ctx, 540, 120, 440, '#FFFFFF', 0.55);
    drawClouds(ctx, t * 0.7, '#FFFFFF', 0.65);
    // Sun rays piercing underwater
    for (let i = 0; i < 5; i++) {
      const rx = 120 + i * 210 + Math.sin(t * 0.8 + i) * 35;
      ctx.fillStyle = rgba('#9DF7FF', 0.08);
      ctx.beginPath();
      ctx.moveTo(rx - 40, gy);
      ctx.lineTo(rx + 60, gy);
      ctx.lineTo(rx + 220, BASE_HEIGHT + 300);
      ctx.lineTo(rx - 140, BASE_HEIGHT + 300);
      ctx.closePath();
      ctx.fill();
    }
  } else if (env === 'city') {
    glow(ctx, 860, 240, 260, '#FFE9A8', 0.75);
    circ(ctx, 860, 240, 72, '#FFE066');
    drawClouds(ctx, t * 0.9, '#FFFFFF', 0.8);
    const r = seededRandom(33);
    for (let i = 0; i < 14; i++) {
      const bw = 95 + r() * 75;
      const bh = 160 + r() * 290;
      const bx = -140 + i * 95;
      ctx.fillStyle = i % 2 ? '#8EA4C2' : '#7389A8';
      ctx.fillRect(bx, gy - bh, bw, bh + 12);
      // Windows
      ctx.fillStyle = rgba('#FFF4BF', 0.65);
      for (let wy = gy - bh + 28; wy < gy - 32; wy += 42) {
        for (let wx = bx + 18; wx < bx + bw - 24; wx += 30) {
          if (r() > 0.35) ctx.fillRect(wx, wy, 14, 22);
        }
      }
    }
  } else if (env === 'lab') {
    // Clean geometric technical grid
    ctx.strokeStyle = rgba('#2E86F0', 0.09);
    ctx.lineWidth = 2;
    for (let x = -200; x <= BASE_WIDTH + 200; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, -400);
      ctx.lineTo(x, gy);
      ctx.stroke();
    }
    for (let y = -400; y <= gy; y += 80) {
      ctx.beginPath();
      ctx.moveTo(-200, y);
      ctx.lineTo(BASE_WIDTH + 200, y);
      ctx.stroke();
    }
    glow(ctx, 540, 420, 460, '#FFFFFF', 0.7);
  } else if (env === 'desert') {
    glow(ctx, 840, 290, 360, '#FFE099', 0.9);
    circ(ctx, 840, 290, 108, '#FFF0A6');
    drawHills(ctx, gy, ['#F0B873', '#DD914B'], [220, 120], [82, 58]);
  } else if (env === 'body') {
    // Soft floating bokeh cells in warm pink atmosphere
    const r = seededRandom(88);
    for (let i = 0; i < 18; i++) {
      const bx = -100 + r() * (BASE_WIDTH + 200) + Math.sin(t + i) * 24;
      const by = 100 + r() * (gy - 160) + Math.cos(t * 0.8 + i) * 18;
      circ(ctx, bx, by, 28 + r() * 48, '#FF8FA3', 0.18);
    }
  }

  // Ground cross-section
  gradRect(ctx, gy, BASE_HEIGHT + 700, pal.groundTop, pal.groundBottom);

  // Underground details (pebbles / strata / ocean sand / circuit traces)
  const r = seededRandom(5);
  if (env === 'ocean') {
    // Animated wave crest along gy
    ctx.fillStyle = pal.surfaceBand;
    ctx.beginPath();
    ctx.moveTo(-350, gy + 50);
    for (let x = -350; x <= BASE_WIDTH + 350; x += 28) {
      const y = gy + Math.sin(x / 90 + t * 2.5) * 16;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(BASE_WIDTH + 350, gy + 50);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 40; i++) {
      circ(
        ctx,
        -80 + r() * (BASE_WIDTH + 160),
        gy + 120 + r() * 900,
        4 + r() * 10,
        '#7ADBF0',
        0.2
      );
    }
  } else if (env === 'space') {
    ctx.fillStyle = pal.surfaceBand;
    ctx.beginPath();
    ctx.ellipse(540, gy + 140, 960, 175, 0, Math.PI, TAU);
    ctx.fill();
    for (let i = 0; i < 30; i++) {
      circ(
        ctx,
        -60 + r() * (BASE_WIDTH + 120),
        gy + 90 + r() * 900,
        8 + r() * 24,
        '#363166',
        0.35
      );
    }
  } else {
    for (let i = 0; i < 100; i++) {
      circ(
        ctx,
        -100 + r() * (BASE_WIDTH + 200),
        gy + 80 + r() * 1050,
        5 + r() * 13,
        env === 'city' ? '#94A3B8' : env === 'body' ? '#FF9EB0' : '#A0704C',
        0.28
      );
    }
    ctx.fillStyle = pal.surfaceBand;
    ctx.fillRect(-350, gy - 6, BASE_WIDTH + 700, 44);
  }
}

/* ==================== FACE SYSTEM ==================== */

function drawFace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  mood: MoodType,
  seed = 1
) {
  if (mood === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const blink = (t + seed * 0.7) % 3.1 < 0.12 ? 0.12 : 1;
  const lx = Math.sin(t * 0.9 + seed) * 7;

  for (const k of [-66, 66]) {
    ctx.save();
    ctx.translate(k, 0);
    ctx.scale(1, blink);
    circ(ctx, 0, 0, 42, '#FFFFFF');
    circ(ctx, lx, 3, 22, '#222233');
    circ(ctx, lx + 8, -7, 8, '#FFFFFF');
    ctx.restore();
  }

  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3A2015';

  if (mood === 'happy') {
    ctx.beginPath();
    ctx.arc(0, 45, 48, 0.25, Math.PI - 0.25);
    ctx.stroke();
    for (const k of [-125, 125]) {
      circ(ctx, k, 55, 25, '#FF8FA0', 0.6);
    }
  } else if (mood === 'wow') {
    ctx.save();
    ctx.translate(0, 88);
    ctx.scale(1, 1.3);
    circ(ctx, 0, 0, 24 + 4 * Math.sin(t * 7), '#3A2015');
    ctx.restore();
  } else if (mood === 'focused') {
    ctx.beginPath();
    ctx.moveTo(-36, 74);
    ctx.lineTo(36, 74);
    ctx.stroke();
    for (const [k, d] of [
      [-66, 1],
      [66, -1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(k - 32, -52);
      ctx.lineTo(k + 32, -52 - d * 12);
      ctx.stroke();
    }
  } else {
    // sad
    ctx.beginPath();
    ctx.moveTo(-48, 102);
    ctx.bezierCurveTo(-20, 68, 20, 68, 48, 102);
    ctx.stroke();
    for (const [k, d] of [
      [-66, 1],
      [66, -1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(k - 35, -52 - d * 8);
      ctx.lineTo(k + 35, -52 - d * 28);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ==================== ROOTS & NETWORK ==================== */

function drawRoots(
  ctx: CanvasRenderingContext2D,
  x: number,
  gy: number,
  s = 1,
  color = '#C08D5C'
) {
  const arms: Array<[number, number]> = [
    [-230, 230],
    [-100, 360],
    [60, 390],
    [210, 250],
  ];
  for (const [ex, ey] of arms) {
    drawBezPath(
      ctx,
      [
        [x, gy],
        [x + ex * 0.1 * s, gy + ey * 0.6 * s],
        [x + ex * 0.8 * s, gy + ey * 0.4 * s],
        [x + ex * s, gy + ey * s],
      ],
      1,
      26 * s,
      color
    );
    drawBezPath(
      ctx,
      [
        [x + ex * 0.45 * s, gy + ey * 0.5 * s],
        [x + ex * 0.7 * s, gy + ey * 0.6 * s],
        [x + ex * 0.6 * s, gy + ey * 0.9 * s],
        [x + ex * 0.8 * s, gy + ey * 1.05 * s],
      ],
      1,
      10 * s,
      color
    );
  }
}

function drawNetwork(
  ctx: CanvasRenderingContext2D,
  xs: number[],
  gy: number,
  t: number,
  grow: number,
  orbColor: string,
  alpha = 1,
  rev = false
) {
  let i = 0;
  for (let idx = 0; idx < xs.length - 1; idx++) {
    const a = xs[idx];
    const b = xs[idx + 1];
    for (const dep of [170, 330, 460]) {
      const p: [Pt, Pt, Pt, Pt] = [
        [a + 40, gy + dep * 0.55],
        [a + (b - a) * 0.3, gy + dep * 1.25],
        [a + (b - a) * 0.7, gy + dep * 0.6],
        [b - 40, gy + dep * 0.7],
      ];
      drawBezPath(ctx, p, grow, 24, '#3CE8D0', 0.18 * alpha);
      drawBezPath(ctx, p, grow, 7, '#8CFFF0', alpha);
      for (let k = 0; k < 3; k++) {
        let u = (t * 0.38 + k / 3 + i * 0.17) % 1;
        if (rev) u = 1 - u;
        if (u < grow) {
          const [px, py] = bez(p, u);
          glow(ctx, px, py, 46, orbColor, 0.85 * alpha);
          circ(ctx, px, py, 11, '#FFFFFF', alpha);
        }
      }
      i++;
    }
  }
}

/* ==================== CHARACTER PROPS (26+) ==================== */

function drawTree(
  ctx: CanvasRenderingContext2D,
  s: number,
  t: number,
  mood: MoodType,
  seed: number
) {
  const r = seededRandom(seed);
  const sw = Math.sin(t * 1.4 + seed) * 0.022;

  ctx.save();
  ctx.scale(s, s);
  const tg = ctx.createLinearGradient(-70, 0, 70, 0);
  tg.addColorStop(0, '#9E6B40');
  tg.addColorStop(1, '#5C3821');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-92, 12);
  ctx.bezierCurveTo(-35, -30, -45, -200, -34, -360);
  ctx.lineTo(34, -360);
  ctx.bezierCurveTo(45, -200, 35, -30, 92, 12);
  ctx.closePath();
  ctx.fill();

  ctx.rotate(sw);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6B4226';
  ctx.lineWidth = 30;
  for (const dx of [-130, 130]) {
    ctx.beginPath();
    ctx.moveTo(0, -260);
    ctx.bezierCurveTo(dx * 0.4, -300, dx * 0.8, -320, dx, -390);
    ctx.stroke();
  }

  const blobs: Array<[number, number, number]> = [
    [-170, -410, 125],
    [175, -405, 125],
    [-105, -545, 135],
    [110, -550, 135],
    [0, -630, 140],
    [0, -430, 175],
    [-60, -350, 95],
    [75, -355, 95],
  ];
  const layers: Array<[string, number, number]> = [
    ['#246B3C', 14, 1.04],
    ['#35964F', 0, 1],
    ['#52B560', -22, 0.76],
  ];
  for (const [hex, off, k] of layers) {
    blobs.forEach(([bx, by, br], i) => {
      const w = Math.sin(t * 2 + i * 1.3 + seed) * 7;
      circ(ctx, bx + w + off * 0.3, by + off + Math.cos(t * 1.7 + i) * 4, br * k, hex);
    });
  }
  for (let i = 0; i < 65; i++) {
    const a = r() * TAU;
    const q = Math.sqrt(r());
    const lx = Math.cos(a) * q * 250 + Math.sin(t * 3 + i) * 5;
    const ly = -490 + Math.sin(a) * q * 220;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + Math.sin(t * 2.5 + i) * 0.3);
    ctx.scale(1, 0.5);
    circ(ctx, 0, 0, 23, i % 3 ? '#8BD96C' : '#1F7A43', 0.75);
    ctx.restore();
  }
  drawFace(ctx, 0, -445, 1, t, mood, seed);
  ctx.restore();
}

function drawGenericProp(
  ctx: CanvasRenderingContext2D,
  prop: PropType,
  s: number,
  t: number,
  mood: MoodType,
  seed: number
) {
  if (prop === 'tree') {
    drawTree(ctx, s, t, mood, seed);
    return;
  }

  const bob = Math.sin(t * 2.2 + seed) * 14;
  ctx.save();
  ctx.scale(s, s);
  ctx.translate(0, -340 + bob);

  if (prop === 'planet') {
    glow(ctx, 0, 0, 280, '#5EC8FF', 0.35);
    ctx.strokeStyle = rgba('#FFE5B4', 0.8);
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.ellipse(0, 0, 290, 62, -0.22, Math.PI, TAU);
    ctx.stroke();
    circ(ctx, 0, 0, 195, '#3B82F6');
    circ(ctx, -60, -55, 68, '#60A5FA', 0.7);
    circ(ctx, 78, 52, 52, '#34D399', 0.85);
    circ(ctx, -72, 62, 46, '#34D399', 0.75);
    ctx.strokeStyle = rgba('#FFE5B4', 0.9);
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.ellipse(0, 0, 290, 62, -0.22, 0, Math.PI);
    ctx.stroke();
    drawFace(ctx, 0, -10, 0.9, t, mood, seed);
  } else if (prop === 'brain') {
    glow(ctx, 0, 0, 280, '#FF8FA3', 0.3);
    const lobes: Array<[number, number, number]> = [
      [-115, -35, 108],
      [115, -35, 108],
      [-70, -110, 98],
      [70, -110, 98],
      [-105, 65, 92],
      [105, 65, 92],
      [0, -10, 130],
    ];
    for (const [bx, by, br] of lobes) circ(ctx, bx, by + 12, br, '#E06088');
    for (const [bx, by, br] of lobes) circ(ctx, bx, by, br * 0.94, '#FF94B2');
    for (const [bx, by, br] of lobes) circ(ctx, bx - 10, by - 14, br * 0.55, '#FFB8CC', 0.7);
    ctx.strokeStyle = '#D94D77';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, -165);
    ctx.lineTo(0, -60);
    ctx.stroke();
    drawFace(ctx, 0, -10, 0.88, t, mood, seed);
  } else if (prop === 'heart') {
    const beat = 1 + 0.05 * Math.pow(Math.max(0, Math.sin(t * 5.2)), 4);
    ctx.scale(beat, beat);
    glow(ctx, 0, 0, 280, '#FF4D6D', 0.32);
    ctx.fillStyle = '#E63956';
    ctx.beginPath();
    ctx.moveTo(0, 195);
    ctx.bezierCurveTo(-240, 60, -240, -150, -105, -165);
    ctx.bezierCurveTo(-30, -172, 0, -105, 0, -90);
    ctx.bezierCurveTo(0, -105, 30, -172, 105, -165);
    ctx.bezierCurveTo(240, -150, 240, 60, 0, 195);
    ctx.fill();
    circ(ctx, -95, -80, 38, '#FF8FA3', 0.55);
    drawFace(ctx, 0, -20, 0.88, t, mood, seed);
  } else if (prop === 'octopus') {
    // Tentacles
    ctx.strokeStyle = '#9D4EDD';
    ctx.lineWidth = 42;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const sw = Math.sin(t * 3 + i) * 28;
      ctx.beginPath();
      ctx.moveTo(i * 46, 90);
      ctx.bezierCurveTo(i * 75, 190, i * 115 + sw, 230, i * 125 + sw * 1.4, 290);
      ctx.stroke();
    }
    circ(ctx, 0, -35, 178, '#7B2CBF');
    circ(ctx, 0, -52, 165, '#9D4EDD');
    circ(ctx, -58, -110, 42, '#C77DFF', 0.55);
    drawFace(ctx, 0, -22, 0.9, t, mood, seed);
  } else if (prop === 'whale') {
    glow(ctx, 0, 0, 270, '#5EC8FF', 0.25);
    // Tail
    const wag = Math.sin(t * 3) * 18;
    ctx.fillStyle = '#1D6FA5';
    ctx.beginPath();
    ctx.moveTo(185, 10);
    ctx.lineTo(295, -75 + wag);
    ctx.quadraticCurveTo(265, 10, 295, 95 + wag);
    ctx.closePath();
    ctx.fill();
    // Body
    ctx.fillStyle = '#2589C8';
    ctx.beginPath();
    ctx.ellipse(-20, 0, 235, 148, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#CFEFFF';
    ctx.beginPath();
    ctx.ellipse(-30, 82, 190, 56, 0, 0, Math.PI);
    ctx.fill();
    // Spout
    const sp = (t * 1.3) % 1;
    circ(ctx, -40 - sp * 45, -165 - sp * 90, 22 * (1 - sp * 0.5), '#FFFFFF', 1 - sp);
    circ(ctx, -10 + sp * 45, -165 - sp * 85, 22 * (1 - sp * 0.5), '#FFFFFF', 1 - sp);
    drawFace(ctx, -45, -20, 0.85, t, mood, seed);
  } else if (prop === 'rocket') {
    ctx.save();
    const shake = Math.sin(t * 18) * 3;
    ctx.translate(shake, 0);
    // Flame
    const fl = 1 + 0.18 * Math.sin(t * 22);
    ctx.fillStyle = '#FF7A00';
    ctx.beginPath();
    ctx.moveTo(-62, 155);
    ctx.lineTo(0, 155 + 150 * fl);
    ctx.lineTo(62, 155);
    ctx.fill();
    ctx.fillStyle = '#FFF066';
    ctx.beginPath();
    ctx.moveTo(-34, 155);
    ctx.lineTo(0, 155 + 95 * fl);
    ctx.lineTo(34, 155);
    ctx.fill();
    // Fins
    ctx.fillStyle = '#E8483C';
    ctx.beginPath();
    ctx.moveTo(-98, 45);
    ctx.lineTo(-175, 165);
    ctx.lineTo(-78, 145);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(98, 45);
    ctx.lineTo(175, 165);
    ctx.lineTo(78, 145);
    ctx.fill();
    // Fuselage
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(0, -245);
    ctx.bezierCurveTo(125, -110, 120, 90, 92, 160);
    ctx.lineTo(-92, 160);
    ctx.bezierCurveTo(-120, 90, -125, -110, 0, -245);
    ctx.fill();
    // Nose
    ctx.fillStyle = '#E8483C';
    ctx.beginPath();
    ctx.moveTo(0, -245);
    ctx.bezierCurveTo(55, -180, 72, -135, 76, -125);
    ctx.lineTo(-76, -125);
    ctx.bezierCurveTo(-72, -135, -55, -180, 0, -245);
    ctx.fill();
    // Window
    circ(ctx, 0, -18, 86, '#38BDF8');
    circ(ctx, 0, -18, 70, '#E0F2FE');
    drawFace(ctx, 0, -24, 0.56, t, mood, seed);
    ctx.restore();
  } else if (prop === 'atom') {
    glow(ctx, 0, 0, 270, '#5EC8FF', 0.32);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3 + t * 0.25);
      ctx.strokeStyle = '#5EC8FF';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, 235, 78, 0, 0, TAU);
      ctx.stroke();
      const ea = t * 2.4 + i * 2.1;
      const ex = Math.cos(ea) * 235;
      const ey = Math.sin(ea) * 78;
      glow(ctx, ex, ey, 34, '#FFE27A', 0.9);
      circ(ctx, ex, ey, 16, '#FFFFFF');
      ctx.restore();
    }
    circ(ctx, 0, 0, 108, '#3704B2');
    circ(ctx, -20, -25, 38, '#7B3CFF', 0.7);
    drawFace(ctx, 0, -10, 0.65, t, mood, seed);
  } else if (prop === 'bulb') {
    glow(ctx, 0, -40, 320, '#FFE97A', 0.55);
    ctx.fillStyle = '#475569';
    roundRect(ctx, -64, 118, 128, 78, 22);
    ctx.fill();
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-64, 140, 128, 14);
    ctx.fillRect(-64, 168, 128, 14);
    circ(ctx, 0, -35, 165, '#FFD84A');
    circ(ctx, -45, -90, 52, '#FFF7B8', 0.8);
    drawFace(ctx, 0, -40, 0.88, t, mood, seed);
  } else if (prop === 'cloud_server') {
    glow(ctx, 0, 0, 270, '#5EC8FF', 0.35);
    const puffs: Array<[number, number, number]> = [
      [-130, 30, 96],
      [130, 30, 96],
      [-65, -75, 110],
      [65, -65, 102],
      [0, 30, 118],
    ];
    for (const [px, py, pr] of puffs) circ(ctx, px, py + 12, pr, '#CBD5E1');
    for (const [px, py, pr] of puffs) circ(ctx, px, py, pr, '#FFFFFF');
    drawFace(ctx, 0, -12, 0.88, t, mood, seed);
  } else if (prop === 'robot') {
    // Antenna
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(0, -165);
    ctx.lineTo(0, -245);
    ctx.stroke();
    glow(ctx, 0, -255, 42, '#5EC8FF', 0.75 + 0.25 * Math.sin(t * 6));
    circ(ctx, 0, -255, 22, '#38BDF8');
    // Body
    ctx.fillStyle = '#64748B';
    roundRect(ctx, -155, -165, 310, 265, 58);
    ctx.fill();
    ctx.fillStyle = '#94A3B8';
    roundRect(ctx, -142, -152, 284, 240, 48);
    ctx.fill();
    // Screen visor
    ctx.fillStyle = '#1E293B';
    roundRect(ctx, -118, -108, 236, 156, 30);
    ctx.fill();
    drawFace(ctx, 0, -35, 0.72, t, mood, seed);
  } else if (prop === 'sun') {
    glow(ctx, 0, 0, 340, '#FFD84A', 0.6);
    ctx.save();
    ctx.rotate(t * 0.25);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.moveTo(-26, -185);
      ctx.lineTo(0, -250);
      ctx.lineTo(26, -185);
      ctx.fill();
    }
    ctx.restore();
    circ(ctx, 0, 0, 178, '#FFD84A');
    circ(ctx, -50, -50, 56, '#FFF7B8', 0.75);
    drawFace(ctx, 0, -10, 0.9, t, mood, seed);
  } else if (prop === 'moon') {
    glow(ctx, 0, 0, 290, '#DCE7FF', 0.42);
    circ(ctx, 0, 0, 178, '#E2E8F0');
    circ(ctx, -82, -62, 34, '#CBD5E1');
    circ(ctx, 92, 54, 42, '#CBD5E1');
    circ(ctx, 72, -92, 22, '#CBD5E1');
    drawFace(ctx, 0, -10, 0.88, t, mood, seed);
  } else if (prop === 'mushroom') {
    // Stem
    ctx.fillStyle = '#F5E6CC';
    roundRect(ctx, -74, -20, 148, 230, 46);
    ctx.fill();
    // Cap
    ctx.fillStyle = '#E8483C';
    ctx.beginPath();
    ctx.ellipse(0, -45, 220, 148, 0, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
    circ(ctx, -105, -110, 32, '#FFFFFF', 0.92);
    circ(ctx, 95, -120, 28, '#FFFFFF', 0.92);
    circ(ctx, 0, -148, 24, '#FFFFFF', 0.92);
    drawFace(ctx, 0, 48, 0.68, t, mood, seed);
  } else if (prop === 'battery') {
    ctx.fillStyle = '#64748B';
    roundRect(ctx, -45, -210, 90, 36, 12);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    roundRect(ctx, -125, -180, 250, 360, 38);
    ctx.fill();
    const fillPct = 0.68 + 0.14 * Math.sin(t * 2.5);
    const barH = 316 * fillPct;
    ctx.fillStyle = '#22C55E';
    roundRect(ctx, -104, 158 - barH, 208, barH, 24);
    ctx.fill();
    drawFace(ctx, 0, -25, 0.72, t, mood, seed);
  } else if (prop === 'drop') {
    glow(ctx, 0, 0, 260, '#5EC8FF', 0.35);
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.moveTo(0, -230);
    ctx.bezierCurveTo(195, 10, 195, 190, 0, 190);
    ctx.bezierCurveTo(-195, 190, -195, 10, 0, -230);
    ctx.fill();
    circ(ctx, -60, 12, 32, '#BAE6FD', 0.7);
    drawFace(ctx, 0, 35, 0.8, t, mood, seed);
  } else if (prop === 'volcano') {
    ctx.fillStyle = '#5C4033';
    ctx.beginPath();
    ctx.moveTo(-260, 220);
    ctx.lineTo(-92, -135);
    ctx.lineTo(92, -135);
    ctx.lineTo(260, 220);
    ctx.closePath();
    ctx.fill();
    // Lava glow
    glow(ctx, 0, -160, 190, '#FF6B00', 0.6);
    ctx.fillStyle = '#FF5500';
    ctx.beginPath();
    ctx.ellipse(0, -135, 92, 24, 0, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.9 + i / 6) % 1;
      circ(
        ctx,
        Math.sin(i * 2.1) * 110 * u,
        -150 - u * 190 + u * u * 160,
        22 * (1 - u),
        i % 2 ? '#FF9F1C' : '#FFE066'
      );
    }
    drawFace(ctx, 0, 48, 0.82, t, mood, seed);
  } else if (prop === 'mountain') {
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(-270, 220);
    ctx.lineTo(0, -210);
    ctx.lineTo(270, 220);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(0, -210);
    ctx.lineTo(-96, -55);
    ctx.lineTo(-32, -88);
    ctx.lineTo(0, -48);
    ctx.lineTo(42, -92);
    ctx.lineTo(96, -55);
    ctx.closePath();
    ctx.fill();
    drawFace(ctx, 0, 58, 0.78, t, mood, seed);
  } else if (prop === 'dna') {
    glow(ctx, 0, 0, 250, '#7B3CFF', 0.25);
    for (let i = 0; i < 10; i++) {
      const y = -200 + i * 44;
      const x1 = Math.sin(t * 2 + i * 0.65) * 130;
      const x2 = -x1;
      ctx.strokeStyle = i % 2 ? '#5EC8FF' : '#FFE27A';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      circ(ctx, x1, y, 22, '#3704B2');
      circ(ctx, x2, y, 22, '#14DCC8');
    }
  } else if (prop === 'microchip') {
    ctx.fillStyle = '#CBD5E1';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * 58 - 10, -210, 20, 420);
      ctx.fillRect(-210, i * 58 - 10, 420, 20);
    }
    ctx.fillStyle = '#1E293B';
    roundRect(ctx, -165, -165, 330, 330, 42);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 10;
    roundRect(ctx, -135, -135, 270, 270, 26);
    ctx.stroke();
    drawFace(ctx, 0, -18, 0.8, t, mood, seed);
  } else if (prop === 'clock') {
    circ(ctx, 0, 0, 185, '#334155');
    circ(ctx, 0, 0, 158, '#FFFFFF');
    ctx.strokeStyle = '#1E293B';
    ctx.lineCap = 'round';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(t * 0.5) * 85, -Math.cos(t * 0.5) * 85);
    ctx.stroke();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#E8483C';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(t * 2.4) * 120, -Math.cos(t * 2.4) * 120);
    ctx.stroke();
    circ(ctx, 0, 0, 16, '#1E293B');
  } else if (prop === 'house') {
    ctx.fillStyle = '#E8483C';
    ctx.beginPath();
    ctx.moveTo(-205, -20);
    ctx.lineTo(0, -195);
    ctx.lineTo(205, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFF3D6';
    roundRect(ctx, -160, -25, 320, 225, 20);
    ctx.fill();
    ctx.fillStyle = '#8B5A2B';
    roundRect(ctx, -42, 85, 84, 115, 16);
    ctx.fill();
    drawFace(ctx, 0, 5, 0.65, t, mood, seed);
  } else if (prop === 'book') {
    ctx.fillStyle = '#3704B2';
    roundRect(ctx, -185, -145, 370, 290, 24);
    ctx.fill();
    ctx.fillStyle = '#FFFDF5';
    roundRect(ctx, -165, -125, 155, 250, 12);
    ctx.fill();
    roundRect(ctx, 10, -125, 155, 250, 12);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 8;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-135, i * 26);
      ctx.lineTo(-40, i * 26);
      ctx.moveTo(40, i * 26);
      ctx.lineTo(135, i * 26);
      ctx.stroke();
    }
    drawFace(ctx, 0, -25, 0.65, t, mood, seed);
  } else if (prop === 'magnet') {
    ctx.save();
    ctx.lineWidth = 68;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#E8483C';
    ctx.beginPath();
    ctx.arc(0, 10, 130, Math.PI, TAU);
    ctx.stroke();
    ctx.fillStyle = '#E8483C';
    ctx.fillRect(-164, 10, 68, 135);
    ctx.fillRect(96, 10, 68, 135);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-164, 115, 68, 48);
    ctx.fillRect(96, 115, 68, 48);
    ctx.restore();
    drawFace(ctx, 0, -90, 0.6, t, mood, seed);
  } else if (prop === 'human') {
    ctx.fillStyle = '#2E86F0';
    roundRect(ctx, -108, -10, 216, 225, 86);
    ctx.fill();
    circ(ctx, 0, -105, 132, '#FFD2B3');
    ctx.fillStyle = '#3A2015';
    ctx.beginPath();
    ctx.arc(0, -135, 130, Math.PI, TAU);
    ctx.fill();
    drawFace(ctx, 0, -105, 0.72, t, mood, seed);
  } else {
    // cell
    glow(ctx, 0, 0, 260, '#52B560', 0.35);
    ctx.fillStyle = '#2E8B57';
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      const rad = 185 + Math.sin(a * 5 + t * 2.2) * 14;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    circ(ctx, 0, 0, 148, '#7CE08A', 0.75);
    circ(ctx, -40, 25, 42, '#FFD84A', 0.75);
    drawFace(ctx, 0, -18, 0.78, t, mood, seed);
  }

  ctx.restore();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  prop: PropType,
  x: number,
  gy: number,
  s: number,
  t: number,
  mood: MoodType,
  seed: number
) {
  ctx.save();
  ctx.translate(x, gy);
  // Soft ground contact shadow
  ctx.save();
  ctx.scale(1, 0.18);
  circ(ctx, 0, 0, 190 * s, '#000000', 0.22);
  ctx.restore();
  drawGenericProp(ctx, prop, s, t, mood, seed);
  ctx.restore();
}

/* ==================== OVERLAYS ==================== */

function drawBug(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  flip = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  for (let k = 0; k < 6; k++) {
    const yy = Math.sin(t * 10 - k) * 11;
    circ(ctx, k * 34, yy, 31, k % 2 ? '#A6D82F' : '#8BC220');
    for (const d of [-12, 12]) circ(ctx, k * 34 + d, yy + 32, 7, '#4E6B12');
  }
  const hx = 6 * 34;
  const hy = Math.sin(t * 10 - 6) * 11;
  circ(ctx, hx, hy, 40, '#B9E63F');
  circ(ctx, hx + 14, hy - 10, 11, '#FFFFFF');
  circ(ctx, hx + 17, hy - 9, 6, '#111111');
  ctx.strokeStyle = '#4E6B12';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const d of [-8, 20]) {
    ctx.beginPath();
    ctx.moveTo(hx + d, hy - 35);
    ctx.lineTo(hx + d + 12, hy - 70);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWifi(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  hex = '#1E6FE8',
  a = 1
) {
  ctx.lineCap = 'round';
  ctx.lineWidth = 32;
  ctx.strokeStyle = rgba(hex, a);
  [70, 135, 200].forEach((r, i) => {
    const k =
      t < 1.4
        ? back(((t * 1.6 - i * 0.25) % 2.2) / 0.5)
        : 1 + 0.05 * Math.sin(t * 6 - i);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, r * k), Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
  });
  circ(ctx, x, y, 28, hex, a);
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: OverlayType,
  s: number,
  p: number,
  gy: number,
  accentHex: string
) {
  if (overlay === 'wifi') {
    if (s > 0.7) drawWifi(ctx, 540, 440, s - 0.7, '#1E6FE8');
  } else if (overlay === 'messages') {
    for (let k = 0; k < 3; k++) {
      const u = (s * 0.42 + k / 3) % 1;
      const x = k !== 1 ? 230 + 620 * u : 850 - 620 * u;
      const y = 420 - 210 * Math.sin(Math.PI * u);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(s * 3 + k) * 0.12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-60, -40, 120, 80);
      ctx.strokeStyle = '#1E6FE8';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-60, -40);
      ctx.lineTo(0, 8);
      ctx.lineTo(60, -40);
      ctx.stroke();
      ctx.restore();
    }
  } else if (overlay === 'bugs') {
    drawBug(ctx, -260 + 360 * ease(p * 2.2), 530, s);
    drawBug(ctx, -340 + 330 * ease(p * 2.0), 760, s + 0.6);
    for (let k = 0; k < 5; k++) {
      const u = (s * 1.3 + k / 5) % 1;
      circ(
        ctx,
        230 + Math.cos(k * 2) * 190 * u,
        520 + 260 * u * u,
        16 * (1 - u),
        '#52B560'
      );
    }
  } else if (overlay === 'shields') {
    [290, 800].forEach((x, n) => {
      const a = back((s - 0.6 - n * 0.3) / 0.6);
      if (s > 0.6 + n * 0.3) {
        for (let k = 0; k < 3; k++) {
          const u = (s * 0.7 + k / 3) % 1;
          ctx.strokeStyle = rgba('#FFF07A', (1 - u) * 0.9);
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.arc(x, gy - 320, 220 + 150 * u, 0, TAU);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(x, gy - 200);
        ctx.scale(a, a);
        ctx.fillStyle = '#2E86F0';
        ctx.beginPath();
        ctx.moveTo(-85, -95);
        ctx.lineTo(85, -95);
        ctx.bezierCurveTo(85, 30, 50, 80, 0, 115);
        ctx.bezierCurveTo(-50, 80, -85, 30, -85, -95);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 24;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-35, 0);
        ctx.lineTo(-8, 32);
        ctx.lineTo(42, -35);
        ctx.stroke();
        ctx.restore();
      }
    });
  } else if (overlay === 'energy_up') {
    for (let k = 0; k < 14; k++) {
      const u = (s * 0.4 + k / 14) % 1;
      const x = 230 + 620 * u;
      const y = gy + 360 + 90 * Math.sin(u * Math.PI) + Math.sin(k * 3) * 30;
      glow(ctx, x, y, 38, '#FFD84A', 0.9);
      circ(ctx, x, y, 9, '#FFF6C0');
    }
  } else if (overlay === 'question_mark') {
    const a = back(s / 0.6);
    ctx.save();
    ctx.translate(540, 380);
    ctx.scale(a, a);
    ctx.rotate(Math.sin(s * 3) * 0.08);
    glow(ctx, 0, 0, 230, '#FFFFFF', 0.9);
    ctx.font = `800 290px ${getSubtitleFontFamily()}`;
    ctx.fillStyle = '#E8483C';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 12);
    ctx.restore();
  } else if (overlay === 'fireflies') {
    for (let k = 0; k < 42; k++) {
      const r = seededRandom(k + 10);
      const x = r() * BASE_WIDTH + 30 * Math.sin(s + k);
      const y = gy + 70 + r() * 680 - ((s * 30) % 80);
      glow(ctx, x, y, 22 + 8 * Math.sin(s * 3 + k), '#FFF09A', 0.8);
    }
  } else if (overlay === 'leaves') {
    const r = seededRandom(21);
    for (let i = 0; i < 16; i++) {
      const x = r() * BASE_WIDTH + Math.sin(s * 1.5 + i) * 70;
      const y = (r() * BASE_HEIGHT + s * (70 + i * 6)) % 1300;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s * 1.8 + i);
      ctx.scale(1, 0.45 + 0.2 * Math.sin(s * 3 + i));
      circ(ctx, 0, 0, 18, i % 3 ? '#7CCB55' : '#F2B63D', 0.85);
      ctx.restore();
    }
  } else if (overlay === 'lightning') {
    for (const [bx, delay] of [
      [340, 0.1],
      [740, 0.55],
    ] as const) {
      const flash = Math.max(0, Math.sin((s + delay) * 9));
      if (flash > 0.3) {
        ctx.save();
        ctx.strokeStyle = '#FFF01F';
        ctx.lineWidth = 22;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, 180);
        ctx.lineTo(bx - 52, 340);
        ctx.lineTo(bx + 18, 360);
        ctx.lineTo(bx - 42, 540);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (overlay === 'bubbles') {
    const r = seededRandom(31);
    for (let i = 0; i < 22; i++) {
      const x = r() * BASE_WIDTH + Math.sin(s * 1.8 + i) * 32;
      const y = BASE_HEIGHT - ((r() * BASE_HEIGHT + s * (120 + i * 8)) % BASE_HEIGHT);
      const br = 12 + r() * 24;
      circ(ctx, x, y, br, '#FFFFFF', 0.22);
      ctx.strokeStyle = rgba('#FFFFFF', 0.65);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, br, 0, TAU);
      ctx.stroke();
    }
  } else if (overlay === 'sparks') {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const dist = 140 + ((s * 210 + i * 33) % 360);
      const x = 540 + Math.cos(a) * dist;
      const y = 620 + Math.sin(a) * dist;
      glow(ctx, x, y, 28, accentHex, 0.85);
      circ(ctx, x, y, 8, '#FFFFFF');
    }
  } else if (overlay === 'snow') {
    const r = seededRandom(55);
    for (let i = 0; i < 38; i++) {
      const x = (r() * BASE_WIDTH + Math.sin(s + i) * 40) % BASE_WIDTH;
      const y = (r() * BASE_HEIGHT + s * (90 + (i % 5) * 20)) % BASE_HEIGHT;
      circ(ctx, x, y, 6 + r() * 9, '#FFFFFF', 0.82);
    }
  } else if (overlay === 'arrows') {
    for (let k = 0; k < 3; k++) {
      const u = (s * 0.65 + k / 3) % 1;
      const x = 290 + 500 * u;
      const y = 520 + Math.sin(u * Math.PI) * -90;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.moveTo(-28, -22);
      ctx.lineTo(28, 0);
      ctx.lineTo(-28, 22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

/* ==================== CONTENT SCENE ==================== */

function drawContentScene(
  ctx: CanvasRenderingContext2D,
  scene: SceneSpec,
  p: number,
  el: number
) {
  const pal: ScenePalette = {
    ...ENVIRONMENT_PALETTES[scene.environment],
    ...(scene.palette ?? {}),
  };

  ctx.save();
  applyCamera(ctx, scene.camera, p);

  const isHero = scene.layout === 'hero_center' || scene.layout === 'orbit_diagram';
  const gy = isHero ? 1320 : 940;

  drawEnvironment(ctx, scene.environment, gy, el, pal);

  // Determine character positions
  let xs: number[] = [540];
  if (scene.layout === 'duo_split' || scene.layout === 'duo_compare') {
    xs = [230, 850];
  } else if (scene.layout === 'network_wide') {
    xs = [20, 370, 710, 1060];
  }

  // Roots / glowing connections underground
  if (scene.showNetwork || (scene.environment === 'forest' && !isHero)) {
    const rootColor =
      scene.environment === 'city'
        ? '#64748B'
        : scene.environment === 'ocean'
        ? '#1EA6D9'
        : scene.environment === 'body'
        ? '#FF5D7A'
        : '#C08D5C';
    if (scene.primaryProp === 'tree' || scene.showNetwork) {
      for (const x of xs) {
        drawRoots(ctx, x, gy, scene.layout === 'network_wide' ? 0.78 : 1, rootColor);
      }
    }
  }

  if (scene.showNetwork && xs.length >= 2) {
    const netAlpha = scene.networkDim ? 1 - 0.72 * ease((p - 0.2) * 1.8) : 1;
    const grow = scene.camera === 'pan_down' ? ease(el / 2.2) : 1;
    drawNetwork(
      ctx,
      xs,
      gy,
      el,
      grow,
      scene.networkColor || pal.networkGlow,
      netAlpha,
      Boolean(scene.networkReverse)
    );
  }

  // Secondary background props for hero_center
  if (scene.layout === 'hero_center') {
    drawCharacter(ctx, scene.secondaryProp || scene.primaryProp, 90, gy - 30, 0.56, el, 'none', 4);
    drawCharacter(ctx, scene.secondaryProp || scene.primaryProp, 1000, gy - 30, 0.64, el, 'none', 5);
    drawCharacter(ctx, scene.primaryProp, 540, gy + 10, 1.08, el, scene.primaryMood, 2);
  } else if (scene.layout === 'orbit_diagram') {
    drawCharacter(ctx, scene.primaryProp, 540, gy + 10, 1.0, el, scene.primaryMood, 2);
    // Orbiting energy dots
    for (let i = 0; i < 4; i++) {
      const a = el * 1.4 + (i * TAU) / 4;
      const ox = 540 + Math.cos(a) * 320;
      const oy = 960 + Math.sin(a) * 110;
      glow(ctx, ox, oy, 38, scene.networkColor || pal.accent, 0.85);
      circ(ctx, ox, oy, 14, '#FFFFFF');
    }
  } else {
    xs.forEach((x, n) => {
      let sc = 0.78;
      if (scene.layout === 'duo_compare') sc = n === 0 ? 1.0 : 0.56;
      if (scene.layout === 'network_wide') sc = 0.55;
      const prop =
        n % 2 === 1 && scene.secondaryProp
          ? scene.secondaryProp
          : scene.primaryProp;
      const mood =
        n % 2 === 1 && scene.secondaryMood
          ? scene.secondaryMood
          : scene.primaryMood;
      const jit =
        scene.overlay === 'bugs' && n === 0 && p < 0.7
          ? Math.sin(el * 35) * 7
          : 0;
      drawCharacter(ctx, prop, x + jit, gy, sc, el, mood, n + 1);
    });
  }

  // Foreground grass for forest
  if (scene.environment === 'forest') {
    drawGrass(ctx, gy, el);
  }

  // Dynamic overlay effects
  drawOverlay(ctx, scene.overlay, el, p, gy, scene.networkColor || pal.accent);

  ctx.restore();
}

/* ==================== SUBTITLES (EXACT PORT) ==================== */

function drawSubtitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  el: number,
  speechDur: number
) {
  const ws = text.trim().split(/\s+/).filter(Boolean);
  if (ws.length === 0) return;

  const chunks: string[] = [];
  for (let k = 0; k < ws.length; k += 3) {
    chunks.push(ws.slice(k, k + 3).join(' '));
  }
  const totalLen = Math.max(
    1,
    chunks.reduce((acc, q) => acc + q.length, 0)
  );
  let acc = 0;
  let active = chunks[chunks.length - 1];
  let st = 0;
  for (const q of chunks) {
    st = acc;
    acc += (q.length / totalLen) * Math.max(0.5, speechDur);
    active = q;
    if (el <= acc) break;
  }

  const a = back((el - st) / 0.22);
  ctx.save();
  ctx.font = `800 76px ${getSubtitleFontFamily()}`;
  const measured = ctx.measureText(active).width || 100;
  const k = Math.min(1, 940 / measured) * (0.8 + 0.2 * a);
  ctx.translate(540, 1600);
  ctx.scale(k, k);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#140A30';
  ctx.strokeText(active, 0, 0);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(active, 0, 0);
  ctx.restore();
}

/* ==================== LOGO / CTA OUTRO (EXACT PORT) ==================== */

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  q: number,
  hex: string
) {
  if (q <= 1) return;
  ctx.fillStyle = hex;
  ctx.beginPath();
  ctx.moveTo(x, y - q);
  ctx.quadraticCurveTo(x, y, x + q, y);
  ctx.quadraticCurveTo(x, y, x, y + q);
  ctx.quadraticCurveTo(x, y, x - q, y);
  ctx.quadraticCurveTo(x, y, x, y - q);
  ctx.closePath();
  ctx.fill();
}

function drawLogoOutro(
  ctx: CanvasRenderingContext2D,
  project: VideoProject,
  s: number,
  isCta: boolean,
  logoImage: HTMLImageElement | null
) {
  gradRect(
    ctx,
    0,
    BASE_HEIGHT,
    project.outroPrimaryColor || '#3704B2',
    project.outroSecondaryColor || '#3A06B6'
  );
  glow(ctx, 540, 800, 850, '#7B3CFF', 0.35 + 0.1 * Math.sin(s * 3));

  const k = 0.25 + 0.75 * back(s / 0.9) + 0.025 * ease((s - 1) / 4);
  ctx.save();
  ctx.translate(540, 920 + 8 * Math.sin(s * 2));
  ctx.scale(k, k);
  ctx.rotate((1 - ease(s / 0.8)) * -0.15);

  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    const size = 660;
    ctx.drawImage(logoImage, -size / 2, -size / 2, size, size);
  } else {
    // Crisp built-in vector brand crest when no custom logo is uploaded
    glow(ctx, 0, 0, 400, '#14DCC8', 0.22);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 310, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#FFF01F';
    ctx.lineWidth = 22;
    ctx.stroke();

    const lines = (project.outroBrandText || 'Datos\nCuriosos')
      .split('\n')
      .slice(0, 3);
    ctx.fillStyle = '#2B048E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 84px ${getSubtitleFontFamily()}`;
    const lh = 96;
    const startY = -((lines.length - 1) * lh) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line.trim(), 0, startY + idx * lh, 500);
    });
  }
  ctx.restore();

  // CTA pill button pop-in on the final scene
  if (isCta && project.outroCtaText) {
    const pop = back((s - 0.15) / 0.45);
    ctx.save();
    ctx.translate(540, 1410);
    ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
    ctx.fillStyle = '#FFF01F';
    roundRect(ctx, -280, -64, 560, 128, 64);
    ctx.fill();
    ctx.fillStyle = '#140A30';
    ctx.font = `800 64px ${getSubtitleFontFamily()}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.outroCtaText, 0, 4, 500);
    ctx.restore();
  }

  // Rising bokeh particles (avoiding center band)
  const r = seededRandom(4);
  const colors = ['#FFF01F', '#14DCC8', '#8B2BE8', '#FFFFFF'];
  for (let i = 0; i < 65; i++) {
    const u = (r() + s * 0.07) % 1;
    const x = r() * BASE_WIDTH;
    const y = BASE_HEIGHT - u * BASE_HEIGHT;
    const rad = 5 + r() * 11;
    const c = colors[i % 4];
    if (y > 420 && y < 1500) continue;
    circ(ctx, x + 20 * Math.sin(s * 2 + i), y, rad, c, 0.85);
  }

  // Twinkling 4-point stars
  const stars: Array<[number, number]> = [
    [150, 260],
    [920, 330],
    [230, 1650],
    [860, 1580],
    [540, 200],
    [120, 1450],
    [960, 1760],
  ];
  stars.forEach(([sx, sy], i) => {
    const q = Math.max(0, Math.sin(s * 3 + i * 1.7)) * 45;
    drawFourPointStar(ctx, sx, sy, q, i % 2 ? '#5FF5E4' : '#FFF7A0');
  });
}

/* ==================== MAIN FRAME RENDERER ==================== */

export function renderProjectFrame(
  ctx: CanvasRenderingContext2D,
  project: VideoProject,
  globalFrame: number,
  options: {
    width?: number;
    height?: number;
    logoImage?: HTMLImageElement | null;
  } = {}
) {
  const scenes = project.scenes;
  if (!scenes.length) return;

  const fps = project.fps || FPS;
  const outW = options.width ?? ctx.canvas.width;
  const outH = options.height ?? ctx.canvas.height;
  const { timings, totalFrames } = computeTimings(scenes, fps);
  const clampedFrame = Math.max(0, Math.min(totalFrames - 1, globalFrame));

  let i = 0;
  while (i < scenes.length - 1 && clampedFrame >= timings[i + 1].startFrame) {
    i++;
  }

  const scene = scenes[i];
  const el = (clampedFrame - timings[i].startFrame) / fps;
  const dur = timings[i].durationSec;
  const firstOutroIdx = scenes.findIndex((s) => s.kind !== 'content');
  const logoTime =
    firstOutroIdx >= 0
      ? Math.max(0, (clampedFrame - timings[firstOutroIdx].startFrame) / fps)
      : el;

  const drawSingle = (idx: number, e: number, d: number) => {
    const sc = scenes[idx];
    ctx.save();
    if (sc.kind === 'outro_brand' || sc.kind === 'outro_cta') {
      const sTime =
        idx === firstOutroIdx ? e : logoTime + (sc.kind === 'outro_cta' ? 0 : 0);
      drawLogoOutro(
        ctx,
        project,
        sc.kind === 'outro_cta' ? e : sTime,
        sc.kind === 'outro_cta',
        options.logoImage ?? null
      );
    } else {
      drawContentScene(ctx, sc, clamp(e / Math.max(0.1, d)), e);
    }
    ctx.restore();
  };

  ctx.save();
  ctx.setTransform(outW / BASE_WIDTH, 0, 0, outH / BASE_HEIGHT, 0, 0);

  // Yellow-ring circular iris wipe transition (exact port of 2_animacion_c94aa28f.py)
  if (i > 0 && scene.kind !== 'outro_cta' && el < IRIS_TRANSITION_SEC) {
    const pd = timings[i - 1].durationSec;
    drawSingle(i - 1, pd + el, pd);
    const q = ease(el / IRIS_TRANSITION_SEC);
    ctx.save();
    ctx.beginPath();
    ctx.arc(540, 960, q * 1140, 0, TAU);
    ctx.clip();
    drawSingle(i, el, dur);
    ctx.restore();
    ctx.strokeStyle = rgba('#FFF01F', 1 - q);
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(540, 960, q * 1140, 0, TAU);
    ctx.stroke();
  } else {
    drawSingle(i, el, dur);
  }

  // Dynamic subtitles on content scenes
  if (scene.kind === 'content') {
    drawSubtitle(ctx, scene.text, Math.max(0, el - 0.15), scene.speechDuration);
  }

  ctx.restore();
}

/**
 * Generates an edge-feathered HTMLImageElement from a data URL (mirroring the
 * PIL alpha-fade trick in 2_animacion_c94aa28f.py).
 */
export function loadFeatheredLogo(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 660;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      if (!octx) {
        resolve(img);
        return;
      }
      // Fit contain
      const scale = Math.min(size / img.width, size / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      octx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);

      const out = new Image();
      out.onload = () => resolve(out);
      out.onerror = () => resolve(img);
      out.src = off.toDataURL('image/png');
    };
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}
