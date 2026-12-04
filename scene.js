const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const replayBtn = document.getElementById('replay-btn');
const scrollCue = document.getElementById('scroll-cue');
const backToTopBtn = document.getElementById('back-to-top-btn');
const toInput = document.getElementById('to-input');
const fromInput = document.getElementById('from-input');
const copyLinkBtn = document.getElementById('copy-link-btn');
const copyStatus = document.getElementById('copy-status');
const finaleToEl = document.getElementById('finale-to');
const finaleFromEl = document.getElementById('finale-from');

const stepChristmasEl = document.getElementById('step-christmas');
const stepSantaEl = document.getElementById('step-santa');
const stepTreeEl = document.getElementById('step-tree');

const ch1Canvas = document.getElementById('ch1-canvas');
const ch2Canvas = document.getElementById('ch2-canvas');
const ch3Canvas = document.getElementById('ch3-canvas');
const ch1Ctx = ch1Canvas ? ch1Canvas.getContext('2d') : null;
const ch2Ctx = ch2Canvas ? ch2Canvas.getContext('2d') : null;
const ch3Ctx = ch3Canvas ? ch3Canvas.getContext('2d') : null;

const groundFontSize = 6;
const charWidth = groundFontSize * 0.65;
const charHeight = groundFontSize;

let snowFontSize = window.innerWidth < 600 ? 9 : 11;
let sceneScale = 1;

let cols = 0;
let groundDepth = [];
let maxGroundDepth = 95;
let currentGroundDepth = [];
let groundFlash = [];

let snowflakes = [];
let stars = [];
let moonPoints = [];
let santaDust = [];
let smokeParticles = [];
let shootingStars = [];

// Pre-rendered offscreen canvases for locked 60–144 FPS
let mountainCanvas = null;
let farTreesCanvas = null;
let bgTreesCanvas = null;
let frontTreesCanvas = null;
let groundCanvas = null;
let cabinStaticCanvas = null;
let treeStaticCanvas = null;

let cabinWindowPoints = [];
let cabinGlowSpots = [];
let cabinAnchor = { x: 0, y: 0, chimneyX: 0, chimneyY: 0, minY: 0, maxY: 0 };

let garlandPoints = [];
let treeLights = [];
let giftPoints = [];
let treeAnchor = { x: 0, y: 0, topY: 0, scale: 1 };

let ch1WreathPoints = [];
let ch2Stars = [];
let ch3TreePoints = [];
let ch3GarlandPoints = [];
let ch3LightPoints = [];
let ch3GiftPoints = [];
let ch3Anchor = { x: 0, y: 0, topY: 0, scale: 1 };

// Damped smooth scroll states (eliminates mouse-wheel stutter)
const smoothChapterProg = { ch1: 0, ch2: 0, ch3: 0 };
let smoothScrollY = 0;

let santaX = -380;
let santaActive = false;
let nextSantaTime = 2.0;
let nextShootingStarTime = 2.8;
let lightBoostUntil = 0;
let startTime = performance.now();
let lastFrameTime = startTime;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function hash2D(x, y) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function getTargetSurfaceY(x) {
  const c = clamp(Math.floor(x / charWidth), 0, cols - 1);
  return canvas.height - (groundDepth[c] || 75);
}

function makeOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(w));
  c.height = Math.max(1, Math.floor(h));
  return c;
}

function applyUrlGreeting() {
  const params = new URLSearchParams(window.location.search);
  const to = (params.get('to') || '').trim();
  const from = (params.get('from') || '').trim();

  if (toInput && to) toInput.value = to;
  if (fromInput && from) fromInput.value = from;

  if (finaleToEl) finaleToEl.textContent = to ? `For ${to}` : '';
  if (finaleFromEl) finaleFromEl.textContent = from ? `— Warm wishes, ${from}` : '— With warm holiday wishes';
}

/* =========================================================
   1. PRE-RENDERED HERO SCENE LAYERS (FAST 1-CALL BLITS)
========================================================= */
function buildMoonPoints() {
  moonPoints = [];
  const step = 4.5;
  const outerR = window.innerWidth < 600 ? 25 : 36;
  const innerR = outerR * 0.84;
  const offsetX = outerR * 0.48;
  const offsetY = -outerR * 0.18;

  for (let y = -outerR; y <= outerR; y += step) {
    for (let x = -outerR; x <= outerR; x += step) {
      const distOuter = Math.hypot(x, y);
      const distInner = Math.hypot(x - offsetX, y - offsetY);

      if (distOuter <= outerR && distInner >= innerR) {
        const isEdge = distOuter > outerR - 4.5 || distInner < innerR + 4.5;
        moonPoints.push({
          dx: x,
          dy: y,
          char: (Math.round(x + y) % 2 === 0) ? '0' : '1',
          isEdge
        });
      }
    }
  }
}

function buildMountains() {
  mountainCanvas = makeOffscreen(canvas.width, canvas.height);
  const mCtx = mountainCanvas.getContext('2d');
  mCtx.textBaseline = 'top';

  const isMobile = canvas.width < 600;
  const horizonY = canvas.height - Math.max(72, canvas.height * 0.115);

  const ranges = [
    {
      baseY: horizonY - (isMobile ? 48 : 82),
      peaks: [
        { pos: 0.08, h: isMobile ? 95 : 165, w: 0.22 },
        { pos: 0.30, h: isMobile ? 125 : 215, w: 0.26 },
        { pos: 0.56, h: isMobile ? 110 : 195, w: 0.25 },
        { pos: 0.84, h: isMobile ? 130 : 220, w: 0.28 }
      ],
      stepX: 4.5,
      stepY: 5.5,
      fontSize: 6.5,
      ridgeCol: '#e0f2fe',
      snowCol: 'rgba(186, 230, 253, 0.82)',
      litSlopeCol: 'rgba(71, 105, 150, 0.85)',
      darkSlopeCol: 'rgba(20, 36, 72, 0.92)'
    },
    {
      baseY: horizonY - (isMobile ? 16 : 28),
      peaks: [
        { pos: 0.18, h: isMobile ? 68 : 118, w: 0.20 },
        { pos: 0.44, h: isMobile ? 58 : 102, w: 0.22 },
        { pos: 0.70, h: isMobile ? 76 : 132, w: 0.24 },
        { pos: 0.95, h: isMobile ? 64 : 110, w: 0.20 }
      ],
      stepX: 4.2,
      stepY: 5.0,
      fontSize: 6.5,
      ridgeCol: '#ffffff',
      snowCol: 'rgba(224, 242, 254, 0.88)',
      litSlopeCol: 'rgba(56, 89, 138, 0.90)',
      darkSlopeCol: 'rgba(15, 29, 62, 0.96)'
    }
  ];

  const snowChars = ['0', '1', '*', '#', '%'];
  const rockChars = ['#', '%', 'W', '0', '1', '&'];

  for (const r of ranges) {
    mCtx.font = `bold ${r.fontSize}px "Courier New", monospace`;

    const ridgeY = [];
    const numCols = Math.ceil(canvas.width / r.stepX) + 2;

    for (let xi = 0; xi < numCols; xi++) {
      const nx = (xi * r.stepX) / canvas.width;
      let elevation = 0;

      for (const pk of r.peaks) {
        const dist = Math.abs(nx - pk.pos) / pk.w;
        if (dist < 1) {
          const baseCone = (1 - dist) * pk.h;
          const crag = Math.sin(nx * 55 + pk.pos * 10) * 5 * (1 - dist);
          elevation = Math.max(elevation, baseCone + crag);
        }
      }
      elevation = Math.max(elevation, 18 + Math.sin(nx * Math.PI * 6) * 8);
      ridgeY.push(r.baseY - elevation);
    }

    for (let xi = 0; xi < ridgeY.length - 1; xi++) {
      const x = xi * r.stepX;
      const topY = ridgeY[xi];
      const nextY = ridgeY[xi + 1];
      const isMoonlitFace = nextY > topY;

      for (let y = topY; y < canvas.height; y += r.stepY) {
        const depth = y - topY;
        const h = hash2D(x * 0.65, y * 0.65);

        let ch;
        let color;

        if (depth < r.stepY * 1.4) {
          ch = nextY < topY ? '/' : (nextY > topY ? '\\' : '^');
          color = r.ridgeCol;
        } else if (depth < (isMoonlitFace ? 32 : 14)) {
          ch = snowChars[Math.floor(h * snowChars.length)];
          color = isMoonlitFace ? r.snowCol : r.litSlopeCol;
        } else if (isMoonlitFace && depth < 75 && h > 0.25) {
          ch = rockChars[Math.floor(h * rockChars.length)];
          color = r.litSlopeCol;
        } else {
          ch = rockChars[Math.floor(h * rockChars.length)];
          color = r.darkSlopeCol;
        }

        mCtx.fillStyle = color;
        mCtx.fillText(ch, x, y);
      }
    }
  }
}

function buildGroundCache() {
  groundCanvas = makeOffscreen(canvas.width, canvas.height);
  const gCtx = groundCanvas.getContext('2d');
  gCtx.textBaseline = 'top';
  gCtx.font = `bold ${groundFontSize}px "Courier New", monospace`;

  for (let c = 0; c < cols; c++) {
    const fullDepth = groundDepth[c];
    const surfaceY = canvas.height - fullDepth;
    const numLayers = Math.ceil(fullDepth / charHeight);

    for (let layer = 0; layer < numLayers; layer++) {
      const yPos = canvas.height - (layer + 1) * charHeight;
      if (yPos < surfaceY - charHeight * 0.4) break;
      const distFromTop = numLayers - 1 - layer;

      if (distFromTop === 0) {
        gCtx.globalAlpha = 1.0;
        gCtx.fillStyle = '#e0f2fe';
        gCtx.fillText((c % 2 === 0) ? '0' : '1', c * charWidth, yPos);
      } else if (distFromTop < 3) {
        gCtx.globalAlpha = 0.84;
        gCtx.fillStyle = '#93c5fd';
        gCtx.fillText((c + layer) % 2 === 0 ? '1' : '0', c * charWidth, yPos);
      } else {
        gCtx.globalAlpha = Math.max(0.24, 0.72 - distFromTop * 0.035);
        gCtx.fillStyle = '#3b82f6';
        gCtx.fillText((c * layer) % 3 === 0 ? '0' : '.', c * charWidth, yPos);
      }
    }
  }
  gCtx.globalAlpha = 1.0;
}

