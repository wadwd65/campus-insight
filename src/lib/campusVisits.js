// Only addresses supported by the standalone map. Never pass answers,
// survey metadata, circle IDs or a route to the renderer.
const scenes = new Map([
  ['library', ['lib', '湖畔图书馆', '靠窗的位置还空着。', '朝门厅走，按 E 就能进入阅览室。']],
  ['dorm', ['apt-1', '松涛苑', '楼上还有一盏灯。', '沿着楼前的小路看看亮灯的窗口。']],
  ['court', ['track', '腾龙田径运动场', '再跑最后一圈。', '沿跑道走走，或转向看台歇一会儿。']],
  ['field', ['field', '腾龙运动场 · 足球场', '下半场，换你上场。', '球门在草坪的另一头。']],
  ['canteen', ['canteen', '晴味堂', '还是那个窗口。', '靠近门厅，按 E 可以进入休息区。']],
  ['lake', ['lake', '晴缘湖木台', '在水边，多留一分钟。', '右键拖动看看对岸，面向湖水按 F 试试甩竿。']],
  ['gym', ['gym', '凌云体育馆', '把球拍带回球场。', '沿着场馆走一段，抬头看看体育馆的屋檐。']],
  ['late_class', ['teach-1', '教学楼一 · 蕙兰苑', '再走一遍上课的路。', '这里是教学楼，走近按 E 可以看看自习室。']],
  ['lab', ['lab-1', '实验楼一', '还记得第一次动手的下午吗？', '沿着外墙，看看实验楼的窗格和屋面。']],
  ['nightmarket', ['market', '晴川集市', '去附近的集市逛逛。', '这是小吃街附近的商业区示意。', true]],
  ['convenience', ['market', '晴川集市', '去附近的集市逛逛。', '这是便利店附近的商业区示意。', true]],
]);

const captions = new Map([
  ['lib','面向湖水的窗边，总有一排安静的座位。'],
  ['lake','停在木台上，看湖水把树影揉碎。'],
  ['apt-1','走廊里的灯亮了，该回去看看了。'],
  ['gym','走到凌云体育馆外，抬头看看屋檐。'],
  ['teach-1','穿过这段石板路，前面就是自习室。'],
  ['lab-1','实验楼前，光落在整齐的窗格上。']
]);

export function visitFor(place) {
  const record = scenes.get(place);
  if (!record) return null;
  const [key, name, title, line, nearby = false] = record;
  return {key, place:name, title, line, nearby, photoLine:captions.get(key)};
}

// Keep each actual stop once, in travel order. Fallbacks are explicitly
// labelled as another visited stop, never presented as the selected stamp.
export function visitRoute(places, preferred = places.at(-1)) {
  const views = [], seen = new Set();
  for (const id of places) {
    const view = visitFor(id);
    if (!view || seen.has(view.key)) continue;
    views.push(view);
    seen.add(view.key);
  }
  const stamp = places.includes(preferred) && visitFor(preferred);
  const requested = stamp?.key;
  const start = requested ? views.findIndex(v => v.key===requested) : views.length-1;
  if (start<0) return null;
  if (stamp) views[start]=stamp;
  return {views,start,exact:Boolean(stamp && !stamp.nearby),nearby:Boolean(stamp?.nearby)};
}

const storyScenes = new Map([
  ['操场边','court'], ['操场入口','court'], ['图书馆门口','library'],
  ['食堂收餐口','canteen'], ['食堂二号窗口','canteen'], ['体育馆服务台','gym'],
]);
export function storyRoute(steps) {
  return visitRoute(steps.map(step=>storyScenes.get(step.place)).filter(Boolean));
}
