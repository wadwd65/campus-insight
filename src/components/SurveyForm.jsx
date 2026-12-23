import {cleanStoryReflection} from '../lib/campusStory.js';
import {surveyFrame} from '../lib/surveyNarrative.js';
import {buildDaySurveyBridge} from '../lib/daySurveyBridge.js';
/** 一屏一题：先选择，再确认下一步；草稿只在当前标签页暂存。 */
import { useEffect, useRef, useState } from 'react';
import { JOURNEY_QUESTIONS as QUESTIONS, JOURNEY_CHAPTERS } from '../lib/surveyJourney.js';
import { MonoTag } from './TermHead.jsx';
import ArkOption from './ArkOption.jsx';
import NavButton from './NavButton.jsx';
import { MOMENTS } from '../lib/campusMoments.js';
import './participation.css';
import { readSurveyDraft, saveSurveyDraft, clearSurveyDraft } from '../lib/surveyDraft.js';
import { useExperience } from './ExperienceSettings.jsx';
import ChoiceWeaveAstrolabe from './ChoiceWeaveAstrolabe.jsx';
import './survey-guidance.css';
import './route-review.css';

export default function SurveyForm({ onComplete, onCancel, onPause = onCancel, draftScope = '', contextLabel = '', storyContext = null, dayContext = null }) {
  const {notify, notice}=useExperience();
  const isCircleDraft = Boolean(contextLabel || draftScope.includes(':'));
  const [draft] = useState(() => readSurveyDraft(undefined, draftScope));
  const [reflection]=useState(()=>isCircleDraft?null:cleanStoryReflection(storyContext)||draft?.storyContext||null);
  const [dayBridge]=useState(()=>isCircleDraft?null:buildDaySurveyBridge(dayContext||draft?.dayContext));
  const [index, setIndex] = useState(draft?.index ?? 0);
  // Suggestions live in dayBridge only. Progress, the star and the final
  // report all read the choices explicitly made by this person.
  const [answers, setAnswers] = useState(() => draft?.answers || {});
  const [restored, setRestored] = useState(Boolean(draft && Object.keys(draft.answers).length));
  const [showHelp, setShowHelp] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [weavePulse, setWeavePulse] = useState({ index: -1, key: 0 });
  const [navDir, setNavDir] = useState('fwd');
  const [turnTick, setTurnTick] = useState(0);
  const questionRef = useRef(null);
  const railRef = useRef(null);
  const completedRef = useRef(false);
  const question = QUESTIONS[index];
  const selected = answers[question.field];
  const moment = MOMENTS[question.id];
  const frame=surveyFrame(question,reflection,answers);
  const dayLink=dayBridge?.links.find(link=>link.id===question.id);
  const suggestions = dayBridge?.suggestions;
  const remaining = QUESTIONS.flatMap((item, i) => answers[item.field] ? [] : [i]);
  const confirmedCount = QUESTIONS.length - remaining.length;
  const pendingCount = remaining.filter(i => suggestions?.[QUESTIONS[i].field]).length;
  const complete = remaining.length === 0;
  const nextIndex = remaining.find(i => i > index) ?? remaining[0];
  const nextPending = suggestions?.[QUESTIONS[nextIndex]?.field];
  const actionLabel = complete
    ? dayBridge ? '完成核对，查看我的报告' : '查看我的报告'
    : nextIndex < index
      ? `还差 ${remaining.length} 题，去${nextPending ? '核对' : '补'}第 ${nextIndex + 1} 题`
      : nextIndex > index + 1 ? `继续第 ${nextIndex + 1} 题` : '下一题';
  const differences = dayBridge && complete
    ? QUESTIONS.flatMap((q,i)=>suggestions[q.field] && answers[q.field]!==suggestions[q.field] ? [i] : [])
    : [];
  const awaitingReview = dayLink?.value && !selected;

  function saveProgress() {
    saveSurveyDraft(index, answers, undefined, draftScope, reflection, dayBridge?.context);
  }

  useEffect(() => {
    if (!completedRef.current) saveProgress();
  }, [index, answers, draftScope, reflection, dayBridge]);
  useEffect(() => {
    // Only reveal the action after a deliberate pick, not on resume or hover.
    const rail = railRef.current;
    if (weavePulse.index !== index || !selected || !rail) return;
    if (rail.getBoundingClientRect().bottom > window.innerHeight) {
      rail.scrollIntoView({ block: 'nearest', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  }, [weavePulse]);
  useEffect(() => {
    /* 每一题均回顶，确保十格进度条、题干与五个选项稳稳处于首屏可视区。 */
    const el = questionRef.current;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    el?.focus({ preventScroll: true });
  }, [index]);

  function goToIndex(nextIndex) {
    if (nextIndex === index) return;
    setNavDir(nextIndex > index ? 'fwd' : 'back');
    setTurnTick((t) => t + 1);
    setConfirmReset(false);
    setIndex(nextIndex);
  }

  function pick(text) {
    if (completedRef.current) return;
    setAnswers((previous) => ({ ...previous, [question.field]: text }));
    setWeavePulse((prev) => ({ index, key: prev.key + 1 }));
    setRestored(false);
    setConfirmReset(false);
    const count = confirmedCount + (selected ? 0 : 1);
    const remainingAfterPick = remaining.filter(i => i !== index);
    if (count === QUESTIONS.length) {
      notify('十题都答好了。确认无误后就可以查看报告。');
    } else if (remainingAfterPick.at(-1) < index) {
      const first = remainingAfterPick[0];
      const task = suggestions?.[QUESTIONS[first].field] ? '核对' : '补';
      notify(`还差 ${remainingAfterPick.length} 题，先去${task}第 ${first + 1} 题。`);
    } else {
      notify(`「${question.focus}」已记下。已经答了 ${count} 题，还可以改选。`);
    }
  }

  function next() {
    if (!selected || completedRef.current) return;
    if (!complete) { goToIndex(nextIndex); return; }
    completedRef.current = true;
    if (isCircleDraft) saveProgress();
    else clearSurveyDraft(undefined, draftScope);
    onComplete(answers,reflection,dayBridge?.context||null);
  }

  function pause() {
    saveProgress();
    onPause?.();
  }

  return (
    <div className="quiz-weave-shell">
      <div className="quiz-page survey-friendly relative max-w-3xl mx-auto" style={{'--moment-color':moment?.color}} onKeyDown={(event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable) return;
      const key = event.key.toUpperCase();
      const optionIndex = /^[A-E]$/.test(key) ? key.charCodeAt(0) - 65 : /^[1-5]$/.test(key) ? Number(key) - 1 : -1;
      if (question.options[optionIndex]) { event.preventDefault(); pick(question.options[optionIndex].text); }
      // Enter on a button keeps its native action; only the focused question gets a shortcut.
      if (event.key === 'Enter' && event.target === questionRef.current && selected) { event.preventDefault(); next(); }
    }}>
      {(dayBridge || frame.episode) && <div className="survey-story-thread"><span>{dayBridge?'来自「校园一天」':`从「${frame.episode.title}」走到真实的你`}</span><p>{dayBridge?'地图建议供你参考，只有你亲自选择的回答会计入档案。':'这里记录真实情况，剧情不代填；可以跳过故事直接答题。'}</p></div>}
      {contextLabel && <p className="survey-context" role="note">{contextLabel}</p>}
      <div className="survey-progress-heading">
        <span className="quiz-step-meta"><MonoTag tone="amber">第 {index + 1} 题</MonoTag><span className="quiz-topic">{question.topic ?? '校园生活'}</span></span>
        <span className="survey-progress-count">已答 {confirmedCount} / {QUESTIONS.length}</span>
      </div>
      <div className="survey-progress-track" role="progressbar" aria-label={dayBridge ? '已作答的题数' : '已选择答案的题数'} aria-valuemin={0} aria-valuemax={QUESTIONS.length} aria-valuenow={confirmedCount} aria-valuetext={dayBridge ? `已作答 ${confirmedCount} 题，待核对建议 ${pendingCount} 题，待补充 ${remaining.length - pendingCount} 题，共 ${QUESTIONS.length} 题` : `已选择 ${confirmedCount} 题，共 ${QUESTIONS.length} 题`}>
        {QUESTIONS.map((item, i) => {
          const done = Boolean(answers[item.field]);
          return <span key={item.field} className={`${done ? 'is-done' : suggestions?.[item.field] ? 'is-suggested' : ''} ${i === index ? 'is-current' : ''}`} />;
        })}
      </div>
      {dayBridge && <p className="survey-progress-breakdown" role="status">{complete ? `十题已答。${differences.length ? `有 ${differences.length} 处与地图建议不同，可保留原答。` : '可直接看报告，也可先改答。'}` : `待核对建议 ${pendingCount} 题 · 待补充 ${remaining.length - pendingCount} 题`}</p>}
      {differences.length>0 && <nav className="review-difference" aria-label="回答与地图建议不同的题目">
        <span>对照原答</span>
        {differences.map(i=><button key={i} type="button" aria-current={i===index?'step':undefined} onClick={()=>goToIndex(i)}>第 {i+1} 题 · {QUESTIONS[i].focus}</button>)}
      </nav>}
      <details className="survey-route-details" key={question.id}>
        <summary>当前：{question.chapter.label}<span>{remaining.length && (dayBridge || remaining[0] < index) ? '查看待答题目' : '查看五站路线'}</span></summary>
        <nav className="survey-route" aria-label="校园行迹五站">
          {JOURNEY_CHAPTERS.map((chapter,i) => {
            const finished = !remaining.some(j => QUESTIONS[j].chapterIndex === i);
            return <span key={chapter.id} aria-current={question.chapterIndex === i ? 'step' : undefined} className={question.chapterIndex === i ? 'is-current' : finished ? 'is-past' : ''}><b>0{i+1}</b>{chapter.label}</span>;
          })}
        </nav>
        {remaining.length > 0 && <nav className="flex flex-wrap gap-2" aria-label="待答题目">
          {remaining.map(i => <button type="button" key={QUESTIONS[i].id} className="min-h-11 px-2 underline underline-offset-4" onClick={() => goToIndex(i)}>
            第 {i+1} 题 · {QUESTIONS[i].focus}{suggestions?.[QUESTIONS[i].field] ? '（待核对）' : ''}
          </button>)}
        </nav>}
      </details>
      <div className="survey-stage-card" data-dir={navDir} data-turn={turnTick > 0 ? (turnTick % 2) : undefined}>
        <div className="survey-question">
          <h1 ref={questionRef} tabIndex={-1} className="ci-title-hero">{frame.title}</h1><p className="survey-real-prompt">{question.prompt}</p>
          {frame.previous&&<p className="survey-previous-link">{frame.previous}</p>}
          <details className="survey-question-help" key={question.id}><summary>回答提示与选项说明</summary><p>{question.presentationHint}</p><p className="survey-focus-note"><span>本题只看 · {question.focus}</span> {question.focusHint}</p><ul className="survey-option-help">{question.options.map((opt,i)=><li key={opt.text}><b>{String.fromCharCode(65+i)} · {opt.text}</b><span>{opt.contextHint}</span></li>)}</ul></details>
        </div>
        {dayLink && <aside className="survey-day-link survey-day-link-compact" aria-label="这道问卷与游戏选择的联系">{dayLink.value?<><strong>地图建议：{dayLink.value}</strong>{selected!==dayLink.value&&<button type="button" onClick={()=>pick(dayLink.value)}>采用这次游戏带来的回答</button>}</>:<strong>{selected?'这题沿用你的回答，地图没有建议。':'这题请你亲自补充，游戏不替你推断。'}</strong>}<details><summary>查看建议来源</summary><span>来自第 {dayLink.source.step} 个游戏选择 · {dayLink.source.time}</span><p>你在地图里选了「{dayLink.source.label}」。</p><p>{dayLink.note}</p><small>点击采用或亲自选择一项即完成本题核对，之后仍可改选。</small></details></aside>}
        <div className="quiz-options space-y-2.5" aria-label={`第 ${index + 1} 题的选项，选择一项`}>
          {question.options.map((opt, i) => <ArkOption key={opt.text} letter={String.fromCharCode(65 + i)} active={selected === opt.text} onClick={() => pick(opt.text)}>{opt.text}</ArkOption>)}
        </div>
      </div>
      <div className={`survey-selection-status survey-moment-feedback ${selected ? 'has-choice' : ''}`} role="status" aria-live="polite">
        <span className="moment-stamp" aria-hidden="true">{selected ? '✓' : moment?.mark}</span>
        <div>
          <strong>{selected ? `已选「${selected}」` : awaitingReview ? '这条地图建议还在等你核对' : '选一个最符合你的回答'}</strong>
          <p>{selected ? `可以改选，确认后点「${actionLabel}」。` : awaitingReview ? '点击采用建议，或按真实情况选择一个选项。' : '没有标准答案，按最近的真实情况选择。'}</p>
        </div>
      </div>
      <footer ref={railRef} className="survey-bottom-rail" aria-label="答题进度与翻页"><div className="quiz-navigation survey-navigation">
        <NavButton onClick={() => { setConfirmReset(false); if (index === 0) onCancel?.(); else goToIndex(index - 1); }} icon="←" title={index === 0 ? '返回，保留本标签页进度' : '上一题'}>{index === 0 ? '返回' : '上一题'}</NavButton>
        <button type="button" className={`survey-next${complete ? ' is-finale' : ''}`} disabled={!selected} onClick={next}>
          {selected ? actionLabel : awaitingReview ? '请先核对本题' : '下一题'} <span aria-hidden="true">→</span>
        </button>
      </div></footer>
      <div className="quiz-draft-note survey-draft-note">
        <p>{restored ? '已恢复本标签页的进度，可接着填写。' : '进度自动暂存在当前标签页，关闭标签页可能丢失。'}<span>{isCircleDraft ? '答完后还需确认提交给管理员。' : '答完只生成个人报告。'}</span></p>
        <div className="quiz-draft-actions">
          <button type="button" onClick={pause}>稍后填写，{isCircleDraft ? '回到圈子' : '回到首页'}</button>
          {confirmedCount > 0 && !confirmReset && <button type="button" onClick={() => setConfirmReset(true)}>清空重答</button>}
        </div>
      </div>
      {confirmReset && <div className="survey-reset-confirm" role="group" aria-label="确认清空答案">
        <p>要清空当前的 {confirmedCount} 题答案，从第一题重新开始吗？</p>
        <button type="button" onClick={() => { clearSurveyDraft(undefined, draftScope); setAnswers({}); setIndex(0); setRestored(false); setConfirmReset(false); questionRef.current?.focus(); }}>确认清空</button>
        <button type="button" onClick={() => setConfirmReset(false)}>保留答案</button>
      </div>}
      <div className={`survey-instructions ${showHelp ? '' : 'is-collapsed'}`}>
        <p id="survey-instructions" hidden={!showHelp}><strong>点一个最符合你的选项，再点「{selected ? actionLabel : '下一题'}」。</strong><span>选错了可以重新选，也能回上一题。没有标准答案。</span></p>
        <button type="button" onClick={() => setShowHelp((visible) => !visible)} aria-controls="survey-instructions" aria-expanded={showHelp}>{showHelp ? '收起提示' : '查看答题方法'}</button>
      </div>
      <details className="survey-keyboard-help"><summary>键盘操作（可选）</summary><p>按 A–E 或 1–5 选择选项。按 Tab 移到「下一题」，再按回车继续；题目获得焦点且已有答案时，也可按回车继续。</p></details>
      </div>
      <div className="quiz-weave-rail">
        <ChoiceWeaveAstrolabe
          answers={answers}
          suggestions={suggestions}
          currentIndex={index}
          lastPickedIndex={weavePulse.index}
          pulseKey={weavePulse.key}
          onSelectIndex={(targetIdx) => goToIndex(targetIdx)}
          variant="survey"
          title="十择成星 · 实时拼合"
          subtitle="每选一题，对应的校园切片会立刻嵌合进你的星盘；点击任一星瓣可跳转该题。"
        />
        {notice?.text && weavePulse.index === index && <p className="survey-side-note" role="status">{notice.text}</p>}
      </div>
    </div>
  );
}