function buildForestCanvases() {
  farTreesCanvas = makeOffscreen(canvas.width, canvas.height);
  bgTreesCanvas = makeOffscreen(canvas.width, canvas.height);
  frontTreesCanvas = makeOffscreen(canvas.width, canvas.height);

  const farCtx = farTreesCanvas.getContext('2d');
  const bgCtx = bgTreesCanvas.getContext('2d');
  const frontCtx = frontTreesCanvas.getContext('2d');
  farCtx.textBaseline = 'top';
  bgCtx.textBaseline = 'top';
  frontCtx.textBaseline = 'top';

  const isMobile = canvas.width < 600;
  const pineChars = ['#', '%', '0', '1', '^', 'v', '*'];
  const snowChars = ['0', '1', '*', '~', '#'];

  const farSpecs = isMobile
    ? [
        { xr: 0.03, s: 0.38 }, { xr: 0.11, s: 0.34 }, { xr: 0.21, s: 0.36 },
        { xr: 0.35, s: 0.32 }, { xr: 0.48, s: 0.34 }, { xr: 0.61, s: 0.38 },
        { xr: 0.70, s: 0.40 }, { xr: 0.86, s: 0.38 }, { xr: 0.95, s: 0.35 }
      ]
    : [
        { xr: 0.02, s: 0.50 }, { xr: 0.08, s: 0.44 }, { xr: 0.15, s: 0.48 },
        { xr: 0.22, s: 0.40 }, { xr: 0.29, s: 0.44 }, { xr: 0.36, s: 0.38 },
        { xr: 0.53, s: 0.42 }, { xr: 0.60, s: 0.46 }, { xr: 0.67, s: 0.48 },
        { xr: 0.73, s: 0.42 }, { xr: 0.87, s: 0.50 }, { xr: 0.93, s: 0.46 },
        { xr: 0.98, s: 0.44 }
      ];

  const midSpecs = isMobile
    ? [
        { xr: 0.08, s: 0.56, shade: 0.74 }, { xr: 0.18, s: 0.46, shade: 0.60 },
        { xr: 0.25, s: 0.40, shade: 0.52 }, { xr: 0.52, s: 0.44, shade: 0.56 },
        { xr: 0.58, s: 0.38, shade: 0.48 }, { xr: 0.92, s: 0.54, shade: 0.70 }
      ]
    : [
        { xr: 0.06, s: 0.86, shade: 0.78 }, { xr: 0.12, s: 0.68, shade: 0.66 },
        { xr: 0.18, s: 0.54, shade: 0.56 }, { xr: 0.25, s: 0.62, shade: 0.62 },
        { xr: 0.32, s: 0.46, shade: 0.48 }, { xr: 0.56, s: 0.58, shade: 0.55 },
        { xr: 0.62, s: 0.48, shade: 0.48 }, { xr: 0.91, s: 0.78, shade: 0.72 },
        { xr: 0.95, s: 0.62, shade: 0.60 }
      ];

  const frontSpecs = isMobile
    ? [
        { xr: 0.01, s: 0.95 }, { xr: 0.985, s: 0.88 }
      ]
    : [
        { xr: 0.012, s: 1.25 }, { xr: 0.055, s: 0.92 },
        { xr: 0.945, s: 0.84 }, { xr: 0.985, s: 1.18 }
      ];

  function paintPine(targetCtx, sp, mode) {
    const isFront = mode === 'front';
    const isFar = mode === 'far';
    const x = canvas.width * sp.xr;
    const y = getTargetSurfaceY(x) + (isFront ? 14 : 3);
    const h = (isFront ? 132 : (isFar ? 76 : 92)) * sp.s * sceneScale;
    const maxW = (isFront ? 43 : (isFar ? 23 : 29)) * sp.s * sceneScale;
    const stepY = isFront ? 4.9 : (isFar ? 5.0 : 4.6);
    const stepX = isFront ? 4.3 : (isFar ? 4.5 : 4.1);
    const shade = sp.shade || 1;

    targetCtx.font = isFront
      ? 'bold 6.5px "Courier New", monospace'
      : (isFar ? 'bold 5.5px "Courier New", monospace' : 'bold 6px "Courier New", monospace');

    for (let py = 0; py < h; py += stepY) {
      const t = py / h;
      const tierPhase = (t * (isFront ? 5.5 : 4.3)) % 1;
      const tierFlare = 0.75 + 0.25 * (1 - tierPhase);
      const halfW = Math.max(2, (1 - t * 0.94) * maxW * tierFlare);

      for (let px = -halfW; px <= halfW; px += stepX) {
        const edge = Math.abs(px) / Math.max(1, halfW);
        const hVal = hash2D(px + sp.xr * 200, py * 1.3);
        if (edge > 0.86 && hVal < 0.28) continue;

        const isSnow =
          tierPhase > 0.62 ||
          (edge > 0.66 && hVal > 0.35) ||
          (t > 0.82 && hVal > 0.26);

        const ch = isSnow
          ? snowChars[Math.floor(hVal * snowChars.length)]
          : pineChars[Math.floor(hVal * pineChars.length)];

        if (isFront) {
          targetCtx.fillStyle = isSnow
            ? (hVal > 0.5 ? '#e0f2fe' : '#bae6fd')
            : (edge > 0.5 ? '#166534' : '#0f3d26');
        } else if (isFar) {
          targetCtx.fillStyle = isSnow
            ? 'rgba(186, 230, 253, 0.44)'
            : 'rgba(24, 64, 92, 0.74)';
        } else {
          targetCtx.fillStyle = isSnow
            ? `rgba(224, 242, 254, ${0.52 * shade})`
            : `rgba(26, 78, 96, ${0.88 * shade})`;
        }

        targetCtx.fillText(ch, x + px, y - py - (isFront ? 10 : 5) * sp.s * sceneScale);
      }
    }

    targetCtx.fillStyle = isFront ? '#3b2314' : `rgba(38, 52, 72, ${0.6 * shade})`;
    for (let py = 0; py < (isFront ? 14 : 7) * sp.s * sceneScale; py += 4.8) {
      targetCtx.fillText('|', x, y - py);
    }
  }

  farSpecs.forEach((sp) => paintPine(farCtx, sp, 'far'));
  midSpecs.forEach((sp) => paintPine(bgCtx, sp, 'mid'));
  frontSpecs.forEach((sp) => paintPine(frontCtx, sp, 'front'));
}

function buildCabinCache() {
  cabinStaticCanvas = makeOffscreen(canvas.width, canvas.height);
  const cCtx = cabinStaticCanvas.getContext('2d');
  cCtx.textBaseline = 'top';

  cabinWindowPoints = [];
  cabinGlowSpots = [];

  const isMobile = canvas.width < 600;
  const s = isMobile ? clamp(canvas.width / 660, 0.52, 0.72) : clamp(canvas.width / 1280, 0.88, 1.15);

  const cx = canvas.width * (isMobile ? 0.75 : 0.79);
  const cy = getTargetSurfaceY(cx) + 4;

  cabinAnchor = {
    x: cx,
    y: cy,
    chimneyX: cx - 44 * s,
    chimneyY: cy - 103 * s,
    minY: cy - 110 * s,
    maxY: cy + 8 * s
  };

  cabinGlowSpots = [
    { dx: 20 * s, dy: -66 * s, r: 28 * s, intensity: 0.24 },
    { dx: 18 * s, dy: -41 * s, r: 46 * s, intensity: 0.34 },
    { dx: 16 * s, dy: -16 * s, r: 58 * s, intensity: 0.42 },
    { dx: -64 * s, dy: -36 * s, r: 22 * s, intensity: 0.22 }
  ];

  const charSize = isMobile ? 5.5 : 6.2;
  cCtx.font = `bold ${charSize}px "Courier New", monospace`;

  const stepX = 4.1;
  const stepY = 5.0;

  function addStatic(x, y, ch, color) {
    cCtx.fillStyle = color;
    cCtx.fillText(ch, cx + x * s, cy + y * s);
  }

  function addWindow(x, y, ch, color) {
    cabinWindowPoints.push({ dx: x * s, dy: y * s, rawY: y, ch, color });
  }

  function mainGableY(x) {
    return -88 + Math.abs(x - 20) * (38 / 46);
  }

  function leftRoofY(x) {
    if (x < -54) return -76 + (-54 - x);
    return -76 + ((x + 54) / 40) * 8;
  }

  for (let y = -104; y <= 2; y += stepY) {
    for (let x = -86; x <= 84; x += stepX) {
      const h = hash2D(x, y);

      const inChimneyTop = x >= -51 && x <= -37 && y >= -102 && y <= leftRoofY(x) + 4;
      const inChimneyCap = x >= -53 && x <= -35 && y >= -104 && y < -98;
      if (inChimneyCap) {
        addStatic(x, y, y < -101 ? '~' : '=', y < -101 ? '#e0f2fe' : '#94a3b8');
        continue;
      }
      if (inChimneyTop) {
        const stoneChars = ['#', '%', '&', '0', '1', 'W'];
        addStatic(x, y, stoneChars[Math.floor(h * stoneChars.length)], h > 0.65 ? '#94a3b8' : (h > 0.3 ? '#64748b' : '#475569'));
        continue;
      }

      if (x >= -28 && x <= 68) {
        const gy = mainGableY(x);
        if (y >= gy - 9.5 && y <= gy + 2.5) {
          const isCrest = y < gy - 4.5;
          addStatic(x, y, isCrest ? (h > 0.5 ? '0' : '1') : (h > 0.5 ? '*' : '~'), isCrest ? '#ffffff' : (h > 0.45 ? '#e0f2fe' : '#bae6fd'));
          continue;
        }
        if (y > gy + 2.5 && y <= gy + 7.5) {
          addStatic(x, y, x < 20 ? '/' : '\\', '#5c2d0c');
          continue;
        }
      }

      if (x >= -84 && x <= -16) {
        const ly = leftRoofY(x);
        if (y >= ly - 9 && y <= ly + 3) {
          const isTop = y < ly - 3;
          addStatic(x, y, isTop ? (h > 0.5 ? '1' : '0') : (h > 0.4 ? '0' : '*'), isTop ? '#ffffff' : (h > 0.4 ? '#e0f2fe' : '#bae6fd'));
          continue;
        }
        if (y > ly + 3 && y <= ly + 7) {
          addStatic(x, y, '=', '#451a03');
          continue;
        }
      }

      if (x >= -18 && x <= 58 && y > mainGableY(x) + 7 && y < -50) {
        const inLoftWin = y >= -74 && y <= -55 && x >= 7 && x <= 33 && y > mainGableY(x) + 12;
        const isCenterBeam = Math.abs(x - 20) < 2.2;
        if (inLoftWin && !isCenterBeam) {
          addWindow(x, y, h > 0.55 ? '@' : '#', h > 0.5 ? '#fde047' : '#f59e0b');
        } else {
          addStatic(x, y, h > 0.5 ? '=' : '#', '#5c2d0c');
        }
        continue;
      }

      if (x >= -78 && x < -20 && y >= Math.max(-50, leftRoofY(x) + 7) && y <= 0) {
        if (y >= -14) {
          const stoneChars = ['#', '%', '0', '1', ':'];
          addStatic(x, y, stoneChars[Math.floor(h * stoneChars.length)], h > 0.5 ? '#64748b' : '#475569');
          continue;
        }
        if (x >= -50 && x <= -38) {
          const stoneChars = ['#', '%', 'W', '0', '1'];
          addStatic(x, y, stoneChars[Math.floor(h * stoneChars.length)], h > 0.55 ? '#94a3b8' : '#64748b');
          continue;
        }
        const inLeftWin1 = x >= -70 && x <= -60 && y >= -42 && y <= -29;
        const inLeftWin2 = x >= -33 && x <= -24 && y >= -42 && y <= -30;
        if (inLeftWin1 || inLeftWin2) {
          addWindow(x, y, h > 0.5 ? '#' : '0', h > 0.45 ? '#fde047' : '#f59e0b');
          continue;
        }
        const logRow = Math.floor(Math.abs(y) / stepY) % 2 === 0;
        addStatic(x, y, logRow ? (h > 0.4 ? '=' : '1') : (h > 0.5 ? '#' : '0'), logRow ? '#78350f' : '#5c2d0c');
        continue;
      }

      if (x >= -20 && x <= 64 && y >= -50 && y < -30) {
        const win1 = x >= -8 && x <= 8 && y >= -47 && y <= -32;
        const win2 = x >= 12 && x <= 28 && y >= -47 && y <= -32;
        const win3 = x >= 32 && x <= 48 && y >= -47 && y <= -32;
        if (win1 || win2 || win3) {
          const isHotCore = y >= -43 && y <= -35;
          addWindow(x, y, isHotCore ? (h > 0.5 ? '@' : '*') : (h > 0.5 ? '#' : '1'), isHotCore ? '#fef08a' : '#facc15');
        } else {
          addStatic(x, y, (Math.floor(Math.abs(y) / stepY) % 2 === 0) ? '=' : '#', '#78350f');
        }
        continue;
      }

      if (x >= -22 && x <= 72 && y >= -30 && y < -22) {
        if (y < -26) {
          const isPost = Math.abs(Math.round(x) % 8) <= 1;
          addStatic(x, y, isPost ? '|' : '=', isPost ? '#b45309' : '#e0f2fe');
        } else {
          addStatic(x, y, '=', '#451a03');
        }
        continue;
      }

      if (x >= -20 && x <= 68 && y >= -22 && y < -8) {
        const isPillar = Math.abs(x + 18) < 2.2 || Math.abs(x - 10) < 2.2 || Math.abs(x - 50) < 2.2 || Math.abs(x - 65) < 2.2;
        if (isPillar) {
          addStatic(x, y, '|', '#78350f');
          continue;
        }
        const porchWinLeft = x >= -14 && x <= 6 && y >= -21 && y <= -9;
        const porchWinMain = x >= 14 && x <= 46 && y >= -21 && y <= -9;
        if (porchWinLeft || porchWinMain) {
          const isBright = y >= -18 && y <= -11;
          addWindow(x, y, isBright ? (h > 0.45 ? '@' : '0') : (h > 0.5 ? '#' : '1'), isBright ? '#fef9c3' : '#facc15');
        } else {
          addStatic(x, y, '#', '#5c2d0c');
        }
        continue;
      }

      if (x >= -22 && x <= 82 && y >= -8 && y <= 2) {
        if (y < -3) {
          const isPost = Math.abs(Math.round(x) % 8) <= 1;
          addStatic(x, y, isPost ? '|' : '-', isPost ? '#92400e' : '#cbd5e1');
        } else {
          const stoneChars = ['#', '%', '0', '1', '.'];
          addStatic(x, y, stoneChars[Math.floor(h * stoneChars.length)], h > 0.55 ? '#94a3b8' : '#475569');
        }
      }
    }
  }
}

