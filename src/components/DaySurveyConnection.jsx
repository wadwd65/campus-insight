import { RouteVisit } from './CampusMemory.jsx';
import { visitRoute } from '../lib/campusVisits.js';
import { dayView, placeName } from '../lib/campusDay.js';
import { buildDaySurveyBridge } from '../lib/daySurveyBridge.js';
import { JOURNEY_QUESTIONS as QUESTIONS } from '../lib/surveyJourney.js';

export default function DaySurveyConnection({ context, answers, fromMap = false }) {
  const bridge = buildDaySurveyBridge(context);
  if (!bridge || !answers) return null;
  const day=dayView(bridge.context.progress);
  const route=visitRoute(day.visits.map(v=>v.place),day.keepsake||day.place);
  // The report stores final answers, not the history of button clicks.
  // A pre-existing answer can coincide with a suggestion without adopting it.
  return (
    <section className="day-survey-connection" aria-label="游戏选择与最终问卷的对应记录">
      <span className="survey-question-kicker">校园一天 · 从情境到问卷</span>
      <h2>地图里的选择，怎样走进这份问卷？</h2>
      <p>你在「校园一天」做了 {bridge.decisions} 个决定。
        {bridge.suggestedCount > 0
          ? `其中有 ${bridge.suggestedCount} 题可以参考游戏建议，问卷以你的十个回答为准。`
          : '这些决定只提供情境，十题都由你自己回答。'}
      </p>
      {day.complete && <RouteVisit route={route} origin={'游戏纪念章 · '+placeName(day.keepsake)} back="返回我的档案" compact />}
      <details>
        <summary>查看游戏行动 → 最终回答的对应记录</summary>
        <ol>
          {QUESTIONS.map((question, i) => {
            const link = bridge.links.find(item => item.id === question.id);
            return (
              <li key={question.id}>
                <small>第 {i + 1} 题 · {question.field}{link && ` · 第 ${link.source.step} 个游戏选择`}</small>
                {link && <span>游戏中：{link.source.label}</span>}
                {link?.value && <span>地图建议：{link.value}</span>}
                <strong>最终回答：{answers[question.field]}</strong>
                <em>{!link?.value ? '本题没有地图建议' : answers[question.field] === link.value ? '回答与建议一致' : '回答与建议不同'}</em>
              </li>
            );
          })}
        </ol>
      </details>
      <small>{fromMap
        ? '「校园一天」只提供问卷建议。当前展示的是探索结果，包含十题回答和「自由行动账本」的地点增量，可在下方对照探索前后的变化。'
        : '本次个人档案依据十题回答计算。「校园一天」的地点不会另外加分。'}</small>
    </section>
  );
}
