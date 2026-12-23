/**
 * 无大模型时的降级文案（五件套之五的备用路径）。
 *
 * 关键要求：**降级也必须是个性化的。**
 *
 * 如果降级成所有人都一样的固定一段话，线上版本就废了一半 ——
 * 而线上版本（没配密钥）恰恰是评委最可能先打开的那一版。
 * 所以这里用属性组合拼句子：不同的人拿到的话确实不同，
 * 只是文采不如大模型，而不是「换了个人也一样」。
 *
 * 全部输入都来自 buildReport 的结果，不额外读数据、不额外计算。
 */

import { pickKeyword, buildClosing } from './keyword.js';

/**
 * 青春关键词已移到 keyword.js —— 大模型那条路径的收尾句也用同一个函数，
 * 两条路走出来的结尾必须一模一样，否则「有没有密钥」会变成两种产品。
 */

/**
 * @param {object} report buildReport 的返回值
 * @param {{name?: string}} options 称呼（评委姓氏等），可空
 * @returns {{paragraphs: string[], keyword: string, closing: string, degraded: true}}
 */
export function buildFallbackSummary(report, { name = '' } = {}) {
  const { percents: p, radar, timeSplit, moodCurve, facts } = report;
  const call = name ? `${name}，` : '';

  // ── 1. 称号 + 最突出与最不突出的两轴 ──
  const byAxis = [...radar].sort((a, b) => b.value - a.value);
  const top = byAxis[0];
  const bottom = byAxis[byAxis.length - 1];
  const example = facts.lines.find(line => line.evidence)?.evidence ?? '';
  const p1 =
    `${call}${example}这次的校园称号是「${facts.title}」。` +
    `对照模拟基准，「${top.axis}」位于第 ${top.value} 百分位，「${bottom.axis}」位于第 ${bottom.value} 百分位。` +
    '遇到同分时取中间位置。';

  // ── 2. 时间分配 ──
  const byTime = [...timeSplit].sort((a, b) => b.value - a.value);
  const most = byTime[0];
  const least = byTime[byTime.length - 1];
  const p2 =
    `按这套回答推算，${most.name}占比最大（${most.value}%），${least.name}占 ${least.value}%。这是一种叙事估算，不是实际用时。` +
    `如果这个顺序与你的实际生活有出入，可以回看每个选择的影响，再回到问卷修改回答。`;

  // ── 3. 四年心情曲线 ──
  const byMood = [...moodCurve].sort((a, b) => b.value - a.value);
  const high = byMood[0];
  const low = byMood[byMood.length - 1];
  const swing = high.value - low.value;
  const shape = swing >= 24 ? '起伏较大' : swing >= 14 ? '有些起伏' : '比较平缓';
  const p3 =
    `这条规则生成的四年曲线${shape}。${high.stage}较高（${high.value}），${low.stage}较低（${low.value}），不代表实际心情或未来预测。` +
    `如果让你来写，${low.stage}最想留下哪一幕？`;

  // ── 4. 关键词收尾 ──
  const keyword = pickKeyword(p);
  const closing = buildClosing(keyword);

  return { paragraphs: [p1, p2, p3], keyword, closing, degraded: true };
}

/**
 * 降级正文拼成纯文本 —— 与大模型输出**同一种形状**（段落之间空行、不含结尾句）。
 *
 * 两个"统一"是刻意的：
 *   · 形状统一 → 界面上两条路径走同一段渲染代码，不会出现「有没有密钥，版式都不一样」。
 *   · 都不含结尾句 → 结尾那句由 keyword.js 确定性生成、由结果页单独排版，
 *     于是不管走哪条路，报告最后那一句是同一个字、同一个样式。
 */
export function fallbackText(report, options) {
  return buildFallbackSummary(report, options).paragraphs.join('\n\n');
}