function buildTreeDataset(tx, ty, s) {
  const pts = [];
  const garlands = [];
  const lights = [];
  const gifts = [];

  const trunkH = 22 * s;
  const treeH = 162 * s;
  const maxHalfW = 58 * s;

  const stepX = 3.9 * s;
  const stepY = 4.9 * s;

  for (let py = 0; py < trunkH; py += stepY) {
    const halfTrunk = 7.5 * s;
    for (let px = -halfTrunk; px <= halfTrunk; px += stepX) {
      const h = hash2D(px, py);
      const edge = Math.abs(px) / halfTrunk;
      pts.push({
        dx: px,
        dy: -py,
        normH: (py / (trunkH + treeH)) * 0.12,
        ch: edge > 0.7 ? '|' : (h > 0.5 ? '#' : (h > 0.25 ? 'W' : '0')),
        color: edge > 0.65 ? '#5c2d0c' : (h > 0.5 ? '#92400e' : '#78350f')
      });
    }
  }

  const denseChars = ['#', 'W', '%', '&', '0', '1', 'M'];
  const midChars = ['0', '1', 'x', 'v', 'o', '+', '*'];
  const tipChars = ['~', '-', '*', 'v', '+', '.'];
  const lightPalette = ['#ff4d4d', '#fde047', '#38bdf8', '#fb923c', '#f472b6', '#ffffff'];

  for (let py = 0; py <= treeH; py += stepY) {
    const t = py / treeH;
    const tierPhase = (t * 6.0) % 1;
    const tierFlare = 0.72 + 0.28 * Math.pow(1 - tierPhase, 1.35);
    const organicJitter = 1 + 0.08 * Math.sin(py * 0.42);
    const halfW = Math.max(2.5 * s, (1 - t * 0.94) * maxHalfW * tierFlare * organicJitter);
    const dy = -(trunkH + py);

    for (let px = -halfW; px <= halfW; px += stepX) {
      const h = hash2D(px * 1.3, py * 1.7);
      const normX = Math.abs(px) / Math.max(1, halfW);
      if (normX > 0.88 && h < 0.28) continue;

      let ch;
      let color;
      const boughShadow = tierPhase < 0.18 ? 0.22 : 0;
      const shade = clamp((1 - normX * 0.58) - boughShadow + (h - 0.5) * 0.22, 0.08, 1);

      if (normX > 0.82) {
        ch = tipChars[Math.floor(h * tipChars.length)];
        color = h > 0.72 ? '#bae6fd' : (shade > 0.45 ? '#4ade80' : '#22c55e');
      } else if (shade > 0.62) {
        ch = denseChars[Math.floor(h * denseChars.length)];
        color = h > 0.55 ? '#22c55e' : '#16a34a';
      } else if (shade > 0.35) {
        ch = midChars[Math.floor(h * midChars.length)];
        color = '#15803d';
      } else {
        ch = denseChars[Math.floor(h * denseChars.length)];
        color = '#14532d';
      }

      pts.push({ dx: px, dy, normH: 0.12 + t * 0.88, ch, color });

      if (normX < 0.80 && t > 0.05 && t < 0.94 && h > 0.91) {
        lights.push({
          dx: px,
          dy,
          order: t * 0.85 + hash2D(px, py + 99) * 0.15,
          color: lightPalette[Math.floor(hash2D(px + 3, py + 7) * lightPalette.length)],
          phase: hash2D(px + 11, py) * Math.PI * 2,
          speed: 3.2 + hash2D(px, py + 19) * 3.5,
          ch: h > 0.96 ? '@' : (h > 0.935 ? '0' : '*')
        });
      }
    }
  }

  const garlandLevels = [0.14, 0.31, 0.48, 0.65, 0.80];
  garlandLevels.forEach((levelT, gIdx) => {
    const pyStart = levelT * treeH;
    const tierPhase = (levelT * 6.0) % 1;
    const tierFlare = 0.72 + 0.28 * Math.pow(1 - tierPhase, 1.35);
    const spanW = (1 - levelT * 0.94) * maxHalfW * tierFlare * 0.84;

    const steps = Math.max(8, Math.floor((spanW * 2) / (3.8 * s)));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const px = -spanW + u * spanW * 2;
      const drapeSag = Math.sin(u * Math.PI) * 9.5 * s;
      const tilt = (u - 0.5) * 11 * s * (gIdx % 2 === 0 ? -1 : 1);
      const py = pyStart - drapeSag + tilt;
      const h = hash2D(i * 3.1, gIdx * 7.7);

      garlands.push({
        dx: px,
        dy: -(trunkH + py),
        order: (gIdx / garlandLevels.length) * 0.82 + u * 0.18,
        ch: h > 0.6 ? '#' : (h > 0.3 ? '=' : '~'),
        color: h > 0.55 ? '#fef08a' : (h > 0.25 ? '#facc15' : '#f59e0b')
      });
    }
  });

  const giftDefs = [
    { ox: -38 * s, oy: 2 * s, w: 23 * s, h: 17 * s, box: '#dc2626', dark: '#991b1b', ribbon: '#fde047', order: 0.0 },
    { ox: -16 * s, oy: 4 * s, w: 18 * s, h: 14 * s, box: '#2563eb', dark: '#1e40af', ribbon: '#facc15', order: 0.28 },
    { ox: 14 * s, oy: 3 * s, w: 25 * s, h: 18 * s, box: '#16a34a', dark: '#14532d', ribbon: '#ef4444', order: 0.55 },
    { ox: 38 * s, oy: 2 * s, w: 17 * s, h: 13 * s, box: '#d97706', dark: '#92400e', ribbon: '#fef08a', order: 0.78 }
  ];

  for (const g of giftDefs) {
    const midX = Math.round((g.w / 2) / (3.8 * s)) * (3.8 * s);
    const midY = Math.round((g.h / 2) / (4.6 * s)) * (4.6 * s);

    for (let gy = 0; gy <= g.h; gy += 4.6 * s) {
      for (let gx = 0; gx <= g.w; gx += 3.8 * s) {
        const isRibbon = Math.abs(gx - midX) < 2.2 * s || Math.abs(gy - midY) < 2.4 * s;
        const h = hash2D(gx + g.ox, gy);
        gifts.push({
          dx: g.ox - g.w / 2 + gx,
          dy: g.oy - gy,
          ch: isRibbon ? '#' : (h > 0.5 ? '%' : (h > 0.25 ? '0' : '1')),
          color: isRibbon ? g.ribbon : (gx > g.w * 0.72 ? g.dark : g.box),
          order: g.order
        });
      }
    }

    gifts.push({ dx: g.ox - 3.5 * s, dy: g.oy - g.h - 4.2 * s, ch: '*', color: g.ribbon, order: g.order });
    gifts.push({ dx: g.ox, dy: g.oy - g.h - 4.2 * s, ch: '#', color: '#ffffff', order: g.order });
    gifts.push({ dx: g.ox + 3.5 * s, dy: g.oy - g.h - 4.2 * s, ch: '*', color: g.ribbon, order: g.order });
  }

  return {
    pts,
    garlands,
    lights,
    gifts,
    anchor: { x: tx, y: ty, topY: ty - trunkH - treeH, scale: s }
  };
}

