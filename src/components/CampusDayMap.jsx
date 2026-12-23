import { useId } from 'react';
import { campusLeg, pathPoints, walkingFrames } from '../lib/campusPaths.js';
import CampusMapArt from './CampusMapArt.jsx';
import { CAMPUS_POSITIONS } from '../lib/campusJourney.js';
import { placeName } from '../lib/campusDay.js';
import './campus-day.css';
import CampusMapViewport from './CampusMapViewport.jsx';

function activePetAvatar() {
  try {
    const id = typeof window !== 'undefined' ? window.localStorage?.getItem('campus-insight:companion-pet') : null;
    return id === 'silver' ? 'art/pet-silver/curious.webp' : 'art/pet-celadon/curious.webp';
  } catch {
    return 'art/pet-celadon/curious.webp';
  }
}

export default function CampusDayMap({ view, selected = null, onPlace, mini = false, moving = false, weather = 'clear' }) {
  const candidates = view.pending || view.complete ? [] : view.task.choices;
  const seen = [...new Set([...view.visits.map((v) => v.place), view.place])];
  const destinations = [...new Set(candidates.map((c) => c.place))];
  const ids = [...new Set([...seen, ...destinations])];
  const [x, y] = CAMPUS_POSITIONS[view.place];
  const target = selected && CAMPUS_POSITIONS[selected.place];
  const uid = useId().replace(/[^a-z0-9]/gi, '');
  const from = view.visits.at(-2)?.place || 'dorm';
  const animation = 'campuswalk' + uid + '_' + view.visits.length + '_' + from + '_' + view.place;
  const frames = walkingFrames(from, view.place);
  const journey = { visits: [{ id: 'dorm' }, ...view.journey.visits] };
  const time = (view.pending ? view.last?.task.time : view.task?.time) || '22:15';
  const hour = Number(time.split(':')[0]);
  const timeOfDay = hour >= 20 ? 'night' : hour >= 17 ? 'sunset' : hour >= 12 ? 'afternoon' : 'morning';
  const avatarSrc = `${import.meta.env.BASE_URL}${activePetAvatar()}`;

  const map = (
    <div className={`day-map-canvas map-time-${timeOfDay} map-weather-${weather}`}>
      <CampusMapArt journey={journey} timeOfDay={timeOfDay} weather={weather} hiddenLabels={ids} />
      {!mini && target && view.task?.kind !== 'memory' && (
        <svg className="day-preview-line" viewBox="0 0 1000 640" aria-hidden="true">
          <polyline
            points={pathPoints(campusLeg(view.place, selected.place))}
            fill="none"
            stroke="#ffe3a2"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity=".72"
          />
          <polyline
            points={pathPoints(campusLeg(view.place, selected.place))}
            fill="none"
            stroke="#d88d26"
            strokeWidth="3.8"
            strokeDasharray="8 8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {ids.map((id) => {
        const [left, top] = CAMPUS_POSITIONS[id];
        const at = id === view.place;
        const choices = candidates.filter((c) => c.place === id);
        const active = selected?.place === id;
        const possible = choices.some((c) => c.available);
        return !mini && onPlace && choices.length ? (
          <button
            type="button"
            key={id}
            className={`day-pin ${at ? 'is-here' : ''} ${active ? 'is-selected' : ''}`}
            data-day-place={id}
            aria-pressed={active}
            aria-label={`查看${placeName(id)}的${choices.length}个决定${possible ? '' : '，本次条件不足'}`}
            style={{ left: left + '%', top: top + '%' }}
            onClick={() => onPlace(id)}
          >
            <i aria-hidden="true">{active ? '→' : at ? '●' : '+'}</i>
            <span>{placeName(id)}</span>
          </button>
        ) : (
          <span
            key={id}
            className={`day-map-visited ${at ? 'is-here' : ''} ${view.keepsake === id ? 'is-keepsake' : ''}`}
            style={{ left: left + '%', top: top + '%' }}
          >
            <i aria-hidden="true">{view.keepsake === id ? '✦' : at ? '●' : '✓'}</i>
            {placeName(id)}
          </span>
        );
      })}
      <style>{`@keyframes ${animation}{${frames}}`}</style>
      <div
        className="day-player-anchor"
        style={{ transform: `translate(${x}%,${y}%)`, animationName: moving && !mini && from !== view.place ? animation : undefined }}
        aria-hidden="true"
      >
        <div className="day-player day-player-token">
          <span className="day-player-pulse" />
          <span className="day-player-badge">
            <img src={avatarSrc} alt="" width="34" height="34" draggable="false" />
          </span>
        </div>
      </div>
      <div className="day-map-corner">
        <i aria-hidden="true" />
        <b>YOU ARE HERE</b>
        <span>{placeName(view.place)}</span>
      </div>
    </div>
  );

  return (
    <figure className={`day-map ${mini ? 'is-mini' : ''} ${moving ? 'is-moving' : 'is-still'}`} aria-label="十个决定发生的校园地图">
      {mini ? (
        map
      ) : (
        <CampusMapViewport
          focusPoint={[x, y]}
          label={`${time} · ${weather === 'rain' ? '雨中的校园' : timeOfDay === 'night' ? '晚灯初上' : timeOfDay === 'sunset' ? '傍晚校园' : '校园全图'}`}
        >
          {map}
        </CampusMapViewport>
      )}
      <figcaption>
        <span>
          {mini
            ? '从宿舍出发，每一个决定都在这张地图上发生。'
            : view.complete
              ? '实线是你真正选择过的路线，星标是今天的纪念。'
              : '点地点或行动卡，沿道路出发。实线已走，虚线预览。'}
        </span>
        {!mini && <small>校园示意 · 模拟一天</small>}
      </figcaption>
    </figure>
  );
}
