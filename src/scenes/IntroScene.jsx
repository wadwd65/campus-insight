/**
 * The opening film comes first; the interactive landing page follows.
 * Features the original Mist-Celadon Campus Astrolabe & Parallel Trails canvas stage,
 * while preserving all original depth layers, calm-mode degradation, crest interaction,
 * and keyboard shortcuts.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '../store/useGameStore.js';
import { QUESTIONS } from '../lib/surveySchema.js';
import { LIGHT, preferCalm } from '../lib/terminalTheme.js';
import { SCENE_LAYERS, buildFloaters, buildLightRain, pickSceneBudget } from '../lib/introLayers.js';
import { startPush } from '../lib/introPush.js';
import { bindScenePointer } from '../lib/scenePointer.js';
import SceneOrnaments from '../components/SceneOrnaments.jsx';
import CampusNote from '../components/CampusNote.jsx';
import AstrolabeStage from '../components/AstrolabeStage.jsx';
import { useExperience } from '../components/ExperienceSettings.jsx';
import { COURIERS, POST_SEALS, readSkyStamps, recordSkyStamp } from '../lib/campusPost.js';

export const OPENING_DURATION_MS = 6800;
const EXIT_MS = 520;
const at = (ms) => ({ animationDelay: `${ms}ms` });
const REGULAR_SHAPES = [
  { id: 'cloud', label: '☁ 晴日云朵' },
  { id: 'star', label: '★ 五角启明星' },
  { id: 'heart', label: '♡ 饱满爱心' },
  { id: 'butterfly', label: '🦋 振翅蝴蝶' },
  { id: 'moon', label: '🌙 新月伴星' },
];
const COMBO_SHAPES = {
  sun: { id: 'sun', label: '☀ 晴日太阳' },
  gradcap: { id: 'gradcap', label: '🎓 大学学士帽' },
  fireworks: { id: 'fireworks', label: '🎆 晴空礼花大巡游' },
};
const COMBO_WINDOW_MS = 1800;

export default function IntroScene({ baseline, onEnter }) {
  const enter = useGameStore((s) => s.enter);
  const experience = useExperience();
  const calm = useMemo(() => preferCalm(), []);
  const pausedMotion = calm || (experience ? !experience.moving : false);
  const budget = useMemo(() => (calm ? { floaters: 0, rain: 0 } : pickSceneBudget()), [calm]);
  const floaters = useMemo(() => buildFloaters(budget.floaters), [budget]);
  const rain = useMemo(() => buildLightRain(budget.rain), [budget]);
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const crestRef = useRef(null);
  const exitTimer = useRef(null);
  const finished = useRef(false);
  const flightSeq = useRef(0);
  const regularSeq = useRef(0);
  const comboRef = useRef({ count: 0, lastAt: 0 });
  const [leaving, setLeaving] = useState(false);
  const [filmDone, setFilmDone] = useState(false);
  const [illuminated, setIlluminated] = useState(false);
  const [pulseSignal, setPulseSignal] = useState(0);
  const [flightRequest, setFlightRequest] = useState(null);
  const [airborneCount, setAirborneCount] = useState(0);
  const [landTick, setLandTick] = useState(0);
  const [activeShape, setActiveShape] = useState({ id: '', label: '', combo: 0, step: 0 });
  const [skyStamps, setSkyStamps] = useState([]);
  const [stampPulse, setStampPulse] = useState(0);
  const [sheenTick, setSheenTick] = useState(0);
  const [astroTheme, setAstroTheme] = useState('celadon');
  const complete = useRef(onEnter ?? enter);
  complete.current = onEnter ?? enter;

  useEffect(() => {
    setSkyStamps(readSkyStamps());
  }, []);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    setPulseSignal((n) => n + 1);
    if (calm) { complete.current(); return; }
    setLeaving(true);
    exitTimer.current = window.setTimeout(() => complete.current(), EXIT_MS);
  }, [calm]);

  const handlePlaneLanded = useCallback(() => {
    setAirborneCount((c) => {
      const next = Math.max(0, c - 1);
      if (next === 0) setLandTick((k) => k + 1);
      return next;
    });
  }, []);

  const toggleCrest = useCallback(() => {
    setIlluminated((value) => !value);
    const seq = flightSeq.current + 1;
    flightSeq.current = seq;

    const now = Date.now();
    const prev = comboRef.current;
    const nextCombo = now - prev.lastAt <= COMBO_WINDOW_MS ? prev.count + 1 : 1;
    comboRef.current = { count: nextCombo, lastAt: now };

    let chosen;
    let stepNum = 0;
    if (nextCombo >= 7) {
      chosen = COMBO_SHAPES.fireworks;
    } else if (nextCombo >= 5) {
      chosen = COMBO_SHAPES.gradcap;
    } else if (nextCombo >= 3) {
      chosen = COMBO_SHAPES.sun;
    } else {
      const idx = regularSeq.current % REGULAR_SHAPES.length;
      regularSeq.current += 1;
      stepNum = idx + 1;
      chosen = REGULAR_SHAPES[idx];
    }

    const rect = crestRef.current?.getBoundingClientRect();
    const clientX = rect ? rect.left + rect.width * 0.5 : null;
    const clientY = rect ? rect.top + rect.height * 0.5 : null;

    const prevLen = skyStamps.length;
    const nextStamps = recordSkyStamp(chosen.id);
    setSkyStamps(nextStamps);
    if (nextStamps.length > prevLen) setStampPulse((n) => n + 1);

    if (!pausedMotion) setAirborneCount((c) => c + 1);
    setActiveShape({ id: chosen.id, label: chosen.label, combo: nextCombo, step: stepNum });
    setSheenTick((n) => n + 1);
    setFlightRequest({
      id: seq,
      clientX,
      clientY,
      shapeId: chosen.id,
      combo: nextCombo,
    });
  }, [pausedMotion, skyStamps.length]);

  const handleLaunchNote = useCallback(({ text, shapeId, courierId, clientX, clientY, flyOut = false }) => {
    const seq = flightSeq.current + 1;
    flightSeq.current = seq;
    const prevLen = skyStamps.length;
    const nextStamps = recordSkyStamp(shapeId);
    setSkyStamps(nextStamps);
    if (nextStamps.length > prevLen) setStampPulse((n) => n + 1);

    const postSeal = POST_SEALS.find((s) => s.id === shapeId);
    const matched = postSeal
      ? { id: postSeal.id, label: `${postSeal.icon} ${postSeal.name}` }
      : REGULAR_SHAPES.find((s) => s.id === shapeId) || COMBO_SHAPES[shapeId] || REGULAR_SHAPES[0];
    const courier = COURIERS[courierId] || COURIERS.celadon;
    const isHidden = Boolean(COMBO_SHAPES[shapeId]);
    const simCombo = shapeId === 'fireworks' ? 7 : shapeId === 'gradcap' ? 5 : shapeId === 'sun' ? 3 : 1;

    setActiveShape({ id: matched.id, label: matched.label, combo: isHidden ? simCombo : 1, step: 1, flyOut: Boolean(flyOut) });
    setSheenTick((n) => n + 1);
    setFlightRequest({
      id: seq,
      clientX,
      clientY,
      shapeId: matched.id,
      combo: simCombo,
      message: text || '',
      sub: text ? `晴空来信 · 由 ${courier.name} 折纸寄向天际` : '',
      flyOut: Boolean(flyOut),
    });
  }, [skyStamps.length]);

  useEffect(() => {
    if (calm) return;
    return startPush(stageRef.current, OPENING_DURATION_MS, { onDone: () => setFilmDone(true) });
  }, [calm]);
  useEffect(() => () => window.clearTimeout(exitTimer.current), []);
  useEffect(() => bindScenePointer(sceneRef.current), []);

  useEffect(() => {
    function onKey(event) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      if (event.key === 'Enter' && event.target instanceof HTMLElement && event.target.closest('button, a, input, select, textarea')) return;
      event.preventDefault();
      finish();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish]);

  const isDarkTheme = astroTheme === 'twilight';

  return (
    <div
      ref={sceneRef}
      className={`cinematic-intro astro-intro${isDarkTheme ? ' astro-intro--dark' : ''}${leaving ? ' is-leaving' : ''}${calm ? ' is-calm' : ''}${illuminated ? ' is-illuminated' : ''}`}
      style={{ background: LIGHT.mist, color: LIGHT.ink, '--opening-duration': `${OPENING_DURATION_MS}ms` }}
    >
      {/* Original 3-layer depth stage preserved for parallax contract */}
      <div className="intro-stage" ref={stageRef} style={{ '--push': 0 }} aria-hidden="true">
        {SCENE_LAYERS.map((layer) => (
          <div
            key={layer.id}
            className={`intro-layer intro-layer-enter${layer.id === 'front' ? ' intro-layer-front' : ''}`}
            style={{
              backgroundImage: `url(${import.meta.env.BASE_URL}art/${layer.asset})`,
              animationDelay: `${layer.depth * 160}ms`,
              transform: `scale(calc(1 + ${layer.zoom - 1} * var(--push))) translateX(calc(${layer.drift * (layer.depth % 2 === 0 ? 1 : -1)}px * var(--push)))`,
            }}
          />
        ))}
        <div className="absolute inset-0">
          {rain.map((r) => (
            <span
              key={r.key}
              className="intro-rain"
              style={{ left: r.left, width: r.thickness, height: r.length, opacity: r.opacity, animationDuration: r.duration, animationDelay: r.delay, rotate: `${r.tilt}deg` }}
            />
          ))}
        </div>
        <div className="absolute inset-0">
          {floaters.map((f) => (
            <span
              key={f.key}
              className={`intro-floater${f.toRight ? '' : ' intro-floater-rev'}`}
              style={{ left: f.left, top: f.top, width: f.size, height: f.size, opacity: f.opacity, animationDuration: f.duration, animationDelay: f.delay, '--bob': `${f.bob}px`, '--spin': f.spin }}
            >
              <span aria-hidden="true">
                <svg viewBox="0 0 20 20"><path d="M2 17C-1 4 8 0 18 2c1 10-3 19-16 15Z" fill="currentColor" /></svg>
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Sunlit Drifting Petals & Interactive Breeze Field Canvas */}
      <AstrolabeStage
        className="astro-intro-stage"
        paused={pausedMotion}
        initialTheme="celadon"
        energy={illuminated || airborneCount > 0 ? 1.4 : 1.0}
        pulseSignal={pulseSignal}
        flightRequest={flightRequest}
        onPlaneLanded={handlePlaneLanded}
        showTuning={false}
        onThemeChange={setAstroTheme}
      />

      <div className="intro-scrim" aria-hidden="true" />
      <div className="intro-title-scrim" aria-hidden="true" />
      <SceneOrnaments />
      <CampusNote stamps={skyStamps} stampPulse={stampPulse} onLaunchNote={handleLaunchNote} />

      <header className="cinematic-header">
        <span>CAMPUS INSIGHT <small>校园行迹 · 序章</small></span>
        <button type="button" onClick={finish} disabled={leaving}>跳过动画 <span aria-hidden="true">↗</span></button>
      </header>

      <main className="cinematic-center">
        <div className="intro-line cinematic-crest" style={at(120)}>
          <Crest
            buttonRef={crestRef}
            illuminated={illuminated}
            airborne={airborneCount > 0}
            landTick={landTick}
            activeShape={activeShape}
            onToggle={toggleCrest}
          />
        </div>
        <p className="intro-line cinematic-eyebrow" style={at(240)}>校园生活档案 · 个人记录与圈子收卷</p>
        <h1
          className="intro-line intro-serif intro-glow"
          data-sheen={sheenTick > 0 ? (sheenTick % 2) : undefined}
          style={at(380)}
        >
          你的大学<span>平行宇宙</span>
        </h1>
        <p className="intro-line cinematic-subtitle" style={at(540)}>每一种日常，都通向一个不同的你。</p>
        <p className="intro-line cinematic-meta" style={at(700)}>{QUESTIONS.length} 道日常选择题 <span>一份属于你的校园档案</span></p>
      </main>

      <footer className="cinematic-footer">
        <div className="cinematic-caption">
          <span>{calm ? '已按系统设置减少动态效果' : filmDone ? '序章已就绪 · 点击进入首页' : '序章 · 正在走进你的校园'}</span>
          <small>{baseline ? `${baseline.size} 条模拟基准记录已就绪` : '基准为模拟数据 · 非真实调查'}</small>
        </div>
        <button type="button" className="cinematic-enter" onClick={finish} disabled={leaving}>
          进入首页 <span aria-hidden="true">→</span><small>或按 Enter</small>
        </button>
        {!calm && <div className="cinematic-progress" aria-hidden="true"><span /></div>}
      </footer>
    </div>
  );
}

