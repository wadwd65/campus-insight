// The final answer still contributes to the survey. Visiting its scene adds no points. Keep these keys in sync
// with the standalone map's five walkable starting positions.
const memories = new Map([
  ['图书馆那张常坐的座位', {
    key: 'lib', place: '湖畔图书馆', title: '再去坐一会儿吧。',
    line: '从书架间望出去，湖面刚好接住最后一束光。',
  }],
  ['宿舍的那群人', {
    key: 'apt-1', place: '松涛苑', title: '楼上还有一盏灯。',
    line: '走到楼下，手机响了一声。“你回来啦？帮我带瓶水。”',
  }],
  ['操场的那圈跑道', {
    key: 'track', place: '腾龙田径运动场', title: '最后一圈，慢点跑。',
    line: '弯道尽头的风吹过来，耳机里刚好唱到副歌。',
  }],
  ['食堂的那个窗口', {
    key: 'canteen', place: '晴味堂', title: '还是老样子？',
    line: '排到窗口，还没开口，阿姨已经把勺子伸向了你爱吃的那道菜。',
  }],
  ['什么也没带走，但也没白来', {
    key: 'bloom', place: '晴缘湖樱花林', title: '那就再走一段吧。',
    line: '不赶上课，也不赶门禁。沿着开花的这条路，走到湖边。',
  }],
]);

export function memoryFor(answers) {
  const choice = answers?.['毕业最想带走'];
  const view = memories.get(choice);
  return view ? { ...view, choice } : null;
}

