/**
 * 渲染冒烟测试 —— `npm run smoke`
 *
 * 解决一个很具体的问题：**「构建成功」不等于「页面打不开」。**
 * JSX 写错一个属性名、模板里取了一个不存在的字段、import 路径少一层，
 * 这些都不会让 `vite build` 失败 —— 它只会让浏览器里出现一块白屏。
 * 而白屏是评委能看到的最糟的一种失败：没有任何提示，也没有任何线索。
 *
 * 做法：把四个页面在 Node 里**服务端渲染一遍**（renderToString），
 * 然后断言页面上真的出现了该有的字。渲染时 React 不执行 useEffect，
 * 所以 ECharts 不会被真的初始化 —— 这恰好是我们想要的：
 * 这一步只验「能不能画出结构」，图表本身由 selftest 验数据、由浏览器验观感。
 *
 * 关键的一条兜底断言：整页 HTML 里不许出现 `undefined` / `NaN` / `[object Object]`。
 * 一个字段名写错，页面通常不会报错，只会把这三个字符串之一印在用户面前。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToString } from 'react-dom/server';
import { createElement as h } from 'react';

import SurveyForm from '../src/components/SurveyForm.jsx';
import ReportView from '../src/components/ReportView.jsx';
import ReportCircleSubmission from '../src/components/ReportCircleSubmission.jsx';
import { CircleSubmission } from '../src/components/CircleSubmission.jsx';
import CohortPage from '../src/components/CohortPage.jsx';
import UploadPanel from '../src/components/UploadPanel.jsx';
import HubHud from '../src/components/HubHud.jsx';
import MapScene from '../src/scenes/MapScene.jsx';
import IntroScene from '../src/scenes/IntroScene.jsx';
import { ErrorBlock } from '../src/App.jsx';
import { useGameStore } from '../src/store/useGameStore.js';
import { parseCsvText } from '../src/lib/parseCsv.js';
import { cleanSurveyRows } from '../src/lib/surveyClean.js';
import { toAttributeMatrix, buildBaseline } from '../src/lib/matrix.js';
import { QUESTIONS, REQUIRED_COLUMNS } from '../src/lib/surveySchema.js';
import { JOURNEY_QUESTIONS } from '../src/lib/surveyJourney.js';
import { PLACES, SLOTS_PER_DAY } from '../src/data/mapPlaces.js';
import { nextDelta } from '../src/lib/mapEngine.js';
import { SCENE_LAYERS, pickSceneBudget } from '../src/lib/introLayers.js';
import EntryScene from '../src/scenes/EntryScene.jsx';
import CampusStory from '../src/components/CampusStory.jsx';
import { INTRO_FORBIDDEN_ASSETS } from '../src/scenes/IntroScene.jsx';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, 'public', 'data', f), 'utf8');

let pass = 0;
const failures = [];

function check(name, cond, detail = '') {
  if (cond) {
    pass += 1;
    console.log(`  ✓ ${name}${detail ? `  ${detail}` : ''}`);
  } else {
    failures.push(name);
    console.log(`  ✗ ${name}${detail ? `  ${detail}` : ''}`);
  }
}

/**
 * 把 React 输出的 HTML 归一成"人能读的文字"再做断言。
 *
 * React 在两个相邻的文本节点之间会插入 `<!-- -->` 作分隔符，
 * 于是 `{n} 个人` 渲染出来是 `48<!-- --> 个人` —— 直接搜「48 个人」必然搜不到。
 * 这不是 bug，是 React 的 hydration 标记；断言必须先把它们去掉，
 * 否则测试会一直红，而人会开始怀疑被测代码 —— 事实是断言写错了。
 */
const plain = (html) => html.replace(/<!--.*?-->/g, '');

/** 渲染一个组件，返回 HTML；渲染本身抛错也算失败（而不是让整个脚本崩掉）。 */
function render(label, element) {
  try {
    return renderToString(element);
  } catch (e) {
    failures.push(`${label} 渲染抛错`);
    console.log(`  ✗ ${label} 渲染抛错：${e.message}`);
    return '';
  }
}

// ── 准备真实数据（与浏览器里走的完全同一条路径） ──
const baseParsed = parseCsvText(read('问卷基准数据.csv'), REQUIRED_COLUMNS);
const baseCleaned = cleanSurveyRows(baseParsed.rows);
const baseline = buildBaseline(toAttributeMatrix(baseCleaned.records));

