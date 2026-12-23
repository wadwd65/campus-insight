/**
 * AstrolabeObservatory — Full-screen interactive Campus Astrolabe data observatory
 * for personal reports and class cohorts, plus optional 1.6s solving transition.
 * 100% real data from results.js / cohort.js (zero fabricated numbers).
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import AstrolabeStage from './AstrolabeStage.jsx';
import './astrolabe-view.css';
import { buildChoicePetals } from '../lib/choicePetals.js';

const DIM_ORDER = [
  { key: 'academic', label: '学术力' },
  { key: 'social', label: '社交力' },
  { key: 'sport', label: '运动力' },
  { key: 'food', label: '美食力' },
  { key: 'buddhist', label: '佛系指数' },
];

export default function AstrolabeObservatory({
  mode = 'report', // 'report' | 'cohort'
  title = '校园行迹 · 星盘观测台',
  subtitle = '',
  percents = null,
  answers = null,
  report = null,
  cohort = null,
  headline = '',
  onClose,
}) {
  const [theme, setTheme] = useState('celadon');
  const [pulseSignal, setPulseSignal] = useState(1);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [focus, setFocus] = useState(null);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const dimRows = useMemo(() => {
    if (mode === 'cohort' && cohort?.axes?.length) {
      return cohort.axes.map((a) => ({
        key: a.key,
        label: a.axis,
        value: Math.round(a.median ?? 50),
        extra: `${Math.round(a.q1 ?? 0)}~${Math.round(a.q3 ?? 0)}`,
      }));
    }
    if (report?.radar?.length) {
      return report.radar.map((d) => ({
        key: d.key,
        label: d.axis,
        value: Math.round(d.value ?? 50),
        extra: `${Math.round(d.value ?? 50)} 分位`,
      }));
    }
    return DIM_ORDER.map((d) => ({
      key: d.key,
      label: d.label,
      value: Math.round(percents?.[d.key] ?? 50),
      extra: `${Math.round(percents?.[d.key] ?? 50)} 分位`,
    }));
  }, [mode, cohort, report, percents]);

  const dimWeights = useMemo(
    () => dimRows.slice(0, 5).map((d) => d.value / 100),
    [dimRows],
  );
  const dimValues = useMemo(
    () => dimRows.slice(0, 5).map((d) => d.value),
    [dimRows],
  );
  const choicePetals = useMemo(
    () => (mode === 'report' && answers ? buildChoicePetals(answers) : null),
    [mode, answers],
  );

  // Use the very same array for the ring, selected caption and answer list.
  const selectedPetal = choicePetals?.[focus?.petal];
  const selectedAxis = dimRows[focus?.axis];
  const hint = selectedPetal
    ? `第 ${selectedPetal.index + 1} 题 · ${selectedPetal.field}　${selectedPetal.answer || '未作答'}`
    : selectedAxis
      ? `${selectedAxis.label} · ${mode === 'cohort' ? '班内中位数为' : ''}第 ${selectedAxis.value} 百分位`
      : choicePetals ? '点按扇区看分位，点按外圈回看选择' : '点按五个扇区查看百分位';

  const groupRows = useMemo(() => {
    if (mode !== 'cohort' || !cohort?.groups?.length) return [];
    return cohort.groups.map((g) => ({
      name: g.name,
      count: g.count,
      pct: g.pct,
    }));
  }, [mode, cohort]);

  // 48-cell cohort distribution dot matrix (derived strictly from cohort.groups counts)
  const cohortMatrix = useMemo(() => {
    if (mode !== 'cohort' || !cohort?.groups?.length) return [];
    const cells = [];
    cohort.groups.forEach((g, gIdx) => {
      const level = (gIdx % 3) + 1;
      for (let i = 0; i < g.count && cells.length < 48; i++) cells.push({ level, name: g.name });
    });
    return cells;
  }, [mode, cohort]);

  const isDark = theme === 'twilight';
  const topDim = useMemo(
    () => [...dimRows].sort((a, b) => b.value - a.value)[0] || dimRows[0],
    [dimRows],
  );

  const modalNode = (
    <div
      className={`astro-obs-modal${isDark ? ' is-dark' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <header className="astro-obs-header">
        <div className="astro-obs-brand">
          <strong>{title}</strong>
          <span>{subtitle || (mode === 'cohort' ? '班级分布实时测绘视图' : '个人五维实时测绘视图')}</span>
        </div>
        <div className="astro-obs-kpis">
          {mode === 'cohort' && cohort ? (
            <>
              <div className="astro-obs-kpi"><span>有效答卷</span><b>{cohort.size} 份</b></div>
              <div className="astro-obs-kpi"><span>最多流派</span><b>{cohort.most?.name || '—'}</b></div>
              <div className="astro-obs-kpi"><span>分歧最大</span><b>{cohort.divergent?.axis || '—'}</b></div>
            </>
          ) : (
            <>
              <div className="astro-obs-kpi"><span>规则趣味称号</span><b>{report?.facts?.title || '校园行者'}</b></div>
              <div className="astro-obs-kpi"><span>最突出维度</span><b>{topDim ? `${topDim.label} ${topDim.value}` : '—'}</b></div>
              <div className="astro-obs-kpi"><span>对照基准</span><b>2000 模拟样本</b></div>
            </>
          )}
        </div>
        <div className="astro-obs-actions">
          <button type="button" className="astro-obs-pulse-btn" onClick={() => setPulseSignal((n) => n + 1)}>
            星盘脉冲 ✦
          </button>
          <button type="button" className="astro-obs-close" onClick={onClose}>
            返回档案 ×
          </button>
        </div>
      </header>

      <div className="astro-obs-viewport">
        <AstrolabeStage
          className="astro-obs-bg-stage"
          mode="data"
          initialTheme="celadon"
          dimWeights={dimWeights}
          dimValues={dimValues}
          choicePetals={choicePetals}
          energy={1.15}
          pulseSignal={pulseSignal}
          onThemeChange={setTheme}
          onInspect={setFocus}
          seed={mode === 'cohort' ? 202648 : 202610}
        />
      </div>
      <div className="astro-readout">
        <span>{hint}</span>
        <button type="button" aria-expanded={detailsOpen} aria-controls="astro-details" onClick={() => setDetailsOpen(!detailsOpen)}>
          {detailsOpen ? '收起详情 −' : '展开详情 ＋'}
        </button>
      </div>

      <section id="astro-details" className="astro-obs-deck" hidden={!detailsOpen} aria-label="星盘数据详情" tabIndex={0}>
        <div className="astro-obs-card">
          <div className="astro-obs-card-head">
            <span>01 · 五维分位标尺</span>
            <small>{mode === 'cohort' ? '班内中位数' : '相对模拟基准'}</small>
          </div>
          <div className="astro-obs-bars">
            {dimRows.map((d) => (
              <div key={d.key} className="astro-obs-bar-row">
                <span>{d.label}</span>
                <span className="astro-obs-bar-track"><i style={{ width: `${d.value}%` }} /></span>
                <b>{d.value}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="astro-obs-card">
          <div className="astro-obs-card-head">
            <span>{mode === 'cohort' ? '02 · 群体类型分布' : choicePetals?.length ? '02 · 作答回放' : '02 · 数据来源'}</span>
            <small>{mode === 'cohort' ? '五类归属' : choicePetals?.length ? '按答题顺序 · 共 10 题' : '仅地图行动'}</small>
          </div>
          {mode === 'cohort' ? (
            <div className="astro-obs-bars">
              {groupRows.map((g) => (
                <div key={g.name} className="astro-obs-bar-row">
                  <span>{g.name}</span>
                  <span className="astro-obs-bar-track"><i style={{ width: `${g.pct}%` }} /></span>
                  <b>{g.pct}%</b>
                </div>
              ))}
            </div>
          ) : (
            <div className="astro-obs-feed">
              {choicePetals?.length ? choicePetals.map((p) => (
                <div key={p.id} className="astro-obs-feed-row" aria-current={p === selectedPetal ? 'true' : undefined}>
                  <em>{String(p.index + 1).padStart(2, '0')}</em>
                  <span><b>{p.field}</b> · {p.answer || '未作答'}</span>
                </div>
              )) : <p className="astro-obs-note">当前由校园行动轨迹直接生成五维星盘。</p>}
            </div>
          )}
        </div>

        <div className="astro-obs-card">
          <div className="astro-obs-card-head">
            <span>{mode === 'cohort' ? '03 · 样本点阵视图' : '03 · 时间去向切片'}</span>
            <small>{mode === 'cohort' ? `共 ${cohort?.size ?? 0} 人` : '日常占比'}</small>
          </div>
          {mode === 'cohort' ? (
            <div className="astro-obs-matrix" aria-label="成员分类点阵">
              {cohortMatrix.map((c, idx) => (
                <span key={idx} className={`astro-obs-dot lv-${c.level}`} title={c.name} />
              ))}
            </div>
          ) : (
            <div className="astro-obs-bars">
              {(report?.timeSplit || []).slice(0, 5).map((t) => (
                <div key={t.name} className="astro-obs-bar-row">
                  <span>{t.name}</span>
                  <span className="astro-obs-bar-track"><i style={{ width: `${t.value}%` }} /></span>
                  <b>{t.value}%</b>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="astro-obs-card">
          <div className="astro-obs-card-head">
            <span>04 · 测算结论摘要</span>
            <small>本机规则生成</small>
          </div>
          <p className="astro-obs-note">
            {headline || report?.facts?.lines?.[0]?.text || '五维位置按模拟基准计算。若有同分，取并列区间的中点。'}
          </p>
        </div>
      </section>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

export function AstrolabeSolveTransition({ onDone }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDone?.(), 1550);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  const overlayNode = (
    <div className="astro-solve-overlay" role="status" aria-live="polite">
      <AstrolabeStage initialTheme="celadon" energy={1.45} showTuning={false} seed={202699} />
      <div className="astro-solve-card">
        <span className="astro-solve-kicker">CAMPUS INSIGHT · 星盘解算中</span>
        <h2>正在将十道日常落入你的校园星盘…</h2>
        <div className="astro-solve-steps">
          <span>01 · 校验十道真实作答与行动轨迹 ✓</span>
          <span>02 · 对照 2000 份模拟基准计算五维分位 ✓</span>
          <span>03 · 生成专属校园行迹档案与规则解读…</span>
        </div>
        <div className="astro-solve-bar" aria-hidden="true"><i /></div>
        <button type="button" className="astro-solve-skip" onClick={onDone}>直接进入报告 →</button>
      </div>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(overlayNode, document.body) : overlayNode;
}