function Crest({ buttonRef, illuminated, airborne, landTick, activeShape, onToggle }) {
  const { id: shapeId, label, combo, step, flyOut } = activeShape || {};
  const isCombo = combo >= 3;
  const tip = airborne
    ? (isCombo
      ? `连点 ×${combo} 解锁隐藏图形 · ${label}！`
      : `第 ${step || 1} 笔 · 正在绘制 ${label}（快连点解锁隐藏图形）`)
    : label
      ? (flyOut
        ? `${label} 已折纸飞向远方晴空 ↗`
        : isCombo ? `刚才触发了 ${label} · 随时再点继续画` : `已绘出 ${label} · 再点画下一幅，连点有惊喜`)
      : '轻点纸飞机 · 在晴空画图（连点解锁隐藏大图形）';

  function handleAimMove(e) {
    const el = buttonRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((e.clientX - (r.left + r.width * 0.5)) / (r.width * 0.6))));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - (r.top + r.height * 0.5)) / (r.height * 0.6))));
    el.style.setProperty('--aim-x', `${(nx * 5).toFixed(1)}px`);
    el.style.setProperty('--aim-y', `${(ny * 5 - 3).toFixed(1)}px`);
    el.style.setProperty('--aim-rot', `${(nx * 9 - ny * 5).toFixed(1)}deg`);
  }

  function handleAimLeave() {
    const el = buttonRef.current;
    if (!el) return;
    el.style.setProperty('--aim-x', '0px');
    el.style.setProperty('--aim-y', '0px');
    el.style.setProperty('--aim-rot', '0deg');
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`crest-trigger crest-trigger--sunny${airborne ? ' is-airborne' : ''}`}
      data-airborne={airborne ? 'true' : 'false'}
      data-shape={shapeId || ''}
      data-combo={combo || 0}
      data-landed={landTick > 0 && !airborne ? (landTick % 2) : undefined}
      aria-label="点亮入场纹章"
      aria-pressed={illuminated}
      onPointerMove={handleAimMove}
      onPointerLeave={handleAimLeave}
      onClick={onToggle}
    >
      <span className="crest-halo" aria-hidden="true" />
      <svg width="96" height="96" viewBox="0 0 120 120" role="img" aria-label="终端纹章">
        <defs>
          <linearGradient id="crest-plane-fill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#63bfb5" stopOpacity=".24" />
            <stop offset="100%" stopColor="#e5a23e" stopOpacity=".26" />
          </linearGradient>
        </defs>
        {/* Airy sunlit orbit arc */}
        <circle className="term-orbit" cx="60" cy="60" r="46" fill="url(#crest-plane-fill)" stroke="currentColor" strokeWidth=".9" strokeDasharray="3 8" opacity=".55" />
        {/* Delicate dotted flight trail */}
        <path className="crest-trail-hint" d="M24 84 Q42 78 54 66" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeDasharray="2 6" opacity=".68" />
        {/* Clean sunlit origami paper-airplane with live idle breeze float + cursor aim */}
        <g className="crest-plane-float">
          <g className="crest-plane-body">
            <path
              d="M92 31 L30 57 L55 66 L92 31 Z M55 66 L64 88 L74 71"
              fill="rgba(255,254,249,.88)"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path d="M55 66 L92 31 L70 72 Z" fill="currentColor" opacity=".20" />
          </g>
        </g>
        {/* Sparkling 4-point morning star */}
        <path
          className="crest-core"
          d="M36 32 Q37.5 38 44 39.5 Q37.5 41 36 47 Q34.5 41 28 39.5 Q34.5 38 36 32 Z"
          fill="currentColor"
          opacity=".92"
        />
      </svg>
      <span className="crest-tooltip" aria-hidden="true">{tip}</span>
    </button>
  );
}

export const INTRO_FORBIDDEN_ASSETS = ['student-academic.webp', 'student-sporty.webp'];
export const INTRO_REQUIRED_ASSETS = SCENE_LAYERS.map((layer) => layer.asset);
export const INTRO_PALETTE_KEYS = Object.keys(LIGHT);