function buildHeroTreeCache() {
  const isMobile = canvas.width < 600;
  const s = isMobile ? clamp(canvas.width / 640, 0.56, 0.78) : clamp(canvas.width / 1280, 0.88, 1.12);
  const tx = canvas.width * (isMobile ? 0.32 : 0.44);
  const ty = getTargetSurfaceY(tx) + 4;

  const built = buildTreeDataset(tx, ty, s);
  garlandPoints = built.garlands;
  treeLights = built.lights;
  giftPoints = built.gifts;
  treeAnchor = built.anchor;

  // Pre-render the foliage & trunk to an offscreen canvas for 1-call blitting
  treeStaticCanvas = makeOffscreen(canvas.width, canvas.height);
  const tCtx = treeStaticCanvas.getContext('2d');
  tCtx.textBaseline = 'top';
  tCtx.font = `bold ${Math.max(5.5, 6.2 * s)}px "Courier New", monospace`;

  for (let i = 0; i < built.pts.length; i++) {
    const p = built.pts[i];
    tCtx.fillStyle = p.color;
    tCtx.fillText(p.ch, tx + p.dx, ty + p.dy);
  }
}

/* =========================================================
   2. CHAPTER CANVAS BUILDERS
========================================================= */
function resizeChapterCanvases() {
  [ch1Canvas, ch2Canvas, ch3Canvas].forEach((el) => {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.width = Math.max(280, Math.floor(rect.width));
    el.height = Math.max(220, Math.floor(rect.height));
  });

  buildCh1Wreath();
  buildCh2Stars();
  buildCh3Tree();
}

function buildCh1Wreath() {
  ch1WreathPoints = [];
  if (!ch1Canvas) return;

  const w = ch1Canvas.width;
  const h = ch1Canvas.height;
  const outerR = Math.min(w * 0.34, h * 0.34);
  const innerR = outerR * 0.56;
  const step = Math.max(5.5, outerR / 17);
  const foliageChars = ['#', 'W', '%', '0', '1', '*'];

  for (let y = -outerR - 6; y <= outerR + 6; y += step) {
    for (let x = -outerR - 6; x <= outerR + 6; x += step * 0.85) {
      const dist = Math.hypot(x, y);
      const ang = Math.atan2(y, x);
      const ruffle = Math.sin(ang * 14) * (outerR * 0.045);

      if (dist <= outerR + ruffle && dist >= innerR - ruffle * 0.6) {
        const hv = hash2D(x * 0.7, y * 0.7);
        const norm = (dist - innerR) / Math.max(1, outerR - innerR);
        const isBerry = hv > 0.90;
        const isGoldLight = !isBerry && hv > 0.82;

        ch1WreathPoints.push({
          dx: x,
          dy: y,
          order: (ang + Math.PI) / (Math.PI * 2),
          ch: isBerry ? '@' : (isGoldLight ? '*' : foliageChars[Math.floor(hv * foliageChars.length)]),
          color: isBerry
            ? '#ef4444'
            : (isGoldLight ? '#fde047' : (norm > 0.65 ? '#22c55e' : (norm > 0.3 ? '#16a34a' : '#14532d'))),
          kind: isGoldLight ? 'light' : (isBerry ? 'berry' : 'leaf'),
          phase: hv * Math.PI * 2
        });
      }
    }
  }

  const bowY = outerR * 0.88;
  const bowW = outerR * 0.56;
  const bowH = outerR * 0.24;

  for (let y = -bowH; y <= bowH; y += step * 0.85) {
    for (let x = -bowW; x <= bowW; x += step * 0.75) {
      const u = Math.abs(x) / bowW;
      const maxRibbonY = bowH * (0.28 + 0.72 * Math.sin(u * Math.PI));
      if (Math.abs(y) <= maxRibbonY) {
        const isCenterKnot = Math.abs(x) < bowW * 0.16 && Math.abs(y) < bowH * 0.55;
        ch1WreathPoints.push({
          dx: x,
          dy: bowY + y,
          order: 0.72,
          ch: isCenterKnot ? '@' : '#',
          color: isCenterKnot ? '#facc15' : (Math.abs(y) < maxRibbonY * 0.45 ? '#ef4444' : '#b91c1c'),
          kind: 'bow',
          phase: 0
        });
      }
    }
  }

  for (let t = 0; t <= 1; t += 0.12) {
    const tailLen = outerR * 0.42;
    const lx = -outerR * 0.10 - t * outerR * 0.22;
    const rx = outerR * 0.10 + t * outerR * 0.22;
    const ty = bowY + bowH * 0.4 + t * tailLen;
    for (let wOff = -step * 0.8; wOff <= step * 0.8; wOff += step * 0.8) {
      ch1WreathPoints.push({ dx: lx + wOff, dy: ty, order: 0.78, ch: '#', color: '#dc2626', kind: 'bow', phase: 0 });
      ch1WreathPoints.push({ dx: rx + wOff, dy: ty, order: 0.78, ch: '#', color: '#dc2626', kind: 'bow', phase: 0 });
    }
  }
}

function buildCh2Stars() {
  ch2Stars = [];
  if (!ch2Canvas) return;
  for (let i = 0; i < 42; i++) {
    ch2Stars.push({
      x: hash2D(i * 3.1, 1.7) * ch2Canvas.width,
      y: hash2D(i * 7.3, 4.2) * ch2Canvas.height * 0.85,
      char: i % 3 === 0 ? '✦' : (i % 2 === 0 ? '*' : '.'),
      phase: hash2D(i, 9.9) * Math.PI * 2,
      speed: 1.5 + hash2D(i, 5.5) * 2.5,
      gold: i % 4 === 0
    });
  }
}

function buildCh3Tree() {
  if (!ch3Canvas) return;
  const w = ch3Canvas.width;
  const h = ch3Canvas.height;
  const s = clamp(Math.min(w / 215, h / 250), 0.78, 1.55);
  const tx = w * 0.5;
  const ty = h * 0.88;

  const built = buildTreeDataset(tx, ty, s);
  ch3TreePoints = built.pts;
  ch3GarlandPoints = built.garlands;
  ch3LightPoints = built.lights;
  ch3GiftPoints = built.gifts;
  ch3Anchor = built.anchor;
}

/* =========================================================
   3. SHARED DETAILED SANTA RIG (2 OR 3 REINDEER)
========================================================= */
function drawCodeClusterTo(targetCtx, points, originX, originY, scale, color, chars = ['0', '1', '*']) {
  targetCtx.fillStyle = color;
  for (let i = 0; i < points.length; i++) {
    const [px, py, customChar] = points[i];
    const ch = customChar || chars[(i + Math.floor(Math.abs(originX) * 0.1)) % chars.length];
    targetCtx.fillText(ch, originX + px * scale, originY + py * scale);
  }
}

function drawDetailedReindeerTo(targetCtx, rx, ry, scale, gallopPhase, isRudolph) {
  const legSwing = Math.sin(gallopPhase) * 4;

  const bodyPts = [
    [-12, 0], [-8, 0], [-4, 0], [0, 0], [4, 0], [8, 0],
    [-10, 4], [-6, 4], [-2, 4], [2, 4], [6, 4],
    [-15, -2, '*'],
    [9, -4], [11, -8], [13, -12],
    [13, -15], [17, -15], [21, -14], [15, -12], [19, -12]
  ];
  drawCodeClusterTo(targetCtx, bodyPts, rx, ry, scale, '#fcd34d', ['1', '0', '#']);

  const antlerPts = [
    [12, -19, '\\'], [10, -23, '|'], [13, -22, '/'],
    [15, -19, '/'], [17, -23, '|'], [14, -24, '-']
  ];
  drawCodeClusterTo(targetCtx, antlerPts, rx, ry, scale, '#fef08a');

  const legPts = [
    [-9 - legSwing, 8, '/'], [-11 - legSwing * 1.3, 13, '/'],
    [-5 + legSwing, 8, '\\'], [-4 + legSwing * 1.3, 13, '\\'],
    [6 + legSwing, 8, '/'], [9 + legSwing * 1.3, 13, '/'],
    [8 - legSwing, 8, '\\'], [6 - legSwing * 1.3, 13, '\\']
  ];
  drawCodeClusterTo(targetCtx, legPts, rx, ry, scale, '#f59e0b');

  if (isRudolph) {
    const nx = rx + 24 * scale;
    const ny = ry - 14 * scale;
    const glowR = 14 * scale;
    const halo = targetCtx.createRadialGradient(nx + 2, ny + 3, 1, nx + 2, ny + 3, glowR);
    halo.addColorStop(0, 'rgba(255, 59, 59, 0.85)');
    halo.addColorStop(1, 'rgba(255, 59, 59, 0)');
    targetCtx.fillStyle = halo;
    targetCtx.fillRect(nx - glowR, ny - glowR, glowR * 2, glowR * 2);

    targetCtx.fillStyle = '#ff4d4d';
    targetCtx.fillText('@', nx, ny);
  }
}

