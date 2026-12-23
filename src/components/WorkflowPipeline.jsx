/**
 * WorkflowPipeline — Original Mist-Celadon interactive campus workflow rail.
 * Reflects real draft progress, baseline readiness, report availability, and circle entry.
 */
import { QUESTIONS } from '../lib/surveySchema.js';

export default function WorkflowPipeline({
  baseline,
  answeredCount = 0,
  hasReport = false,
  onGoQuiz,
  onOpenReport,
  onGoCircles,
  onPreviewSample,
  onHoverStep,
}) {
  const total = QUESTIONS.length;
  const baselineReady = Boolean(baseline?.size);
  const baselineSize = baseline?.size ?? 2000;
  const collectDone = hasReport || answeredCount >= total;
  const collectPct = hasReport ? 100 : Math.min(100, Math.round((answeredCount / total) * 100));

  const nodes = [
    {
      id: 'collect',
      step: '01 · 采集',
      title: '日常十题',
      metric: hasReport ? `已完成 ${total} / ${total} 题` : answeredCount > 0 ? `已暂存 ${answeredCount} / ${total} 题` : `${total} 道真实生活切片`,
      state: collectDone ? 'done' : answeredCount > 0 ? 'active' : 'ready',
      pct: collectPct || 20,
      actionLabel: hasReport ? '复测或改答' : answeredCount > 0 ? '继续作答' : '开始回答',
      onClick: onGoQuiz,
    },
    {
      id: 'matrix',
      step: '02 · 对照',
      title: '基准解算',
      metric: baselineReady ? `${baselineSize} 份模拟基准就绪` : '本机矩阵准备中',
      state: baselineReady ? 'done' : 'active',
      pct: baselineReady ? 100 : 45,
      actionLabel: '看示例推演',
      onClick: () => {
        if (typeof document !== 'undefined') {
          document.getElementById('home-report')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      },
    },
    {
      id: 'archive',
      step: '03 · 落档',
      title: '个人行迹',
      metric: hasReport ? '档案已生成 · 可切星盘视图' : '填完即出五维雷达与解读',
      state: hasReport ? 'done' : 'idle',
      pct: hasReport ? 100 : 14,
      actionLabel: hasReport ? '打开我的档案' : '生成我的档案',
      onClick: onOpenReport || onGoQuiz,
    },
    {
      id: 'cohort',
      step: '04 · 共读',
      title: '圈子汇总',
      metric: '可选班级收卷 · 48人模拟',
      state: 'ready',
      pct: 62,
      actionLabel: onPreviewSample ? '看 48 人班级' : '进入圈子',
      onClick: onPreviewSample || onGoCircles,
    },
  ];

  function trackGlow(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    e.currentTarget.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
    e.currentTarget.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
  }

  return (
    <section className="ci-workflow" aria-label="校园行迹数据工作流" onMouseLeave={() => onHoverStep?.(null)}>
      <div className="ci-workflow-head">
        <span className="ci-workflow-tag"><i aria-hidden="true" /> 校园行迹 · 四步体验流</span>
        <span className="ci-workflow-sub">悬停联动星盘预览 · 点击任一环节直达 · 所有测算均在本机实时完成</span>
      </div>
      <div className="ci-workflow-track">
        {nodes.map((node, idx) => (
          <div key={node.id} className="ci-wf-slot">
            <button
              type="button"
              className={`ci-wf-node is-${node.state}`}
              onClick={node.onClick}
              onPointerMove={trackGlow}
              onMouseEnter={() => onHoverStep?.(idx)}
              onFocus={() => onHoverStep?.(idx)}
              onBlur={() => onHoverStep?.(null)}
            >
              <span className="ci-wf-bar" aria-hidden="true"><i style={{ width: `${node.pct}%` }} /></span>
              <span className="ci-wf-top">
                <span className="ci-wf-code">{node.step}</span>
                <span className={`ci-wf-dot is-${node.state}`} aria-hidden="true" />
              </span>
              <strong className="ci-wf-title">{node.title}</strong>
              <span className="ci-wf-metric">{node.metric}</span>
              <span className="ci-wf-cta">{node.actionLabel} <i aria-hidden="true">↗</i></span>
            </button>
            {idx < nodes.length - 1 && (
              <div className={`ci-wf-connector${node.state === 'done' ? ' is-lit' : ''}`} aria-hidden="true">
                <span className="ci-wf-pulse" />
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
