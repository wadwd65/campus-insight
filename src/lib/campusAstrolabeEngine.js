/**
 * Campus Astrolabe & Sunlit Breeze Field — Native Canvas Engine (v6)
 * Designed for 「校园行迹 (Campus Insight)」
 *
 * v6 Clean Split:
 *  - mode === 'intro': Zero mechanical clockwork rings, zero wavy ECG lines, zero floating timestamps!
 *      Instead renders a serene, luminous sunlit campus morning sky with diagonal soft window sunbeams,
 *      drifting translucent breeze petals & glowing light-motes that gracefully part around your cursor
 *      and weave ephemeral gossamer light filaments nearby, plus clean sunlit click ripples.
 *  - mode === 'data': Crisp 5-axis telemetry radar framed by the user's 10 sculpted choice petals
 *      with clean frameless sector gilding on hover (used in Personal & Cohort Observatories).
 */

const TAU = Math.PI * 2;
const SANS = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const BEAT_CADENCE = [1.2, 0.9, 1.05, 1.35, 0.95];
const DIM_LABELS = ['学术力', '社交力', '运动力', '美食力', '佛系指数'];

export const ASTROLABE_THEMES = {
  celadon: {
    id: 'celadon',
    label: '晴日',
    bg0: '#fefef9',
    bg1: '#f3fbf7',
    bg2: '#e5f5ef',
    glowWarm: 'rgba(246, 194, 98, 0.24)',
    glowCool: 'rgba(84, 192, 180, 0.18)',
    beam: [255, 244, 214],
    bokehWarm: [244, 192, 98],
    bokehCool: [88, 192, 182],
    centerHalo: 'rgba(254, 254, 249, 0.88)',
    ink: [28, 78, 80],
    inkSoft: [82, 126, 126],
    teal: [48, 152, 145],
    amber: [224, 148, 46],
    goldBright: [246, 188, 86],
    isDark: false,
  },
  apricot: {
    id: 'apricot',
    label: '午后暖杏',
    bg0: '#fffdf7',
    bg1: '#fcf4e6',
    bg2: '#f6e9d2',
    glowWarm: 'rgba(246, 174, 78, 0.26)',
    glowCool: 'rgba(104, 174, 152, 0.14)',
    beam: [255, 236, 198],
    bokehWarm: [246, 176, 80],
    bokehCool: [110, 176, 156],
    centerHalo: 'rgba(255, 253, 247, 0.88)',
    ink: [54, 72, 62],
    inkSoft: [114, 118, 98],
    teal: [70, 148, 130],
    amber: [218, 136, 44],
    goldBright: [244, 178, 86],
    isDark: false,
  },
  twilight: {
    id: 'twilight',
    label: '夏夜晚风',
    bg0: '#12293c',
    bg1: '#183a53',
    bg2: '#224f6a',
    glowWarm: 'rgba(242, 194, 106, 0.20)',
    glowCool: 'rgba(94, 206, 216, 0.20)',
    beam: [186, 230, 238],
    bokehWarm: [244, 198, 114],
    bokehCool: [98, 208, 218],
    centerHalo: 'rgba(18, 41, 60, 0.78)',
    ink: [238, 246, 244],
    inkSoft: [178, 214, 220],
    teal: [106, 208, 210],
    amber: [242, 194, 106],
    goldBright: [255, 224, 150],
    isDark: true,
  },
};

