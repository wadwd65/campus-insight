/**
 * 五件套派生 —— 属性 → 结果页的四样图表内容（第五样「AI 总结」在 buildSummary.js）。
 *
 * 一个贯穿始终的原则：**所有输出都由属性派生，没有任何一处在硬编码结论。**
 * 因为一旦某样输出是「如果选了什么就显示什么」，它就只会跟着那一个选项动，
 * 而我们要的是「答案不同 → 输出处处不同」。
 *
 * 设计依据：docs/设计-01-问题与映射矩阵.md 第五节。
 */

import { ALL_ATTR_KEYS, labelOf } from './surveySchema.js';
import { profileSources } from './profileExplanation.js';
import { toAttributes, toPercents, withDerivedAttributes } from './matrix.js';

/**
 * 百分位 → 偏离系数（−1 ~ +1）。
 *
 * 为什么中间要过一道这个：属性的**原始分**量纲不一（有的题给 ±3，有的给 ±1），
 * 直接乘进公式会让不同维度的影响差出三五倍；而**百分位**天然是「相对人群的位置」，
 * 换算成 −1~+1 之后，每增加 1 个单位的影响都是可预期的，公式才好调。
 */
const dev = (pct, key) => (pct?.[key] ?? 50) / 50 - 1;

// ─────────────────────────────────────────────────────────────────────────
// 一 · 雷达图
// ─────────────────────────────────────────────────────────────────────────

/**
 * 雷达图五轴。
 *
 * 导出给真入口（cohort.js）共用 —— 一个班的分组依据也是这五维。
 * 两处各写一份的话，改了一边另一边不会报错，只会安静地少一组或者多一组。
 */
export const RADAR_KEYS = ['academic', 'social', 'sport', 'food', 'buddhist'];

export const RADAR_AXIS_NAME = {
  academic: '学术力',
  social: '社交力',
  sport: '运动力',
  food: '美食力',
  buddhist: '佛系指数',
};

/** 雷达图五轴。数值即百分位，所以图上不用再解释「这个数是什么意思」。 */
export function radarOf(pct) {
  return RADAR_KEYS.map((key) => ({
    key,
    axis: RADAR_AXIS_NAME[key] ?? labelOf(key),
    value: pct[key],
  }));
}

// ─────────────────────────────────────────────────────────────────────────
// 二 · 环形图「时间去哪了」
// ─────────────────────────────────────────────────────────────────────────

/**
 * 权重 = 基准值 + Σ(偏离 × 影响系数)。
 * 睡觉是**反向**的：夜猫程度越高，睡眠时间越少。
 */
const TIME_FORMULA = [
  { name: '学习', base: 22, min: 7, terms: { academic: 15, novelty: -5 } },
  { name: '娱乐', base: 14, min: 5, terms: { novelty: 9, night: 6 } },
  { name: '社交', base: 16, min: 6, terms: { social: 11 } },
  { name: '干饭', base: 9, min: 4, terms: { food: 6 } },
  { name: '睡觉', base: 35, min: 20, terms: { night: -9 } },
];

/**
 * 每类各有自己的下限，**不是一个共用的常数**。
 *
 * 共用一个下限会出这种事：一个极度自律的人，娱乐 / 社交 / 干饭三类的权重
 * 全都跌穿各自的下限，于是环形图上出现三个一模一样的百分比 ——
 * 那三个维度的信息就全丢了，看图的人还会以为「他这三件事花的时间一样多」。
 * 不同下限让它们即使都被压住，也仍然彼此可区分。
 */
export function timeSplitOf(pct) {
  const items = TIME_FORMULA.map(({ name, base, min, terms }) => {
    const weight = Math.max(
      min,
      base + Object.entries(terms).reduce((sum, [k, coef]) => sum + coef * dev(pct, k), 0),
    );
    return { name, weight };
  });

  const total = items.reduce((s, x) => s + x.weight, 0);
  const out = items.map((x) => ({ name: x.name, value: Math.round((x.weight / total) * 1000) / 10 }));

  // 四舍五入会让和小数点后差个零点几，把误差挪到最大的一项上，
  // 免得界面显示五个数加起来 99.9% —— 这种小瑕疵最伤「工程严谨」的印象分。
  const drift = Math.round((100 - out.reduce((s, x) => s + x.value, 0)) * 10) / 10;
  const biggest = out.reduce((a, b) => (b.value > a.value ? b : a));
  biggest.value = Math.round((biggest.value + drift) * 10) / 10;

  return out;
}

// ─────────────────────────────────────────────────────────────────────────
// 三 · 四年心情曲线
// ─────────────────────────────────────────────────────────────────────────

/** 与属性无关的基线形状：新鲜 → 社交高峰 → 压力谷 → 怀念回升。 */
const MOOD_BASE = [70, 78, 62, 76];
const STAGES = ['大一', '大二', '大三', '大四'];
const MOOD_MID = 72; // 抗压调整的收敛中心

/**
 * 每个阶段准备几句台词，按属性挑最贴的一句。
 * 顺序即优先级，最后一条是无条件兜底 —— 保证任何输入都有话说。
 */