function drawFullSantaRigTo(targetCtx, originX, originY, scale, gallopPhase, reindeerCount = 2) {
  targetCtx.font = `bold ${Math.round(7.5 * scale)}px "Courier New", monospace`;
  targetCtx.textBaseline = 'top';
  targetCtx.textAlign = 'left';

  const runnerPts = [
    [-18, 18, '='], [-12, 18, '='], [-6, 18, '='], [0, 18, '='],
    [6, 18, '='], [12, 18, '='], [18, 18, '='], [24, 17, '/'], [28, 14, ')'],
    [-10, 14, '|'], [12, 14, '|']
  ];
  drawCodeClusterTo(targetCtx, runnerPts, originX, originY, scale, '#fbbf24');

  const sleighPts = [
    [-20, 2], [-19, 6], [-18, 10], [-14, 11], [-10, 11], [-6, 11],
    [-2, 11], [2, 11], [6, 11], [10, 11], [14, 11], [18, 10],
    [20, 6], [22, 2], [23, -2],
    [-15, 7], [-10, 7], [-5, 7], [0, 7], [5, 7], [10, 7], [15, 7]
  ];
  drawCodeClusterTo(targetCtx, sleighPts, originX, originY, scale, '#ef4444', ['0', '1', '#']);

  const sackPts = [
    [-14, 1], [-10, 1], [-6, 1],
    [-15, -3], [-11, -3], [-7, -3],
    [-13, -7], [-9, -7], [-11, -10, '*']
  ];
  drawCodeClusterTo(targetCtx, sackPts, originX, originY, scale, '#34d399', ['0', '1', '+']);

  const santaSuitPts = [
    [3, 2], [7, 2], [11, 2],
    [4, -2], [8, -2], [11, -2],
    [5, -9], [8, -9], [4, -12], [1, -11]
  ];
  drawCodeClusterTo(targetCtx, santaSuitPts, originX, originY, scale, '#f87171', ['0', '1']);

  const santaWhitePts = [
    [9, -5, '0'], [12, -5, '1'],
    [-2, -10, '*']
  ];
  drawCodeClusterTo(targetCtx, santaWhitePts, originX, originY, scale, '#ffffff');

  const reinEnd = reindeerCount === 3 ? 204 : 145;
  targetCtx.fillStyle = 'rgba(253, 224, 71, 0.78)';
  for (let x = 24; x <= reinEnd; x += 6) {
    const sag = Math.sin(((x - 24) / (reinEnd - 24)) * Math.PI) * 4.5;
    targetCtx.fillText('-', originX + x * scale, originY + (2 + sag) * scale);
  }

  if (reindeerCount === 3) {
    drawDetailedReindeerTo(targetCtx, originX + 82 * scale, baseOffsetY(originY, 3, scale), scale, gallopPhase, false);
    drawDetailedReindeerTo(targetCtx, originX + 142 * scale, baseOffsetY(originY, 0, scale), scale, gallopPhase + 1.0, false);
    drawDetailedReindeerTo(targetCtx, originX + 202 * scale, baseOffsetY(originY, -3, scale), scale, gallopPhase + 2.0, true);
  } else {
    drawDetailedReindeerTo(targetCtx, originX + 85 * scale, originY + 2 * scale, scale, gallopPhase, false);
    drawDetailedReindeerTo(targetCtx, originX + 145 * scale, originY - 2 * scale, scale, gallopPhase + 1.2, true);
  }
}

function baseOffsetY(y, off, s) {
  return y + off * s;
}

/* =========================================================
   4. SCROLL CHAPTER PROGRESS, CULLING & AUTO-TYPING
========================================================= */
function getChapterInfo(sectionEl) {
  if (!sectionEl) return { visible: false, target: 0 };
  const rect = sectionEl.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  const visible = rect.bottom > -40 && rect.top < vh + 40;
  const scrollable = Math.max(1, rect.height - vh);
  // Starts cleanly when the chapter reaches the viewport top (not half-finished early!)
  // and completes at ~84% of the sticky scroll so you see the finished art before scrolling out.
  const target = clamp((-rect.top + vh * 0.05) / (scrollable * 0.84), 0, 1);
  return { visible, target };
}

function drawChapter1Wreath(progress, elapsed) {
  if (!ch1Ctx || !ch1Canvas) return;
  const w = ch1Canvas.width;
  const h = ch1Canvas.height;
  ch1Ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.53;
  const wreathProg = easeOutCubic(clamp(progress / 0.72, 0, 1));

  // Overhead fairy lights
  const bulbColors = ['#ef4444', '#fde047', '#38bdf8', '#4ade80', '#f472b6'];
  const numLights = 16;
  const litCount = Math.floor(clamp(progress * 1.35, 0, 1) * numLights);
  ch1Ctx.font = 'bold 12px "Courier New", monospace';
  ch1Ctx.textBaseline = 'middle';
  ch1Ctx.textAlign = 'center';

  for (let i = 0; i <= numLights; i++) {
    const u = i / numLights;
    const lx = 18 + u * (w - 36);
    const ly = 24 + Math.sin(u * Math.PI) * 32;

    if (i < numLights) {
      ch1Ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      ch1Ctx.fillText('~', lx + (w - 36) / (numLights * 2), ly + 2);
    }

    if (i <= litCount) {
      const col = bulbColors[i % bulbColors.length];
      const pulse = 0.55 + 0.45 * Math.sin(elapsed * 4.5 + i);
      ch1Ctx.globalAlpha = pulse;
      ch1Ctx.fillStyle = col;
      ch1Ctx.fillText(pulse > 0.75 ? '✦' : '●', lx, ly + 8);
      ch1Ctx.globalAlpha = 1.0;
    }
  }

  // Wreath + bow (zero shadowBlur in loop for max smoothness)
  const fontPx = clamp(Math.min(w, h) / 44, 6.5, 9.5);
  ch1Ctx.font = `bold ${fontPx}px "Courier New", monospace`;

  for (let i = 0; i < ch1WreathPoints.length; i++) {
    const p = ch1WreathPoints[i];
    if (p.order > wreathProg) continue;

    if (p.kind === 'light') {
      const blink = 0.45 + 0.55 * Math.sin(elapsed * 5 + p.phase);
      ch1Ctx.globalAlpha = blink;
      ch1Ctx.fillStyle = p.color;
      ch1Ctx.fillText(p.ch, cx + p.dx, cy + p.dy);
      ch1Ctx.globalAlpha = 1.0;
    } else {
      ch1Ctx.fillStyle = p.color;
      ch1Ctx.fillText(p.ch, cx + p.dx, cy + p.dy);
    }
  }

  // Radiant Golden Star in center
  const starProg = easeOutCubic(clamp((progress - 0.32) / 0.42, 0, 1));
  if (starProg > 0) {
    const pulse = 0.8 + 0.2 * Math.sin(elapsed * 4);
    const aura = ch1Ctx.createRadialGradient(cx, cy, 4, cx, cy, 58 * starProg);
    aura.addColorStop(0, `rgba(254, 240, 138, ${0.42 * starProg * pulse})`);
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ch1Ctx.fillStyle = aura;
    ch1Ctx.fillRect(cx - 64, cy - 64, 128, 128);

    const starGrid = ['   #   ', '  ***  ', '#######', '  ***  ', '   #   '];
    ch1Ctx.font = `bold ${Math.round(fontPx * 1.25)}px "Courier New", monospace`;
    ch1Ctx.globalAlpha = starProg;

    for (let r = 0; r < starGrid.length; r++) {
      for (let c = 0; c < starGrid[r].length; c++) {
        const ch = starGrid[r][c];
        if (ch === ' ') continue;
        ch1Ctx.fillStyle = (r === 2 && c === 3) ? '#ffffff' : '#fef08a';
        ch1Ctx.fillText(ch, cx + (c - 3) * fontPx * 0.9, cy + (r - 2) * fontPx * 1.05);
      }
    }
    ch1Ctx.globalAlpha = 1.0;
  }
}

function drawChapter2BigSanta(progress, elapsed) {
  if (!ch2Ctx || !ch2Canvas) return;
  const w = ch2Canvas.width;
  const h = ch2Canvas.height;
  ch2Ctx.clearRect(0, 0, w, h);

  // Subtle parallax stars gliding backward as huge Santa flies forward
  ch2Ctx.font = 'bold 11px "Courier New", monospace';
  ch2Ctx.textBaseline = 'top';
  for (let i = 0; i < ch2Stars.length; i++) {
    const st = ch2Stars[i];
    const px = ((st.x - progress * w * 0.28) % w + w) % w;
    const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(elapsed * st.speed + st.phase));
    ch2Ctx.fillStyle = st.gold ? `rgba(254, 240, 138, ${tw * 0.8})` : `rgba(186, 230, 253, ${tw * 0.65})`;
    ch2Ctx.fillText(st.char, px, st.y);
  }

  // Heroic full-width scale covering the stage with 3 galloping reindeer
  const scale = clamp(Math.min(w / 320, h / 96), 1.05, 3.0);
  const rigTotalW = 248 * scale;

  // Starts entering cleanly on the left, glides all the way across to the right
  const startX = -rigTotalW * 0.12;
  const endX = Math.max(startX + 40, w - rigTotalW * 0.92);
  const curX = startX + progress * (endX - startX);
  const curY = h * 0.48 + Math.sin(progress * Math.PI * 2.5 + elapsed * 1.8) * (10 * clamp(scale * 0.6, 0.8, 1.5));

  // Wide shimmering golden comet stardust trail behind the giant sleigh
  const trailFont = Math.round(clamp(9 * scale * 0.6, 9, 16));
  ch2Ctx.font = `bold ${trailFont}px "Courier New", monospace`;
  for (let i = 1; i <= 24; i++) {
    const tx = curX - 18 * scale - i * (13 * scale * 0.55);
    if (tx < -20) break;
    const spread = Math.sin(elapsed * 4.5 + i * 0.9) * (10 * scale * 0.5);
    const ty = curY + 10 * scale + spread;
    const alpha = Math.max(0, 1 - i / 24) * 0.85;
    ch2Ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
    ch2Ctx.fillText(i % 3 === 0 ? '✦' : (i % 2 === 0 ? '0' : '1'), tx, ty);
  }

  // Draw huge 3-reindeer Santa sleigh
  drawFullSantaRigTo(ch2Ctx, curX, curY, scale, elapsed * 10, 3);
}