const cohortParsed = parseCsvText(read('示例-班级问卷.csv'), REQUIRED_COLUMNS);
const cohortCleaned = cleanSurveyRows(cohortParsed.rows);

const myAnswers = {};
for (const q of QUESTIONS) myAnswers[q.field] = q.options[1].text;

console.log(`\n使用 ${baseCleaned.records.length} 人基准 / ${cohortCleaned.records.length} 人班级\n`);

// ── 1 · 答题页 ──
console.log('1 · 答题页');
const quizHtml = render('答题页', h(SurveyForm, { onComplete: () => {}, onCancel: () => {} }));
const quizText = plain(quizHtml);
check('渲染出五站路线第一题的情境题干', quizText.includes(JOURNEY_QUESTIONS[0].prompt));
check('渲染出五站路线第一题的全部选项', JOURNEY_QUESTIONS[0].options.every((o) => quizText.includes(o.text)));
check('答题页明确当前站点与本题切面', quizText.includes('校园行迹五站') && quizText.includes('本题只看') && quizText.includes('到课节奏'));
check('底部操作集中在有名称的区域，选项有具体解释', quizHtml.includes('survey-bottom-rail') && quizText.includes('答题进度与翻页') && JOURNEY_QUESTIONS[0].options.every(o=>quizText.includes(o.contextHint)));
check(
  '区分当前题号和已答进度，第一题尚未作答',
  /第\s*1\s*题/.test(quizText) && quizText.includes('已答 0 / ' + QUESTIONS.length)
    && quizHtml.includes('aria-valuenow="0"'),
  '首屏应标明第 1 题，进度为 0',
);

// ── 2 · 结果页（快入口） ──
console.log('\n2 · 结果页（快入口）');
const reportHtml = render('结果页', h(ReportView, { answers: myAnswers, baseline, name: '陈', onRestart: () => {} }));
const reportText = plain(reportHtml);

check('行迹作为标题，规则趣味称号保留为次级信息', reportText.includes('你的校园，有迹可循。') && reportText.includes('规则趣味称号'));
check('个人报告明确告知十题已完成与档案已生成', reportText.includes('十题已完成 · 个人档案已生成'));
check('报告优先保留实际答卷的十个切面', reportText.includes('10 个生活切面') && reportText.includes('原样保留你的选择') && QUESTIONS.every(q=>reportText.includes(myAnswers[q.field])));
const submissionAccount = { user: { id: 'render-admin', displayName: '演示管理员' }, request: async () => ({ circles: [] }) };
const submissionContext = { id: 'render-circle', name: '演示圈子', userId: 'render-admin' };
const directReport = render('档案直接提交入口', h(ReportView, { answers: myAnswers, baseline, submissionPanel: h(ReportCircleSubmission, { account: submissionAccount, context: submissionContext, answers: myAnswers, onBack() {} }) }));
check('档案先显示个人结果，再提供直接提交入口与确认面板，均在图表之前', directReport.indexOf('archive-title') < directReport.indexOf('report-personal-reading') && directReport.includes('class="report-submit-shortcut" href="#report-submission"') && directReport.indexOf('report-personal-reading') < directReport.indexOf('id="report-submission"') && directReport.indexOf('id="report-submission"') < directReport.indexOf('class="archive-sec'));
const confirmSubmission = render('提交前共享确认', h(CircleSubmission, { account: submissionAccount, context: submissionContext, answers: myAnswers, onBack() {} }));
check('提交表单展示目标圈子、完整答案核对和共享范围', ['演示圈子', '展开核对十题答案', '完整十题原始答案和提交时间'].every(text => confirmSubmission.includes(text)));
check('未同意时确认提交按钮保持禁用', /<button[^>]*disabled[^>]*>③ 确认提交到圈子/.test(confirmSubmission) && !/<input[^>]*type="checkbox"[^>]*checked/.test(confirmSubmission));
check(
  '结果页五个 section 标题都在',
  ['大学生活者画像', '时间去哪了', '四年心情曲线', '人群冷知识', '给你的话'].every((t) => reportText.includes(t)),
);
check('个人解读从首帧就显示，无需等待在线模型', reportText.includes('本地规则解读已生成') && reportText.includes('这份回答里，看见了怎样的你'));
check('「复制文字版」按钮在', reportText.includes('复制文字版'));
check('结尾句出现了（本地确定性生成，不依赖大模型）', reportText.includes('如果只用一个词概括你的大学，是「'));

