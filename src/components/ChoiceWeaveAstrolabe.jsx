/**
 * ChoiceWeaveAstrolabe — 「十择成星」青瓷鎏金精密拼合星盘（v4 统一材质版）
 * All 10 petals share one unified Celadon-Ink × Warm-Gold horological ceramic language;
 * each real choice (A–E) uniquely sculpts its petal's radial contour, chamfer, & glaze depth,
 * assembling seamlessly into one cohesive personal medallion at 10/10.
 */
import { useMemo, useState } from 'react';
import { buildChoicePetals, countFilledPetals } from '../lib/choicePetals.js';

const CX = 170;
const CY = 170;
const R_OUTER_DIAL = 152;
const R_INNER = 64;
const R_BASE_OUTER = 120;
const SLOT_ANGLE = (Math.PI * 2) / 10;

function polar(r, angle) {
  return {
    x: Number((CX + Math.cos(angle) * r).toFixed(2)),
    y: Number((CY + Math.sin(angle) * r).toFixed(2)),
  };
}

function buildPetalPath(index, innerR, outerR, tipBump = 0) {
  const center = index * SLOT_ANGLE - Math.PI / 2;
  const half = SLOT_ANGLE * 0.42;
  const a0 = center - half;
  const a1 = center + half;
  const p0 = polar(innerR, a0);
  const p1 = polar(outerR, a0);
  const pMid = polar(outerR + tipBump, center);
  const p2 = polar(outerR, a1);
  const p3 = polar(innerR, a1);
  return [
    `M ${p0.x} ${p0.y}`,
    `L ${p1.x} ${p1.y}`,
    `Q ${pMid.x} ${pMid.y} ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${innerR} ${innerR} 0 0 0 ${p0.x} ${p0.y}`,
    'Z',
  ].join(' ');
}