function drawChapter3TreeAndGifts(progress, elapsed) {
  if (!ch3Ctx || !ch3Canvas) return;
  const w = ch3Canvas.width;
  const h = ch3Canvas.height;
  ch3Ctx.clearRect(0, 0, w, h);

  const growProg = easeOutCubic(clamp(progress / 0.50, 0, 1));
  const garlandProg = clamp((progress - 0.30) / 0.28, 0, 1);
  const lightProg = clamp((progress - 0.42) / 0.28, 0, 1);
  const starProg = easeOutCubic(clamp((progress - 0.54) / 0.22, 0, 1));
  const giftProg = clamp((progress - 0.56) / 0.28, 0, 1);

  const s = ch3Anchor.scale;
  const baseX = ch3Anchor.x;
  const baseY = ch3Anchor.y;
  const charSize = Math.max(6, 6.4 * s);

  ch3Ctx.textBaseline = 'top';
  ch3Ctx.textAlign = 'left';
  ch3Ctx.font = `bold ${charSize}px "Courier New", monospace`;

  // Ground binary base
  ch3Ctx.fillStyle = 'rgba(147, 197, 253, 0.5)';
  for (let gx = -62 * s; gx <= 62 * s; gx += 6 * s) {
    ch3Ctx.fillText((Math.round(gx) % 2 === 0) ? '0' : '1', baseX + gx, baseY + 6 * s);
  }

  // Tree foliage
  for (let i = 0; i < ch3TreePoints.length; i++) {
    const p = ch3TreePoints[i];
    if (p.normH > growProg) continue;
    const atEdge = growProg < 0.99 && Math.abs(p.normH - growProg) < 0.04;
    ch3Ctx.fillStyle = atEdge ? '#bbf7d0' : p.color;
    ch3Ctx.fillText(p.ch, baseX + p.dx, baseY + p.dy);
  }

  // Golden garlands
  if (garlandProg > 0) {
    for (let i = 0; i < ch3GarlandPoints.length; i++) {
      const g = ch3GarlandPoints[i];
      if (g.order > garlandProg) continue;
      ch3Ctx.fillStyle = g.color;
      ch3Ctx.fillText(g.ch, baseX + g.dx, baseY + g.dy);
    }
  }

  // Twinkling colored lights (no expensive shadowBlur in loop)
  if (lightProg > 0) {
    for (let i = 0; i < ch3LightPoints.length; i++) {
      const l = ch3LightPoints[i];
      if (l.order > lightProg) continue;
      const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(elapsed * l.speed + l.phase));
      ch3Ctx.globalAlpha = twinkle;
      ch3Ctx.fillStyle = l.color;
      ch3Ctx.fillText(l.ch, baseX + l.dx, baseY + l.dy);
    }
    ch3Ctx.globalAlpha = 1.0;
  }

  // Golden top star + radial glow
  if (starProg > 0) {
    const sx = baseX;
    const sy = ch3Anchor.topY - 6 * s;
    const pulse = 0.8 + 0.2 * Math.sin(elapsed * 4.5);

    const starAura = ch3Ctx.createRadialGradient(sx, sy, 2, sx, sy, 32 * s);
    starAura.addColorStop(0, `rgba(254, 240, 138, ${0.45 * starProg * pulse})`);
    starAura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ch3Ctx.fillStyle = starAura;
    ch3Ctx.fillRect(sx - 36 * s, sy - 36 * s, 72 * s, 72 * s);

    const starPattern = ['  #  ', ' *** ', '#####', ' *** ', '  #  '];
    ch3Ctx.font = `bold ${Math.max(6.5, 6.8 * s)}px "Courier New", monospace`;
    ch3Ctx.globalAlpha = starProg;

    for (let r = 0; r < starPattern.length; r++) {
      for (let c = 0; c < starPattern[r].length; c++) {
        const ch = starPattern[r][c];
        if (ch === ' ') continue;
        ch3Ctx.fillStyle = (r === 2 && c === 2) ? '#ffffff' : (pulse > 0.88 ? '#fef08a' : '#facc15');
        ch3Ctx.fillText(ch, sx + (c - 2.3) * 4.1 * s, sy + (r - 2.5) * 4.5 * s);
      }
    }
    ch3Ctx.globalAlpha = 1.0;
  }

  // Wrapped gifts
  if (giftProg > 0) {
    ch3Ctx.font = `bold ${charSize}px "Courier New", monospace`;
    for (let i = 0; i < ch3GiftPoints.length; i++) {
      const gp = ch3GiftPoints[i];
      if (gp.order > giftProg) continue;
      ch3Ctx.globalAlpha = clamp((giftProg - gp.order) / 0.22, 0, 1);
      ch3Ctx.fillStyle = gp.color;
      ch3Ctx.fillText(gp.ch, baseX + gp.dx, baseY + gp.dy);
    }
    ch3Ctx.globalAlpha = 1.0;
  }
}

/* =========================================================
   5. SEQUENTIAL AUTO-TYPING ON EVERY SINGLE CHAPTER
========================================================= */
function updateAutoTyping(now) {
  const vh = window.innerHeight || 1;
  const groups = document.querySelectorAll('.type-group');

  groups.forEach((group) => {
    const rect = group.getBoundingClientRect();
    // Trigger ONLY once the chapter is genuinely on screen (not barely peeking!)
    if (!group.dataset.startedAt && rect.top <= vh * 0.52 && rect.bottom >= vh * 0.25) {
      group.dataset.startedAt = String(now);
    }
    if (!group.dataset.startedAt) return;

    const elapsedSec = (now - Number(group.dataset.startedAt)) / 1000;
    const totalCharsTyped = Math.floor(elapsedSec * 68); // Crisp, lively typing speed
    const paragraphs = group.querySelectorAll('.auto-type');

    let remaining = totalCharsTyped;
    for (let i = 0; i < paragraphs.length; i++) {
      const el = paragraphs[i];
      const full = el.dataset.text || '';

      if (remaining <= 0) {
        if (el.textContent !== '') el.textContent = '';
      } else if (remaining >= full.length) {
        if (el.textContent !== full) el.textContent = full;
        remaining -= full.length + 10; // Brief natural beat between paragraphs
      } else {
        el.textContent = full.slice(0, remaining) + '▌';
        remaining = 0;
      }
    }
  });
}

/* =========================================================
   6. SHOOTING STARS, SNOW & RESIZE
========================================================= */
function spawnShootingStar(customX = null, customY = null) {
  const startX = customX !== null ? customX : canvas.width * (0.25 + Math.random() * 0.6);
  const startY = customY !== null ? customY : 20 + Math.random() * (canvas.height * 0.26);
  const angle = Math.PI * 0.16 + Math.random() * 0.12;
  const speed = 380 + Math.random() * 200; // px/sec

  shootingStars.push({
    x: startX,
    y: startY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 1.0,
    trail: []
  });
}

function drawShootingStars(dt) {
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const st = shootingStars[i];
    st.trail.push({ x: st.x, y: st.y, alpha: st.life });
    if (st.trail.length > 14) st.trail.shift();

    st.x += st.vx * dt;
    st.y += st.vy * dt;
    st.life -= dt * 1.3;

    ctx.font = 'bold 8px "Courier New", monospace';
    for (let t = 0; t < st.trail.length; t++) {
      const tr = st.trail[t];
      const ratio = (t + 1) / st.trail.length;
      ctx.fillStyle = `rgba(254, 240, 138, ${tr.alpha * ratio * 0.85})`;
      ctx.fillText(ratio > 0.7 ? '✦' : (ratio > 0.35 ? '*' : '.'), tr.x, tr.y);
    }

    if (st.life > 0) {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = `rgba(255, 255, 255, ${st.life})`;
      ctx.fillText('✦', st.x, st.y);
    }

    if (st.life <= 0) shootingStars.splice(i, 1);
  }
}

function createFlake(randomY = false) {
  const depth = Math.random();
  return {
    col: Math.floor(Math.random() * cols),
    y: randomY ? Math.random() * canvas.height : -Math.random() * 140,
    speed: 14 + depth * 46, // px/sec (smooth delta-time physics)
    digit: Math.floor(Math.random() * 10).toString(),
    alpha: 0.25 + depth * 0.75,
    size: Math.round(snowFontSize * (0.48 + depth * 0.14)),
    drift: (Math.random() - 0.5) * 1.4
  };
}

function resize() {
  canvas.width = document.documentElement.clientWidth;
  canvas.height = window.innerHeight;

  snowFontSize = canvas.width < 600 ? 9 : 11;
  sceneScale = canvas.width < 600 ? 0.68 : 1.0;

  cols = Math.floor(canvas.width / charWidth) + 2;

  const baseSnowHeight = Math.max(72, canvas.height * 0.115);
  maxGroundDepth = 0;
  groundDepth = Array.from({ length: cols }, (_, c) => {
    const xRatio = c / cols;
    const hill1 = Math.sin(xRatio * Math.PI * 2.2) * 14;
    const hill2 = Math.cos(xRatio * Math.PI * 4.5 + 1.2) * 6;
    const d = baseSnowHeight + hill1 + hill2;
    if (d > maxGroundDepth) maxGroundDepth = d;
    return d;
  });

  currentGroundDepth = new Array(cols).fill(0);
  groundFlash = new Array(cols).fill(0);

  const snowCols = Math.floor(canvas.width / (snowFontSize * 0.65));
  const flakeCount = Math.floor(snowCols * 0.75);
  snowflakes = Array.from({ length: flakeCount }, () => createFlake(true));

  const starCount = Math.floor((canvas.width * canvas.height) / 16000);
  stars = Array.from({ length: starCount }, () => ({
    x: Math.random() * canvas.width,
    y: 12 + Math.random() * (canvas.height * 0.50),
    char: Math.random() < 0.65 ? '✦' : '✧',
    phase: Math.random() * Math.PI * 2,
    speed: 1.5 + Math.random() * 2.5,
    size: Math.random() < 0.35 ? 12 : 9,
    isGold: Math.random() < 0.30
  }));

  buildMoonPoints();
  buildMountains();
  buildGroundCache();
  buildForestCanvases();
  buildCabinCache();
  buildHeroTreeCache();
  resizeChapterCanvases();
}

function replayScene() {
  startTime = performance.now();
  currentGroundDepth = new Array(cols).fill(0);
  groundFlash = new Array(cols).fill(0);
  smokeParticles = [];
  santaDust = [];
  shootingStars = [];
  santaX = -380;
  santaActive = false;
  nextSantaTime = 2.0;
  nextShootingStarTime = 2.8;

  document.querySelectorAll('.type-group').forEach((g) => {
    delete g.dataset.startedAt;
  });
  document.querySelectorAll('.auto-type').forEach((el) => {
    el.textContent = '';
  });
}

/* =========================================================
   7. FAST, SNAPPY HERO SCENE DRAW (COMPLETES IN ~5.8s)
========================================================= */
function drawNightSky() {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  skyGrad.addColorStop(0.0, '#010308');
  skyGrad.addColorStop(0.5, '#050b1d');
  skyGrad.addColorStop(0.82, '#0b1838');
  skyGrad.addColorStop(1.0, '#132752');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const moonX = canvas.width * 0.14;
  const moonY = canvas.height * 0.15 - smoothScrollY * 0.08;
  const moonAura = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, canvas.width * 0.24);
  moonAura.addColorStop(0, 'rgba(186, 230, 253, 0.18)');
  moonAura.addColorStop(0.5, 'rgba(45, 95, 195, 0.06)');
  moonAura.addColorStop(1, 'rgba(1, 3, 8, 0)');
  ctx.fillStyle = moonAura;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawStarsAndMoon(elapsed) {
  const skyParallax = -smoothScrollY * 0.08;

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const twinkle = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(elapsed * s.speed + s.phase));
    ctx.font = `${s.size}px sans-serif`;
    ctx.fillStyle = s.isGold
      ? `rgba(254, 240, 138, ${twinkle})`
      : `rgba(224, 242, 254, ${twinkle})`;
    ctx.fillText(s.char, s.x, s.y + skyParallax);
  }

  const moonPulse = 0.84 + 0.16 * Math.sin(elapsed * 1.4);
  const moonX = canvas.width * 0.14;
  const moonY = canvas.height * 0.15 + skyParallax;

  ctx.font = 'bold 6px "Courier New", monospace';
  for (let i = 0; i < moonPoints.length; i++) {
    const p = moonPoints[i];
    ctx.fillStyle = p.isEdge
      ? `rgba(255, 255, 255, ${moonPulse})`
      : `rgba(186, 230, 253, ${moonPulse * 0.88})`;
    ctx.fillText(p.char, moonX + p.dx, moonY + p.dy);
  }
}