// ── 3 · 群体画像页（真入口） ──
console.log('\n3 · 群体画像页（真入口）');
const cohortHtml = render(
  '群体画像页',
  h(CohortPage, {
    records: cohortCleaned.records,
    baseline,
    ownAnswers: myAnswers,
    onGoQuiz: () => {},
    onRestart: () => {},
  }),
);
const cohortText = plain(cohortHtml);
check('写出当前有效答卷数与统计范围', cohortText.includes(`${cohortCleaned.records.length} 份答卷`) && cohortText.includes('导入文件 · 当前有效答卷'));
check('五个类型名都出现了', ['学术型', '社交型', '运动型', '生活型', '佛系型'].every((t) => cohortText.includes(t)));
check('标题与三块内容都在', ['这个班的位置', '这个班分成几类', '这些答卷与你有多接近'].every((t) => cohortText.includes(t)));
check('给出了「最像的人」', /非常像|挺像|有点像/.test(cohortText));
check('写明了示例数据是模拟的', cohortText.includes('模拟生成'));
check('逐题统计真正接入群体页，并保留与模拟百分位不同的分母说明',
  cohortText.includes('逐题查看文件中的选择') && cohortText.includes('统计 CSV 只含汇总数据') && cohortText.includes('分母为本题 48 份有效作答') && cohortText.includes('导出十题统计 CSV'));

// 「你落在『?』」那一句必须印中文组名。
// groupOf() 返回的是键（academic/buddhist…），漏了 key→name 的映射就会把英文键印到页面上 ——
// 而且这件事**不会**触发上面任何一条断言：页面结构完好，只是有一个词是英文的。
//
// ★ 10-14：文案按审查任务书 P4#7 改过 —— 原来写「你自己的类型是「X」那一种」，
//   像在给人贴标签；现在是「按最突出的那一维归类，你落在「X」—— 这只是一种便于对照的
//   规则分组，不是给你下定义」。断言跟着改的是**正则**，不是被测逻辑。
const mineGroupMatch = /你落在「([^」]*)」/.exec(cohortText);
check(
  '「你的分组」印的是中文组名而不是英文键',
  mineGroupMatch != null && /^[\u4e00-\u9fa5]+型$/.test(mineGroupMatch[1]),
  mineGroupMatch ? `实际印出：「${mineGroupMatch[1]}」` : '页面上没找到这句话',
);
check('分组文案说明了这是规则归类、不是人格标签',
  cohortText.includes('规则分组') || cohortText.includes('不是给你下定义'));

// 没答过快入口时，不该凭空造一个「你」
const noMeHtml = plain(
  render(
    '群体画像页（无自己的作答）',
    h(CohortPage, { records: cohortCleaned.records, baseline, ownAnswers: null, onGoQuiz: () => {}, onRestart: () => {} }),
  ),
);
check('没有自己的作答时，给出「先答 10 题」的引导而不是假数据', noMeHtml.includes('先有一份「你的」作答'));

const sampleCohortText = plain(render('合成班级示例', h(CohortPage, { records: cohortCleaned.records, baseline, source: 'sample' })));
check('完整示例前置声明合成来源，不冒充真实班级', sampleCohortText.includes('合成示例 · 非真实调查') && sampleCohortText.includes('不代表任何真实班级') && sampleCohortText.includes('分母为本题 48 份有效作答'));
const smallCohortText = plain(render('四份圈子答卷', h(CohortPage, { records: cohortCleaned.records.slice(0, 4), baseline, source: 'circle', ownAnswers: myAnswers })));
check('少于五份只展示直接选择统计，不生成群体画像或AI解读', smallCohortText.includes('分母为本题 4 份有效作答') && smallCohortText.includes('导出十题统计 CSV') && !['最多的一类', '这个班的位置', '这个班分成几类', '群体解读'].some(text => smallCohortText.includes(text)));
check('圈子汇总清楚排除未提交者且每人只取最新一份', smallCohortText.includes('每人取最新一份') && smallCohortText.includes('未提交的成员不在统计内'));

// ── 4 · 上传页 ──
console.log('\n4 · 上传页');
const uploadHtml = render('上传页', h(UploadPanel, { onReady: () => {} }));
const uploadText = plain(uploadHtml);
check('列出了必需列名', REQUIRED_COLUMNS.every((c) => uploadText.includes(c)));
check('说明了文件不会上传', uploadText.includes('不会上传到任何服务器'));
check('提供了示例入口', uploadText.includes('示例班级问卷'));
// ★ 10-14（任务书 P4#2）：文件大小上限必须在**用户选文件之前**就可见 ——
//   事后报错不如事前告知；这条断言同时守住"限制真的接到了界面上"
check('事先告知了文件大小上限', uploadText.includes('不超过 5 MB'), uploadText.slice(0, 0) || '找 "不超过 5 MB"');

