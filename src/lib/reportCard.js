/** A local, portable PNG. All values come from the displayed report. No network API. */
export function reportIdentity(answers, attributes, name = '') {
  const seed = JSON.stringify(attributes ?? answers ?? {}) + name + (attributes ? 'map' : 'quiz');
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(7, '0');
  return `CI-${code.slice(0, 3)}-${code.slice(3)}`;
}

function wrap(ctx, text, x, y, maxWidth, lineHeight) {
  let line = '';
  let row = y;
  for (const character of text) {
    if (ctx.measureText(line + character).width > maxWidth && line) {
      ctx.fillText(line, x, row);
      line = '';
      row += lineHeight;
    }
    line += character;
  }
  if (line) ctx.fillText(line, x, row);
  return row + lineHeight;
}

export async function createReportCard(report, { id, closing }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('此浏览器暂不支持生成图片，请使用文字版。');
  const font = (size, weight = 400) => { ctx.font = `${weight} ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`; };
  // Morning Mist-Celadon × Sunlit Warm Gold stationery poster canvas
  const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#fffef9');
  bg.addColorStop(0.55, '#f2faf6');
  bg.addColorStop(1, '#e7f4ef');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);
  const sunGlow = ctx.createRadialGradient(210, 120, 10, 210, 120, 440);
  sunGlow.addColorStop(0, 'rgba(246, 198, 108, 0.28)');
  sunGlow.addColorStop(1, 'rgba(246, 198, 108, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 1080, 620);
  // Crisp double architectural border
  ctx.strokeStyle = 'rgba(42, 134, 130, 0.32)'; ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 1024, 1294);
  ctx.strokeStyle = 'rgba(216, 143, 42, 0.30)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(38, 38, 1004, 1274);
  // Delicate concentric astrolabe arcs & tiny origami plane accent
  ctx.strokeStyle = 'rgba(42, 134, 130, 0.16)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(940, 88, 310, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(940, 88, 250, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#9a6418'; font(22, 600); ctx.fillText('CAMPUS INSIGHT  ·  你的大学平行宇宙', 80, 96);
  ctx.fillStyle = '#2c7676'; font(18, 600); ctx.fillText(id, 80, 132);
  // Top-right circular stationery seal
  ctx.save();
  ctx.translate(936, 118);
  ctx.fillStyle = 'rgba(255, 252, 242, 0.9)';
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(216, 143, 42, 0.68)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(42, 134, 130, 0.42)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#1f6464'; font(14, 700); ctx.fillText('个人档案', 0, -4);
  ctx.fillStyle = '#b67418'; font(12, 600); ctx.fillText('2000 基准', 0, 18);
  ctx.restore();
  ctx.fillStyle = '#257070'; font(20, 600); ctx.fillText('这一次，你的校园规则趣味称号是', 80, 212);
  ctx.fillStyle = '#163d44';
  font(report.facts.title.length > 10 ? 60 : 72, 700);
  const afterTitle = wrap(ctx, report.facts.title, 80, 300, 900, 86);
  ctx.fillStyle = '#395d62'; font(26);
  wrap(ctx, closing, 82, Math.max(404, afterTitle + 22), 890, 44);
  ctx.strokeStyle = 'rgba(42, 134, 130, 0.25)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(80, 506); ctx.lineTo(1000, 506); ctx.stroke();
  const center = [540, 738];
  const point = (i, ratio) => {
    const angle = -Math.PI / 2 + Math.PI * 2 * i / report.radar.length;
    return [center[0] + Math.cos(angle) * 144 * ratio, center[1] + Math.sin(angle) * 144 * ratio];
  };
  const polygon = (points) => { ctx.beginPath(); points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y)); ctx.closePath(); };
  for (const ratio of [1, .75, .5, .25]) {
    polygon(report.radar.map((_, i) => point(i, ratio)));
    ctx.strokeStyle = 'rgba(42, 134, 130, 0.22)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  report.radar.forEach((_, i) => { const [x,y] = point(i, 1); ctx.beginPath(); ctx.moveTo(...center); ctx.lineTo(x,y); ctx.stroke(); });
  polygon(report.radar.map((d, i) => point(i, d.value / 100)));
  const rGrad = ctx.createLinearGradient(390, 590, 690, 880);
  rGrad.addColorStop(0, 'rgba(46, 145, 140, 0.34)');
  rGrad.addColorStop(1, 'rgba(224, 152, 50, 0.28)');
  ctx.fillStyle = rGrad; ctx.fill(); ctx.strokeStyle = '#237875'; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.textAlign = 'center';
  report.radar.forEach((d, i) => {
    const [x, y] = point(i, 1.45);
    ctx.fillStyle = '#3b6166'; font(22, 600); ctx.fillText(d.axis, x, y);
    ctx.fillStyle = '#1b5b5d'; font(28, 700); ctx.fillText(String(d.value), x, y + 34);
    const [px,py] = point(i, d.value / 100);
    ctx.fillStyle = '#e09630'; ctx.beginPath(); ctx.arc(px,py,6,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#fffef9'; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.fillStyle = '#5a787b'; font(18); ctx.fillText('数值为模拟基准中的百分位，不代表能力分数', 540, 984);
  const top = [...report.radar].sort((a,b) => b.value - a.value).slice(0,3);
  top.forEach((d, i) => {
    const x = 80 + i * 312;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, 1018, 296, 110);
    ctx.strokeStyle = 'rgba(42, 134, 130, 0.24)'; ctx.lineWidth = 1.4; ctx.strokeRect(x, 1018, 296, 110);
    ctx.fillStyle = i === 0 ? '#d88d26' : '#2c8a85'; ctx.fillRect(x, 1018, 296, 5);
    ctx.fillStyle = '#486a6e'; font(20, 600); ctx.fillText(d.axis, x + 148, 1058);
    ctx.fillStyle = '#195458'; font(27, 700); ctx.fillText(`第 ${d.value} 百分位`, x + 148, 1100);
  });
  ctx.textAlign = 'left'; ctx.fillStyle = '#5b7679'; font(18);
  ctx.fillText('基于 2000 条模拟基准记录 · 问卷与地图均按既定规则推算', 80, 1196);
  ctx.fillText('用于校园生活探索，非心理评估、真实排名或未来预测。', 80, 1230);
  ctx.strokeStyle = 'rgba(216, 143, 42, 0.30)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(80, 1266); ctx.lineTo(1000,1266); ctx.stroke();
  ctx.fillStyle = '#216768'; font(19, 600); ctx.fillText('每一种日常，都值得被看见。', 80, 1306);
  ctx.textAlign = 'right'; ctx.fillStyle = '#a06a1c'; font(16); ctx.fillText('海盐青瓷 × 月白青蓝 · 晴空档案室', 1000, 1306);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('图片生成失败，请使用文字版。')), 'image/png'));
}

export async function downloadReportCard(report, options) {
  const blob = await createReportCard(report, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `campus-insight-${options.id}.png`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