const STAGE_NOTES = [
  [
    { when: (p) => p.novelty >= 60, text: '什么都想试一次，社团招新那天你报了三个' },
    { when: (p) => p.academic >= 60, text: '开学第一周，图书馆那张座位的归属就定下来了' },
    { when: (p) => p.sport >= 60, text: '操场是你认识这个学校的第一张地图' },
    { when: () => true, text: '食堂是社交中心，宿舍是据点，两点一线也热闹' },
  ],
  [
    { when: (p) => p.social >= 60, text: '社交半径达到四年最大 —— 谁过生日你都在场' },
    { when: (p) => p.academic >= 60, text: '课程最难的一年，你反而最沉得住气' },
    { when: (p) => p.night >= 60, text: '作息开始往后挪，深夜成了效率最高的时段' },
    { when: () => true, text: '在宿舍和图书馆之间反复横跳，哪边都待不久' },
  ],
  [
    { when: (p) => p.academic >= 60 && p.plan >= 60, text: '别人开始慌的时候，你在按表推进' },
    { when: (p) => p.night >= 60, text: '专业课压力最大的一年，熬夜成了默认选项' },
    { when: (p) => p.resilience >= 60, text: '最难的一年，但你扛得住，也没垮' },
    { when: () => true, text: '压力最大的一年，也是分水岭 —— 有人转向，有人沉下去' },
  ],
  [
    { when: (p) => p.night >= 60, text: '最怀念的是那些熬到天亮的夜' },
    { when: (p) => p.food >= 60, text: '最后一次在食堂坐到闭馆，阿姨都认识你了' },
    { when: (p) => p.social >= 60, text: '散伙饭吃了很多顿，谁也没先说再见' },
    { when: () => true, text: '一边赶论文，一边舍不得走' },
  ],
];

/** 四年心情曲线：4 个节点 + 每个节点一句话。 */
export function moodCurveOf(pct) {
  const values = [...MOOD_BASE];

  values[0] += dev(pct, 'novelty') * 10;
  values[1] += dev(pct, 'social') * 9;
  values[2] += (dev(pct, 'academic') * 0.6 + dev(pct, 'plan') * 0.6) * 12;
  values[3] += dev(pct, 'night') * 8;

  const foodLift = dev(pct, 'food') * 5;
  for (let i = 0; i < values.length; i += 1) values[i] += foodLift;

  // 抗压高 → 曲线整体变平（向 72 收敛）；抗压低 → 起伏被放大。
  // 一个式子同时表达两件事：value = 中心 + (原偏离) × (1 − flatten)
  const flatten = dev(pct, 'resilience') * 0.45;
  for (let i = 0; i < values.length; i += 1) {
    values[i] = MOOD_MID + (values[i] - MOOD_MID) * (1 - flatten);
  }

  return STAGES.map((stage, i) => {
    const value = Math.round(Math.min(95, Math.max(30, values[i])));
    const note = STAGE_NOTES[i].find((n) => n.when(pct))?.text ?? '';
    return { stage, value, note };
  });
}

// ─────────────────────────────────────────────────────────────────────────
// 四 · 人群冷知识
// ─────────────────────────────────────────────────────────────────────────

/**
 * 每个属性的两句话：偏高时用前半，偏低时用后半。
 *
 * ⚠️ **必须覆盖 ALL_ATTR_KEYS 的全部 9 个键**（8 基础 + 派生 `buddhist`）。
 *    漏掉任何一个，冷知识那一行会输出成「…… —— 」后面空着 ——
 *    它不报错、不崩溃，只是安静地难看。自检里有对应的覆盖断言。
 */
export const FACT_COPY = {
  academic: ['哪一次复习，让你觉得自己终于弄懂了？', '最近有哪件事，比课本更能让你忘了时间？'],
  social: ['如果今晚能再约一次，你想和谁坐一桌？', '你喜欢一个人走走，还是约一两个熟人？'],
  sport: ['你最喜欢运动中的哪一刻？', '这一项也受其他选择影响。下次有空，你想去哪里活动一下？'],
  food: ['有没有一道菜，让你愿意穿过半个校园？', '忙起来的时候，你通常怎样安排一顿饭？'],
  night: ['到了夜里，你最想把哪段时间留给自己？', '如果能留一段清静的时间，你会选清晨还是傍晚？'],
  plan: ['最近哪件事，提前想一步确实省了心？', '下周有哪一天，你想特意留白？'],
  novelty: ['下一次路过社团摊位，哪件没试过的事会让你停下来？', '哪个熟悉的角落，值得你再去一次？'],
  resilience: ['上次遇到麻烦，哪件小事让你缓了过来？', '碰上不顺心的事，你愿意找谁聊聊？'],
  buddhist: ['最近有没有一件事，放一放反而想通了？', '这周想给自己留一段不用赶时间的午后吗？'],
};