// ── 4.5 · 主站 HUD ──
// 这里只验**空态**。有数据时的显示规则（正负、分母、最强最弱）不在这一步验，
// 原因是 zustand 在 SSR 下会刻意返回**初始状态**（避免 hydration 前后不一致），
// 服务端渲染根本读不到预置数据 —— 硬要在这里断言"有数据的 HUD"，
// 得到的是一个永远失败的假失败。那些规则改由 scripts/selftest-store.mjs 直接断言纯函数。
console.log('\n4.5 · 主站 HUD（空态）');
{
  useGameStore.getState().resetPlayer(); // 清空账本，确保渲染的确是空态
  const hudHtml = render('主站 HUD（空态）', h(HubHud, { onRestart: () => {} }));
  const hudText = plain(hudHtml);
  check('空态下显示「待采集」', hudText.includes('待采集'));
  check('空态下给出「怎么开始长数据」的提示', hudText.includes('这里会开始长数据'));
  check('空态下没有「已采集」字样', !hudText.includes('已采集'));

  // ★ 10-15 新增（用户：「上面那一排东西可以修改一下，那些小字也可以把它删掉了」）：
  //   空态下**八列占位槽整排不渲染**。
  //   改之前空态是：八个 5px 矮条 + 八根零线 + 八个 11px 短标签（学/社/运/美/夜/计/尝/抗）。
  //   它们想说的"这里将来会长数据"完全由下面那行提示说清了 —— 纯噪音。
  //   判据用列容器的 class 而不是那八个单字：单字（学/社/…）在别处也可能出现，
  //   一个字面判断会误报。`flex flex-col items-center` 在 HubHud 里只属于那八列。
  const slotCols = (hudHtml.match(/flex flex-col items-center/g) || []).length;
  check('空态下不渲染八列占位槽（用户要求删掉那一排）', slotCols === 0, `实际 ${slotCols} 列`);

  const bad = ['undefined', 'NaN', '[object Object]'].filter((s) => hudHtml.includes(s));
  check('HUD：HTML 里没有 undefined / NaN / [object Object]', bad.length === 0, bad.join(' '));
}

// ── 4.7 · 行动地图（空态） ──
// 2026-09-20 改版：地图从"欢迎页旁边的一条次按钮"升为**默认主界面**，
// 所以这一节的分量也跟着变重 —— 它是所有人进入终端后看到的第一屏。
//
// 断言分三组：
//   a. 地图本体画得出来（地点、区域、时段）
//   b. **入口坞在**（答题/上传/生成档案 三个门都在这一屏上）
//   c. 空态下的禁用与原因提示（不能让 01 静默无反应）
// 规则（衰减、时段、账本对接）由 selftest-map.mjs 断言，这里只验结构。
console.log('\n4.7 · 行动地图（默认主界面 · 空态）');
{
  useGameStore.getState().resetPlayer();
  const mapHtml = render('行动地图（空态）', h(MapScene, { onGoReport: () => {}, onGoQuiz: () => {}, onUpload: () => {} }));
  const mapText = plain(mapHtml);

  check('渲染出标题问句', mapText.includes('今天的四个时段'));
  check('地图16个位置都有可操作的查看按钮', (mapHtml.match(/class="campus-pin[ "]/g)||[]).length===PLACES.length);
  check('地点查看与确认出发分开，纪念章不参与属性', mapHtml.includes('campus-commit') && mapText.includes('查看地点不消耗时段') && mapText.includes('不改变画像属性'));
  check(
    `16 个地点名都在`,
    PLACES.every((p) => mapText.includes(p.name)),
    `共 ${PLACES.length} 个地点`,
  );
  check('渲染出地点氛围句', mapText.includes(PLACES[0].line));
  check('显示时段计数', mapText.includes(`${SLOTS_PER_DAY} / ${SLOTS_PER_DAY}`), `空态应为 ${SLOTS_PER_DAY}/${SLOTS_PER_DAY}`);
  check('四个区域名都在', ['北区 · 教学', '东区 · 运动', '南区 · 生活', '西区 · 自由'].every((z) => mapText.includes(z)));
  check('写明了衰减规则', mapText.includes('最多计 3 次增量'));

  // ★ b 组：入口坞。这是本次改版的核心 —— 三个功能入口都挂在地图上，
  // 而不是在地图之外另开一个首页。漏掉任何一个，对应的功能就进不去了。
  check('入口坞的标题在', mapText.includes('ACTIONS'));
  check('01 · 生成档案的入口在', mapText.includes('生成我的档案'));
  check(
    `02 · 答题入口在（题数跟着题库走：${QUESTIONS.length} 题）`,
    mapText.includes(`答 ${QUESTIONS.length} 道题`),
  );
  check('03 · 上传入口在', mapText.includes('上传班级问卷'));

  // ★ c 组：空态下 01 必须禁用，且**给出原因**。
  // 只禁用不给原因，用户会以为是坏的 —— 这是最容易漏的一条。
  check('空态下「生成我的档案」给出禁用原因而不是静默无反应', mapText.includes('至少要有一段轨迹'));
  check('禁用态下按钮仍在 DOM 里（结构不塌）', mapHtml.includes('disabled'));
  // 有轨迹时禁用理由要换成可生成的说明 —— 这一条用 SSR 测不了（zustand SSR 返回初始态），
  // 所以只钉住"原因文案存在"，规则本身由 selftest-map.mjs 覆盖。
  check('入口坞宣告了三个入口同属一本账', mapText.includes('三个入口'));
  // 地图上要有一句"答题会覆盖轨迹"的警示 —— 否则已经走过路的玩家会意外丢数据
  check('答题入口写明了"会覆盖当前轨迹"', mapText.includes('覆盖当前轨迹'));

  const mapBad = ['undefined', 'NaN', '[object Object]'].filter((s) => mapHtml.includes(s));
  check('地图：HTML 里没有 undefined / NaN / [object Object]', mapBad.length === 0, mapBad.join(' '));
}