export const DEFAULT_ASTROLABE_CONFIG = {
  theme: 'celadon',
  tempo: 1.0,
  trailDensity: 1.0,
  parallax: 1.0,
  energy: 1.0,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a, 0, 1)})`;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const mixRgb = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

function createRng(seed = 20261206) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function mountAstrolabeEngine(canvas, initialOptions = {}) {
  if (!canvas || typeof window === 'undefined') {
    return {
      updateOptions() {},
      pulse() {},
      clickBurst() {},
      launchPlane() {},
      setPointer() {},
      setPointerClient() {},
      clearPointer() {},
      setPaused() {},
      destroy() {},
    };
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      updateOptions() {},
      pulse() {},
      clickBurst() {},
      launchPlane() {},
      setPointer() {},
      setPointerClient() {},
      clearPointer() {},
      setPaused() {},
      destroy() {},
    };
  }

  let C = { ...DEFAULT_ASTROLABE_CONFIG, ...initialOptions };
  let theme = ASTROLABE_THEMES[C.theme] || ASTROLABE_THEMES.celadon;
  let mode = initialOptions.mode === 'data' ? 'data' : 'intro';
  let dimWeights = Array.isArray(initialOptions.dimWeights) && initialOptions.dimWeights.length === 5
    ? initialOptions.dimWeights
    : [0.76, 0.64, 0.58, 0.7, 0.66];
  let dimValues = Array.isArray(initialOptions.dimValues) && initialOptions.dimValues.length === 5
    ? initialOptions.dimValues
    : null;
  let choicePetals = Array.isArray(initialOptions.choicePetals) ? initialOptions.choicePetals : null;

  const rnd = createRng(initialOptions.seed || 20261206);
  const rr = (a, b) => a + (b - a) * rnd();

  let W = 1440;
  let H = 900;
  let DPR = Math.min(window.devicePixelRatio || 1, 1.75);
  let cx = 720;
  let cy = 440;
  let R = 220;

  let T = 0;
  let beatT = 0.7;
  let beatI = 0;
  let sinceBeat = 0.5;
  let env = 0.4;
  let rotOuter = 0;
  let rotMid = 0;
  let rotSurge = 0;

  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;
  let cursorX = -9999;
  let cursorY = -9999;
  let smoothCX = 720;
  let smoothCY = 440;
  let pointerActive = false;
  let pointerPresence = 0;

  let compassAngle = -Math.PI / 2;
  let hoveredDimIdx = -1;
  let hoveredPetalIdx = -1;

  let paused = Boolean(initialOptions.paused);
  let destroyed = false;
  let rafId = 0;
  let lastTs = 0;

  let bokehs = [];
  let petals = [];
  let motes = [];
  let orbits = [];
  let ripples = [];
  let planes = [];
  let skyTrails = [];
  let sparks = [];
  let showerPetals = [];
  let fireworks = [];
  let skyMessages = [];

  const isCompact = () => W < 760;

  function buildGeometry() {
    // Large, super-soft sunlit tree-shade bokeh washes
    bokehs = [];
    const bCount = isCompact() ? 7 : 12;
    for (let i = 0; i < bCount; i++) {
      bokehs.push({
        x: rnd(),
        y: rnd(),
        r: rr(42, 115),
        vx: rr(-0.003, 0.006),
        vy: rr(-0.004, 0.003),
        ph: rnd() * TAU,
        isWarm: i % 2 === 0,
        alpha: rr(0.055, 0.125),
      });
    }

    // Drifting translucent sunlit campus breeze petals (leaf/paper-glint ovals)
    petals = [];
    const pCount = isCompact() ? 14 : 26;
    for (let i = 0; i < pCount; i++) {
      petals.push({
        x: rnd() * W,
        y: rnd() * H,
        vx: rr(10, 24),
        vy: rr(4, 14),
        ox: 0,
        oy: 0,
        rx: rr(4.5, 9.5),
        ry: rr(2.2, 4.4),
        rot: rnd() * TAU,
        vrot: rr(-0.7, 0.7),
        ph: rnd() * TAU,
        isGold: i % 3 === 0,
        alpha: rr(0.18, 0.42),
        wakeGlow: 0,
      });
    }

    // Luminous floating dust-motes that softly weave ephemeral threads near the cursor
    motes = [];
    const mCount = isCompact() ? 16 : 34;
    for (let i = 0; i < mCount; i++) {
      motes.push({
        x: rnd() * W,
        y: rnd() * H,
        vx: rr(-8, 12),
        vy: rr(-10, -2),
        r: rr(1.6, 3.2),
        ph: rnd() * TAU,
        isGold: i % 2 === 0,
      });
    }

    orbits = [];
    const oCount = isCompact() ? 10 : 16;
    for (let i = 0; i < oCount; i++) {
      const ringIdx = i % 3;
      orbits.push({
        ringIdx,
        angle: (i / oCount) * TAU + rr(-0.1, 0.1),
        speed: (ringIdx === 1 ? -1 : 1) * rr(0.06, 0.16),
        size: rr(1.4, 2.3),
        isGold: i % 3 === 0,
        trailLen: rr(0.08, 0.18),
        alpha: rr(0.38, 0.76),
      });
    }
  }

  function spawnRipple(strength = 1, x = null, y = null) {
    ripples.push({
      x: x === null ? cx : x,
      y: y === null ? cy : y,
      r: x === null ? 44 : 14,
      maxR: x === null ? Math.min(W, H) * (0.42 + 0.08 * strength) : 120 + 42 * strength,
      life: 0,
      dur: x === null ? 2.1 : 1.2,
    });
    if (ripples.length > 10) ripples.shift();
  }

  function evalCubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    };
  }

  function resamplePath(raw, targetCount = 156) {
    if (raw.length < 2) return raw;
    const lens = [0];
    let total = 0;
    for (let i = 1; i < raw.length; i++) {
      total += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
      lens.push(total);
    }
    if (total < 1) return raw;
    const out = [];
    let j = 0;
    for (let k = 0; k < targetCount; k++) {
      const dist = (k / (targetCount - 1)) * total;
      while (j < lens.length - 2 && lens[j + 1] < dist) j++;
      const seg = Math.max(0.0001, lens[j + 1] - lens[j]);
      const f = clamp((dist - lens[j]) / seg, 0, 1);
      out.push({
        x: raw[j].x + (raw[j + 1].x - raw[j].x) * f,
        y: raw[j].y + (raw[j + 1].y - raw[j].y) * f,
      });
    }
    return out;
  }

  function buildShapeDrawing(shapeId, sx, sy, flyOut = false) {
    const padX = Math.max(40, W * 0.055);
    const padTop = Math.max(42, H * 0.058);
    const padBot = Math.max(96, H * 0.14);
    const safeX = (x) => clamp(x, padX, W - padX);
    const safeY = (y) => clamp(y, padTop, H - padBot);

    // Grand full-sky scale (~500-640px wide on desktop) centered majestically in the upper-middle sky
    const skyX = cx;
    const S = clamp(Math.min(W * 0.23, H * 0.255), 112, 232);
    const skyY =
      shapeId === 'cloud' || shapeId === 'gradcap'
        ? clamp(H * 0.33, 140, H * 0.38)
        : clamp(H * 0.38, 160, H * 0.43);

    const shapeRaw = [];
    const ornaments = [];
    const extras = { center: { x: skyX, y: skyY }, size: S };

    if (shapeId === 'cloud') {
      // Iconic fluffy 3-lobe cumulus cloud (flat base + left puff + tall crown + right puff)
      const baseY = skyY + S * 0.42;
      const pL = { x: skyX - S * 1.02, y: baseY };
      const pR = { x: skyX + S * 1.02, y: baseY };
      const p1 = { x: skyX - S * 0.62, y: skyY - S * 0.14 };
      const p2 = { x: skyX + S * 0.04, y: skyY - S * 0.66 };
      const p3 = { x: skyX + S * 0.66, y: skyY - S * 0.10 };
      const segs = [
        [pL, { x: skyX - S * 1.42, y: baseY - S * 0.02 }, { x: skyX - S * 1.24, y: skyY - S * 0.42 }, p1],
        [p1, { x: skyX - S * 0.56, y: skyY - S * 0.72 }, { x: skyX - S * 0.22, y: skyY - S * 0.76 }, p2],
        [p2, { x: skyX + S * 0.44, y: skyY - S * 0.76 }, { x: skyX + S * 0.72, y: skyY - S * 0.46 }, p3],
        [p3, { x: skyX + S * 1.26, y: skyY - S * 0.28 }, { x: skyX + S * 1.42, y: baseY - S * 0.02 }, pR],
        [pR, { x: skyX + S * 0.45, y: baseY + S * 0.06 }, { x: skyX - S * 0.45, y: baseY + S * 0.06 }, pL],
      ];
      for (let s = 0; s < segs.length; s++) {
        const [a, b, c, d] = segs[s];
        for (let i = s === 0 ? 0 : 1; i <= 34; i++) shapeRaw.push(evalCubic(a, b, c, d, i / 34));
      }
      ornaments.push(
        { frac: 0.26, kind: 'petal' },
        { frac: 0.52, kind: 'star' },
        { frac: 0.78, kind: 'petal' }
      );
    } else if (shapeId === 'star') {
      // Unmistakable classic 5-pointed star outline (smoothly rounded tips so the plane glides cleanly)
      const rOut = S * 1.02;
      const rIn = S * 0.43;
      const verts = [];
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 === 0 ? rOut : rIn;
        verts.push({ x: safeX(skyX + Math.cos(a) * r), y: safeY(skyY + S * 0.06 + Math.sin(a) * r) });
      }
      for (let k = 0; k < 10; k++) {
        const a = verts[k];
        const b = verts[(k + 1) % 10];
        for (let i = k === 0 ? 0 : 1; i <= 18; i++) {
          const t = i / 18;
          shapeRaw.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
      }
      for (let k = 0; k < 5; k++) {
        ornaments.push({ frac: k / 5 + 0.005, kind: 'star' });
      }
    } else if (shapeId === 'heart') {
      // Crisp symmetric sunlit heart floating high in the upper sky
      const scX = S * 0.072;
      const scY = S * 0.066;
      const cY = skyY + S * 0.08;
      for (let i = 0; i <= 180; i++) {
        const u = (i / 180) * TAU;
        const hx = 16 * Math.pow(Math.sin(u), 3);
        const hy = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u));
        shapeRaw.push({ x: safeX(skyX + hx * scX), y: safeY(cY + hy * scY) });
      }
      ornaments.push(
        { frac: 0.22, kind: 'heart' },
        { frac: 0.50, kind: 'star' },
        { frac: 0.78, kind: 'heart' }
      );
    } else if (shapeId === 'butterfly') {
      // Iconic symmetric 4-wing butterfly (upper forewings + lower hindwings; flaps gently after completion!)
      const cY = skyY + S * 0.04;
      const pTop = { x: skyX, y: cY - S * 0.26 };
      const pMid = { x: skyX, y: cY + S * 0.06 };
      const pBot = { x: skyX, y: cY + S * 0.44 };
      const segs = [
        // Upper-right forewing
        [pTop, { x: skyX + S * 0.68, y: cY - S * 1.12 }, { x: skyX + S * 1.56, y: cY - S * 0.42 }, { x: skyX + S * 0.96, y: cY + S * 0.12 }],
        [{ x: skyX + S * 0.96, y: cY + S * 0.12 }, { x: skyX + S * 0.62, y: cY + S * 0.24 }, { x: skyX + S * 0.24, y: cY + S * 0.12 }, pMid],
        // Lower-right hindwing
        [pMid, { x: skyX + S * 0.96, y: cY + S * 0.22 }, { x: skyX + S * 0.92, y: cY + S * 0.96 }, { x: skyX + S * 0.26, y: cY + S * 0.76 }],
        [{ x: skyX + S * 0.26, y: cY + S * 0.76 }, { x: skyX + S * 0.08, y: cY + S * 0.68 }, { x: skyX + S * 0.04, y: cY + S * 0.54 }, pBot],
        // Lower-left hindwing
        [pBot, { x: skyX - S * 0.04, y: cY + S * 0.54 }, { x: skyX - S * 0.08, y: cY + S * 0.68 }, { x: skyX - S * 0.26, y: cY + S * 0.76 }],
        [{ x: skyX - S * 0.26, y: cY + S * 0.76 }, { x: skyX - S * 0.92, y: cY + S * 0.96 }, { x: skyX - S * 0.96, y: cY + S * 0.22 }, pMid],
        // Upper-left forewing
        [pMid, { x: skyX - S * 0.24, y: cY + S * 0.12 }, { x: skyX - S * 0.62, y: cY + S * 0.24 }, { x: skyX - S * 0.96, y: cY + S * 0.12 }],
        [{ x: skyX - S * 0.96, y: cY + S * 0.12 }, { x: skyX - S * 1.56, y: cY - S * 0.42 }, { x: skyX - S * 0.68, y: cY - S * 1.12 }, pTop],
      ];
      for (let s = 0; s < segs.length; s++) {
        const [a, b, c, d] = segs[s];
        for (let i = s === 0 ? 0 : 1; i <= 24; i++) shapeRaw.push(evalCubic(a, b, c, d, i / 24));
      }
      extras.center = { x: skyX, y: cY };
      ornaments.push(
        { frac: 0.14, kind: 'petal' },
        { frac: 0.36, kind: 'dot' },
        { frac: 0.64, kind: 'dot' },
        { frac: 0.86, kind: 'petal' }
      );
    } else if (shapeId === 'moon') {
      // Storybook crescent moon + bright companion star inside the crescent hollow!
      const rOuter = S * 0.88;
      const cX = skyX - S * 0.08;
      const cY = skyY + S * 0.04;
      // Outer C-arc from top-right tip (-1.15 rad) counter-clockwise around left to bottom-right tip (+1.28 rad)
      const a0 = -1.12;
      const a1 = -TAU + 1.25;
      for (let i = 0; i <= 100; i++) {
        const a = a0 + (a1 - a0) * (i / 100);
        shapeRaw.push({ x: safeX(cX + Math.cos(a) * rOuter), y: safeY(cY + Math.sin(a) * rOuter) });
      }
      // Inner concave arc returning smoothly from bottom tip back to top tip
      const pBot = shapeRaw[shapeRaw.length - 1];
      const pTop = shapeRaw[0];
      const ctrl1 = { x: cX - S * 0.18, y: cY + S * 0.56 };
      const ctrl2 = { x: cX - S * 0.16, y: cY - S * 0.52 };
      for (let i = 1; i <= 75; i++) {
        shapeRaw.push(evalCubic(pBot, ctrl1, ctrl2, pTop, i / 75));
      }
      extras.starPt = { x: safeX(cX + S * 0.56), y: safeY(cY - S * 0.12) };
      ornaments.push(
        { frac: 0.02, kind: 'star' },
        { frac: 0.58, kind: 'star' }
      );
    } else if (shapeId === 'sun') {
      // Combo 3-4: Radiant sunlit sun circle + 8 animated golden sunburst rays!
      const rSun = S * 0.58;
      const cY = skyY + S * 0.02;
      for (let i = 0; i <= 140; i++) {
        const a = -Math.PI / 2 + (i / 140) * TAU;
        shapeRaw.push({ x: safeX(skyX + Math.cos(a) * rSun), y: safeY(cY + Math.sin(a) * rSun) });
      }
      extras.center = { x: skyX, y: cY };
      extras.sunRadius = rSun;
      ornaments.push(
        { frac: 0.125, kind: 'dot' },
        { frac: 0.375, kind: 'dot' },
        { frac: 0.625, kind: 'dot' },
        { frac: 0.875, kind: 'dot' }
      );
    } else if (shapeId === 'envelope') {
      // Campus Post exclusive 1: Rounded vintage-modern sunlit stationery envelope + curved flap + postmark stamp
      const cY = skyY + S * 0.04;
      const hw = S * 1.06;
      const hh = S * 0.65;
      const cr = S * 0.11;
      const left = safeX(skyX - hw);
      const right = safeX(skyX + hw);
      const top = safeY(cY - hh);
      const bot = safeY(cY + hh);
      const mid = { x: skyX, y: safeY(cY + hh * 0.16) };
      const pushSeg = (a, b, n, skip0 = true) => {
        for (let i = skip0 ? 1 : 0; i <= n; i++) {
          const t = i / n;
          shapeRaw.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
      };
      const pushArc = (cxA, cyA, a0, a1, n) => {
        for (let i = 1; i <= n; i++) {
          const a = a0 + (a1 - a0) * (i / n);
          shapeRaw.push({ x: cxA + Math.cos(a) * cr, y: cyA + Math.sin(a) * cr });
        }
      };
      // Smooth rounded postcard perimeter: TL -> BL -> BR -> TR -> TL
      pushSeg({ x: left, y: top + cr }, { x: left, y: bot - cr }, 14, false);
      pushArc(left + cr, bot - cr, Math.PI, Math.PI * 0.5, 6);
      pushSeg({ x: left + cr, y: bot }, { x: right - cr, y: bot }, 22, true);
      pushArc(right - cr, bot - cr, Math.PI * 0.5, 0, 6);
      pushSeg({ x: right, y: bot - cr }, { x: right, y: top + cr }, 14, true);
      pushArc(right - cr, top + cr, 0, -Math.PI * 0.5, 6);
      pushSeg({ x: right - cr, y: top }, { x: left + cr, y: top }, 22, true);
      pushArc(left + cr, top + cr, -Math.PI * 0.5, -Math.PI * 0.78, 4);
      // Graceful curved calligraphic V-flap dipping into wax seal & rising out to TR
      const flL = { x: left + cr * 0.55, y: top + cr * 0.55 };
      const flR = { x: right - cr * 0.55, y: top + cr * 0.55 };
      for (let i = 1; i <= 20; i++) {
        shapeRaw.push(evalCubic(flL, { x: skyX - hw * 0.42, y: cY - hh * 0.16 }, { x: skyX - hw * 0.14, y: mid.y - 4 }, mid, i / 20));
      }
      for (let i = 1; i <= 20; i++) {
        shapeRaw.push(evalCubic(mid, { x: skyX + hw * 0.14, y: mid.y - 4 }, { x: skyX + hw * 0.42, y: cY - hh * 0.16 }, flR, i / 20));
      }
      extras.center = { x: skyX, y: cY };
      extras.envBox = { x: left, y: top, w: right - left, h: bot - top, r: cr };
      extras.flapMid = mid;
      extras.flapEnds = [flL, flR];
      ornaments.push(
        { frac: 0.24, kind: 'dot' },
        { frac: 0.56, kind: 'star' },
        { frac: 0.86, kind: 'heart' }
      );
    } else if (shapeId === 'blossom') {
      // Campus Post exclusive 2: Layered watercolor 5-petal campus sakura blossom + fine petal veins & drifting petals
      const cY = skyY + S * 0.02;
      const Rpetal = S * 1.04;
      const rotOff = -Math.PI / 2 - Math.PI / 5;
      for (let i = 0; i <= 210; i++) {
        const u = (i / 210) * TAU;
        const s = Math.abs(Math.sin(2.5 * u));
        const r = Rpetal * (0.24 + 0.84 * Math.pow(s, 0.7) - 0.21 * Math.pow(s, 6.5));
        const a = rotOff + u;
        shapeRaw.push({ x: safeX(skyX + Math.cos(a) * r), y: safeY(cY + Math.sin(a) * r) });
      }
      // Pre-compute 5 individual watercolor sakura petal polygons for layered gradient shading
      const petalPolys = [];
      for (let k = 0; k < 5; k++) {
        const ang = -Math.PI / 2 + (k / 5) * TAU;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const toW = (lx, ly) => ({ x: skyX + lx * ca - ly * sa, y: cY + lx * sa + ly * ca });
        const poly = [];
        for (let i = 0; i <= 16; i++) poly.push(evalCubic(toW(0, 0), toW(Rpetal * 0.36, -Rpetal * 0.44), toW(Rpetal * 0.94, -Rpetal * 0.38), toW(Rpetal * 0.88, 0), i / 16));
        for (let i = 1; i <= 16; i++) poly.push(evalCubic(toW(Rpetal * 0.88, 0), toW(Rpetal * 0.94, Rpetal * 0.38), toW(Rpetal * 0.36, Rpetal * 0.44), toW(0, 0), i / 16));
        petalPolys.push({ ang, poly, tip: toW(Rpetal * 0.82, 0) });
      }
      extras.center = { x: skyX, y: cY };
      extras.petalR = Rpetal;
      extras.petalPolys = petalPolys;
      for (let k = 0; k < 5; k++) {
        ornaments.push({ frac: (k + 0.5) / 5, kind: 'petal' });
      }
    } else if (shapeId === 'clover') {
      // Campus Post exclusive 3: Botanical 4-leaf lucky clover with watercolor jade gradients & delicate veins
      const cY = skyY - S * 0.05;
      const L = S * 0.98;
      const leafPolys = [];
      const leafAngles = [];
      for (let k = 0; k < 4; k++) {
        const ang = -Math.PI * 0.68 + k * (Math.PI / 2);
        leafAngles.push(ang);
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const toW = (lx, ly) => ({
          x: safeX(skyX + lx * ca - ly * sa),
          y: safeY(cY + lx * sa + ly * ca),
        });
        const p0 = toW(0, 0);
        const pTip = toW(L * 0.84, 0);
        const lPts = [];
        for (let i = 0; i <= 20; i++) {
          const pt = evalCubic(p0, toW(L * 0.36, -L * 0.58), toW(L * 0.98, -L * 0.52), pTip, i / 20);
          lPts.push(pt);
          if (k > 0 && i === 0) continue;
          shapeRaw.push(pt);
        }
        for (let i = 1; i <= 20; i++) {
          const pt = evalCubic(pTip, toW(L * 0.98, L * 0.52), toW(L * 0.36, L * 0.58), p0, i / 20);
          lPts.push(pt);
          shapeRaw.push(pt);
        }
        leafPolys.push(lPts);
      }
      const stem0 = { x: skyX, y: cY };
      const stem1 = { x: safeX(skyX + S * 0.08), y: safeY(cY + S * 0.48) };
      const stem2 = { x: safeX(skyX + S * 0.24), y: safeY(cY + S * 0.78) };
      const stem3 = { x: safeX(skyX + S * 0.46), y: safeY(cY + S * 0.92) };
      for (let i = 1; i <= 22; i++) shapeRaw.push(evalCubic(stem0, stem1, stem2, stem3, i / 22));
      extras.center = { x: skyX, y: cY };
      extras.leafPolys = leafPolys;
      extras.leafAngles = leafAngles;
      extras.leafLen = L;
      ornaments.push(
        { frac: 0.11, kind: 'star' },
        { frac: 0.34, kind: 'star' },
        { frac: 0.57, kind: 'star' },
        { frac: 0.80, kind: 'star' }
      );
    } else if (shapeId === 'sailboat') {
      // Campus Post exclusive 4: Graceful crescent-hull sailboat + wind-filled curved twin sails + sunlit sea waves
      const cY = skyY + S * 0.02;
      const mTop = { x: skyX - S * 0.04, y: safeY(cY - S * 0.88) };
      const mBot = { x: skyX - S * 0.04, y: safeY(cY + S * 0.17) };
      const jibL = { x: safeX(skyX - S * 0.74), y: safeY(cY + S * 0.17) };
      const sailR = { x: safeX(skyX + S * 0.86), y: safeY(cY + S * 0.17) };
      const bowL = { x: safeX(skyX - S * 0.96), y: safeY(cY + S * 0.25) };
      const sternR = { x: safeX(skyX + S * 0.96), y: safeY(cY + S * 0.25) };
      const hullPoly = [];
      // Smooth curved yacht keel sweeping gracefully from bow to stern
      for (let i = 0; i <= 28; i++) {
        const pt = evalCubic(bowL, { x: skyX - S * 0.68, y: cY + S * 0.72 }, { x: skyX + S * 0.68, y: cY + S * 0.72 }, sternR, i / 28);
        hullPoly.push(pt);
        shapeRaw.push(pt);
      }
      // Subtle curved deck sheerline returning from stern to bow
      for (let i = 1; i <= 24; i++) {
        const pt = evalCubic(sternR, { x: skyX + S * 0.36, y: cY + S * 0.35 }, { x: skyX - S * 0.36, y: cY + S * 0.35 }, bowL, i / 24);
        hullPoly.push(pt);
        shapeRaw.push(pt);
      }
      // Graceful billowing front jib sail
      const jibSail = [mBot];
      for (let i = 0; i <= 26; i++) {
        const pt = evalCubic(jibL, { x: skyX - S * 0.56, y: cY - S * 0.24 }, { x: skyX - S * 0.28, y: cY - S * 0.64 }, mTop, i / 26);
        jibSail.push(pt);
        if (i > 0) shapeRaw.push(pt);
      }
      // Graceful billowing main sail
      const mainSail = [];
      for (let i = 0; i <= 28; i++) {
        const pt = evalCubic(mTop, { x: skyX + S * 0.44, y: cY - S * 0.58 }, { x: skyX + S * 0.80, y: cY - S * 0.16 }, sailR, i / 28);
        mainSail.push(pt);
        if (i > 0) shapeRaw.push(pt);
      }
      // Slightly arched boom back to mast base -> climb mast cleanly to top
      for (let i = 1; i <= 18; i++) {
        shapeRaw.push(evalCubic(sailR, { x: skyX + S * 0.52, y: cY + S * 0.12 }, { x: skyX + S * 0.22, y: cY + S * 0.14 }, mBot, i / 18));
      }
      for (let i = 1; i <= 22; i++) {
        const t = i / 22;
        shapeRaw.push({ x: mBot.x + (mTop.x - mBot.x) * t, y: mBot.y + (mTop.y - mBot.y) * t });
      }
      extras.center = { x: skyX, y: cY };
      extras.mastTop = mTop;
      extras.mastBot = mBot;
      extras.hullPoly = hullPoly;
      extras.jibSailPoly = jibSail;
      extras.mainSailPoly = [...mainSail, mBot];
      extras.waveY = safeY(cY + S * 0.72);
      ornaments.push(
        { frac: 0.48, kind: 'star' },
        { frac: 0.70, kind: 'petal' },
        { frac: 0.99, kind: 'star' }
      );
    } else {
      // Combo 5-6 ('gradcap'): Iconic university graduation mortarboard cap + swaying golden tassel!
      const cY = skyY + S * 0.04;
      const top = { x: skyX, y: cY - S * 0.58 };
      const right = { x: skyX + S * 1.18, y: cY - S * 0.08 };
      const bot = { x: skyX, y: cY + S * 0.38 };
      const left = { x: skyX - S * 1.18, y: cY - S * 0.08 };
      // Trace diamond mortarboard top cleanly
      const diamond = [top, right, bot, left, top];
      for (let k = 0; k < 4; k++) {
        const a = diamond[k];
        const b = diamond[k + 1];
        for (let i = k === 0 ? 0 : 1; i <= 26; i++) {
          const t = i / 26;
          shapeRaw.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
      }
      // Glide along left-lower edge to trace the curved skullcap bowl underneath
      const capL = { x: skyX - S * 0.64, y: cY + S * 0.14 };
      const capR = { x: skyX + S * 0.64, y: cY + S * 0.14 };
      const capBotL = { x: skyX - S * 0.58, y: cY + S * 0.54 };
      const capBotR = { x: skyX + S * 0.58, y: cY + S * 0.54 };
      const bowlSegs = [
        [top, { x: skyX - S * 0.56, y: cY - S * 0.34 }, { x: capL.x - 10, y: capL.y - 12 }, capL],
        [capL, { x: capL.x + 2, y: cY + S * 0.36 }, { x: capBotL.x, y: capBotL.y - 8 }, capBotL],
        [capBotL, { x: skyX - S * 0.24, y: cY + S * 0.72 }, { x: skyX + S * 0.24, y: cY + S * 0.72 }, capBotR],
        [capBotR, { x: capBotR.x, y: capBotR.y - 8 }, { x: capR.x - 2, y: cY + S * 0.36 }, capR],
      ];
      for (let s = 0; s < bowlSegs.length; s++) {
        const [a, b, c, d] = bowlSegs[s];
        for (let i = 1; i <= 20; i++) shapeRaw.push(evalCubic(a, b, c, d, i / 20));
      }
      extras.center = { x: skyX, y: cY - S * 0.08 };
      extras.tasselPivot = { x: right.x - S * 0.12, y: right.y + S * 0.06 };
      extras.diamond = [top, right, bot, left];
      extras.bowl = [capL, capBotL, capBotR, capR];
      ornaments.push(
        { frac: 0.01, kind: 'star' },
        { frac: 0.16, kind: 'star' },
        { frac: 0.48, kind: 'star' }
      );
    }

    const shapePts = resamplePath(shapeRaw, 150);
    const pStart = shapePts[0];
    const pEnd = shapePts[shapePts.length - 1];

    // Approach curve: crest -> shape start (NOT drawn onto the permanent shape outline!)
    const approachRaw = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      approachRaw.push(evalCubic(
        { x: sx, y: sy },
        { x: sx + (pStart.x - sx) * 0.32 + 44, y: sy - H * 0.12 },
        { x: pStart.x - 28, y: pStart.y - 22 },
        pStart,
        t
      ));
    }
    const approachPts = resamplePath(approachRaw, 26);

    // Return glide curve (crest) OR sweeping skyward off-screen departure arc (Campus Post flyOut!)
    const exitRaw = [];
    if (flyOut) {
      const exitTarget = { x: W + 170, y: clamp(H * 0.05, -24, 68) };
      const c1 = {
        x: pEnd.x + Math.max(96, (W - pEnd.x) * 0.38),
        y: Math.min(pEnd.y - 54, H * 0.24),
      };
      const c2 = {
        x: Math.max(pEnd.x + 160, W * 0.84),
        y: Math.max(18, H * 0.07),
      };
      for (let i = 0; i <= 36; i++) {
        exitRaw.push(evalCubic(pEnd, c1, c2, exitTarget, i / 36));
      }
    } else {
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        exitRaw.push(evalCubic(
          pEnd,
          { x: pEnd.x + 36, y: pEnd.y + 28 },
          { x: sx - 38, y: sy - 26 },
          { x: sx, y: sy },
          t
        ));
      }
    }
    const returnPts = resamplePath(exitRaw, flyOut ? 38 : 26);

    const flightPts = [...approachPts.slice(0, -1), ...shapePts, ...returnPts.slice(1)];
    const shapeStartT = (approachPts.length - 1) / (flightPts.length - 1);
    const shapeEndT = (approachPts.length - 1 + shapePts.length - 1) / (flightPts.length - 1);

    const mappedOrnaments = ornaments.map((o) => {
      const idx = clamp(Math.round(o.frac * (shapePts.length - 1)), 0, shapePts.length - 1);
      return { t: o.frac, x: shapePts[idx].x, y: shapePts[idx].y, kind: o.kind, ph: rnd() * TAU };
    });

    return {
      shapeId,
      flightPts,
      shapePts,
      shapeStartT,
      shapeEndT,
      ornaments: mappedOrnaments,
      extras,
    };
  }

  function spawnFireworkBurst(x, y, scale = 1) {
    const rays = 20;
    const particles = [];
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + rr(-0.07, 0.07);
      const spd = rr(86, 188) * scale;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: rr(2.6, 4.8) * scale,
        isGold: i % 2 === 0,
        isStar: i % 3 === 0,
        trail: [{ x, y }],
      });
    }
    fireworks.push({ x, y, life: 0, dur: 2.25, scale, particles });
    spawnRipple(1.65 * scale, x, y);
    if (fireworks.length > 8) fireworks.shift();
  }

  function spawnSpark(x, y, vx, vy, isGold = true) {
    sparks.push({
      x,
      y,
      vx,
      vy,
      r: rr(1.8, 3.6),
      rot: rnd() * TAU,
      vrot: rr(-3, 3),
      life: 0,
      dur: rr(0.55, 1.05),
      isGold,
      isStar: rnd() < 0.45,
    });
    if (sparks.length > 120) sparks.shift();
  }

  function spawnPetalShower() {
    const count = isCompact() ? 10 : 18;
    for (let i = 0; i < count; i++) {
      showerPetals.push({
        x: rr(W * 0.12, W * 0.88),
        y: rr(-28, H * 0.22),
        vx: rr(-26, 38),
        vy: rr(42, 86),
        rx: rr(5.5, 10.5),
        ry: rr(2.6, 4.8),
        rot: rnd() * TAU,
        vrot: rr(-2.2, 2.2),
        ph: rnd() * TAU,
        isGold: i % 2 === 0,
        life: 0,
        dur: rr(2.8, 4.4),
      });
    }
    if (showerPetals.length > 42) showerPetals.splice(0, showerPetals.length - 42);
  }

  function samplePathAt(pts, t) {
    const maxIdx = pts.length - 1;
    const fIdx = clamp(t, 0, 1) * maxIdx;
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(maxIdx, i0 + 1);
    const f = fIdx - i0;
    const x = pts[i0].x + (pts[i1].x - pts[i0].x) * f;
    const y = pts[i0].y + (pts[i1].y - pts[i0].y) * f;
    const pPrev = pts[Math.max(0, i0 - 1)];
    const pNext = pts[Math.min(maxIdx, i1 + 1)];
    const angle = Math.atan2(pNext.y - pPrev.y, pNext.x - pPrev.x);
    return { x, y, angle };
  }

  function drawFourPointStar(x, y, radius, alpha, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = rgba(col, alpha);
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.quadraticCurveTo(radius * 0.18, -radius * 0.18, radius, 0);
    ctx.quadraticCurveTo(radius * 0.18, radius * 0.18, 0, radius);
    ctx.quadraticCurveTo(-radius * 0.18, radius * 0.18, -radius, 0);
    ctx.quadraticCurveTo(-radius * 0.18, -radius * 0.18, 0, -radius);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMiniHeart(x, y, size, alpha, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 10, size / 10);
    ctx.fillStyle = rgba(col, alpha);
    ctx.beginPath();
    ctx.moveTo(0, 3.2);
    ctx.bezierCurveTo(-5.5, -1.8, -9.2, 4.4, 0, 10);
    ctx.bezierCurveTo(9.2, 4.4, 5.5, -1.8, 0, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Real 3D roll-projected origami paper airplane (returns world-space wingtip positions for silk vortex streamers)
  function projectPlanePoints(x, y, angle, bank, scale, flutter) {
    const roll = bank + flutter;
    const cb = Math.cos(roll);
    const sb = Math.sin(roll);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const proj = (lx, ly, lz) => {
      const ry = ly * cb - lz * sb;
      const rz = ly * sb + lz * cb;
      const p = 1 + rz * 0.012;
      const px = lx * scale * p;
      const py = ry * scale * p;
      return {
        x: x + px * ca - py * sa,
        y: y + px * sa + py * ca,
        z: rz,
      };
    };
    return {
      nose: proj(25, 0, 0),
      leftTip: proj(-16, -15.5, 2.2),
      rightTip: proj(-16, 15.5, 2.2),
      leftFold: proj(-11, -2.6, -0.4),
      rightFold: proj(-11, 2.6, -0.4),
      keel: proj(-13.5, 0, -8.5),
      tail: proj(-10.5, 0, 0),
    };
  }

  function drawOrigamiPlane(x, y, angle, bank, scale, alpha, flutter = 0) {
    const v = projectPlanePoints(x, y, angle, bank, scale, flutter);

    // Warm sunlit aerial halo behind plane
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 32 * scale);
    glow.addColorStop(0, rgba(theme.goldBright, 0.44 * alpha));
    glow.addColorStop(0.52, rgba(theme.teal, 0.16 * alpha));
    glow.addColorStop(1, rgba(theme.teal, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 32 * scale, 0, TAU);
    ctx.fill();

    const drawPoly = (pts, fill, stroke, lw = 1.45) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    };

    // Painter's depth order: far wing -> folded center keel -> sunlit near wing
    const leftNear = v.leftTip.z >= v.rightTip.z;
    const farWing = leftNear ? [v.nose, v.rightTip, v.rightFold] : [v.nose, v.leftTip, v.leftFold];
    const nearWing = leftNear ? [v.nose, v.leftTip, v.leftFold] : [v.nose, v.rightTip, v.rightFold];
    const keelTri = [v.nose, v.tail, v.keel];
    const keelShade = leftNear ? [v.nose, v.rightFold, v.keel] : [v.nose, v.leftFold, v.keel];

    const strokeMain = rgba(theme.amber, 0.9 * alpha);
    const strokeSoft = rgba(theme.inkSoft, 0.52 * alpha);

    // Far wing (soft sea-salt warm ivory)
    drawPoly(farWing, rgba([242, 250, 246], 0.92 * alpha), strokeMain, 1.45);
    // Center origami belly keel (dynamic depth shading as plane rolls!)
    drawPoly(keelShade, rgba(theme.teal, 0.28 * alpha), strokeSoft, 1.0);
    drawPoly(keelTri, rgba(theme.teal, 0.18 * alpha), strokeSoft, 1.05);
    // Near sunlit wing (luminous warm cream catching morning sun)
    drawPoly(nearWing, rgba([255, 254, 249], 0.97 * alpha), strokeMain, 1.55);

    // Sparkling sunlit nose tip
    drawFourPointStar(v.nose.x, v.nose.y, 4.6 * scale, 0.88 * alpha, theme.goldBright);
    return v;
  }

  function drawTaperedRibbon(ribbonPts, colRgb, maxWidth, baseAlpha) {
    const n = ribbonPts.length;
    if (n < 3) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < n; i++) {
      const f = i / (n - 1); // 0 = oldest tail, 1 = freshest wingtip
      const a = Math.pow(f, 1.65) * baseAlpha;
      if (a < 0.01) continue;
      ctx.strokeStyle = rgba(colRgb, a);
      ctx.lineWidth = Math.max(0.5, f * maxWidth);
      ctx.beginPath();
      ctx.moveTo(ribbonPts[i - 1].x, ribbonPts[i - 1].y);
      ctx.lineTo(ribbonPts[i].x, ribbonPts[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSkyTrailsAndPlanes() {
    // 1. Concrete iconic sky drawings (pure shape outlines + post-draw luminous fill & living micro-animations!)
    for (const tr of skyTrails) {
      const fade = tr.holdAge <= tr.holdDur
        ? 1
        : clamp(1 - (tr.holdAge - tr.holdDur) / Math.max(0.05, tr.fadeDur), 0, 1);
      if (fade <= 0.01) continue;
      const pts = tr.pts;
      const maxDraw = Math.min(pts.length - 1, Math.floor(tr.revealT * (pts.length - 1)));
      if (maxDraw < 3) continue;

      const finishP = tr.revealT >= 0.99 ? easeOutCubic(clamp(tr.holdAge / 0.45, 0, 1)) : 0;

      ctx.save();
      // Living butterfly wing flap / blossom gentle breath once completed!
      if (tr.shapeId === 'butterfly' && finishP > 0.01) {
        const flap = 1 - 0.18 * finishP * (0.5 - 0.5 * Math.cos(tr.holdAge * 6.2));
        ctx.translate(tr.extras.center.x, tr.extras.center.y);
        ctx.scale(flap, 1 + (1 - flap) * 0.14);
        ctx.translate(-tr.extras.center.x, -tr.extras.center.y);
      } else if (tr.shapeId === 'blossom' && finishP > 0.01) {
        const pulse = 1 + 0.03 * finishP * Math.sin(tr.holdAge * 3.4);
        ctx.translate(tr.extras.center.x, tr.extras.center.y);
        ctx.scale(pulse, pulse);
        ctx.translate(-tr.extras.center.x, -tr.extras.center.y);
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Soft luminous inner pastel fill that gently blooms once the shape closes!
      const customFillShapes = tr.shapeId === 'gradcap' || tr.shapeId === 'envelope' || tr.shapeId === 'blossom' || tr.shapeId === 'clover' || tr.shapeId === 'sailboat';
      if (finishP > 0.01 && !customFillShapes) {
        const fillCol =
          tr.shapeId === 'cloud' ? [255, 254, 249] :
          tr.shapeId === 'heart' ? [246, 174, 134] :
          tr.shapeId === 'moon' ? [255, 246, 214] :
          tr.shapeId === 'sun' ? theme.goldBright :
          theme.goldBright;
        const fillAlpha = (tr.shapeId === 'cloud' ? 0.24 : 0.13) * finishP * fade;
        ctx.fillStyle = rgba(fillCol, fillAlpha);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fill();
      } else if (finishP > 0.01 && tr.shapeId === 'gradcap' && tr.extras.diamond) {
        const d = tr.extras.diamond;
        ctx.fillStyle = rgba(theme.teal, 0.12 * finishP * fade);
        ctx.beginPath();
        ctx.moveTo(d[0].x, d[0].y);
        ctx.lineTo(d[1].x, d[1].y);
        ctx.lineTo(d[2].x, d[2].y);
        ctx.lineTo(d[3].x, d[3].y);
        ctx.closePath();
        ctx.fill();
      } else if (finishP > 0.01 && tr.shapeId === 'envelope' && tr.extras.envBox) {
        // Warm parchment-to-mist stationery wash + subtle upper flap highlight
        const b = tr.extras.envBox;
        const eg = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
        eg.addColorStop(0, rgba([255, 252, 242], 0.34 * finishP * fade));
        eg.addColorStop(1, rgba([230, 246, 241], 0.24 * finishP * fade));
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.moveTo(b.x + b.r, b.y);
        ctx.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, b.r);
        ctx.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, b.r);
        ctx.arcTo(b.x, b.y + b.h, b.x, b.y, b.r);
        ctx.arcTo(b.x, b.y, b.x + b.w, b.y, b.r);
        ctx.closePath();
        ctx.fill();
        const [flL, flR] = tr.extras.flapEnds;
        const fm = tr.extras.flapMid;
        ctx.fillStyle = rgba(theme.goldBright, 0.14 * finishP * fade);
        ctx.beginPath();
        ctx.moveTo(flL.x, flL.y);
        ctx.quadraticCurveTo(b.x + b.w * 0.35, fm.y - 4, fm.x, fm.y);
        ctx.quadraticCurveTo(b.x + b.w * 0.65, fm.y - 4, flR.x, flR.y);
        ctx.closePath();
        ctx.fill();
      } else if (finishP > 0.01 && tr.shapeId === 'blossom' && tr.extras.petalPolys) {
        // Layered radial watercolor sakura petals (blush rose core -> luminous pearl tips!)
        const c = tr.extras.center;
        const pGrad = ctx.createRadialGradient(c.x, c.y, 6, c.x, c.y, tr.extras.petalR * 0.96);
        pGrad.addColorStop(0, rgba([244, 166, 152], 0.32 * finishP * fade));
        pGrad.addColorStop(0.55, rgba([252, 212, 200], 0.22 * finishP * fade));
        pGrad.addColorStop(1, rgba([255, 252, 246], 0.14 * finishP * fade));
        ctx.fillStyle = pGrad;
        for (const item of tr.extras.petalPolys) {
          ctx.beginPath();
          ctx.moveTo(item.poly[0].x, item.poly[0].y);
          for (let i = 1; i < item.poly.length; i++) ctx.lineTo(item.poly[i].x, item.poly[i].y);
          ctx.closePath();
          ctx.fill();
        }
      } else if (finishP > 0.01 && tr.shapeId === 'clover' && tr.extras.leafPolys) {
        // Botanical radial celadon-jade-to-spring-mint watercolor wash across all 4 leaves
        const c = tr.extras.center;
        const cGrad = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, tr.extras.leafLen * 1.02);
        cGrad.addColorStop(0, rgba([72, 178, 154], 0.28 * finishP * fade));
        cGrad.addColorStop(0.6, rgba([132, 214, 188], 0.20 * finishP * fade));
        cGrad.addColorStop(1, rgba([232, 252, 242], 0.12 * finishP * fade));
        ctx.fillStyle = cGrad;
        for (const poly of tr.extras.leafPolys) {
          ctx.beginPath();
          ctx.moveTo(poly[0].x, poly[0].y);
          for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
          ctx.closePath();
          ctx.fill();
        }
      } else if (finishP > 0.01 && tr.shapeId === 'sailboat' && tr.extras.hullPoly) {
        // Warm rising sun halo behind the horizon + translucent gradient hull & wind-filled twin sails
        const c = tr.extras.center;
        const sunG = ctx.createRadialGradient(c.x + tr.extras.size * 0.22, c.y - tr.extras.size * 0.18, 6, c.x + tr.extras.size * 0.22, c.y - tr.extras.size * 0.18, tr.extras.size * 0.72);
        sunG.addColorStop(0, rgba([255, 224, 152], 0.26 * finishP * fade));
        sunG.addColorStop(1, rgba([255, 224, 152], 0));
        ctx.fillStyle = sunG;
        ctx.beginPath();
        ctx.arc(c.x + tr.extras.size * 0.22, c.y - tr.extras.size * 0.18, tr.extras.size * 0.72, 0, TAU);
        ctx.fill();
        const h = tr.extras.hullPoly;
        const hg = ctx.createLinearGradient(c.x, c.y + tr.extras.size * 0.22, c.x, c.y + tr.extras.size * 0.68);
        hg.addColorStop(0, rgba(theme.teal, 0.24 * finishP * fade));
        hg.addColorStop(1, rgba([28, 92, 98], 0.16 * finishP * fade));
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(h[0].x, h[0].y);
        for (let i = 1; i < h.length; i++) ctx.lineTo(h[i].x, h[i].y);
        ctx.closePath();
        ctx.fill();
        const js = tr.extras.jibSailPoly;
        if (js && js.length > 2) {
          ctx.fillStyle = rgba([188, 236, 226], 0.24 * finishP * fade);
          ctx.beginPath();
          ctx.moveTo(js[0].x, js[0].y);
          for (let i = 1; i < js.length; i++) ctx.lineTo(js[i].x, js[i].y);
          ctx.closePath();
          ctx.fill();
        }
        const ms = tr.extras.mainSailPoly;
        if (ms && ms.length > 2) {
          const mg = ctx.createLinearGradient(tr.extras.mastTop.x, tr.extras.mastTop.y, c.x + tr.extras.size * 0.8, c.y + tr.extras.size * 0.16);
          mg.addColorStop(0, rgba([255, 250, 232], 0.34 * finishP * fade));
          mg.addColorStop(1, rgba([248, 214, 144], 0.22 * finishP * fade));
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.moveTo(ms[0].x, ms[0].y);
          for (let i = 1; i < ms.length; i++) ctx.lineTo(ms[i].x, ms[i].y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Warm sunlit outer halo stroke (scaled for grand full-sky artwork)
      ctx.strokeStyle = rgba(theme.goldBright, (theme.isDark ? 0.22 : 0.18) * fade);
      ctx.lineWidth = 11.5;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i <= maxDraw; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // Clean luminous hand-drawn sky silhouette
      const grad = ctx.createLinearGradient(
        tr.extras.center.x - tr.extras.size,
        tr.extras.center.y - tr.extras.size,
        tr.extras.center.x + tr.extras.size,
        tr.extras.center.y + tr.extras.size
      );
      grad.addColorStop(0, rgba(theme.teal, 0.86 * fade));
      grad.addColorStop(0.5, rgba(theme.amber, 0.94 * fade));
      grad.addColorStop(1, rgba(theme.teal, 0.82 * fade));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.1;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i <= maxDraw; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // Shape-specific signature concrete details!
      if (tr.shapeId === 'butterfly' && tr.revealT > 0.45) {
        const bp = easeOutCubic(clamp((tr.revealT - 0.45) * 4, 0, 1)) * fade;
        const c = tr.extras.center;
        const s = tr.extras.size;
        ctx.strokeStyle = rgba(theme.amber, 0.86 * bp);
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - s * 0.28);
        ctx.lineTo(c.x, c.y + s * 0.42);
        // Cute curled twin antennae
        ctx.moveTo(c.x, c.y - s * 0.28);
        ctx.quadraticCurveTo(c.x - s * 0.16, c.y - s * 0.64, c.x - s * 0.28, c.y - s * 0.56);
        ctx.moveTo(c.x, c.y - s * 0.28);
        ctx.quadraticCurveTo(c.x + s * 0.16, c.y - s * 0.64, c.x + s * 0.28, c.y - s * 0.56);
        ctx.stroke();
      } else if (tr.shapeId === 'moon' && tr.revealT > 0.72 && tr.extras.starPt) {
        const sp = easeOutCubic(clamp((tr.revealT - 0.72) * 5, 0, 1));
        const tw = 0.82 + 0.18 * Math.sin(T * 4.2);
        drawFourPointStar(tr.extras.starPt.x, tr.extras.starPt.y, 24 * sp * tw, 0.94 * fade * sp, theme.amber);
        drawFourPointStar(tr.extras.starPt.x, tr.extras.starPt.y, 11 * sp, fade * sp, [255, 254, 246]);
      } else if (tr.shapeId === 'sun' && tr.extras.sunRadius) {
        // 8 grand golden sunburst rays shooting outward sequentially!
        const c = tr.extras.center;
        const r0 = tr.extras.sunRadius + 16;
        const rLen = tr.extras.size * 0.46;
        for (let k = 0; k < 8; k++) {
          const triggerT = k / 8;
          if (tr.revealT < triggerT) continue;
          const rp = easeOutCubic(clamp((tr.revealT - triggerT) * 6, 0, 1));
          const ang = -Math.PI / 2 + (k / 8) * TAU + Math.sin(T * 1.4) * 0.04;
          const x1 = c.x + Math.cos(ang) * r0;
          const y1 = c.y + Math.sin(ang) * r0;
          const x2 = c.x + Math.cos(ang) * (r0 + rLen * rp);
          const y2 = c.y + Math.sin(ang) * (r0 + rLen * rp);
          ctx.strokeStyle = rgba(theme.amber, 0.88 * fade * rp);
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          drawFourPointStar(x2, y2, 6.5 * rp, 0.88 * fade * rp, theme.goldBright);
        }
      } else if (tr.shapeId === 'gradcap' && tr.revealT > 0.62 && tr.extras.tasselPivot) {
        // Hanging golden graduation tassel gently swaying in the morning breeze!
        const tp = easeOutCubic(clamp((tr.revealT - 0.62) * 4, 0, 1));
        const sway = Math.sin(T * 4.4) * 14 * tp;
        const piv = tr.extras.tasselPivot;
        const c = tr.extras.center;
        const endX = piv.x + 16 + sway;
        const endY = piv.y + tr.extras.size * 0.62 * tp;
        ctx.strokeStyle = rgba(theme.amber, 0.92 * fade * tp);
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.quadraticCurveTo((c.x + piv.x) * 0.5, piv.y - 8, piv.x, piv.y);
        ctx.quadraticCurveTo(piv.x + 10 + sway * 0.4, (piv.y + endY) * 0.5, endX, endY);
        ctx.stroke();
        // Tassel button & golden tuft
        ctx.fillStyle = rgba(theme.amber, 0.94 * fade * tp);
        ctx.beginPath();
        ctx.arc(c.x, c.y, 5.5 * tp, 0, TAU);
        ctx.fill();
        drawFourPointStar(endX, endY + 5, 10.5 * tp, 0.94 * fade * tp, theme.goldBright);
      } else if (tr.shapeId === 'envelope' && tr.revealT > 0.65 && tr.extras.envBox) {
        // Fine inner stationery frame + miniature postage stamp & wavy postmark + embossed golden wax seal!
        const sp = easeOutCubic(clamp((tr.revealT - 0.65) * 4, 0, 1));
        const b = tr.extras.envBox;
        const fm = tr.extras.flapMid;
        // Inner delicate double-border stationery frame + lower-flap subtle fold creases
        ctx.strokeStyle = rgba(theme.teal, 0.26 * fade * sp);
        ctx.lineWidth = 1.05;
        ctx.strokeRect(b.x + 12, b.y + 12, b.w - 24, b.h - 24);
        ctx.beginPath();
        ctx.moveTo(b.x + 14, b.y + b.h - 14);
        ctx.lineTo(fm.x - 42, fm.y + 18);
        ctx.moveTo(b.x + b.w - 14, b.y + b.h - 14);
        ctx.lineTo(fm.x + 42, fm.y + 18);
        ctx.stroke();
        // Top-right miniature postage stamp + 3 wavy cancellation postmark lines
        const sx = b.x + b.w - 58;
        const sy = b.y + 20;
        ctx.strokeStyle = rgba(theme.amber, 0.56 * fade * sp);
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(sx, sy, 36, 42);
        ctx.setLineDash([]);
        drawFourPointStar(sx + 18, sy + 21, 9 * sp, 0.82 * fade * sp, theme.amber);
        ctx.strokeStyle = rgba(theme.teal, 0.36 * fade * sp);
        ctx.lineWidth = 1.1;
        for (let row = 0; row < 3; row++) {
          ctx.beginPath();
          for (let i = 0; i <= 14; i++) {
            const x = sx - 52 + i * 3.4;
            const y = sy + 10 + row * 10 + Math.sin(i * 0.9) * 2.2;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        // Multi-layered embossed amber wax seal
        const wg = ctx.createRadialGradient(fm.x, fm.y, 2, fm.x, fm.y, 28 * sp);
        wg.addColorStop(0, rgba(theme.amber, 0.48 * fade * sp));
        wg.addColorStop(1, rgba(theme.amber, 0));
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(fm.x, fm.y, 28 * sp, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgba(theme.amber, 0.32 * fade * sp);
        ctx.beginPath();
        ctx.arc(fm.x, fm.y, 17 * sp, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = rgba(theme.amber, 0.94 * fade * sp);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fm.x, fm.y, 13.5 * sp, 0, TAU);
        ctx.stroke();
        drawFourPointStar(fm.x, fm.y, 10 * sp, 0.96 * fade * sp, [255, 253, 242]);
      } else if (tr.shapeId === 'blossom' && tr.revealT > 0.48 && tr.extras.petalPolys) {
        // Fine inner rose-gold petal veins + 10 layered golden stamens + gently drifting mini sakura petals!
        const bp = easeOutCubic(clamp((tr.revealT - 0.48) * 3.2, 0, 1));
        const c = tr.extras.center;
        const rP = tr.extras.petalR;
        // Delicate curved veins inside each of the 5 petals
        ctx.strokeStyle = rgba([214, 128, 114], 0.42 * fade * bp);
        ctx.lineWidth = 1.2;
        for (const item of tr.extras.petalPolys) {
          const a = item.ang;
          for (const off of [-0.14, 0, 0.14]) {
            const len = (off === 0 ? 0.62 : 0.46) * rP * bp;
            ctx.beginPath();
            ctx.moveTo(c.x + Math.cos(a + off) * 14, c.y + Math.sin(a + off) * 14);
            ctx.quadraticCurveTo(
              c.x + Math.cos(a + off * 1.4) * (len * 0.55),
              c.y + Math.sin(a + off * 1.4) * (len * 0.55),
              c.x + Math.cos(a + off) * len,
              c.y + Math.sin(a + off) * len
            );
            ctx.stroke();
          }
        }
        // 10 alternating long & short sunlit golden stamens
        ctx.strokeStyle = rgba(theme.amber, 0.86 * fade * bp);
        ctx.lineWidth = 1.65;
        for (let k = 0; k < 10; k++) {
          const a = -Math.PI / 2 + (k / 10) * TAU + Math.sin(T * 1.6 + k) * 0.04;
          const stLen = rP * (k % 2 === 0 ? 0.30 : 0.21) * bp;
          const sx1 = c.x + Math.cos(a) * stLen;
          const sy1 = c.y + Math.sin(a) * stLen;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(sx1, sy1);
          ctx.stroke();
          ctx.fillStyle = rgba(theme.goldBright, 0.95 * fade * bp);
          ctx.beginPath();
          ctx.arc(sx1, sy1, (k % 2 === 0 ? 3.8 : 2.6) * bp, 0, TAU);
          ctx.fill();
        }
        drawFourPointStar(c.x, c.y, 12 * bp, 0.96 * fade * bp, theme.amber);
        // 5 tiny floating sakura petals drifting in the breeze around the blossom
        for (let k = 0; k < 5; k++) {
          const drift = T * 0.5 + k * 1.3;
          const px1 = c.x + Math.cos(k * 1.25 + 0.4) * (rP * 1.06) + Math.sin(drift) * 16;
          const py1 = c.y + Math.sin(k * 1.25 + 0.4) * (rP * 0.88) + Math.cos(drift * 0.8) * 12;
          ctx.save();
          ctx.translate(px1, py1);
          ctx.rotate(drift);
          ctx.fillStyle = rgba([246, 178, 166], 0.56 * fade * bp);
          ctx.beginPath();
          ctx.ellipse(0, 0, 7 * bp, 3.6 * bp, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      } else if (tr.shapeId === 'clover' && tr.revealT > 0.50 && tr.extras.leafAngles) {
        // Botanical leaf midrib & paired curving lateral veins + golden center & morning dewdrop highlights
        const cp = easeOutCubic(clamp((tr.revealT - 0.50) * 3.6, 0, 1));
        const c = tr.extras.center;
        const L = tr.extras.leafLen;
        ctx.strokeStyle = rgba(theme.teal, 0.48 * fade * cp);
        ctx.lineWidth = 1.35;
        for (const ang of tr.extras.leafAngles) {
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const toW = (lx, ly) => ({ x: c.x + lx * ca - ly * sa, y: c.y + lx * sa + ly * ca });
          const p0 = toW(8, 0);
          const pMid = toW(L * 0.66 * cp, 0);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(pMid.x, pMid.y);
          // Paired symmetric side veins curving into each heart lobe
          for (const side of [-1, 1]) {
            const vStart = toW(L * 0.28 * cp, 0);
            const vCtrl = toW(L * 0.52 * cp, side * L * 0.14 * cp);
            const vEnd = toW(L * 0.64 * cp, side * L * 0.28 * cp);
            ctx.moveTo(vStart.x, vStart.y);
            ctx.quadraticCurveTo(vCtrl.x, vCtrl.y, vEnd.x, vEnd.y);
          }
          ctx.stroke();
          // Tiny morning dewdrop highlight on one lobe
          const dew = toW(L * 0.62 * cp, -L * 0.22 * cp);
          ctx.fillStyle = rgba([255, 254, 246], 0.78 * fade * cp);
          ctx.beginPath();
          ctx.arc(dew.x, dew.y, 3.2 * cp, 0, TAU);
          ctx.fill();
        }
        drawFourPointStar(c.x, c.y, 14.5 * cp, 0.95 * fade * cp, theme.amber);
        drawFourPointStar(c.x, c.y, 6.8 * cp, fade * cp, [255, 254, 248]);
      } else if (tr.shapeId === 'sailboat' && tr.revealT > 0.38 && tr.extras.mastTop) {
        // Flowing silk golden mast pennant + delicate curved sail ribs + hull waterline + 3 shimmering sunlit sea waves!
        const sp = easeOutCubic(clamp((tr.revealT - 0.38) * 3, 0, 1));
        const mt = tr.extras.mastTop;
        const c = tr.extras.center;
        const s = tr.extras.size;
        const wave = Math.sin(T * 5.2) * 6.5 * sp;
        ctx.fillStyle = rgba(theme.amber, 0.88 * fade * sp);
        ctx.beginPath();
        ctx.moveTo(mt.x, mt.y);
        ctx.quadraticCurveTo(mt.x + 24 * sp, mt.y - 7 + wave * 0.5, mt.x + 48 * sp, mt.y + 4 + wave);
        ctx.quadraticCurveTo(mt.x + 24 * sp, mt.y + 11 + wave * 0.4, mt.x, mt.y + 16 * sp);
        ctx.closePath();
        ctx.fill();
        // Delicate curved batten lines across main sail & gleaming waterline highlight along hull
        ctx.strokeStyle = rgba(theme.amber, 0.34 * fade * sp);
        ctx.lineWidth = 1.25;
        for (const frac of [0.36, 0.64]) {
          const yB = mt.y + (tr.extras.mastBot.y - mt.y) * frac;
          ctx.beginPath();
          ctx.moveTo(mt.x + 3, yB);
          ctx.quadraticCurveTo(mt.x + s * 0.36 * frac, yB - 8, mt.x + s * (0.18 + 0.72 * frac), yB + 4);
          ctx.stroke();
        }
        ctx.strokeStyle = rgba([255, 253, 244], 0.72 * fade * sp);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(c.x - s * 0.62, c.y + s * 0.44);
        ctx.quadraticCurveTo(c.x, c.y + s * 0.50, c.x + s * 0.62, c.y + s * 0.44);
        ctx.stroke();
        // Three layered shimmering sunlit sea wave arcs + dancing golden sun glints
        const wy = tr.extras.waveY;
        const halfW = s * 1.18;
        for (let row = 0; row < 3; row++) {
          ctx.strokeStyle = rgba(row === 1 ? theme.amber : theme.teal, (row === 0 ? 0.68 : row === 1 ? 0.54 : 0.38) * fade * sp);
          ctx.lineWidth = row === 0 ? 2.5 : row === 1 ? 1.8 : 1.3;
          ctx.beginPath();
          const span = halfW * (1 - row * 0.16);
          for (let i = 0; i <= 28; i++) {
            const f = i / 28;
            const x = c.x - span + f * span * 2;
            const y = wy + row * 12 + Math.sin(f * TAU * 2.2 - T * 2.4 + row * 1.5) * (5.2 - row * 0.8);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        for (let g = 0; g < 3; g++) {
          const gx = c.x + (g - 1) * s * 0.48 + Math.sin(T * 1.9 + g) * 10;
          const gy = wy + 6 + g * 8;
          drawFourPointStar(gx, gy, 5.5 * sp, (0.55 + 0.35 * Math.sin(T * 4 + g * 2)) * fade * sp, theme.goldBright);
        }
      }

      ctx.restore();

      // Pattern ornaments that blossom elastically right as the plane glides past
      for (const orn of tr.ornaments) {
        if (tr.revealT < orn.t) continue;
        const pop = easeOutCubic(clamp((tr.revealT - orn.t) * 9, 0, 1));
        const tw = 0.78 + 0.22 * Math.sin(T * 3.4 + orn.ph);
        const a = fade * pop * tw;
        if (orn.kind === 'star') {
          drawFourPointStar(orn.x, orn.y, 14.5 * pop, a * 0.94, theme.amber);
          drawFourPointStar(orn.x, orn.y, 6.5 * pop, a, [255, 253, 245]);
        } else if (orn.kind === 'heart') {
          drawMiniHeart(orn.x, orn.y - 6, 11.2 * pop, a * 0.84, theme.amber);
        } else if (orn.kind === 'petal') {
          ctx.save();
          ctx.translate(orn.x, orn.y);
          ctx.rotate(orn.ph + Math.sin(T * 1.8 + orn.ph) * 0.28);
          ctx.fillStyle = rgba(theme.teal, a * 0.72);
          ctx.beginPath();
          ctx.moveTo(-8.5 * pop, 0);
          ctx.quadraticCurveTo(0, -5.5 * pop, 8.5 * pop, 0);
          ctx.quadraticCurveTo(0, 5.5 * pop, -8.5 * pop, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = rgba(theme.teal, a * 0.74);
          ctx.beginPath();
          ctx.arc(orn.x, orn.y, 3.6 * pop, 0, TAU);
          ctx.fill();
        }
      }
    }

    // 1.5. Combo 7+ High-Sky Sunlit Chrysanthemum Fireworks!
    for (const fw of fireworks) {
      const p = clamp(fw.life / fw.dur, 0, 1);
      const fade = p < 0.12 ? p / 0.12 : Math.pow(1 - p, 1.35);
      // Warm central bloom flash
      if (p < 0.35) {
        const flashR = 54 * fw.scale * (0.4 + p * 2.2);
        const g = ctx.createRadialGradient(fw.x, fw.y, 0, fw.x, fw.y, flashR);
        g.addColorStop(0, rgba(theme.goldBright, (0.35 - p) * 1.1));
        g.addColorStop(1, rgba(theme.goldBright, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fw.x, fw.y, flashR, 0, TAU);
        ctx.fill();
      }
      for (const pt of fw.particles) {
        const col = pt.isGold ? theme.amber : theme.teal;
        if (pt.trail.length > 2) {
          drawTaperedRibbon(pt.trail, col, pt.r * 0.85, fade * 0.72);
        }
        if (pt.isStar) {
          drawFourPointStar(pt.x, pt.y, pt.r * 2.1 * fade, fade * 0.95, col);
        } else {
          ctx.fillStyle = rgba(col, fade * 0.9);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * (0.5 + 0.5 * fade), 0, TAU);
          ctx.fill();
        }
      }
    }

    // 2. Celebratory squadron morning petal shower
    for (const sp of showerPetals) {
      const p = clamp(sp.life / sp.dur, 0, 1);
      const fade = p < 0.15 ? p / 0.15 : (1 - p);
      const col = sp.isGold ? theme.goldBright : theme.teal;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.rot);
      ctx.scale(1, 0.72 + 0.28 * Math.sin(T * 4.2 + sp.ph));
      ctx.fillStyle = rgba(col, fade * 0.64);
      ctx.beginPath();
      ctx.moveTo(-sp.rx, 0);
      ctx.quadraticCurveTo(0, -sp.ry * 1.4, sp.rx, 0);
      ctx.quadraticCurveTo(0, sp.ry * 1.4, -sp.rx, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Wingtip stardust sparkles
    for (const s of sparks) {
      const p = clamp(s.life / s.dur, 0, 1);
      const a = (1 - p) * (1 - p);
      const col = s.isGold ? theme.amber : theme.teal;
      if (s.isStar) {
        drawFourPointStar(s.x, s.y, s.r * (1.55 - p * 0.5), a * 0.88, col);
      } else {
        ctx.fillStyle = rgba(col, a * 0.72);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (1 - p * 0.4), 0, TAU);
        ctx.fill();
      }
    }

    // 4. Dual live 3D wingtip silk vortex ribbons + active 3D banking origami paper airplanes
    for (const pl of planes) {
      if (pl.elapsed < pl.delay) continue;
      if (pl.leftRibbon.length > 2) drawTaperedRibbon(pl.leftRibbon, theme.goldBright, 2.4 * pl.scale, 0.52);
      if (pl.rightRibbon.length > 2) drawTaperedRibbon(pl.rightRibbon, theme.teal, 2.1 * pl.scale, 0.44);
      if (pl.drawX === null) continue;
      drawOrigamiPlane(pl.drawX, pl.drawY, pl.drawAngle, pl.bank, pl.drawScale, pl.drawAlpha, pl.flutter);
    }

    // 5. Floating sunlit sky messages folded from 「校园来信」
    for (const msg of skyMessages) {
      if (msg.life < msg.delay) continue;
      const age = msg.life - msg.delay;
      const fadeIn = easeOutCubic(clamp(age / 0.65, 0, 1));
      const fadeOut = age > msg.holdDur ? clamp(1 - (age - msg.holdDur) / msg.fadeDur, 0, 1) : 1;
      const a = fadeIn * fadeOut;
      if (a <= 0.01) continue;

      const floatY = msg.y - age * 6.5 - (1 - fadeIn) * 14;
      ctx.save();
      ctx.font = `600 ${isCompact() ? 15 : 19}px Georgia, "Songti SC", "PingFang SC", "Microsoft YaHei", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelText = `「${msg.text}」`;
      const tw = Math.min(W - 64, ctx.measureText(labelText).width + 44);
      const pillH = msg.sub ? 54 : 38;
      const rx = msg.x - tw * 0.5;
      const ry = floatY - pillH * 0.5;

      // Soft frosted warm cream sky-note halo pill
      ctx.fillStyle = rgba(theme.isDark ? [18, 44, 62] : [255, 254, 250], (theme.isDark ? 0.78 : 0.88) * a);
      ctx.strokeStyle = rgba(theme.amber, 0.48 * a);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      const rad = 18;
      ctx.moveTo(rx + rad, ry);
      ctx.arcTo(rx + tw, ry, rx + tw, ry + pillH, rad);
      ctx.arcTo(rx + tw, ry + pillH, rx, ry + pillH, rad);
      ctx.arcTo(rx, ry + pillH, rx, ry, rad);
      ctx.arcTo(rx, ry, rx + tw, ry, rad);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = rgba(theme.ink, 0.94 * a);
      ctx.fillText(labelText, msg.x, floatY - (msg.sub ? 8 : 0));

      if (msg.sub) {
        ctx.font = `500 11.5px ${SANS}`;
        ctx.fillStyle = rgba(theme.amber, 0.92 * a);
        ctx.fillText(msg.sub, msg.x, floatY + 13);
      }
      ctx.restore();
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(320, Math.round(rect.width || window.innerWidth));
    H = Math.max(240, Math.round(rect.height || window.innerHeight));
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);

    cx = W * 0.5;
    cy = mode === 'data' ? H * 0.5 : H * 0.48;
    const safeH = H * 0.335;
    const safeW = isCompact() ? W * 0.33 : W * 0.255;
    R = mode === 'data' ? Math.max(66, Math.min(safeW, H * .382)) : Math.max(106, Math.min(safeW, safeH));
    buildGeometry();
  }

  function drawBackdrop(px, py) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, theme.bg0);
    bg.addColorStop(0.54, theme.bg1);
    bg.addColorStop(1, theme.bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Warm morning sun wash (upper-left & upper-right) + cool mint-celadon breeze below
    const gx1 = W * 0.24 + px * 24 + Math.sin(T * 0.16) * 28;
    const gy1 = H * 0.14 + py * 18;
    const gWarm = ctx.createRadialGradient(gx1, gy1, 0, gx1, gy1, Math.max(W, H) * 0.58);
    gWarm.addColorStop(0, theme.glowWarm);
    gWarm.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gWarm;
    ctx.fillRect(0, 0, W, H);

    const gx2 = W * 0.8 - px * 22;
    const gy2 = H * 0.84 - py * 18;
    const gCool = ctx.createRadialGradient(gx2, gy2, 0, gx2, gy2, Math.max(W, H) * 0.54);
    gCool.addColorStop(0, theme.glowCool);
    gCool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gCool;
    ctx.fillRect(0, 0, W, H);

    // Gentle diagonal morning window sunbeams (intro mode only, super airy & comforting)
    if (mode === 'intro') {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const xStart = W * (0.08 + i * 0.26) + Math.sin(T * 0.18 + i * 1.4) * 24 + px * 16;
        const beamW = W * (0.14 + (i % 2) * 0.05);
        const bgBeam = ctx.createLinearGradient(xStart, 0, xStart + H * 0.45, H * 0.85);
        bgBeam.addColorStop(0, rgba(theme.beam, theme.isDark ? 0.07 : 0.26));
        bgBeam.addColorStop(0.6, rgba(theme.beam, theme.isDark ? 0.03 : 0.09));
        bgBeam.addColorStop(1, rgba(theme.beam, 0));
        ctx.fillStyle = bgBeam;
        ctx.beginPath();
        ctx.moveTo(xStart, 0);
        ctx.lineTo(xStart + beamW, 0);
        ctx.lineTo(xStart + beamW + H * 0.44, H);
        ctx.lineTo(xStart + H * 0.44, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Soft dappled sunlight bokeh circles
    for (const b of bokehs) {
      const bx = b.x * W + px * (14 + b.r * 0.16);
      const by = b.y * H + py * (10 + b.r * 0.12);
      const pulse = 0.72 + 0.28 * Math.sin(T * 0.65 + b.ph);
      const col = b.isWarm ? theme.bokehWarm : theme.bokehCool;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, b.r);
      g.addColorStop(0, rgba(col, b.alpha * pulse));
      g.addColorStop(0.65, rgba(col, b.alpha * 0.34 * pulse));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, TAU);
      ctx.fill();
    }

    // Soft sunlit cursor breeze glow
    if (pointerPresence > 0.01) {
      const rLight = Math.max(165, Math.min(W, H) * 0.24);
      const lg = ctx.createRadialGradient(smoothCX, smoothCY, 0, smoothCX, smoothCY, rLight);
      lg.addColorStop(0, rgba(theme.goldBright, (theme.isDark ? 0.15 : 0.14) * pointerPresence));
      lg.addColorStop(0.52, rgba(theme.teal, (theme.isDark ? 0.06 : 0.05) * pointerPresence));
      lg.addColorStop(1, rgba(theme.teal, 0));
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawSunlitIntroField() {
    const density = clamp(C.trailDensity, 0.35, 1.4);
    const maxPetals = Math.min(petals.length, Math.round(petals.length * density));
    const maxMotes = Math.min(motes.length, Math.round(motes.length * density));

    // 1. Drifting translucent sunlit breeze petals (smoothly part around cursor like morning wind)
    for (let i = 0; i < maxPetals; i++) {
      const p = petals[i];
      const drawX = p.x + p.ox;
      const drawY = p.y + p.oy;
      const flutter = 0.72 + 0.28 * Math.sin(T * (2.1 + p.wakeGlow * 3.8) + p.ph);
      const col = p.wakeGlow > 0.18 ? mixRgb(p.isGold ? theme.amber : theme.teal, theme.goldBright, p.wakeGlow) : (p.isGold ? theme.amber : theme.teal);

      ctx.save();
      ctx.translate(drawX, drawY);
      ctx.rotate(p.rot + Math.sin(T * 1.4 + p.ph) * 0.35);
      ctx.scale(1 + p.wakeGlow * 0.22, flutter);
      ctx.fillStyle = rgba(col, Math.min(0.88, p.alpha * (0.85 + 0.2 * env) + p.wakeGlow * 0.42));
      ctx.beginPath();
      ctx.moveTo(-p.rx, 0);
      ctx.quadraticCurveTo(0, -p.ry * 1.35, p.rx, 0);
      ctx.quadraticCurveTo(0, p.ry * 1.35, -p.rx, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. Floating sunlit air-motes + gossamer filaments softly weaving around the cursor
    const nearMotes = [];
    for (let i = 0; i < maxMotes; i++) {
      const m = motes[i];
      const tw = 0.55 + 0.45 * Math.sin(T * 1.6 + m.ph);
      const dCursor = pointerPresence > 0.02 ? Math.hypot(m.x - smoothCX, m.y - smoothCY) : 9999;
      const boost = pointerPresence > 0.02 ? clamp(1 - dCursor / 210, 0, 1) * pointerPresence : 0;
      if (boost > 0.08) nearMotes.push({ m, boost, d: dCursor });

      const col = boost > 0.25 ? theme.amber : (m.isGold ? theme.amber : theme.teal);
      ctx.fillStyle = rgba(col, (0.28 + tw * 0.36) + boost * 0.36);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r + boost * 1.6, 0, TAU);
      ctx.fill();

      if (boost > 0.2) {
        ctx.strokeStyle = rgba(theme.amber, boost * 0.34);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r + 5 + boost * 4, 0, TAU);
        ctx.stroke();
      }
    }

    // Ephemeral gossamer light threads only around the closest 4 motes near the cursor
    if (nearMotes.length > 0) {
      nearMotes.sort((a, b) => a.d - b.d);
      const top = nearMotes.slice(0, 4);
      for (let i = 0; i < top.length; i++) {
        const a = top[i];
        const g = ctx.createLinearGradient(smoothCX, smoothCY, a.m.x, a.m.y);
        g.addColorStop(0, rgba(theme.amber, a.boost * 0.36));
        g.addColorStop(1, rgba(theme.teal, a.boost * 0.14));
        ctx.strokeStyle = g;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(smoothCX, smoothCY);
        ctx.lineTo(a.m.x, a.m.y);
        ctx.stroke();

        if (i + 1 < top.length) {
          const b = top[i + 1];
          ctx.strokeStyle = rgba(theme.teal, Math.min(a.boost, b.boost) * 0.24);
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(a.m.x, a.m.y);
          ctx.lineTo(b.m.x, b.m.y);
          ctx.stroke();
        }
      }
    }
  }

  function drawDataObservatory(ocx, ocy) {
    ctx.save();
    ctx.translate(ocx, ocy);

    const rDial = R * 1.15;
    ctx.strokeStyle = rgba(theme.teal, theme.isDark ? 0.28 : 0.24);
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(0, 0, rDial, 0, TAU);
    ctx.stroke();

    // Middle 10-choice sculpted ring
    const rNodes = R * 0.93;
    const hasRealChoices = Array.isArray(choicePetals) && choicePetals.length > 0;
    const ringSpin = hasRealChoices ? 0 : rotMid;
    ctx.save();
    ctx.rotate(ringSpin);
    ctx.strokeStyle = rgba(theme.teal, theme.isDark ? 0.22 : 0.16);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, rNodes, 0, TAU);
    ctx.stroke();

    const slotSpan = TAU / 10;
    for (let i = 0; i < 10; i++) {
      const centerA = (i / 10) * TAU - Math.PI / 2;
      const worldA = centerA + ringSpin;
      const petal = hasRealChoices ? choicePetals[i] : null;
      const isFilled = hasRealChoices ? Boolean(petal?.filled) : true;
      const optIdx = petal?.optionIndex ?? (i % 5);
      const nearCursor = pointerPresence > 0.02
        ? clamp(1 - Math.abs(angleDiff(worldA, compassAngle)) / 0.6, 0, 1) * pointerPresence
        : 0;
      const isHovered = i === hoveredPetalIdx;
      const segR = rNodes + (hasRealChoices && isFilled ? (optIdx - 2) * 3.0 : 0);
      const arcHalf = hasRealChoices
        ? (isFilled ? slotSpan * (0.37 + (optIdx % 3) * 0.025) : slotSpan * 0.28)
        : slotSpan * 0.3;
      const goldMix = clamp((isHovered ? 0.95 : 0) + nearCursor * 0.72 + (hasRealChoices && optIdx === 4 ? 0.55 : 0), 0, 1);
      const segCol = mixRgb(theme.teal, theme.amber, goldMix);

      if (isFilled || !hasRealChoices) {
        ctx.strokeStyle = rgba(segCol, isHovered ? 0.95 : (0.48 + (optIdx / 4) * 0.28 + nearCursor * 0.22));
        ctx.lineWidth = isHovered ? 5.2 : (3.4 + (optIdx % 3) * 0.6);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, segR, centerA - arcHalf, centerA + arcHalf);
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
      ctx.fillStyle = rgba(segCol, isHovered || nearCursor > 0.3 ? 0.96 : 0.72);
      ctx.beginPath();
      ctx.arc(Math.cos(centerA) * segR, Math.sin(centerA) * segR, isHovered ? 3.4 : 2.1, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // 5-axis telemetry radar star
    const rRadar = R * 0.74;
    if (hoveredDimIdx >= 0) {
      const ha = (hoveredDimIdx / 5) * TAU - Math.PI / 2;
      const wg = ctx.createRadialGradient(0, 0, 10, 0, 0, rRadar * 1.04);
      wg.addColorStop(0, rgba(theme.amber, theme.isDark ? 0.26 : 0.18));
      wg.addColorStop(1, rgba(theme.amber, 0));
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rRadar * 1.04, ha - TAU / 10, ha + TAU / 10);
      ctx.closePath();
      ctx.fill();
    }

    for (const sc of [0.35, 0.68, 1.0]) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        const x = Math.cos(a) * rRadar * sc;
        const y = Math.sin(a) * rRadar * sc;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = rgba(theme.teal, sc === 1 ? 0.28 : 0.14);
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      const isFocus = hoveredDimIdx === i;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * rRadar, Math.sin(a) * rRadar);
      ctx.strokeStyle = isFocus ? rgba(theme.amber, 0.94) : rgba(theme.teal, hoveredDimIdx >= 0 ? 0.12 : 0.18);
      ctx.lineWidth = isFocus ? 1.9 : 0.8;
      ctx.stroke();
    }

    const pts = [];
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      // Keep the measured polygon steady. Motion belongs to the surrounding rings.
      const w = clamp(dimWeights[i], 0, 1);
      const x = Math.cos(a) * rRadar * w;
      const y = Math.sin(a) * rRadar * w;
      pts.push({ x, y, a, i });
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const fillG = ctx.createRadialGradient(0, 0, 8, 0, 0, rRadar);
    fillG.addColorStop(0, rgba(theme.amber, theme.isDark ? 0.28 : 0.2));
    fillG.addColorStop(1, rgba(theme.teal, theme.isDark ? 0.26 : 0.18));
    ctx.fillStyle = fillG;
    ctx.fill();
    ctx.strokeStyle = rgba(theme.amber, 0.94);
    ctx.lineWidth = 2.0;
    ctx.stroke();

    for (const p of pts) {
      const isFocus = hoveredDimIdx === p.i;
      const op = hoveredDimIdx >= 0 && !isFocus ? 0.44 : 0.96;
      if (isFocus) {
        ctx.strokeStyle = rgba(theme.amber, 0.52);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10 + env * 1.8, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = rgba(theme.amber, op);
      ctx.beginPath();
      ctx.arc(p.x, p.y, isFocus ? 5.0 : 3.7, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = theme.isDark ? '#12293c' : '#fefef9';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const lx = Math.cos(p.a) * (rRadar + 24);
      const ly = Math.sin(p.a) * (rRadar + 18);
      const valText = dimValues ? ` ${dimValues[p.i]}` : '';
      const txt = `${DIM_LABELS[p.i]}${valText}`;
      ctx.font = `${isFocus ? '700 12px' : '600 11px'} ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(isFocus ? theme.amber : theme.ink, op);
      ctx.fillText(txt, lx, ly);

      if (isFocus) {
        const tw = ctx.measureText(txt).width;
        ctx.strokeStyle = rgba(theme.amber, 0.76);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(lx - tw * 0.5, ly + 10);
        ctx.lineTo(lx + tw * 0.5, ly + 10);
        ctx.stroke();
      }
    }

    // Orbiting sunlit motes on Observatory rings
    const ringRadii = [R * 0.72, rNodes, rDial];
    for (const p of orbits) {
      const rr_ = ringRadii[p.ringIdx];
      const col = p.isGold ? theme.amber : theme.teal;
      const a1 = p.angle;
      const a0 = p.angle - Math.sign(p.speed) * p.trailLen;
      ctx.strokeStyle = rgba(col, p.alpha * 0.45);
      ctx.lineWidth = p.size * 0.65;
      ctx.beginPath();
      ctx.arc(0, 0, rr_, Math.min(a0, a1), Math.max(a0, a1));
      ctx.stroke();
      ctx.fillStyle = rgba(col, p.alpha);
      ctx.beginPath();
      ctx.arc(Math.cos(a1) * rr_, Math.sin(a1) * rr_, p.size, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawRipples() {
    for (const rp of ripples) {
      const k = rp.life / rp.dur;
      const eased = easeOutCubic(k);
      const rad = rp.r + (rp.maxR - rp.r) * eased;
      ctx.strokeStyle = rgba(theme.amber, (1 - k) * (theme.isDark ? 0.5 : 0.36));
      ctx.lineWidth = 1.45 * (1 - k * 0.5);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rad, 0, TAU);
      ctx.stroke();
    }
  }

  function stepFrame(dt) {
    T += dt;
    beatT -= dt;
    sinceBeat += dt;
    if (beatT <= 0) {
      beatT += BEAT_CADENCE[beatI++ % BEAT_CADENCE.length] / Math.max(0.35, C.tempo);
      sinceBeat = 0;
      rotSurge = 0.16 * C.energy;
    }
    env = Math.exp(-sinceBeat * 3.0);
    rotSurge *= Math.exp(-dt * 2.5);

    const speed = C.tempo * (0.85 + 0.2 * C.energy);
    rotOuter += dt * (0.025 + rotSurge * 0.1) * speed;
    rotMid -= dt * (0.04 + rotSurge * 0.14) * speed;

    smoothPX += (pointerX - smoothPX) * Math.min(1, dt * 4);
    smoothPY += (pointerY - smoothPY) * Math.min(1, dt * 4);
    const targetPresence = pointerActive ? 1 : 0;
    pointerPresence += (targetPresence - pointerPresence) * Math.min(1, dt * 5);
    if (pointerActive) {
      smoothCX += (cursorX - smoothCX) * Math.min(1, dt * 10);
      smoothCY += (cursorY - smoothCY) * Math.min(1, dt * 10);
    }

    const px = smoothPX * C.parallax;
    const py = smoothPY * C.parallax;
    const ocx = cx + px * 10;
    const ocy = cy + py * 8;

    const oldDim = hoveredDimIdx, oldPetal = hoveredPetalIdx;
    // Update data observatory hover zones
    hoveredDimIdx = -1;
    hoveredPetalIdx = -1;
    if (mode === 'data' && pointerActive) {
      const dx = smoothCX - ocx;
      const dy = smoothCY - ocy;
      const dist = Math.hypot(dx, dy);
      const targetAngle = Math.atan2(dy, dx);
      compassAngle += angleDiff(targetAngle, compassAngle) * Math.min(1, dt * 8.5);
      if (dist < R * 0.82 && dist > 14) {
        let bestDim = -1, bestDiff = 0.56;
        for (let i = 0; i < 5; i++) {
          const diff = Math.abs(angleDiff(targetAngle, (i / 5) * TAU - Math.PI / 2));
          if (diff < bestDiff) { bestDiff = diff; bestDim = i; }
        }
        hoveredDimIdx = bestDim;
      } else if (dist >= R * 0.82 && dist <= R * 1.08) {
        const hasRealChoices = Array.isArray(choicePetals) && choicePetals.length > 0;
        const spin = hasRealChoices ? 0 : rotMid;
        let bestP = -1, bestDiff = 0.30;
        for (let i = 0; i < 10; i++) {
          const diff = Math.abs(angleDiff(targetAngle, (i / 10) * TAU - Math.PI / 2 + spin));
          if (diff < bestDiff) { bestDiff = diff; bestP = i; }
        }
        hoveredPetalIdx = bestP;
      }
    }

    if (mode === 'data' && (oldDim !== hoveredDimIdx || oldPetal !== hoveredPetalIdx)) {
      C.onInspect?.({ axis: hoveredDimIdx, petal: hoveredPetalIdx });
    }

    // Update bokehs, petals (with gentle wind-swirl parting around cursor), and motes
    for (const b of bokehs) {
      b.x = (b.x + b.vx * dt + 1) % 1;
      b.y = (b.y + b.vy * dt + 1) % 1;
    }
    for (const p of petals) {
      p.x += p.vx * dt * speed;
      p.y += (p.vy + Math.sin(T * 1.1 + p.ph) * 6) * dt * speed;
      p.rot += p.vrot * dt * speed;
      if (p.x > W + 24) p.x = -24;
      if (p.y > H + 24) p.y = -24;
      if (p.y < -24) p.y = H + 24;

      let targetOX = 0;
      let targetOY = 0;
      if (pointerPresence > 0.02) {
        const dx = p.x - smoothCX;
        const dy = p.y - smoothCY;
        const d = Math.hypot(dx, dy);
        if (d < 170 && d > 1) {
          const push = Math.pow(1 - d / 170, 2) * 38 * pointerPresence;
          targetOX = (dx / d) * push - (dy / d) * push * 0.35;
          targetOY = (dy / d) * push + (dx / d) * push * 0.35;
        }
      }
      // Flying paper-airplane wake vortex swirls nearby petals & gilds them warm gold
      for (const pl of planes) {
        if (pl.elapsed < pl.delay || pl.lastX === null) continue;
        const dx = p.x - pl.lastX;
        const dy = p.y - pl.lastY;
        const d = Math.hypot(dx, dy);
        if (d < 155 && d > 1) {
          const force = Math.pow(1 - d / 155, 1.8) * 58;
          targetOX += (dx / d) * force - (dy / d) * force * 0.65;
          targetOY += (dy / d) * force + (dx / d) * force * 0.65;
          p.wakeGlow = Math.min(1, p.wakeGlow + dt * 6.5);
          p.rot += dt * 4.2;
        }
      }
      p.wakeGlow = Math.max(0, p.wakeGlow - dt * 0.75);
      p.ox += (targetOX - p.ox) * Math.min(1, dt * 5);
      p.oy += (targetOY - p.oy) * Math.min(1, dt * 5);
    }
    for (const m of motes) {
      m.x += m.vx * dt * speed;
      m.y += m.vy * dt * speed;
      if (m.x < -12) m.x = W + 12;
      if (m.x > W + 12) m.x = -12;
      if (m.y < -12) m.y = H + 12;
      if (m.y > H + 12) m.y = -12;
    }
    for (const o of orbits) {
      o.angle += dt * o.speed * speed * (0.85 + 0.5 * env);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].life += dt;
      if (ripples[i].life >= ripples[i].dur) ripples.splice(i, 1);
    }

    // Advance flying paper airplanes with real aerodynamic gravity-glide physics & 3D banking
    for (let i = planes.length - 1; i >= 0; i--) {
      const pl = planes[i];
      pl.elapsed += dt;
      if (pl.elapsed < pl.delay) continue;
      const airTime = pl.elapsed - pl.delay;

      // Phase 1: snappy 0.14s spring pullback anticipation right before slingshot launch!
      if (airTime < pl.pullDur) {
        const pf = Math.sin((airTime / pl.pullDur) * Math.PI);
        const startPos = samplePathAt(pl.pts, 0);
        const backDist = 14 * pf;
        pl.drawX = startPos.x - Math.cos(startPos.angle) * backDist;
        pl.drawY = startPos.y - Math.sin(startPos.angle) * backDist;
        pl.drawAngle = startPos.angle - 0.12 * pf;
        pl.drawScale = pl.scale * (0.94 - 0.06 * pf);
        pl.drawAlpha = clamp(airTime / 0.05, 0, 1);
        pl.flutter = Math.sin(T * 26 + pl.ph) * 0.03;
        pl.lastX = pl.drawX;
        pl.lastY = pl.drawY;
        continue;
      }

      // Phase 2: aerodynamic energy-conserving glide (fast launch -> weightless high apex -> exhilarating swoop -> gentle flare or off-screen tailwind departure!)
      const curPos = samplePathAt(pl.pts, pl.progress);
      const climbSin = Math.sin(curPos.angle); // <0 climbing up (slower), >0 diving down (faster!)
      const launchBoost = pl.progress < 0.15 ? 1 + (1 - pl.progress / 0.15) * 0.52 : 1;
      const inFlyOutExit = pl.flyOut && pl.progress > pl.shapeEndT;
      const exitFrac = inFlyOutExit ? clamp((pl.progress - pl.shapeEndT) / Math.max(0.05, 1 - pl.shapeEndT), 0, 1) : 0;
      const landFlare = pl.flyOut
        ? (inFlyOutExit ? 1 + exitFrac * 0.65 : 1)
        : (pl.progress > 0.85 ? 1 - ((pl.progress - 0.85) / 0.15) * 0.42 : 1);
      const gravityFactor = clamp(1 + climbSin * 0.42, 0.62, 1.46);
      const stepRate = (dt / pl.dur) * launchBoost * landFlare * gravityFactor;
      pl.progress = clamp(pl.progress + stepRate, 0, 1);

      if (pl.flyOut && !pl.didExitBurst && pl.progress >= pl.shapeEndT) {
        pl.didExitBurst = true;
        spawnPetalShower();
      }

      const pos = samplePathAt(pl.pts, pl.progress);
      const ox = pos.x + Math.cos(pos.angle + Math.PI / 2) * pl.lateralOffset;
      const oy = pos.y + Math.sin(pos.angle + Math.PI / 2) * pl.lateralOffset;
      if (pl.lastAngle !== null) {
        const dAng = angleDiff(pos.angle, pl.lastAngle) / Math.max(0.008, dt);
        const targetBank = clamp(dAng * 0.34, -1.02, 1.02);
        pl.bank += (targetBank - pl.bank) * Math.min(1, dt * 8.5);
      }
      pl.lastAngle = pos.angle;
      pl.lastX = ox;
      pl.lastY = oy;

      // Natural aerial perspective depth: gently smaller at high zenith, fuller closer to foreground
      const altNorm = clamp((oy - H * 0.06) / Math.max(120, H * 0.48), 0, 1);
      const depthScale = 0.84 + 0.28 * altNorm;
      const edgeScale = pl.progress < 0.06
        ? 0.86 + (pl.progress / 0.06) * 0.18
        : pl.flyOut
          ? (inFlyOutExit ? 1.04 - exitFrac * 0.36 : 1.04)
          : (pl.progress > 0.92 ? 1.04 - ((pl.progress - 0.92) / 0.08) * 0.2 : 1.04);
      pl.drawX = ox;
      pl.drawY = oy;
      pl.drawAngle = pos.angle;
      pl.drawScale = pl.scale * depthScale * edgeScale;
      pl.drawAlpha = pl.flyOut
        ? (pl.progress > 0.98 ? clamp((1 - pl.progress) / 0.02, 0, 1) : 1)
        : (pl.progress > 0.94 ? clamp((1 - pl.progress) / 0.06, 0, 1) : 1);
      pl.flutter = Math.sin(T * 24 + pl.ph) * 0.045;

      // Record live 3D wingtip coordinates for silk vortex streamers
      const proj = projectPlanePoints(pl.drawX, pl.drawY, pl.drawAngle, pl.bank, pl.drawScale, pl.flutter);
      pl.leftRibbon.push({ x: proj.leftTip.x, y: proj.leftTip.y });
      pl.rightRibbon.push({ x: proj.rightTip.x, y: proj.rightTip.y });
      if (pl.leftRibbon.length > 34) pl.leftRibbon.shift();
      if (pl.rightRibbon.length > 34) pl.rightRibbon.shift();

      if (pl.trail) {
        const shapeSpan = Math.max(0.01, pl.shapeEndT - pl.shapeStartT);
        const shapeProg = clamp((pl.progress - pl.shapeStartT) / shapeSpan, 0, 1);
        pl.trail.revealT = Math.max(pl.trail.revealT, shapeProg);
      }
      if (pl.burstAt && !pl.didBurst && pl.progress >= pl.burstAt.t) {
        pl.didBurst = true;
        spawnFireworkBurst(pl.drawX, pl.drawY, pl.burstAt.scale);
      }

      pl.sparkAcc += dt;
      if (pl.sparkAcc >= 0.032) {
        pl.sparkAcc = 0;
        const tip = rnd() < 0.5 ? proj.leftTip : proj.rightTip;
        spawnSpark(
          tip.x + rr(-3, 3),
          tip.y + rr(-3, 3),
          -Math.cos(pos.angle) * rr(14, 38) + rr(-12, 12),
          -Math.sin(pos.angle) * rr(14, 38) + rr(-8, 16),
          rnd() < 0.62
        );
      }
      if (pl.progress >= 1) {
        const landedCb = pl.onLanded;
        planes.splice(i, 1);
        if (landedCb) landedCb();
      }
    }
    for (let i = skyTrails.length - 1; i >= 0; i--) {
      const tr = skyTrails[i];
      if (tr.revealT >= 0.999 || tr.fastFade) {
        tr.holdAge += dt;
        if (tr.holdAge >= tr.holdDur + tr.fadeDur) skyTrails.splice(i, 1);
      }
    }
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.life += dt;
      for (const pt of fw.particles) {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.16, dt);
        pt.vy = pt.vy * Math.pow(0.16, dt) + 26 * dt;
        pt.trail.push({ x: pt.x, y: pt.y });
        if (pt.trail.length > 10) pt.trail.shift();
      }
      if (fw.life >= fw.dur) fireworks.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.25, dt);
      s.vy = s.vy * Math.pow(0.25, dt) + 14 * dt;
      if (s.life >= s.dur) sparks.splice(i, 1);
    }
    for (let i = showerPetals.length - 1; i >= 0; i--) {
      const sp = showerPetals[i];
      sp.life += dt;
      sp.x += (sp.vx + Math.sin(T * 2.2 + sp.ph) * 24) * dt;
      sp.y += sp.vy * dt;
      sp.rot += sp.vrot * dt;
      if (sp.life >= sp.dur || sp.y > H + 30) showerPetals.splice(i, 1);
    }
    for (let i = skyMessages.length - 1; i >= 0; i--) {
      const msg = skyMessages[i];
      msg.life += dt;
      if (msg.life >= msg.delay + msg.holdDur + msg.fadeDur) skyMessages.splice(i, 1);
    }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawBackdrop(px, py);
    if (mode === 'intro') {
      drawSunlitIntroField();
      drawSkyTrailsAndPlanes();
    } else {
      drawDataObservatory(ocx, ocy);
    }
    drawRipples();
  }

  function loop(ts) {
    if (destroyed) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    if (!paused && !document.hidden) stepFrame(dt);
    rafId = window.requestAnimationFrame(loop);
  }

  resize();
  stepFrame(0.016);
  rafId = window.requestAnimationFrame(loop);

  const onResize = () => {
    resize();
    stepFrame(0.016);
  };
  // The data pane can collapse without a window resize.
  const observer = mode === 'data' && typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
  if (observer) observer.observe(canvas);
  else window.addEventListener('resize', onResize);

  return {
    updateOptions(next = {}) {
      const changedTheme = next.theme && next.theme !== C.theme;
      const changedMode = next.mode && next.mode !== mode;
      C = { ...C, ...next };
      if (next.mode) mode = next.mode === 'data' ? 'data' : 'intro';
      if (Array.isArray(next.dimWeights) && next.dimWeights.length === 5) dimWeights = next.dimWeights;
      if (Array.isArray(next.dimValues) && next.dimValues.length === 5) dimValues = next.dimValues;
      if (next.choicePetals !== undefined) {
        choicePetals = Array.isArray(next.choicePetals) ? next.choicePetals : null;
      }
      if (changedTheme) theme = ASTROLABE_THEMES[C.theme] || ASTROLABE_THEMES.celadon;
      if (changedTheme || changedMode) {
        if (changedMode) resize();
        stepFrame(0.016);
      }
    },
    pulse(strength = 1.35) {
      rotSurge = 0.42 * strength;
      spawnRipple(strength);
      if (paused) stepFrame(0.016);
    },
    clickBurst(clientX, clientY, strength = 1.0) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
      spawnRipple(strength, x, y);
      if (paused) stepFrame(0.016);
    },
    launchPlane({ clientX = null, clientY = null, shapeId = 'cloud', combo = 1, message = '', sub = '', flyOut = false, onLanded = null } = {}) {
      if (mode !== 'intro') return;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX !== null && rect.width ? clamp(clientX - rect.left, 40, W - 40) : cx;
      const sy = clientY !== null && rect.height ? clamp(clientY - rect.top, 60, H - 80) : H * 0.30;

      // Optional floating sky message folded from 「校园来信」
      const cleanMsg = String(message || '').trim().slice(0, 42);
      if (cleanMsg) {
        skyMessages.length = 0;
        skyMessages.push({
          text: cleanMsg,
          sub: String(sub || '').trim(),
          x: cx,
          y: clamp(H * 0.105, 62, 98),
          life: 0,
          delay: paused ? 0 : 0.72,
          holdDur: 5.8,
          fadeDur: 1.6,
        });
      }

      // Gracefully clear any previous sky drawing within 0.42s so shapes NEVER tangle into scribbles!
      for (const old of skyTrails) {
        old.fastFade = true;
        old.holdDur = 0;
        old.holdAge = 0;
        old.fadeDur = 0.42;
      }

      // Takeoff sunlit ripple + burst sparkles
      spawnRipple(combo >= 5 ? 1.85 : 1.45, sx, sy);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU + rr(-0.2, 0.2);
        spawnSpark(sx, sy, Math.cos(a) * rr(36, 86), Math.sin(a) * rr(36, 86), k % 2 === 0);
      }

      // Combo 7+ Special Grand Finale: 5-plane wide radial parade + 5 grand sunlit fireworks + dense petal shower!
      if (shapeId === 'fireworks') {
        const targets = [
          { x: clamp(cx - W * 0.34, 96, W - 96), y: clamp(H * 0.21, 74, H * 0.28), delay: 0, scale: 1.48, burst: true, sc: 1.04 },
          { x: clamp(cx - W * 0.16, 96, W - 96), y: clamp(H * 0.13, 60, H * 0.20), delay: 0.10, scale: 1.38, burst: true, sc: 0.88 },
          { x: cx, y: clamp(H * 0.11, 56, H * 0.18), delay: 0.18, scale: 1.68, burst: true, sc: 1.0 },
          { x: clamp(cx + W * 0.16, 96, W - 96), y: clamp(H * 0.13, 60, H * 0.20), delay: 0.14, scale: 1.38, burst: true, sc: 0.88 },
          { x: clamp(cx + W * 0.34, 96, W - 96), y: clamp(H * 0.21, 74, H * 0.28), delay: 0.24, scale: 1.48, burst: true, sc: 1.02 },
        ];
        if (paused) {
          for (const tg of targets) if (tg.burst) spawnFireworkBurst(tg.x, tg.y, tg.scale);
          stepFrame(0.016);
          onLanded?.();
          return;
        }
        spawnPetalShower();
        spawnPetalShower();
        targets.forEach((tg, idx) => {
          const arcRaw = [];
          for (let i = 0; i <= 50; i++) {
            const t = i / 50;
            arcRaw.push(evalCubic(
              { x: sx, y: sy },
              { x: sx + (tg.x - sx) * 0.35, y: sy - H * 0.16 },
              { x: tg.x - (tg.x - sx) * 0.18, y: tg.y - 24 },
              { x: tg.x, y: tg.y },
              t
            ));
          }
          // Graceful return arc back toward crest after blooming firework
          for (let i = 1; i <= 40; i++) {
            const t = i / 40;
            arcRaw.push(evalCubic(
              { x: tg.x, y: tg.y },
              { x: tg.x + (tg.x >= cx ? 60 : -60), y: tg.y + 42 },
              { x: sx + (tg.x >= cx ? 32 : -32), y: sy + 18 },
              { x: sx, y: sy },
              t
            ));
          }
          const fPts = resamplePath(arcRaw, 120);
          planes.push({
            pts: fPts,
            trail: null,
            shapeStartT: 0,
            shapeEndT: 1,
            elapsed: 0,
            delay: tg.delay,
            pullDur: idx === 0 ? 0.12 : 0.06,
            progress: 0,
            dur: 2.35 + idx * 0.1,
            scale: tg.sc,
            lateralOffset: 0,
            bank: 0,
            flutter: 0,
            ph: rnd() * TAU,
            lastAngle: null,
            lastX: sx,
            lastY: sy,
            drawX: null,
            drawY: null,
            drawAngle: -0.6,
            drawScale: tg.sc,
            drawAlpha: 0,
            leftRibbon: [],
            rightRibbon: [],
            sparkAcc: 0,
            burstAt: tg.burst ? { t: 0.54, scale: tg.scale } : null,
            didBurst: false,
            onLanded: idx === 0 ? onLanded : null,
          });
        });
        if (planes.length > 12) planes.splice(0, planes.length - 12);
        return;
      }

      const built = buildShapeDrawing(shapeId, sx, sy, flyOut);

      // Calm / paused mode: paint crisp static concrete drawing without fast motion
      if (paused) {
        skyTrails.push({
          shapeId: built.shapeId,
          pts: built.shapePts,
          ornaments: built.ornaments,
          extras: built.extras,
          revealT: 1,
          holdAge: 0.45,
          holdDur: 5.5,
          fadeDur: 1.6,
          fastFade: false,
        });
        stepFrame(0.016);
        onLanded?.();
        return;
      }

      const trail = {
        shapeId: built.shapeId,
        pts: built.shapePts,
        ornaments: built.ornaments,
        extras: built.extras,
        revealT: 0,
        holdAge: 0,
        holdDur: 5.4,
        fadeDur: 1.6,
        fastFade: false,
      };
      skyTrails.push(trail);
      if (skyTrails.length > 4) skyTrails.shift();

      const dur = shapeId === 'butterfly' || shapeId === 'gradcap' ? 3.25 : 2.85;
      const makePlane = (delay, lateralOffset, scale, trailRef, landedCb) => ({
        pts: built.flightPts,
        trail: trailRef,
        shapeStartT: built.shapeStartT,
        shapeEndT: built.shapeEndT,
        elapsed: 0,
        delay,
        pullDur: delay === 0 ? 0.13 : 0.07,
        progress: 0,
        dur: dur + (delay > 0 ? 0.1 : 0),
        scale,
        lateralOffset,
        bank: 0,
        flutter: 0,
        ph: rnd() * TAU,
        lastAngle: null,
        lastX: sx,
        lastY: sy,
        drawX: null,
        drawY: null,
        drawAngle: -0.45,
        drawScale: scale,
        drawAlpha: 0,
        leftRibbon: [],
        rightRibbon: [],
        sparkAcc: 0,
        burstAt: null,
        didBurst: false,
        flyOut: Boolean(flyOut),
        didExitBurst: false,
        onLanded: landedCb,
      });
      planes.push(makePlane(0, 0, 1.0, trail, onLanded));

      // Combo 3+ ('sun' / 'gradcap') gets celebratory luminous wingmen + gentle petal burst!
      if (shapeId === 'sun' || shapeId === 'gradcap') {
        spawnPetalShower();
        planes.push(makePlane(0.14, -22, 0.72, null, null));
        planes.push(makePlane(0.24, 22, 0.68, null, null));
      }
      if (planes.length > 12) planes.splice(0, planes.length - 12);
    },
    setPointer(nx, ny) {
      pointerX = clamp(nx, -1, 1);
      pointerY = clamp(ny, -1, 1);
    },
    setPointerClient(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
        pointerActive = false;
        return;
      }
      pointerX = clamp((x / rect.width - 0.5) * 2, -1, 1);
      pointerY = clamp((y / rect.height - 0.5) * 2, -1, 1);
      cursorX = x;
      cursorY = y;
      if (!pointerActive) {
        smoothCX = x;
        smoothCY = y;
      }
      pointerActive = true;
    },
    clearPointer() {
      pointerActive = false;
    },
    setPaused(flag) {
      paused = Boolean(flag);
      if (!paused) lastTs = performance.now();
    },
    destroy() {
      destroyed = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
    },
  };
}
