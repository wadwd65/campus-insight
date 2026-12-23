/**
 * Local-only storage, dual-mascot curated letters, 8-stamp sky album,
 * and offline Canvas postcard PNG exporter for CampusNote (「校园来信」).
 * Zero network upload, zero fabricated metrics, storage-failure safe.
 */

export const POST_SEALS = [
  { id: 'envelope', icon: '✉', short: '信封', name: '晴空信封', hint: '画完飞向天际' },
  { id: 'blossom', icon: '❀', short: '樱花', name: '校园五瓣花', hint: '画完飞向天际' },
  { id: 'clover', icon: '☘', short: '四叶草', name: '幸运四叶草', hint: '画完飞向天际' },
  { id: 'sailboat', icon: '⛵', short: '帆船', name: '远航帆船', hint: '画完飞向天际' },
];

export const SKY_STAMPS = [
  { id: 'cloud', icon: '☁', name: '晴日云朵', hint: '轻点纸飞机 · 第 1 笔', hidden: false },
  { id: 'star', icon: '★', name: '五角启明星', hint: '轻点纸飞机 · 第 2 笔', hidden: false },
  { id: 'heart', icon: '♡', name: '饱满爱心', hint: '轻点纸飞机 · 第 3 笔', hidden: false },
  { id: 'butterfly', icon: '🦋', name: '振翅蝴蝶', hint: '轻点纸飞机 · 第 4 笔', hidden: false },
  { id: 'moon', icon: '🌙', name: '新月伴星', hint: '轻点纸飞机 · 第 5 笔', hidden: false },
  { id: 'sun', icon: '☀', name: '晴日太阳', hint: '快速连点 ×3 解锁', hidden: true },
  { id: 'gradcap', icon: '🎓', name: '大学学士帽', hint: '快速连点 ×5 解锁', hidden: true },
  { id: 'fireworks', icon: '🎆', name: '晴空礼花', hint: '快速连点 ×7 解锁', hidden: true },
];

export const COURIERS = {
  celadon: {
    id: 'celadon',
    name: '海盐青瓷',
    role: '晴日小邮差',
    avatar: 'art/pet-celadon/curious.webp',
    accent: '#2a8682',
  },
  silver: {
    id: 'silver',
    name: '月白青蓝',
    role: '微风小邮差',
    avatar: 'art/pet-silver/curious.webp',
    accent: '#4a7596',
  },
};

export const CURATED_LETTERS = [
  { id: 'c1', courier: 'celadon', tag: '晴日来信', text: '如果今天没有特别的事发生，也可以把风吹过校园的那一刻，算作一件好事。' },
  { id: 's1', courier: 'silver', tag: '靠窗记忆', text: '图书馆最后一排、食堂靠窗的位置，也许都会记得你曾经安静坐过。' },
  { id: 'c2', courier: 'celadon', tag: '沿途微光', text: '有些路只是从宿舍到教室，走着走着，却成了以后最想念的一段。' },
  { id: 's2', courier: 'silver', tag: '留白时光', text: '不必把四个时段都安排得很满。给喜欢的事和发呆留一点位置，就很好。' },
  { id: 'c3', courier: 'celadon', tag: '折纸心愿', text: '把今天的小小念头折成纸飞机扔向晴空，风会替你送到下一个平行宇宙。' },
  { id: 's3', courier: 'silver', tag: '晚风回信', text: '走得慢一点也没关系，每一种平凡的日常选择，都在认真拼出独一无二的你。' },
];

export const BONUS_STAMP_LETTERS = {
  sun: { id: 'b-sun', courier: 'celadon', tag: '隐藏邮戳 · 晴日太阳', text: '你点亮了晴日太阳！愿你在每个忙碌的早八之后，都能撞见刚好照在肩头的暖阳。' },
  gradcap: { id: 'b-gradcap', courier: 'silver', tag: '隐藏邮戳 · 大学学士帽', text: '连点五下唤醒了晴空学士帽——等到拨穗那天回头看，现在的每一次犹豫和出发都会闪闪发光。' },
  fireworks: { id: 'b-fireworks', courier: 'celadon', tag: '隐藏邮戳 · 晴空礼花', text: '满天礼花为你绽放！别忘了把这份停不下来的好奇心，也带进接下来的校园十题里哦。' },
  all: { id: 'b-all', courier: 'silver', tag: '全图鉴达成 · 8/8', text: '集齐了全部 8 枚晴空邮戳！你和海盐青瓷、月白青蓝一起，把这片校园天空画满了故事。' },
};

const STAMPS_KEY = 'campus-insight:sky-stamps';
const LETTERS_KEY = 'campus-insight:my-letters';
const VALID_STAMP_IDS = new Set(SKY_STAMPS.map((s) => s.id));
const VALID_POST_SEAL_IDS = new Set(POST_SEALS.map((s) => s.id));

export function findSealOrStamp(id) {
  return POST_SEALS.find((s) => s.id === id) || SKY_STAMPS.find((s) => s.id === id) || POST_SEALS[0];
}

function store() {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
}