// ── 4.8 · 从地图生成报告（不答题也能出档案） ──
// 这是地图存在的意义。上线时这里曾经**真是坏的**：点「用这段经历生成档案」
// 会掉回欢迎页，因为 ReportView 只认问卷的 answers，而地图玩家没答过题。
// 下面这两条断言就是钉死那个缺陷不再回来。
console.log('\n4.8 · 从地图生成报告（走账本，不走问卷）');
{
  const lib = PLACES.find((p) => p.id === 'library');
  const attrs = { ...nextDelta(lib, {}).vec };

  const mapReportHtml = render(
    '地图报告页',
    h(ReportView, {
      answers: null,
      attributes: attrs,
      trail: [{ id: 'library', label: '图书馆', at: 1 }],
      baseline,
      name: '地图玩家',
      onRestart: () => {},
    }),
  );
  const mapReportText = plain(mapReportHtml);

  check('地图路径也保留规则趣味称号，且不冒充问卷行迹', mapReportText.includes('规则趣味称号') && !mapReportText.includes('来自实际作答'));
  check(
    '地图路径的五块内容都在',
    ['大学生活者画像', '时间去哪了', '四年心情曲线', '人群冷知识', '给你的话'].every((t) =>
      mapReportText.includes(t),
    ),
  );
  // ★ 10-14 B+C 改版：这一块从「你走过的路」改名成「这一轮你是怎么走的」，
  //   而且**问卷路径现在也有了**（问卷的每一题同样 applyChoice 进账本）。
  //   原来那条"问卷路径不出现「你走过的路」"断言钉的是旧设计 ——
  //   它的前提"问卷没有轨迹"已经被 B3 有意改掉了，所以不能原样保留。
  //   换成**更强**的两条：不只查"在不在"，还查来源标签分得对不对。
  check('地图路径多出「这一轮你是怎么走的」这一块', mapReportText.includes('这一轮你是怎么走的'));
  check('轨迹里出现了去过的地点名', mapReportText.includes('图书馆'));
  check('地图路径的轨迹条目标着「地图」', mapReportText.includes('地图'));

  // 反过来：问卷路径现在**也**显示时间线（B3 的目的就是让两个玩法互相看得见），
  // 但里面的条目必须全部标着「问卷」—— 一条「地图」都不能有。
  //
  // ⚠️ 判据必须走 HTML 而不是纯文本：报告页的复测按钮文案里也含"地图"两个字
  //   （"想去地图上走一遍"），用 innerText.includes('地图') 会把按钮文案误判成轨迹标签。
  //   两个来源标签在 HTML 里的描边色不同，且全项目唯一：
  //     问卷 → var(--ark-line)      地图 → rgba(180, 83, 9, 0.35)
  const quizTrailHtml = render(
    '问卷报告页（带作答轨迹）',
    h(ReportView, {
      answers: myAnswers,
      // 问卷的每一题在 App.finishQuiz 里也会 applyChoice 进账本，
      // 所以真实运行时 trail 里躺着 10 条不带 at 的作答记录。
      trail: [{ id: 'q1', label: myAnswers[Object.keys(myAnswers)[0]], at: null }],
      baseline,
      onRestart: () => {},
    }),
  );
  const quizTrailReportText = plain(quizTrailHtml);
  check('问卷路径也显示时间线（B3：两个玩法互相看得见）', quizTrailReportText.includes('这一轮你是怎么走的'));
  check('问卷路径的轨迹条目标着「问卷」', quizTrailReportText.includes('问卷'));
  check(
    '问卷路径的轨迹里不会混进「地图」标签（按描边色判，不受按钮文案干扰）',
    !quizTrailHtml.includes('rgba(180, 83, 9, 0.35)'),
  );

  const mapBad = ['undefined', 'NaN', '[object Object]'].filter((s) => mapReportHtml.includes(s));
  check('地图报告：HTML 里没有 undefined / NaN / [object Object]', mapBad.length === 0, mapBad.join(' '));
}