function drawHeroSanta(elapsed, dt) {
  if (!santaActive && elapsed >= nextSantaTime) {
    santaActive = true;
    santaX = -320;
  }

  const skyParallax = -smoothScrollY * 0.10;

  if (santaActive) {
    const scale = canvas.width < 600 ? 0.80 : 1.12;
    const speedPxPerSec = canvas.width < 600 ? 68 : 96;
    santaX += speedPxPerSec * dt;

    const baseY = canvas.height * 0.17 + Math.sin(santaX * 0.015) * 12 + skyParallax;
    drawFullSantaRigTo(ctx, santaX, baseY, scale, elapsed * 10, 2);

    if (Math.random() < dt * 42) {
      santaDust.push({
        x: santaX - 22 * scale + (Math.random() - 0.5) * 14,
        y: baseY + 10 * scale + (Math.random() - 0.5) * 16,
        vy: 10 + Math.random() * 14,
        alpha: 1.0,
        char: Math.random() < 0.45 ? '✦' : (Math.random() < 0.5 ? '0' : '1')
      });
    }

    if (santaX > canvas.width + 80) {
      santaActive = false;
      nextSantaTime = elapsed + 14;
    }
  }

  ctx.font = 'bold 8px "Courier New", monospace';
  for (let i = santaDust.length - 1; i >= 0; i--) {
    const p = santaDust[i];
    p.y += p.vy * dt;
    p.alpha -= dt * 0.85;
    if (p.alpha <= 0) {
      santaDust.splice(i, 1);
    } else {
      ctx.fillStyle = `rgba(253, 224, 71, ${p.alpha})`;
      ctx.fillText(p.char, p.x, p.y);
    }
  }
}

function drawCabinAndSmoke(elapsed, dt) {
  const buildProgress = easeOutCubic(clamp((elapsed - 1.55) / 1.35, 0, 1));
  if (buildProgress <= 0) return;

  const windowLightOn = easeOutCubic(clamp((elapsed - 2.45) / 0.85, 0, 1));
  const boostMult = elapsed < lightBoostUntil ? 1.35 : 1.0;
  const flicker = (0.86 + 0.14 * Math.sin(elapsed * 5.2) * Math.cos(elapsed * 2.3)) * boostMult;
  const parallaxY = -smoothScrollY * 0.19;

  // 1. Warm golden radial glow from windows
  if (windowLightOn > 0) {
    for (const g of cabinGlowSpots) {
      const gx = cabinAnchor.x + g.dx;
      const gy = cabinAnchor.y + g.dy + parallaxY;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, g.r);
      grad.addColorStop(0, `rgba(253, 224, 71, ${clamp(g.intensity * windowLightOn * flicker, 0, 0.65)})`);
      grad.addColorStop(0.55, `rgba(245, 158, 11, ${clamp(g.intensity * 0.35 * windowLightOn * flicker, 0, 0.35)})`);
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - g.r, gy - g.r, g.r * 2, g.r * 2);
    }
  }

  // 2. Chimney smoke
  if (buildProgress > 0.82 && Math.random() < dt * 18) {
    smokeParticles.push({
      x: cabinAnchor.chimneyX + (Math.random() - 0.5) * 6,
      y: cabinAnchor.chimneyY + parallaxY,
      vx: -9 - Math.random() * 8,
      vy: -(20 + Math.random() * 14),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.72,
      size: 6 + Math.random() * 2.5,
      char: ['~', '*', '0', '1', 'o', '.'][Math.floor(Math.random() * 6)]
    });
  }

  for (let i = smokeParticles.length - 1; i >= 0; i--) {
    const p = smokeParticles[i];
    p.x += (p.vx + Math.sin(elapsed * 1.8 + p.phase) * 12) * dt;
    p.y += p.vy * dt;
    p.alpha -= dt * 0.25;
    if (p.alpha <= 0) {
      smokeParticles.splice(i, 1);
    } else {
      ctx.font = `bold ${Math.round(p.size)}px "Courier New", monospace`;
      ctx.fillStyle = `rgba(203, 213, 225, ${p.alpha})`;
      ctx.fillText(p.char, p.x, p.y);
    }
  }

  // 3. Blit pre-rendered cabin structure (bottom-up reveal during intro, 1 blit after!)
  const totalH = cabinAnchor.maxY - cabinAnchor.minY;
  const clipTop = cabinAnchor.maxY - totalH * buildProgress;

  if (buildProgress >= 0.999) {
    ctx.drawImage(cabinStaticCanvas, 0, parallaxY);
  } else {
    const sy = Math.max(0, Math.floor(clipTop));
    const sh = Math.max(1, canvas.height - sy);
    ctx.drawImage(cabinStaticCanvas, 0, sy, canvas.width, sh, 0, sy + parallaxY, canvas.width, sh);
  }

  // 4. Flickering glowing window panes on top
  const revealRawY = 4 - buildProgress * 112;
  ctx.font = `bold ${canvas.width < 600 ? 5.5 : 6.2}px "Courier New", monospace`;

  for (let i = 0; i < cabinWindowPoints.length; i++) {
    const p = cabinWindowPoints[i];
    if (p.rawY < revealRawY) continue;
    if (windowLightOn <= 0.05) {
      ctx.fillStyle = '#1e293b';
    } else {
      ctx.globalAlpha = clamp(0.28 + 0.72 * windowLightOn * flicker, 0, 1);
      ctx.fillStyle = p.color;
    }
    ctx.fillText(p.ch, cabinAnchor.x + p.dx, cabinAnchor.y + p.dy + parallaxY);
  }
  ctx.globalAlpha = 1.0;
}

function drawHeroTreeAndGifts(elapsed) {
  const growProgress = easeOutCubic(clamp((elapsed - 2.35) / 1.75, 0, 1));
  if (growProgress <= 0) return;

  const garlandProgress = clamp((elapsed - 3.65) / 0.95, 0, 1);
  const lightsProgress = clamp((elapsed - 4.05) / 0.95, 0, 1);
  const starProgress = easeOutCubic(clamp((elapsed - 4.55) / 0.65, 0, 1));
  const giftProgress = clamp((elapsed - 4.75) / 0.85, 0, 1);

  const s = treeAnchor.scale;
  const charSize = Math.max(5.5, 6.2 * s);
  const parallaxY = -smoothScrollY * 0.19;
  const baseX = treeAnchor.x;
  const baseY = treeAnchor.y + parallaxY;

  // Snow light reflection beneath tree
  if (lightsProgress > 0.2) {
    const reflGrad = ctx.createRadialGradient(baseX, baseY + 6 * s, 4, baseX, baseY + 8 * s, 54 * s);
    reflGrad.addColorStop(0, `rgba(250, 204, 21, ${0.18 * lightsProgress})`);
    reflGrad.addColorStop(0.5, `rgba(56, 189, 248, ${0.10 * lightsProgress})`);
    reflGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = reflGrad;
    ctx.fillRect(baseX - 58 * s, baseY - 8 * s, 116 * s, 32 * s);
  }

  // 1. Blit pre-rendered evergreen tree foliage smoothly from bottom to top
  const fullTreeH = (treeAnchor.y - treeAnchor.topY) + 12 * s;
  if (growProgress >= 0.999) {
    ctx.drawImage(treeStaticCanvas, 0, parallaxY);
  } else {
    const sy = Math.max(0, Math.floor(treeAnchor.y + 8 * s - fullTreeH * growProgress));
    const sh = Math.max(1, canvas.height - sy);
    ctx.drawImage(treeStaticCanvas, 0, sy, canvas.width, sh, 0, sy + parallaxY, canvas.width, sh);
  }

  ctx.font = `bold ${charSize}px "Courier New", monospace`;

  // 2. Golden garlands
  if (garlandProgress > 0) {
    for (let i = 0; i < garlandPoints.length; i++) {
      const g = garlandPoints[i];
      if (g.order > garlandProgress) continue;
      ctx.fillStyle = g.color;
      ctx.fillText(g.ch, baseX + g.dx, baseY + g.dy);
    }
  }

  // 3. Twinkling fairy lights
  if (lightsProgress > 0) {
    const speedBoost = elapsed < lightBoostUntil ? 1.8 : 1.0;
    for (let i = 0; i < treeLights.length; i++) {
      const l = treeLights[i];
      if (l.order > lightsProgress) continue;
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * l.speed * speedBoost + l.phase));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = l.color;
      ctx.fillText(l.ch, baseX + l.dx, baseY + l.dy);
    }
    ctx.globalAlpha = 1.0;
  }

  // 4. Golden top star
  if (starProgress > 0) {
    const sx = baseX;
    const sy = treeAnchor.topY - 6 * s + parallaxY;
    const pulse = 0.8 + 0.2 * Math.sin(elapsed * 4.5);

    const starAura = ctx.createRadialGradient(sx, sy, 2, sx, sy, 30 * s);
    starAura.addColorStop(0, `rgba(254, 240, 138, ${0.44 * starProgress * pulse})`);
    starAura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = starAura;
    ctx.fillRect(sx - 34 * s, sy - 34 * s, 68 * s, 68 * s);

    const starPattern = ['  #  ', ' *** ', '#####', ' *** ', '  #  '];
    ctx.font = `bold ${Math.max(6, 6.5 * s)}px "Courier New", monospace`;
    ctx.globalAlpha = starProgress;

    for (let r = 0; r < starPattern.length; r++) {
      for (let c = 0; c < starPattern[r].length; c++) {
        const ch = starPattern[r][c];
        if (ch === ' ') continue;
        ctx.fillStyle = (r === 2 && c === 2) ? '#ffffff' : (pulse > 0.88 ? '#fef08a' : '#facc15');
        ctx.fillText(ch, sx + (c - 2.3) * 4.0 * s, sy + (r - 2.5) * 4.4 * s);
      }
    }
    ctx.globalAlpha = 1.0;
  }

  // 5. Wrapped gift boxes
  if (giftProgress > 0) {
    ctx.font = `bold ${charSize}px "Courier New", monospace`;
    for (let i = 0; i < giftPoints.length; i++) {
      const gp = giftPoints[i];
      if (gp.order > giftProgress) continue;
      ctx.globalAlpha = clamp((giftProgress - gp.order) / 0.22, 0, 1);
      ctx.fillStyle = gp.color;
      ctx.fillText(gp.ch, baseX + gp.dx, baseY + gp.dy);
    }
    ctx.globalAlpha = 1.0;
  }
}

