import { useId } from 'react';
import { CAMPUS_POSITIONS } from '../lib/campusJourney.js';
import { CAMPUS_STREETS, CAMPUS_ACCESS, campusRoute, pathPoints } from '../lib/campusPaths.js';

const LABELS = {
  library: '图书馆', lab: '实验楼', late_class: '阶梯教室', court: '田径场',
  gym: '体育馆', field: '足球场', lake: '湖畔栈道', canteen: '食堂',
  nightmarket: '小吃街', convenience: '便利店', printshop: '打印店', dorm: '学生宿舍',
  rooftop: '观景平台', club: '社团活动室', station: '校门车站', intern: '实践中心',
};

const TREES = [
  [62, 75], [111, 116], [312, 68], [358, 103], [538, 94], [628, 73], [882, 95], [911, 125],
  [72, 200], [182, 215], [274, 199], [434, 203], [555, 274], [917, 292], [807, 322], [840, 353],
  [878, 382], [911, 442], [905, 513], [657, 525], [685, 553], [735, 611], [864, 614], [290, 561],
  [330, 535], [73, 542], [79, 449], [183, 463], [275, 445], [414, 459], [68, 343], [192, 332],
  [273, 308], [399, 302], [450, 342], [544, 360], [559, 407], [655, 377], [655, 432], [825, 485],
  [848, 454], [806, 491], [302, 117], [792, 211], [755, 208], [637, 192], [535, 536], [354, 615],
];

function Tree({ x, y, index }) {
  const isSakura = index % 5 === 2;
  const r = index % 3 === 0 ? 12.5 : 9.8;
  const baseFill = isSakura ? '#f6c2c6' : (index % 3 === 0 ? '#6ab79d' : index % 3 === 1 ? '#83c9ae' : '#9cd6bd');
  const shadeFill = isSakura ? '#e7a4ac' : '#539e86';
  const hiFill = isSakura ? '#fff0f2' : '#d5f2e6';
  const strokeCol = isSakura ? '#d88f98' : '#4a8e7a';
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="6" cy="9" rx={r + 4} ry="4.5" fill="#1e5358" opacity=".11" transform="rotate(-14)" />
      <path d="M0-2v14" stroke="#8a7459" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx={-r * 0.42} cy={-r * 0.3} r={r * 0.68} fill={shadeFill} />
      <circle cx={r * 0.4} cy={-r * 0.25} r={r * 0.64} fill={baseFill} />
      <circle cx="0" cy={-r * 0.72} r={r * 0.78} fill={baseFill} stroke={strokeCol} strokeWidth=".75" />
      <circle cx={-r * 0.22} cy={-r * 0.92} r={r * 0.36} fill={hiFill} opacity=".78" />
      {isSakura && (
        <>
          <circle cx={r * 0.45} cy={-r * 0.45} r="1.7" fill="#fff9fa" />
          <circle cx={-r * 0.52} cy={-r * 0.15} r="1.4" fill="#fff9fa" />
        </>
      )}
    </g>
  );
}