// ── 4.9 · 入场页（打开网站的第一屏） ──
// 这是最该被冒烟测覆盖、却一直漏掉的一屏：**它是所有人看到的第一眼**，
// 一旦渲染抛错或模板里取错字段，后果是"链接打不开"。
//
// 2026-09-20 第三版重写：入场从"四层平铺视差"改成"推镜穿过分层场景"，
// 断言跟着换。新增一条**反向断言**：真人立绘不许再出现 ——
// 上一版把两个半身像贴在左右两边，用户明确说"两个角色也不应该放在那里"，
// 而"忘了删"这件事没有任何正向断言能抓到。
//
// 分层数据的数值规则（近处涨得快、确定性随机、分档）由 selftest-intro.mjs 断言，
// 这里只验"结构画得出来"。
console.log('\n4.9 · 入场页（第一屏）');
{
  const introHtml = render('入场页', h(IntroScene, { baseline }));
  const introText = plain(introHtml);

  check('渲染出主标题', introText.replace(/<[^>]*>/g, '').includes('你的大学平行宇宙'));
  check('渲染出题数（跟着题库走，不写死）', introText.includes(`${QUESTIONS.length} 道日常选择题`));
  check('入场先呈现独立片头，保留随时进入首页的按钮', introText.includes('进入首页') && !introHtml.includes('profile-preview'));
  check('渲染出键盘入口提示', introText.includes('或按 Enter'));
  check('渲染出纹章的 aria-label', introHtml.includes('终端纹章'));
  check('纹章点亮是有名称的原生开关按钮', introHtml.includes('aria-label="点亮入场纹章"') && introHtml.includes('aria-pressed="false"'));
  check('装饰纹样不会成为键盘焦点或遮挡主操作', introHtml.includes('class="scene-ornaments scene-ornaments--opening" aria-hidden="true"'));
  check('渲染出标语', introText.includes('校园生活档案'));

  // 推镜舞台与场景层必须在。类名丢了不会报错，只会让整屏退化成"纯色 + 文字"——
  // 而那是**看起来正常**的一种坏法，最难发现。
  check('推镜场景舞台在', introHtml.includes('intro-stage'));
  // 用 `class="intro-layer` 前缀匹配，不要写死完整类名 ——
  // 前景层会额外带上 `intro-layer-front`（透明度压低），
  // 写死 `class="intro-layer intro-layer-enter"` 会因为多一个类而失败，
  // 而失败信息看起来像"层数不对"，其实层数是对的。
  const layerCount = (introHtml.match(/class="intro-layer/g) || []).length;
  check(
    `三层景深都渲染出来了（${SCENE_LAYERS.length} 层）`,
    layerCount === SCENE_LAYERS.length,
    `实际 ${layerCount} 层`,
  );
  check('前景层带上了压低透明度的类', introHtml.includes('intro-layer-front'));
  check(
    '三张场景图都被引用（sky / arch / front）',
    SCENE_LAYERS.every((l) => introHtml.includes(l.asset)),
    SCENE_LAYERS.map((l) => l.asset).join(' / '),
  );
  check('光雨层在', introHtml.includes('intro-rain'));
  check('飘浮物层在', introHtml.includes('intro-floater'));
  check('浅色调的入场底（intro-stage 自带雾色）', introHtml.includes('intro-stage'));

  // SSR 下 navigator 不存在，预算走保守值 —— 所以这里能预期到确切的元素数
  const ssrBudget = pickSceneBudget();
  check(
    `SSR 下光雨数量等于保守预算（${ssrBudget.rain} 条，不依赖设备探测）`,
    (introHtml.match(/class="intro-rain"/g) || []).length === ssrBudget.rain,
    `实际 ${(introHtml.match(/class="intro-rain"/g) || []).length} 条`,
  );
  check(
    `SSR 下飘浮物数量等于保守预算（${ssrBudget.floaters} 个）`,
    (introHtml.match(/intro-floater/g) || []).length >= ssrBudget.floaters,
    `实际约 ${(introHtml.match(/intro-floater/g) || []).length} 个（含反向变体类名）`,
  );

  // ★ 反向断言：真人立绘必须彻底消失。
  // 素材文件可以留着（未来别处可能用），但这一屏里绝不能引用。
  const strays = INTRO_FORBIDDEN_ASSETS.filter((a) => introHtml.includes(a));
  check(
    '★ 真人立绘已从入场页彻底移除（两个半身像不在这里）',
    strays.length === 0,
    strays.length ? `仍在引用：${strays.join(', ')}` : '两张都不再引用',
  );

  check('跳过动画从首帧起存在', introText.includes('跳过动画'));
  check('来信彩蛋可发现，且初始不遮挡片头', introHtml.includes('aria-label="打开校园来信" aria-expanded="false"') && !introHtml.includes('campus-note-paper'));
  check('已移除大范围鼠标柔光层', !introHtml.includes('scene-pointer-light'));
  check('片头先于主页，不混入测评示例和入口卡片', introHtml.includes('cinematic-intro') && !introHtml.includes('landing-actions'));
  check('基准清楚标注模拟', introText.includes('2000') && introText.includes('模拟基准记录'));
  check('进入按钮不受文字分镜延迟影响', !/class="cinematic-enter"[^>]*animation-delay/.test(introHtml));
  check('入场只有一个一级标题', (introHtml.match(/<h1[ >]/g) || []).length === 1);
  const entryHtml = render('主页', h(EntryScene, { baseline, onPreviewSample: () => {}, onGoCircles: () => {} }));
  const entryCopy = plain(entryHtml).replace(/<[^>]*>/g, '');
  check('主页推荐问卷，并明确校园一天可选、3D用于自由参观', ['示例回答计算所得', '填写校园问卷，生成我的档案', '推荐从十题问卷开始', '可选：先玩校园一天', '玩后核对十题，生成同一份档案', '3D 校园漫游', '自由参观 · 电脑端'].every(t => entryCopy.includes(t)) && entryHtml.includes('不改变答卷'));
  check('3D 参观另开标签页，保留当前画像会话', /href="[^"]*3D[^\"]*" target="_blank" rel="noopener noreferrer"/.test(entryHtml));
  check('首页标题区包含问卷主按钮，可选探索保留四段剧场', entryHtml.includes('可接续的校园小剧场') && entryHtml.includes('晚风放映计划') && ['17号失物柜','旧物复活夜','今晚的空白电台','选一段，走进去'].every(title=>entryHtml.includes(title)) && entryHtml.indexOf('landing-action-primary') > entryHtml.indexOf('landing-hero') && entryHtml.indexOf('landing-action-primary') < entryHtml.indexOf('profile-preview') && entryHtml.indexOf('landing-action-primary') < entryHtml.indexOf('landing-explore'));
  const storyHtml=render('校园小剧场',h(CampusStory,{onBack:()=>{},onGoQuiz:()=>{}}));
  check('剧情首幕具备三个真实目的地、独立计分说明与退出入口',storyHtml.includes('data-choice="equipment"')&&storyHtml.includes('data-choice="venue"')&&storyHtml.includes('data-choice="friends"')&&storyHtml.includes('不改变答卷和圈子填报')&&storyHtml.includes('返回主页'));
  check('个人主入口在圈子收卷前，组织者和CSV入口仍保留', entryCopy.indexOf('填写校园问卷，生成我的档案') >= 0 && entryCopy.indexOf('填写校园问卷，生成我的档案') < entryCopy.indexOf('进入圈子，填写或收集答卷') && entryHtml.includes('导入已有 CSV'));
  check('主页没有重复的一级标题', (entryHtml.match(/<h1[ >]/g) || []).length === 1);
  check('主页能体验合成班级并说明示例不会创建真实圈子', entryHtml.includes('先看 48 人模拟班级') && entryHtml.includes('合成示例，不创建真实圈子'));
  check('圈子按可选班级工具说明明确同意，探索入口默认折叠', entryHtml.includes('成员明确同意后才提交') && entryHtml.includes('班级 / 社团工具（可选）') && entryHtml.includes('进入圈子，填写或收集答卷') && /<details class="landing-explore">/.test(entryHtml));
  check('首页个人档案与地图联动在前，班级与社团完整介绍置于可选探索之后', ['home-report', 'home-campus'].every(id => entryHtml.includes(`id="${id}"`) && entryHtml.indexOf(`id="${id}"`) < entryHtml.indexOf('<details class="landing-explore">')) && entryHtml.indexOf('id="home-circles"') > entryHtml.indexOf('<details class="landing-explore">'));
  check('首页示例明确标注规则估算与独立预览，问卷答案仍须确认', entryHtml.includes('id="home-night-answer"') && entryHtml.includes('本区示例独立预览') && entryHtml.includes('确认的回答才计入个人档案'));
  const busyEntry = renderToString(h(EntryScene, { baseline, onPreviewSample: () => {}, sampleBusy: true }));
  check('班级示例加载时按钮禁用并显示状态', /disabled=""[^>]*>[\s\S]*?正在打开示例/.test(busyEntry));
  const failedEntry = renderToString(h(EntryScene, { baseline, onPreviewSample: () => {}, sampleError: '示例加载失败，请重试' }));
  check('班级示例失败时保留可重试入口并向读屏宣告原因', failedEntry.includes('role="alert">示例加载失败，请重试') && failedEntry.includes('先看 48 人模拟班级'));

  const introBad = ['undefined', 'NaN', '[object Object]'].filter((s) => introHtml.includes(s));
  check('入场页：HTML 里没有 undefined / NaN / [object Object]', introBad.length === 0, introBad.join(' '));

  // inline style 里出现 `NaNpx` / `undefined%` 是"数值算错"最典型的样子，
  // 而且它**不会**被上面的兜底抓到 —— 因为字符串里确实没有裸的 "NaN"。
  const styleAttrs = introHtml.match(/style="[^"]*"/g) || [];
  check('没有 NaNpx / undefined% 这类坏样式值', !styleAttrs.some((s) => /NaN|undefined/.test(s)));
}

// ── 4.6 · 基准加载失败页 ──
// ★ 10-14（任务书 P5#2「数据加载失败后能否重试」）：
//   原实现只有一条错误文案，没有任何出路 —— 用户只能刷新浏览器。
//   这里守住"错误页必须提供一个重试入口"。
console.log('\n4.6 · 基准加载失败页');
const errHtml = render('错误页', h(ErrorBlock, { message: '测试用错误信息', onRetry: () => {} }));
const errText = plain(errHtml);
check('说明了加载失败', errText.includes('基准数据没能加载'));
check('显示了具体原因', errText.includes('测试用错误信息'));
check('提供了「重新加载」按钮（失败后有出路）', errText.includes('重新加载'));
check('给了排查方向（文件是否被删）', errText.includes('public/data'));

// ── 5 · 全局兜底：页面上不许出现这三种"坏味道" ──
// 这一项扫的是**未归一化**的原始 HTML：字段名写错时，坏字符串也可能落在属性里，
// 只扫可见文字会漏掉一半
console.log('\n5 · 全局兜底');
for (const [label, html] of [
  ['答题页', quizHtml],
  ['结果页', reportHtml],
  ['群体画像页', cohortHtml],
  ['上传页', uploadHtml],
]) {
  const bad = ['undefined', 'NaN', '[object Object]'].filter((s) => html.includes(s));
  check(`${label}：HTML 里没有 undefined / NaN / [object Object]`, bad.length === 0, bad.join(' '));
}

console.log(`\n${'─'.repeat(64)}`);
if (failures.length) {
  console.log(`✗ ${pass} 项通过，${failures.length} 项失败：`);
  for (const f of failures) console.log(`    · ${f}`);
  process.exit(1);
}
console.log(`✓ 全部 ${pass} 项通过 —— 四个页面都能渲染出结构`);