/** 极端维度的「称号」，用于报告标题。键的覆盖要求同上。 */
export const TITLES = {
  academic: ['图书馆常驻民', '自习室里的过路人'],
  social: ['食堂客厅的主人', '安静但绝对可靠'],
  sport: ['操场的钉子户', '看台上的观察员'],
  food: ['深夜食堂的神秘部员', '饭点随行客'],
  night: ['凌晨三点的守夜人', '和太阳同一作息的人'],
  plan: ['按表推进的人', '见招拆招的选手'],
  novelty: ['什么都想试一次的人', '认定一件事就一直做'],
  resilience: ['扛得住的那种人', '雨天慢行者'],
  buddhist: ['真·随遇而安的人', '对自己有要求的人'],
};

/**
 * 冷知识 —— 从**最有戏剧性**的两个维度里挑，而不是随便挑。
 *
 * 挑法：先取 |百分位−50| 最大的那个维度，再找一个方向相反的次极端维度。
 * 方向相反才会形成反差句 ——「最爱吃宵夜」里「最不熬夜」的那个 3%，
 * 这种句子才让人想转发。
 */
export function factsOf(pct, answers = null) {
  const sources = answers ? profileSources(answers) : [];
  const ranked = ALL_ATTR_KEYS.map((key) => ({ key, pct: pct[key], dev: pct[key] - 50 })).sort(
    (a, b) => Math.abs(b.dev) - Math.abs(a.dev),
  );

  const first = ranked[0];
  const opposite =
    ranked.find((r) => Math.abs(r.dev) > 0 && Math.sign(r.dev) === -Math.sign(first.dev)) ??
    ranked[1];

  return {
    title: TITLES[first.key]?.[first.dev >= 0 ? 0 : 1] ?? '独特的那一个',
    lines: [describe(first, sources), describe(opposite, sources)].filter(Boolean),
  };
}

// Prefer a directly relevant, validated choice. The associated delta can
// point against the combined trend, so keep the example and rank distinct.
const RELATED_QUESTION = {
  academic: 'Q2', social: 'Q4', sport: 'Q8', food: 'Q3',
  night: 'Q1', plan: 'Q7', novelty: 'Q4', resilience: 'Q9',
};

function describe(item, sources) {
  if (!item) return null;
  const { key, pct, dev: d } = item;
  const high = d >= 0;
  const label = labelOf(key);
  const influences = sources.filter(s => s.delta[key] !== 0);
  const example = influences.find(s => s.id === RELATED_QUESTION[key])
    ?? influences.sort((a, b) => Math.abs(b.delta[key]) - Math.abs(a.delta[key]))[0];
  const evidence = example ? `「${example.field}」这题，你选了「${example.label}」。` : '';
  const rank = `「${label}」在模拟基准中位于第 ${pct} 百分位`;
  const copy = Math.abs(d) < 10
    ? '这一项靠近中间。单看一次选择，很难说清平时的节奏。'
    : FACT_COPY[key][high ? 0 : 1];
  return { key, label, pct, high, evidence, rank, copy, text: `${evidence}${rank}。${copy}` };
}

// ─────────────────────────────────────────────────────────────────────────
// 汇总
// ─────────────────────────────────────────────────────────────────────────

/**
 * 完整报告。基线由 buildBaseline() 从基准 CSV 算出来，只算一次，全站共用。
 *
 * @param {Record<string,string>} answers 题目字段 → 选项文本（字段数由 matrix.json 决定，当前 10 个）
 * @param {{size:number, sorted:object}} baseline
 */
export function buildReport(answers, baseline) {
  return buildReportFromAttributes(toAttributes(answers), baseline, { answers });
}

/**
 * 同一份报告，但**跳过"问卷答案 → 属性"这一步**，直接拿一本算好的属性。
 *
 * 为什么需要它（这是地图上线时才暴露出来的一个结构性缺口）：
 *   报告页原本只认 `answers`（问卷答案对象），于是从地图点「生成档案」会走到欢迎页 ——
 *   因为地图玩家根本没答过题，`answers` 是空的。
 *   而地图的全部意义恰恰是"不答题也能出一份档案"。
 *
 *   修法不是给 ReportView 加一堆 if，而是把这条链上真正的**分界点**找出来：
 *   「属性」才是报告页的输入，`answers` 只是一种**得出属性的方式**。
 *   于是在这里切开 —— 计算层从此不关心数据来自问卷还是地图，
 *   与 store 里那句"两条路进同一本账，档案页不必关心数据从哪来"是同一件事。
 *
 * @param {Record<string,number>} attributes 8 基础属性，派生维由同一公式重新计算
 * @param {{size:number, sorted:object}} baseline
 * @param {{answers?:object}} extra 透传原始答案（有就带上，供摘要复用）
 */
export function buildReportFromAttributes(attributes, baseline, extra = {}) {
  const completed = withDerivedAttributes(attributes);
  const percents = toPercents(completed, baseline);
  return {
    ...buildReportFromPercents(percents, extra),
    attributes: completed,
  };
}

/** Rebuild the narrative summary from calculated positions; the server never receives a CSV. */
export function buildReportFromPercents(percents, extra = {}) {
  return {
    answers: extra.answers ?? null,
    percents,
    radar: radarOf(percents),
    timeSplit: timeSplitOf(percents),
    moodCurve: moodCurveOf(percents),
    facts: factsOf(percents, extra.answers),
  };
}