function Windows({ count = 4, x = -29, y = -29, gap = 16, lit = false }) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => (
        <g key={i}>
          <rect x={x + i * gap - 1} y={y - 1} width="12" height="14" rx="2" fill="#e6f0ec" stroke="#8cb6b0" strokeWidth=".6" />
          <rect
            className="map-window"
            x={x + i * gap}
            y={y}
            width="10"
            height="12"
            rx="1.5"
            fill={lit ? (i % 2 === 0 ? '#ffd87c' : '#ffe9ad') : (i % 3 === 1 ? '#9ad0ca' : '#6cb3ae')}
          />
          <path d={`M${x + i * gap + 1.5} ${y + 2}l3 3`} stroke="#ffffff" strokeWidth="1" opacity=".7" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

function Building({ id, x, y, roof, isNight }) {
  const h = { library: 52, lab: 42, late_class: 50, gym: 52, dorm: 49, club: 41, intern: 36, canteen: 41, printshop: 30, convenience: 35, rooftop: 32 }[id] || 40;
  const facade = id === 'lab' || id === 'intern' ? '#f4fbf9' : id === 'canteen' ? '#fff9eb' : '#fffdf7';
  const roofFill = id === 'club' ? '#d4954c' : id === 'canteen' ? '#e0a24b' : id === 'convenience' ? '#52a79e' : `url(#${roof})`;

  return (
    <g transform={`translate(${x} ${y}) scale(${id === 'canteen' ? 0.84 : 1} 1)`} data-campus-building={id}>
      <path d={`M-35 -${h - 2} 54 -${h - 12} 60 11 -28 9Z`} fill="#1c5056" opacity=".12" />
      {id === 'library' ? (
        <>
          <rect x="-46" y="-4" width="92" height="6" rx="2" fill="#d9ece7" stroke="#8fbab3" strokeWidth=".8" />
          <rect x="-41" y="-39" width="82" height="35" rx="2" fill="#fffdf6" stroke="#6aa59f" strokeWidth="1.1" />
          <path d="M-47-39 0-61 47-39Z" fill="#3c8e8a" stroke="#266a68" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M-36-41 0-56 36-41" fill="none" stroke="#f7cf7d" strokeWidth="1.6" opacity=".82" />
          <circle cx="0" cy="-63" r="3" fill="#e5a038" />
          <path d="M-31-36v30m15-30v30m32-30v30m15-30v30" stroke="#e4f2ee" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M-9-6v-19a9 9 0 0 1 18 0v19Z" fill={isNight ? '#ffd984' : '#4a9893'} stroke="#2a7270" strokeWidth="1.1" />
          <circle cx="0" cy="-47" r="5" fill={isNight ? '#ffe399' : '#fff9ea'} stroke="#d8922e" strokeWidth="1.2" />
        </>
      ) : id === 'gym' ? (
        <>
          <rect x="-46" y="-4" width="92" height="5" rx="2" fill="#d4eae4" />
          <path d="M-44-10v-21q44-42 88 0v21Z" fill="#5aa8a4" stroke="#2c7574" strokeWidth="1.3" />
          <path d="M-37-29q37-27 74 0" fill="none" stroke="#e2f7f2" strokeWidth="2.2" />
          <path d="M-22-37v27M0-42v32M22-37v27" stroke="#c8ece4" strokeWidth="1.6" opacity=".8" />
          <rect x="-40" y="-13" width="80" height="10" rx="2" fill="#fffdf7" stroke="#6aa6a0" strokeWidth="1" />
          <rect x="-12" y="-14" width="24" height="11" rx="2" fill={isNight ? '#ffd984' : '#2d7c7a'} />
        </>
      ) : id === 'rooftop' ? (
        <g transform="scale(1 .58)">
          <path d="M-40-28 0-42 40-28 0-14Z" fill="#fffbf0" stroke="#6ca69f" strokeWidth="1.3" />
          <path d="M-40-28v20L0 6l40-14v-20M0-14V6" fill="#c7e4dd" stroke="#5c9a94" strokeWidth="1.1" />
          <path d="M-31-29v-10m15 6v-10m16 6v-10m16 10v-10m15 14v-10M-31-39 0-50l31 11" stroke="#3c8684" strokeWidth="1.3" />
          <circle cx="0" cy="-28" r="7" fill="#e6a13c" opacity=".85" />
        </g>
      ) : (
        <>
          <path d={`M37 -${h} 45 -${h + 5}V-9l-8 5Z`} fill="#c3dfd9" stroke="#70a7a0" strokeWidth=".9" />
          <rect x="-37" y={-h} width="74" height={h - 4} rx="2" fill={facade} stroke="#74aaa3" strokeWidth="1.1" />
          <path d={`M-41 -${h} 31 -${h + 7} 43 -${h - 1} -31 -${h - 1}Z`} fill={roofFill} stroke="#387e7b" strokeWidth="1" strokeLinejoin="round" />
          <Windows count={id === 'printshop' ? 3 : 4} x={-29} y={-h + 9} gap={16} lit={isNight} />
          {id === 'dorm' && <Windows x={-29} y={-h + 26} gap={16} lit={isNight} />}
          <rect x="-7" y="-17" width="14" height="13" rx="2" fill={isNight ? '#ffd984' : '#3a8b87'} stroke="#e6f2ef" strokeWidth="1" />
          <path d="M-40-3h80" stroke="#bad8d2" strokeWidth="2.5" strokeLinecap="round" />
          {id === 'lab' && (
            <g>
              <rect x="-24" y="-50" width="14" height="6" rx="1.5" fill="#e6f5f1" stroke="#68a29c" strokeWidth=".8" />
              <rect x="4" y="-52" width="17" height="7" rx="1.5" fill="#e6f5f1" stroke="#68a29c" strokeWidth=".8" />
              <circle cx="21" cy="-24" r="5" stroke="#2c8480" strokeWidth="1.2" />
            </g>
          )}
          {id === 'club' && (
            <g>
              <path d="M-30-42v20m58-20v20" stroke="#9e6d24" strokeWidth="1.3" />
              <path d="m-30-40 12 4-12 5m58-9-12 4 12 5" fill="#e59c34" />
            </g>
          )}
          {(id === 'canteen' || id === 'convenience') && (
            <g>
              <path d="M-40-22h80l3 9h-86Z" fill={id === 'canteen' ? '#e59d38' : '#4fa69d'} stroke="#337673" strokeWidth=".8" />
              <path d="M-30-22v9m15-9v9m15-9v9m15-9v9m15-9v9" stroke="#fffdf6" strokeWidth="4.5" />
            </g>
          )}
        </>
      )}
    </g>
  );
}

export default function CampusMapArt({ journey = { visits: [] }, timeOfDay = 'morning', weather = 'clear', hiddenLabels = [] }) {
  const uid = 'campus-' + useId().replace(/[^a-z0-9]/gi, '');
  const roof = uid + 'roof';
  const grass = uid + 'grass';
  const water = uid + 'water';
  const lake = uid + 'lake';
  const light = uid + 'light';
  const sun = uid + 'sun';
  const paving = uid + 'paving';
  const isNight = timeOfDay === 'night';
  const route = campusRoute(journey.visits || []);

  return (
    <svg
      viewBox="0 0 1000 640"
      preserveAspectRatio="none"
      className="campus-map-art"
      aria-hidden="true"
      fill="none"
      data-map-detail="v50"
      data-time-of-day={timeOfDay}
      data-weather={weather}
    >
      <defs>
        <pattern id={grass} width="44" height="40" patternUnits="userSpaceOnUse">
          <path d="m6 14 2-4 1.5 4.5m20-10 1.5-3.5 2 3.5m-9 22 1.5-4 2 4" stroke="#6ab09a" strokeWidth=".8" opacity=".24" strokeLinecap="round" />
          <circle cx="18" cy="20" r=".9" fill="#9bcbb9" opacity=".4" />
        </pattern>
        <pattern id={paving} width="16" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 0h16M0 14h16M8 0v7M0 7h16m-12 0v7" stroke="#b9d6cf" strokeWidth=".65" opacity=".45" />
        </pattern>
        <pattern id={water} width="46" height="26" patternUnits="userSpaceOnUse">
          <path d="M4 9q9-4 18 0m10 11q7-3 14 0" stroke="#e9fbf7" strokeWidth="1.35" opacity=".7" strokeLinecap="round" />
        </pattern>
        <pattern id={roof} width="14" height="8" patternUnits="userSpaceOnUse">
          <rect width="14" height="8" fill="#529e99" />
          <path d="M0 1h14M0 7h14m-7-6v6" stroke="#89cbc4" strokeWidth=".8" opacity=".65" />
        </pattern>
        <pattern id={uid + 'rain'} width="54" height="54" patternUnits="userSpaceOnUse">
          <path d="m12 4-5 14m34 18-5 14" stroke="#d8f0f4" strokeWidth="1.35" opacity=".68" strokeLinecap="round" />
        </pattern>
        <linearGradient id={lake} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a7e6df" />
          <stop offset="52%" stopColor="#6dc3bd" />
          <stop offset="100%" stopColor="#439693" />
        </linearGradient>
        <radialGradient id={sun} cx="14%" cy="10%" r="58%">
          <stop offset="0%" stopColor={timeOfDay === 'sunset' ? '#ffd085' : '#fff6d6'} stopOpacity={isNight ? '.06' : '.42'} />
          <stop offset="100%" stopColor="#fff6d6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={light} x1="0" y1="0" x2="1" y2="1">
          <stop
            stopColor={isNight ? '#15324a' : timeOfDay === 'sunset' ? '#f5b562' : '#fff8dc'}
            stopOpacity={isNight ? '.42' : timeOfDay === 'sunset' ? '.22' : '.12'}
          />
          <stop
            offset="1"
            stopColor={isNight ? '#0e2236' : '#5aa6a0'}
            stopOpacity={isNight ? '.54' : '.04'}
          />
        </linearGradient>
      </defs>

      {/* Airy Morning Mist-Celadon × Sunlit Ivory Campus Grounds */}
      <rect width="1000" height="640" fill="#edf7f3" />
      <path d="M0 0h500v250L0 285Z" fill="#e5f4ee" />
      <path d="M500 0h500v640H602l-36-180 38-172Z" fill="#dff1ea" />
      <path d="M0 390h500v250H0Z" fill="#f6f5ea" />
      <path d="M625 340q92-60 226-6l72 136-82 38-206-24Z" fill="#cde8de" opacity=".72" />
      <rect width="1000" height="640" fill={`url(#${sun})`} />
      <rect width="1000" height="640" fill={`url(#${grass})`} />

      {/* Subtle Lawn Hedgerows & Blossom Beds */}
      <g data-campus-feature="landscape-detail">
        {[[92, 35, 325, 24], [78, 285, 340, 18], [622, 295, 266, 15], [72, 504, 235, 22], [635, 546, 260, 14]].map(([x, y, w, h]) => (
          <g key={x + ',' + y}>
            <rect x={x} y={y} width={w} height={h} rx={h / 2} fill="#b2dbcc" opacity=".42" />
            <path d={`M${x + 10} ${y + h / 2}h${w - 20}`} stroke="#e4f5ee" strokeWidth="2.5" strokeDasharray="8 6" opacity=".7" />
          </g>
        ))}
        {[[289, 335], [560, 371], [863, 527], [89, 228]].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <rect x="-14" y="-5" width="28" height="10" rx="5" fill="#7fc4ad" opacity=".82" />
            {[-7, 0, 7].map((a) => <circle key={a} cx={a} cy={-1 - (a % 2)} r="2.3" fill="#f8c8cb" />)}
          </g>
        ))}
      </g>

      {/* Clean Sunlit Ivory Boulevards & Access Walkways */}
      <g data-campus-feature="streets" strokeLinecap="round" strokeLinejoin="round">
        {CAMPUS_STREETS.map(([a, b], i) => (
          <g key={i}>
            <path d={`M${a}L${b}`} stroke="#b3d4cc" strokeWidth="28" />
            <path d={`M${a}L${b}`} stroke="#fffef9" strokeWidth="22" />
            <path d={`M${a}L${b}`} stroke="#e2b96c" strokeWidth="1.1" strokeDasharray="5 8" opacity=".85" />
          </g>
        ))}
      </g>
      <g stroke="#c6e0d9" strokeWidth="12" strokeLinecap="round">
        {Object.entries(CAMPUS_ACCESS).map(([id, point]) => {
          const [x, y] = CAMPUS_POSITIONS[id];
          return <path key={id} d={`M${point}L${x * 10},${y * 6.4}`} />;
        })}
      </g>
      <g stroke="#fbfdf9" strokeWidth="8.5" strokeLinecap="round">
        {Object.entries(CAMPUS_ACCESS).map(([id, point]) => {
          const [x, y] = CAMPUS_POSITIONS[id];
          return <path key={id} d={`M${point}L${x * 10},${y * 6.4}`} />;
        })}
      </g>

      {/* Courtyard Plazas & Crisp Crosswalks */}
      <g data-campus-feature="courtyard-paving">
        {[[195, 106, 91, 35], [288, 290, 88, 39], [96, 389, 90, 37], [323, 449, 76, 21], [514, 446, 72, 29]].map(([x, y, w, h]) => (
          <rect key={x} x={x} y={y} width={w} height={h} rx="6" fill={`url(#${paving})`} stroke="#bddad3" strokeWidth=".9" />
        ))}
      </g>
      <g stroke="#d8ece7" strokeWidth="2.8" opacity=".95">
        {[[230, 160], [500, 250], [600, 325], [230, 480], [600, 580]].map(([x, y]) => (
          <path key={x + ',' + y} d={[-7, -2, 3, 8].map((offset) => `M${x + offset} ${y - 8}v16`).join('')} />
        ))}
      </g>

      {/* Sparkling Celadon Lake + Boardwalk Pier + Miniature Paper Sailboat */}
      <g data-campus-feature="lake">
        <path d="M723 354c45-26 134-10 155 31s-2 74-47 82-104-8-117-40-12-57 9-73Z" fill="#e9f8f4" stroke="#b6dcd4" strokeWidth="1.2" />
        <path d="M733 361c39-20 117-6 135 29s-4 61-39 66-89-8-101-34-13-46 5-61Z" fill={`url(#${lake})`} stroke="#58aba5" strokeWidth="2" />
        <path d="M733 361c39-20 117-6 135 29s-4 61-39 66-89-8-101-34-13-46 5-61Z" fill={`url(#${water})`} />
        <rect x="698" y="402" width="36" height="14" rx="2" fill="#dfb676" stroke="#a67a38" strokeWidth="1" />
        <path d="M705 402v14m8-14v14m8-14v14m8-14v14" stroke="#fff4d8" strokeWidth="1.1" />
        {/* Tiny sunlit origami boat gliding across the lake */}
        <g transform="translate(808 408)">
          <path d="M-12 2h24l-5 6h-14Z" fill="#fffdf6" stroke="#2f7e7b" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M0-11 10 2H0Z" fill="#fde6b4" stroke="#c88424" strokeWidth="1" strokeLinejoin="round" />
          <path d="M0-9-8 2h8Z" fill="#d7f3ec" stroke="#2f7e7b" strokeWidth="1" strokeLinejoin="round" />
        </g>
      </g>

      {/* Sunlit Terracotta-Apricot Track & Vibrant Mint Football Field */}
      <g data-campus-feature="track">
        <rect x="651" y="28" width="157" height="91" rx="44" fill="#df9b76" stroke="#bd7a58" strokeWidth="1.4" />
        <rect x="659" y="35" width="141" height="77" rx="37" stroke="#fff5e4" strokeWidth="1.1" />
        <rect x="666" y="41" width="127" height="65" rx="31" stroke="#fff5e4" strokeWidth="1" />
        <rect x="681" y="49" width="97" height="49" rx="23" fill="#84cca9" stroke="#eef9f3" strokeWidth="1.3" />
        <path d="M729 49v49" stroke="#eef9f3" strokeWidth="1.2" />
        <rect x="672" y="10" width="116" height="9" rx="3" fill="#d4eae4" stroke="#7fb3aa" strokeWidth=".9" />
      </g>
      <g data-campus-feature="football">
        <rect x="625" y="218" width="130" height="64" rx="6" fill="#7ec8a7" stroke="#4c997f" strokeWidth="1.3" />
        <path d="M642 224v52m27-52v52m28-52v52m27-52v52" stroke="#9ad9bc" opacity=".48" strokeWidth="12" />
        <path d="M632 224h116v52H632Zm58 0v52m-58-40h15v27h-15m116-27h-15v27h15" stroke="#f4fcf8" strokeWidth="1.5" />
        <circle cx="690" cy="250" r="11" stroke="#f4fcf8" strokeWidth="1.4" />
      </g>

      {/* 16 Custom 2.5D Sunlit Campus Buildings */}
      {Object.entries(CAMPUS_POSITIONS)
        .filter(([id]) => !['lake', 'court', 'field', 'station', 'nightmarket'].includes(id))
        .map(([id, [x, y]]) => (
          <Building key={id} id={id} x={x * 10 - (id === 'canteen' ? 10 : 0)} y={y * 6.4} roof={roof} isNight={isNight} />
        ))}

      {/* Cozy Night Market Stalls + Glowing Fairy Lights */}
      <g data-campus-feature="market" transform="translate(800 537)">
        {[-44, -13, 18].map((x, i) => (
          <g key={x}>
            <rect x={x} y="-24" width="26" height="22" rx="2" fill="#fffaf0" stroke="#7eb0a8" strokeWidth="1" />
            <path d={`M${x - 3}-26h32l-2 10h-28Z`} fill={i === 1 ? '#4ca39b' : '#e29832'} stroke="#31706d" strokeWidth=".8" />
            <path d={`M${x + 3}-25v8m8-8v8m8-8v8`} stroke="#fffdf7" strokeWidth="3" />
            <rect x={x + 5} y="-10" width="16" height="6" rx="1" fill={isNight ? '#ffd984' : '#c6e5dd'} />
          </g>
        ))}
        <path d="M-48-37q50 14 98 0" stroke="#c8923a" strokeWidth="1.2" />
        {[-39, -19, 1, 21, 41].map((x, i) => (
          <circle key={x} cx={x} cy={-33 + (i % 3) * 2} r={isNight ? 3.4 : 2.3} fill="#ffd268" />
        ))}
      </g>

      {/* Modern Celadon-Glass Campus Bus Stop */}
      <g data-campus-feature="bus-stop" transform="translate(150 538)">
        <path d="M-47-26h92l-8-10h-78Z" fill="#3e928e" stroke="#246866" strokeWidth="1.1" />
        <path d="M-38-25v20m71-20v20" stroke="#6aa29c" strokeWidth="2.8" strokeLinecap="round" />
        <rect x="-31" y="-20" width="56" height="12" rx="2" fill="#e5f6f2" stroke="#6ca69f" strokeWidth="1" />
        <rect x="42" y="-32" width="12" height="18" rx="2" fill="#fff8e8" stroke="#c88a2e" strokeWidth="1.1" />
        <path d="M48-14V1" stroke="#4f8885" strokeWidth="2" />
      </g>

      {/* Sunlit Flower Gardens */}
      <g data-campus-feature="gardens">
        <rect x="276" y="263" width="139" height="12" rx="6" fill="#a2d6c4" stroke="#6db39f" strokeWidth="1" />
        <rect x="273" y="408" width="39" height="37" rx="6" fill="#b4dfd0" stroke="#74b6a2" strokeWidth="1" />
        {[[286, 269], [315, 269], [344, 269], [374, 269], [404, 269]].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="3.6" fill="#f7c4c8" />
            <circle cx={x + 2} cy={y - 1} r="1.5" fill="#ffe28e" />
          </g>
        ))}
      </g>

      {/* Layered Watercolor Trees & Sakura Blossoms */}
      <g data-campus-feature="trees">
        {TREES.map(([x, y], index) => <Tree key={x + ',' + y} x={x} y={y} index={index} />)}
      </g>

      {/* Waterside Ripples & Streetlamps */}
      <g data-campus-feature="waterside-life">
        <ellipse className="map-water-ripple" cx="810" cy="419" rx="16" ry="4" stroke="#ffffff" strokeWidth="1.2" opacity=".6" />
        {[[750, 437], [757, 441], [851, 390]].map(([x, y]) => (
          <g key={x}>
            <ellipse cx={x} cy={y} rx="4.5" ry="2.2" fill="#6ab89d" />
            <circle cx={x + 1} cy={y - 1} r="1.7" fill="#fbd1d5" />
          </g>
        ))}
      </g>
      <g data-campus-feature="street-furniture" strokeWidth="1.2">
        {[[454, 178], [520, 356], [620, 465], [250, 560], [918, 343]].map(([x, y]) => (
          <g key={x}>
            <path d={`M${x} ${y}v-15h7`} stroke="#588e8b" strokeLinecap="round" />
            <circle cx={x + 7} cy={y - 15} r="3.2" fill={isNight ? '#ffe08a' : '#f7dca4'} stroke="#c88b2e" />
          </g>
        ))}
      </g>

      {/* Time-of-Day Atmosphere & Evening Lights */}
      <rect className="map-lighting-overlay" width="1000" height="640" fill={`url(#${light})`} />
      {isNight && (
        <g data-campus-feature="evening-lights">
          {[[461, 163], [527, 341], [627, 450], [257, 545], [925, 328], [761, 504], [821, 504]].map(([x, y]) => (
            <g key={x}>
              <ellipse cx={x} cy={y + 8} rx="22" ry="15" fill="#ffdf8e" opacity=".26" />
              <circle cx={x} cy={y} r="3.2" fill="#fff0be" />
            </g>
          ))}
        </g>
      )}
      {weather === 'rain' && (
        <g className="map-rain" data-campus-feature="rain">
          <rect width="1000" height="640" fill="#467c8a" opacity=".12" />
          <rect width="1000" height="640" fill={`url(#${uid + 'rain'})`} />
        </g>
      )}

      {/* Walked Route Sunlit Ribbon */}
      {route.length > 1 && (
        <g data-campus-feature="walked-route">
          <polyline points={pathPoints(route)} stroke="#ffe19e" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity=".82" />
          <polyline points={pathPoints(route)} stroke="#288581" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
          {journey.visits.map((visit, index) => {
            const p = CAMPUS_POSITIONS[visit.id];
            return p ? <circle key={index} cx={p[0] * 10} cy={p[1] * 6.4} r="4.2" fill="#fffdf6" stroke="#d88d26" strokeWidth="2" /> : null;
          })}
        </g>
      )}

      {/* Clean Frosted Place Label Pills */}
      <g fill="#1c5055" fontFamily="Microsoft YaHei, PingFang SC, sans-serif" fontSize="11.5" fontWeight="600" data-campus-feature="place-labels">
        {Object.entries(CAMPUS_POSITIONS).map(([id, [x, y]]) => {
          if (hiddenLabels.includes(id)) return null;
          const width = LABELS[id].length * 12.2 + 14;
          return (
            <g key={id}>
              <rect
                x={x * 10 - width / 2}
                y={y * 6.4 + 5}
                width={width}
                height="19"
                rx="9.5"
                fill="#fffffb"
                fillOpacity=".92"
                stroke="#9fc8c0"
                strokeWidth=".9"
              />
              <text x={x * 10} y={y * 6.4 + 18.2} textAnchor="middle">{LABELS[id]}</text>
            </g>
          );
        })}
      </g>

      {/* District Watermarks & Fine Celadon-Gold Compass Rose */}
      <g fill="#3a7475" fontFamily="Microsoft YaHei, PingFang SC, sans-serif" fontSize="11" fontWeight="600" letterSpacing="3" opacity=".68">
        <text x="64" y="34">北区 · 学习</text>
        <text x="816" y="48">运动与湖畔</text>
        <text x="52" y="616">西区 · 日常</text>
        <text x="655" y="616">南区 · 灯火</text>
      </g>
      <g transform="translate(946 66)">
        <circle r="22" fill="#fffffb" fillOpacity=".78" stroke="#85bab2" strokeWidth="1.2" />
        <circle r="17" fill="none" stroke="#d88d26" strokeOpacity=".42" strokeWidth=".9" strokeDasharray="3 3" />
        <path d="M0-13 4.5 0 0 13 -4.5 0Z" fill="#2c8a85" opacity=".28" />
        <path d="M0-13 3.5-1H-3.5Z" fill="#d88d26" />
        <path d="M0 13 3.5 1H-3.5Z" fill="#2c8a85" />
      </g>
      <text x="946" y="34" textAnchor="middle" fill="#256768" fontSize="11" fontWeight="700">N</text>
    </svg>
  );
}