export function readSkyStamps() {
  try {
    const raw = store()?.getItem(STAMPS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return [...new Set(arr.filter((id) => VALID_STAMP_IDS.has(id)))];
  } catch {
    return [];
  }
}

export function recordSkyStamp(shapeId) {
  if (!VALID_STAMP_IDS.has(shapeId)) return readSkyStamps();
  const prev = readSkyStamps();
  if (prev.includes(shapeId)) return prev;
  const next = [...prev, shapeId];
  try { store()?.setItem(STAMPS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export function readMyLetters() {
  try {
    const raw = store()?.getItem(LETTERS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((item) => item && typeof item.text === 'string' && item.text.trim())
      .slice(0, 12);
  } catch {
    return [];
  }
}

export function saveMyLetter({ text, shapeId = 'envelope', courier = 'celadon' }) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 42);
  if (!clean) return readMyLetters();
  const safeShape = VALID_POST_SEAL_IDS.has(shapeId) || VALID_STAMP_IDS.has(shapeId) ? shapeId : 'envelope';
  const entry = {
    id: `u-${Date.now().toString(36)}`,
    text: clean,
    shapeId: safeShape,
    courier: courier === 'silver' ? 'silver' : 'celadon',
    date: new Date().toLocaleDateString('zh-CN'),
  };
  const next = [entry, ...readMyLetters()].slice(0, 12);
  try { store()?.setItem(LETTERS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export function deleteMyLetter(id) {
  const next = readMyLetters().filter((item) => item.id !== id);
  try { store()?.setItem(LETTERS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export function exportPostcardPng({ text, tag = '校园来信', courierId = 'celadon', stampId = 'cloud', stampCount = 0 }) {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = 920;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const courier = COURIERS[courierId] || COURIERS.celadon;
  const stamp = findSealOrStamp(stampId);

  // Warm sunlit celadon stationery backdrop
  const bg = ctx.createLinearGradient(0, 0, 920, 540);
  bg.addColorStop(0, '#fefef9');
  bg.addColorStop(0.55, '#f4fbf7');
  bg.addColorStop(1, '#e7f4ef');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 920, 540);

  // Subtle sunlit corner wash
  const glow = ctx.createRadialGradient(180, 90, 10, 180, 90, 360);
  glow.addColorStop(0, 'rgba(246, 194, 98, 0.22)');
  glow.addColorStop(1, 'rgba(246, 194, 98, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 920, 540);

  // Crisp double architectural border
  ctx.strokeStyle = 'rgba(42, 134, 130, 0.30)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 872, 492);
  ctx.strokeStyle = 'rgba(214, 144, 44, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(32, 32, 856, 476);

  // Header
  ctx.fillStyle = '#8b662e';
  ctx.font = '600 14px ui-monospace, Consolas, monospace';
  ctx.fillText('CAMPUS POST  ·  校园行迹 晴空明信片', 58, 76);

  ctx.fillStyle = '#255c5d';
  ctx.font = '600 15px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(tag, 58, 106);

  // Top-right circular sky postmark
  ctx.save();
  ctx.translate(804, 108);
  ctx.strokeStyle = 'rgba(214, 144, 44, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(42, 134, 130, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#b97820';
  ctx.font = '600 28px system-ui, "Segoe UI Emoji", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stamp.icon, 0, -4);
  ctx.fillStyle = '#286464';
  ctx.font = '600 10.5px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(stamp.name, 0, 22);
  ctx.restore();

  // Horizontal divider
  ctx.strokeStyle = 'rgba(42, 134, 130, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(58, 142);
  ctx.lineTo(720, 142);
  ctx.stroke();

  // Wrapped main message calligraphy
  ctx.fillStyle = '#183c44';
  ctx.font = '500 28px Georgia, "Songti SC", "SimSun", serif';
  const chars = Array.from(String(text || ''));
  const lines = [];
  let cur = '';
  for (const ch of chars) {
    const test = cur + ch;
    if (ctx.measureText(test).width > 760 && cur) {
      lines.push(cur);
      cur = ch;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  const startY = lines.length <= 2 ? 256 : 226;
  lines.slice(0, 4).forEach((ln, i) => {
    ctx.fillText(ln, 64, startY + i * 50);
  });

  // Footer courier signature & stamp count
  ctx.strokeStyle = 'rgba(214, 144, 44, 0.25)';
  ctx.beginPath();
  ctx.moveTo(58, 428);
  ctx.lineTo(862, 428);
  ctx.stroke();

  ctx.fillStyle = courier.accent;
  ctx.font = '600 16px system-ui, "Microsoft YaHei", sans-serif';
  ctx.fillText(`—— 派送邮差：${courier.name}（${courier.role}）`, 58, 468);

  ctx.fillStyle = '#638084';
  ctx.font = '500 13px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'right';
  const today = new Date().toLocaleDateString('zh-CN');
  ctx.fillText(`晴空集邮 ${stampCount}/8  ·  ${today}`, 860, 468);

  const link = document.createElement('a');
  link.download = `校园来信-${stamp.name}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}
