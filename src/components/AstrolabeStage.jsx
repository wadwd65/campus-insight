/**
 * AstrolabeStage — Reusable interactive Mist-Celadon Campus Astrolabe stage (v3 Living Edition).
 * Listens cleanly on window pointermove/pointerdown (bounded to stage rect) so multi-zone cursor
 * reactivity works seamlessly even over centered titles, time rings, and telemetry overlays.
 */
import { useEffect, useRef, useState } from 'react';
import {
  ASTROLABE_THEMES,
  DEFAULT_ASTROLABE_CONFIG,
  mountAstrolabeEngine,
} from '../lib/campusAstrolabeEngine.js';

export default function AstrolabeStage({
  className = '',
  mode = 'intro',
  paused = false,
  initialTheme = 'celadon',
  energy = 1.0,
  dimWeights,
  dimValues,
  choicePetals,
  pulseSignal = 0,
  flightRequest = null,
  onPlaneLanded,
  showTuning = true,
  seed = 20261206,
  onThemeChange,
  onInspect,
}) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [cfg, setCfg] = useState(() => ({
    ...DEFAULT_ASTROLABE_CONFIG,
    theme: initialTheme,
    energy,
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const engine = mountAstrolabeEngine(canvas, {
      ...cfg,
      mode,
      paused,
      seed,
      dimWeights,
      dimValues,
      choicePetals,
      onInspect,
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Mount once per stage lifecycle; runtime updates flow through updateOptions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  useEffect(() => {
    engineRef.current?.updateOptions({ ...cfg, mode, energy, dimWeights, dimValues, choicePetals });
  }, [cfg, mode, energy, dimWeights, dimValues, choicePetals]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  const landedRef = useRef(onPlaneLanded);
  landedRef.current = onPlaneLanded;

  useEffect(() => {
    if (pulseSignal > 0) engineRef.current?.pulse(1.55);
  }, [pulseSignal]);

  useEffect(() => {
    if (!flightRequest?.id) return;
    engineRef.current?.launchPlane({
      clientX: flightRequest.clientX,
      clientY: flightRequest.clientY,
      shapeId: flightRequest.shapeId,
      combo: flightRequest.combo || 1,
      message: flightRequest.message || '',
      sub: flightRequest.sub || '',
      flyOut: Boolean(flightRequest.flyOut),
      onLanded: () => landedRef.current?.(flightRequest.id),
    });
  }, [flightRequest]);

  useEffect(() => {
    onThemeChange?.(cfg.theme);
  }, [cfg.theme, onThemeChange]);

  // Global bounded pointer listeners so hovering over foreground intro text/overlays still triggers
  // magnetic time-node locks, center-crest charge, comet trails, trail strums, and click bursts.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onMove = (e) => {
      engineRef.current?.setPointerClient(e.clientX, e.clientY);
    };
    const onLeave = () => {
      engineRef.current?.clearPointer();
    };
    const onDown = (e) => {
      if (e.button !== 0) return;
      if (e.target instanceof HTMLElement && e.target.closest('button, a, input, select, textarea, .astro-tune-wrap')) return;
      if (mode === 'data') engineRef.current?.setPointerClient(e.clientX, e.clientY);
      engineRef.current?.clickBurst(e.clientX, e.clientY, 1.15);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [mode]);

  useEffect(() => {
    if (!showTuning) return undefined;
    function onKey(e) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      if (e.key === 'c' || e.key === 'C') setPanelOpen((v) => !v);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showTuning]);

  const activeTheme = ASTROLABE_THEMES[cfg.theme] || ASTROLABE_THEMES.celadon;

  return (
    <div
      ref={stageRef}
      className={`astro-stage ${activeTheme.isDark ? 'astro-stage--dark' : 'astro-stage--light'} ${className}`}
      onDoubleClick={() => engineRef.current?.pulse(1.55)}
      data-astro-theme={cfg.theme}
    >
      <canvas ref={canvasRef} className="astro-canvas" aria-hidden="true" />

      {showTuning && (
        <div className={`astro-tune-wrap${panelOpen ? ' is-open' : ''}`}>
          <button
            type="button"
            className="astro-tune-toggle"
            aria-expanded={panelOpen}
            onClick={() => setPanelOpen((v) => !v)}
            title="切换观测台背景风格（快捷键 C）"
          >
            <i aria-hidden="true" /> 背景 · {activeTheme.label}
          </button>
          {panelOpen && (
            <div className="astro-tune-panel" role="region" aria-label="校园星盘光色调节">
              <div className="astro-tune-head">
                <strong>星盘光色与节拍</strong>
                <button type="button" onClick={() => engineRef.current?.pulse(1.65)}>扩散涟漪 ✦</button>
              </div>
              <div className="astro-tune-presets" role="group" aria-label="光色预设">
                {Object.values(ASTROLABE_THEMES).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={cfg.theme === t.id}
                    onClick={() => setCfg((prev) => ({ ...prev, theme: t.id }))}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <label className="astro-slider">
                <span>呼吸节拍 <b>{cfg.tempo.toFixed(2)}x</b></span>
                <input
                  type="range"
                  min="0.4"
                  max="2.2"
                  step="0.05"
                  value={cfg.tempo}
                  onChange={(e) => setCfg((prev) => ({ ...prev, tempo: Number(e.target.value) }))}
                />
              </label>
              <label className="astro-slider">
                <span>航迹密度 <b>{Math.round(cfg.trailDensity * 100)}%</b></span>
                <input
                  type="range"
                  min="0.4"
                  max="1.4"
                  step="0.05"
                  value={cfg.trailDensity}
                  onChange={(e) => setCfg((prev) => ({ ...prev, trailDensity: Number(e.target.value) }))}
                />
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