export default function ChoiceWeaveAstrolabe({
  answers = null,
  suggestions = null,
  currentIndex = -1,
  lastPickedIndex = -1,
  pulseKey = 0,
  onSelectIndex,
  variant = 'survey', // 'survey' | 'report' | 'home'
  title = '十择成星 · 实时拼合',
  subtitle = '',
}) {
  const [hoveredIdx, setHoveredIdx] = useState(-1);
  const petals = useMemo(() => buildChoicePetals(answers), [answers]);
  const filledCount = useMemo(() => countFilledPetals(petals), [petals]);
  const isComplete = filledCount === petals.length;

  const geometry = useMemo(() => petals.map((p) => {
    const center = p.index * SLOT_ANGLE - Math.PI / 2;
    // Distinct sculpted architecture per option (A..E) within ONE unified celadon-gold material
    const radiusDelta = p.filled ? ((p.optionIndex - 2) * 7.5) : 0;
    const tipBump = p.filled ? (3 + ((p.optionIndex * 2) % 5) * 2.2) : 1.5;
    const innerR = p.filled ? (R_INNER - (p.optionIndex % 2) * 2.5) : R_INNER + 4;
    const outerR = p.filled ? (R_BASE_OUTER + radiusDelta) : (R_BASE_OUTER - 10);
    const path = buildPetalPath(p.index, innerR, outerR, tipBump);
    const markPos = polar((innerR + outerR) * 0.54, center);
    const jewelPos = polar(outerR + tipBump * 0.45, center);
    const spineStart = polar(innerR + 4, center);
    const spineEnd = polar(innerR + 13, center);
    const coreVertex = polar(p.filled ? (51 + p.optionIndex * 2.4) : 44, center);
    const scatterOffset = polar(11, center);
    return {
      ...p,
      center,
      path,
      markPos,
      jewelPos,
      spineStart,
      spineEnd,
      coreVertex,
      dx: Number((scatterOffset.x - CX).toFixed(2)),
      dy: Number((scatterOffset.y - CY).toFixed(2)),
    };
  }), [petals]);

  const chords = useMemo(() => {
    const filled = geometry.filter((g) => g.filled);
    if (filled.length < 2) return [];
    const lines = [];
    for (let i = 0; i < filled.length; i++) {
      const a = filled[i];
      const b = filled[(i + 1) % filled.length];
      lines.push({
        key: `adj-${a.id}-${b.id}`,
        x1: a.coreVertex.x,
        y1: a.coreVertex.y,
        x2: b.coreVertex.x,
        y2: b.coreVertex.y,
        kind: 'ring',
        touches: [a.index, b.index],
      });
      if (filled.length >= 4 && i < filled.length - 2) {
        const c = filled[(i + 3) % filled.length];
        lines.push({
          key: `cross-${a.id}-${c.id}`,
          x1: a.coreVertex.x,
          y1: a.coreVertex.y,
          x2: c.coreVertex.x,
          y2: c.coreVertex.y,
          kind: 'cross',
          touches: [a.index, c.index],
        });
      }
    }
    return lines;
  }, [geometry]);

  const corePolygonPoints = useMemo(() => {
    if (filledCount < 3) return '';
    return geometry
      .filter((g) => g.filled)
      .map((g) => `${g.coreVertex.x},${g.coreVertex.y}`)
      .join(' ');
  }, [geometry, filledCount]);

  const activePetal = hoveredIdx >= 0
    ? geometry[hoveredIdx]
    : currentIndex >= 0 && currentIndex < geometry.length
      ? geometry[currentIndex]
      : geometry.find((g) => g.filled) || geometry[0];

  const ringProgressDash = 2 * Math.PI * 41;
  const ringProgressOffset = Number((ringProgressDash * (1 - filledCount / 10)).toFixed(2));

  return (
    <aside
      className={`choice-weave choice-weave--${variant}${isComplete ? ' is-complete' : ''}`}
      aria-label="十择成星实时拼合星盘"
    >
      <div className="choice-weave-head">
        <div className="choice-weave-title">
          <span className="choice-weave-dot" aria-hidden="true" />
          <strong>{title}</strong>
        </div>
        <span className="choice-weave-counter">
          {isComplete ? '十择合环 ✦' : `${filledCount} / 10 已嵌合`}
        </span>
      </div>
      {subtitle && <p className="choice-weave-sub">{subtitle}</p>}

      <div className="choice-weave-stage">
        <svg
          viewBox="0 0 340 340"
          className="choice-weave-svg"
          role={onSelectIndex ? 'group' : 'img'}
          aria-label={`已完成 ${filledCount} / 10 枚校园选择星瓣拼合`}
        >
          <defs>
            <radialGradient id={`cw-halo-${variant}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={isComplete ? '#c68a34' : '#2c6878'} stopOpacity={isComplete ? '0.18' : '0.10'} />
              <stop offset="70%" stopColor="#2c6878" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#2c6878" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`cw-gold-${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2b6776" />
              <stop offset="55%" stopColor="#c68a34" />
              <stop offset="100%" stopColor="#dfb063" />
            </linearGradient>
          </defs>

          <circle cx={CX} cy={CY} r={156} fill={`url(#cw-halo-${variant})`} />

          {/* Outer horological precision dial */}
          <g className="choice-weave-dial">
            <circle cx={CX} cy={CY} r={R_OUTER_DIAL} fill="none" stroke="rgba(28, 66, 77, 0.22)" strokeWidth="0.85" />
            <circle cx={CX} cy={CY} r={R_OUTER_DIAL - 8} fill="none" stroke="rgba(194, 134, 44, 0.22)" strokeWidth="0.65" strokeDasharray="2 7" />
            {Array.from({ length: 40 }, (_, i) => {
              const a = (i / 40) * Math.PI * 2;
              const major = i % 4 === 0;
              const p0 = polar(R_OUTER_DIAL - (major ? 7.5 : 3.5), a);
              const p1 = polar(R_OUTER_DIAL, a);
              return (
                <line
                  key={i}
                  x1={p0.x}
                  y1={p0.y}
                  x2={p1.x}
                  y2={p1.y}
                  stroke={major ? 'rgba(194, 134, 44, 0.62)' : 'rgba(28, 66, 77, 0.18)'}
                  strokeWidth={major ? '1.05' : '0.6'}
                />
              );
            })}
          </g>

          {/* 10 unified celadon-gold interlocking sculpted petals */}
          {geometry.map((g) => {
            const isCurrent = g.index === currentIndex;
            const pending = !g.filled && Boolean(suggestions?.[g.field]);
            const isHovered = g.index === hoveredIdx;
            const isJustPicked = g.index === lastPickedIndex && g.filled && pulseKey > 0;
            const cls = [
              'cw-petal',
              g.filled ? 'is-filled' : 'is-empty',
              isCurrent ? 'is-current' : '',
              isHovered ? 'is-hovered' : '',
              isJustPicked ? 'is-just-picked' : '',
            ].filter(Boolean).join(' ');

            return (
              <g
                key={`${g.id}-${isJustPicked ? pulseKey : 0}`}
                className={cls}
                style={{ '--dx': `${g.dx}px`, '--dy': `${g.dy}px` }}
                onMouseEnter={() => setHoveredIdx(g.index)}
                onMouseLeave={() => setHoveredIdx(-1)}
                onClick={() => onSelectIndex?.(g.index)}
                role={onSelectIndex ? 'button' : undefined}
                tabIndex={onSelectIndex ? 0 : undefined}
                aria-label={`第 ${g.index + 1} 题 ${g.title}${g.filled ? `，已选 ${g.answer}` : pending ? '，地图建议待核对' : '，待选择'}`}
                onKeyDown={(e) => {
                  if (onSelectIndex && !e.repeat && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectIndex(g.index);
                  }
                }}
              >
                <path
                  d={g.path}
                  className="cw-petal-body"
                  fill={g.filled ? g.color : 'rgba(28, 66, 77, 0.03)'}
                  fillOpacity={g.filled ? (isHovered ? g.fillOpacity + 0.12 : g.fillOpacity) : 1}
                  stroke={isHovered ? '#c68a34' : g.filled ? g.strokeColor : isCurrent || pending ? '#c68a34' : 'rgba(28, 66, 77, 0.2)'}
                  strokeWidth={isHovered ? 1.65 : g.filled ? 1.1 : isCurrent ? 1.25 : 0.75}
                  strokeDasharray={g.filled ? undefined : '3 3'}
                />
                {/* Fine golden inner alignment tick on filled petals */}
                {g.filled && (
                  <line
                    x1={g.spineStart.x}
                    y1={g.spineStart.y}
                    x2={g.spineEnd.x}
                    y2={g.spineEnd.y}
                    stroke="#c68a34"
                    strokeOpacity={isHovered ? 0.95 : 0.55}
                    strokeWidth="1"
                  />
                )}
                {/* Unified gilded crest jewel */}
                <circle
                  cx={g.jewelPos.x}
                  cy={g.jewelPos.y}
                  r={g.filled ? (isHovered ? 3.8 : 2.6) : isCurrent ? 2.6 : 1.5}
                  fill={g.filled || isCurrent ? '#c68a34' : 'rgba(28, 66, 77, 0.22)'}
                />
                {isJustPicked && (
                  <circle
                    cx={g.jewelPos.x}
                    cy={g.jewelPos.y}
                    r="5"
                    className="cw-snap-wave"
                    fill="none"
                    stroke="#c68a34"
                    strokeWidth="1.4"
                  />
                )}
                <text
                  x={g.markPos.x}
                  y={g.markPos.y + 1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="cw-petal-mark"
                  fill={isHovered ? '#9c681c' : g.filled ? '#1a3b46' : isCurrent ? '#9c681c' : 'rgba(54, 86, 96, 0.48)'}
                >
                  {g.mark}
                </text>
              </g>
            );
          })}

          {/* Unified fine golden-celadon constellation web */}
          <g className="choice-weave-constellation" aria-hidden="true">
            {corePolygonPoints && (
              <polygon
                points={corePolygonPoints}
                fill={`url(#cw-gold-${variant})`}
                fillOpacity={isComplete ? '0.22' : '0.14'}
                stroke={isComplete ? '#c68a34' : '#2c6878'}
                strokeOpacity={isComplete ? '0.88' : '0.62'}
                strokeWidth={isComplete ? '1.5' : '1.15'}
              />
            )}
            {chords.map((c) => {
              const lit = hoveredIdx >= 0 && c.touches.includes(hoveredIdx);
              return (
                <line
                  key={c.key}
                  x1={c.x1}
                  y1={c.y1}
                  x2={c.x2}
                  y2={c.y2}
                  stroke={lit || c.kind === 'ring' ? '#c68a34' : '#2c6878'}
                  strokeOpacity={lit ? 0.92 : c.kind === 'ring' ? 0.56 : 0.24}
                  strokeWidth={lit ? 1.5 : c.kind === 'ring' ? 1.05 : 0.7}
                />
              );
            })}
          </g>

          {/* Center core medallion */}
          <g className="choice-weave-core">
            <circle cx={CX} cy={CY} r={41} fill="rgba(250, 252, 248, 0.88)" stroke="rgba(28, 66, 77, 0.16)" strokeWidth="0.9" />
            <circle
              cx={CX}
              cy={CY}
              r={41}
              fill="none"
              stroke={`url(#cw-gold-${variant})`}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray={ringProgressDash}
              strokeDashoffset={ringProgressOffset}
              transform={`rotate(-90 ${CX} ${CY})`}
              className="choice-weave-ring-progress"
            />
            <text x={CX} y={CY - 6} textAnchor="middle" className="cw-core-num">
              {filledCount}
              <tspan className="cw-core-den">/10</tspan>
            </text>
            <text x={CX} y={CY + 14} textAnchor="middle" className="cw-core-label">
              {isComplete ? '星盘已合环' : filledCount === 0 ? '待嵌合选择' : '织就进行中'}
            </text>
          </g>
        </svg>
      </div>

      {/* Clean unified readout bar */}
      <div className="choice-weave-readout">
        <span className="choice-weave-badge">
          {String((activePetal?.index ?? 0) + 1).padStart(2, '0')} · {activePetal?.mark}
        </span>
        <div className="choice-weave-readout-copy">
          <strong>{activePetal?.title}</strong>
          <small>
            {activePetal?.filled
              ? `${activePetal.optionLetter ? `${activePetal.optionLetter} · ` : ''}${activePetal.answer}`
              : suggestions?.[activePetal?.field]
                ? '地图建议待核对，点击星瓣查看来源并作答'
              : variant === 'home'
                ? '完成十题后，你的选择将在这里拼成专属完整星环'
                : '选择一项回答，或点击星瓣跳到对应题目'}
          </small>
        </div>
      </div>
    </aside>
  );
}