function drawCardGreeting(elapsed) {
  const alpha = easeOutCubic(clamp((elapsed - 5.1) / 0.9, 0, 1)) * clamp(1 - smoothScrollY / (canvas.height * 0.45), 0, 1);
  if (alpha <= 0) return;

  const params = new URLSearchParams(window.location.search);
  const to = (params.get('to') || '').trim();
  const title = to ? `Merry Christmas, ${to}` : 'Merry Christmas';

  const isMobile = canvas.width < 600;
  const titleSize = isMobile ? 19 : 28;
  const x = canvas.width * 0.52;
  const y = canvas.height * (isMobile ? 0.25 : 0.24) - smoothScrollY * 0.12;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `bold ${titleSize}px "Courier New", monospace`;
  const textWidth = ctx.measureText(title).width;

  const glowRadiusX = Math.max(130, textWidth * 0.72);
  const glowRadiusY = titleSize * 1.9;

  ctx.save();
  ctx.translate(x, y + 6);
  ctx.scale(1, glowRadiusY / glowRadiusX);
  const localGlow = ctx.createRadialGradient(0, 0, 10, 0, 0, glowRadiusX);
  localGlow.addColorStop(0.0, 'rgba(30, 64, 135, 0.34)');
  localGlow.addColorStop(0.55, 'rgba(15, 36, 86, 0.16)');
  localGlow.addColorStop(1.0, 'rgba(5, 11, 29, 0)');
  ctx.fillStyle = localGlow;
  ctx.beginPath();
  ctx.arc(0, 0, glowRadiusX, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(title, x, y);

  ctx.font = `bold ${isMobile ? 9 : 10}px "Courier New", monospace`;
  ctx.fillStyle = 'rgba(186, 230, 253, 0.8)';
  ctx.fillText('✦ 0101 • CLICK SKY FOR SHOOTING STAR • SCROLL TO OPEN 0101 ✦', x, y + titleSize * 0.92);

  ctx.restore();
}

function drawSnowflakes(dt) {
  const scrollBreeze = Math.sin(smoothScrollY * 0.012) * 0.8 + clamp(smoothScrollY / 900, 0, 1.2);

  for (let i = 0; i < snowflakes.length; i++) {
    const f = snowflakes[i];
    f.y += f.speed * dt;
    f.col += (f.drift + scrollBreeze * (0.4 + f.alpha)) * dt;
    if (f.col < 0) f.col = cols - 1;
    if (f.col >= cols) f.col = 0;

    const colIndex = Math.floor(f.col);
    if (Math.random() < dt * 1.5) {
      f.digit = Math.floor(Math.random() * 10).toString();
    }

    const activeSurfaceY = canvas.height - (currentGroundDepth[colIndex] || 0);
    if (f.y >= activeSurfaceY && currentGroundDepth[colIndex] > 2) {
      groundFlash[colIndex] = 1.0;
      snowflakes[i] = createFlake(false);
    } else if (f.y >= canvas.height) {
      snowflakes[i] = createFlake(false);
    } else {
      ctx.font = `bold ${f.size}px "Courier New", monospace`;
      ctx.fillStyle = `rgba(195, 230, 255, ${f.alpha})`;
      ctx.fillText(f.digit, colIndex * charWidth, f.y);
    }
  }
}

function drawGround(elapsed, dt) {
  const pileProgress = easeOutCubic(clamp((elapsed - 0.1) / 1.7, 0, 1));
  if (pileProgress <= 0) return;

  const shiftDown = (1 - pileProgress) * maxGroundDepth;
  const groundParallax = -smoothScrollY * 0.22;

  // Blit entire curved snowbank in 1 GPU draw call!
  ctx.drawImage(groundCanvas, 0, shiftDown + groundParallax);

  // Update snow surface heights & draw only active white landing sparkles
  ctx.font = `bold ${groundFontSize}px "Courier New", monospace`;
  ctx.fillStyle = '#ffffff';
  for (let c = 0; c < cols; c++) {
    const curD = Math.max(0, groundDepth[c] - shiftDown);
    currentGroundDepth[c] = curD;

    if (groundFlash[c] > 0.08 && curD > 2) {
      groundFlash[c] = Math.max(0, groundFlash[c] - dt * 2.5);
      const topY = canvas.height - curD + groundParallax;
      ctx.globalAlpha = groundFlash[c];
      ctx.fillText((c % 2 === 0) ? '0' : '1', c * charWidth, topY);
    }
  }
  ctx.globalAlpha = 1.0;
}

function drawVignette() {
  const cx = canvas.width * 0.5;
  const cy = canvas.height * 0.5;
  const outerR = Math.hypot(cx, cy);
  const vig = ctx.createRadialGradient(cx, cy, outerR * 0.55, cx, cy, outerR);
  vig.addColorStop(0, 'rgba(2, 5, 16, 0)');
  vig.addColorStop(1, 'rgba(1, 3, 10, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

/* =========================================================
   8. MAIN ANIMATION LOOP (DELTA-TIME + LERPED SCROLL)
========================================================= */
function updateAndDraw(now) {
  const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  const elapsed = (now - startTime) / 1000;
  const rawScrollY = window.scrollY || window.pageYOffset || 0;
  const scrollLerp = 1 - Math.exp(-dt * 14);
  smoothScrollY += (rawScrollY - smoothScrollY) * scrollLerp;

  if (scrollCue) {
    scrollCue.style.opacity = rawScrollY > 40 ? '0' : '1';
  }

  if (elapsed >= nextShootingStarTime) {
    spawnShootingStar();
    nextShootingStarTime = elapsed + 7.5 + Math.random() * 6.0;
  }

  drawNightSky();
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  drawStarsAndMoon(elapsed);
  drawShootingStars(dt);

  // Mountains (1 blit)
  const mAlpha = easeOutCubic(clamp((elapsed - 0.2) / 1.4, 0, 1));
  if (mountainCanvas && mAlpha > 0) {
    ctx.globalAlpha = mAlpha;
    ctx.drawImage(mountainCanvas, 0, -smoothScrollY * 0.12);
    ctx.globalAlpha = 1.0;
  }

  drawHeroSanta(elapsed, dt);

  // Far treeline (1 blit)
  const farAlpha = easeOutCubic(clamp((elapsed - 1.2) / 1.0, 0, 1));
  if (farTreesCanvas && farAlpha > 0) {
    ctx.globalAlpha = farAlpha;
    ctx.drawImage(farTreesCanvas, 0, -smoothScrollY * 0.13);
    ctx.globalAlpha = 1.0;
  }

  // Atmospheric valley haze
  const mistAlpha = easeOutCubic(clamp((elapsed - 0.6) / 1.4, 0, 1));
  if (mistAlpha > 0) {
    const mistTop = canvas.height * 0.56 - smoothScrollY * 0.14;
    const mistGrad = ctx.createLinearGradient(0, mistTop, 0, canvas.height);
    mistGrad.addColorStop(0.0, 'rgba(11, 24, 56, 0)');
    mistGrad.addColorStop(0.45, `rgba(19, 41, 88, ${0.34 * mistAlpha})`);
    mistGrad.addColorStop(0.80, `rgba(30, 58, 118, ${0.24 * mistAlpha})`);
    mistGrad.addColorStop(1.0, 'rgba(15, 32, 70, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, mistTop, canvas.width, Math.max(0, canvas.height - mistTop));
  }

  // Mid pines (1 blit)
  const midAlpha = easeOutCubic(clamp((elapsed - 1.4) / 1.0, 0, 1));
  if (bgTreesCanvas && midAlpha > 0) {
    ctx.globalAlpha = midAlpha;
    ctx.drawImage(bgTreesCanvas, 0, -smoothScrollY * 0.16);
    ctx.globalAlpha = 1.0;
  }

  drawCabinAndSmoke(elapsed, dt);
  drawHeroTreeAndGifts(elapsed);
  drawSnowflakes(dt);
  drawGround(elapsed, dt);

  // Foreground framing pines (1 blit)
  const frontAlpha = easeOutCubic(clamp((elapsed - 1.7) / 1.0, 0, 1));
  if (frontTreesCanvas && frontAlpha > 0) {
    ctx.globalAlpha = frontAlpha;
    ctx.drawImage(frontTreesCanvas, 0, -smoothScrollY * 0.24);
    ctx.globalAlpha = 1.0;
  }

  drawCardGreeting(elapsed);
  drawVignette();

  // Smoothly interpolate & render ONLY visible scroll chapters
  const chLerp = 1 - Math.exp(-dt * 10);

  const info1 = getChapterInfo(stepChristmasEl);
  smoothChapterProg.ch1 += (info1.target - smoothChapterProg.ch1) * chLerp;
  if (info1.visible) drawChapter1Wreath(smoothChapterProg.ch1, elapsed);

  const info2 = getChapterInfo(stepSantaEl);
  smoothChapterProg.ch2 += (info2.target - smoothChapterProg.ch2) * chLerp;
  if (info2.visible) drawChapter2BigSanta(smoothChapterProg.ch2, elapsed);

  const info3 = getChapterInfo(stepTreeEl);
  smoothChapterProg.ch3 += (info3.target - smoothChapterProg.ch3) * chLerp;
  if (info3.visible) drawChapter3TreeAndGifts(smoothChapterProg.ch3, elapsed);

  updateAutoTyping(now);

  requestAnimationFrame(updateAndDraw);
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  spawnShootingStar(x, y);
  lightBoostUntil = (performance.now() - startTime) / 1000 + 2.2;
});

if (replayBtn) {
  replayBtn.addEventListener('click', replayScene);
}

if (backToTopBtn) {
  backToTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

if (copyLinkBtn) {
  copyLinkBtn.addEventListener('click', async () => {
    const url = new URL(window.location.href);
    const toVal = toInput ? toInput.value.trim() : '';
    const fromVal = fromInput ? fromInput.value.trim() : '';

    if (toVal) url.searchParams.set('to', toVal);
    else url.searchParams.delete('to');

    if (fromVal) url.searchParams.set('from', fromVal);
    else url.searchParams.delete('from');

    window.history.replaceState({}, '', url.toString());
    applyUrlGreeting();

    try {
      await navigator.clipboard.writeText(url.toString());
      if (copyStatus) copyStatus.textContent = '✓ Link copied to clipboard!';
    } catch {
      if (copyStatus) copyStatus.textContent = `Link ready: ${url.toString()}`;
    }
  });
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') replayScene();
});
window.addEventListener('resize', resize);

applyUrlGreeting();
resize();
requestAnimationFrame(updateAndDraw);