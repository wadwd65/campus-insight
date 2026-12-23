import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BONUS_STAMP_LETTERS,
  COURIERS,
  CURATED_LETTERS,
  POST_SEALS,
  SKY_STAMPS,
  deleteMyLetter,
  exportPostcardPng,
  findSealOrStamp,
  readMyLetters,
  readSkyStamps,
  saveMyLetter,
} from '../lib/campusPost.js';

function PostSealIcon({ id, size = 22 }) {
  if (id === 'envelope') {
    return (
      <svg className="post-seal-svg" width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect x="3" y="6.5" width="22" height="15" rx="3" fill="#fffaf0" stroke="#247c78" strokeWidth="1.5" />
        <path d="M4.2 8.2 14 15.6l9.8-7.4" stroke="#247c78" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4.5 20 10.6 14.8M23.5 20 17.4 14.8" stroke="#247c78" strokeWidth="1" strokeOpacity=".35" strokeLinecap="round" />
        <rect x="19.5" y="9" width="3.2" height="3.6" rx=".7" fill="#f4d89e" stroke="#c88322" strokeWidth=".8" />
        <circle cx="14" cy="15.4" r="2.7" fill="#e59a32" stroke="#fff9eb" strokeWidth="1" />
        <circle cx="14" cy="15.4" r=".9" fill="#fffdf6" />
      </svg>
    );
  }
  if (id === 'blossom') {
    return (
      <svg className="post-seal-svg" width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        {[0, 72, 144, 216, 288].map((deg) => (
          <path
            key={deg}
            d="M14 13.8 C11.4 10.2 10.4 5.4 12.6 4.2 C13.4 3.8 13.8 4.8 14 5.5 C14.2 4.8 14.6 3.8 15.4 4.2 C17.6 5.4 16.6 10.2 14 13.8 Z"
            fill="#fbd4ca"
            fillOpacity=".78"
            stroke="#c96f64"
            strokeWidth="1.2"
            strokeLinejoin="round"
            transform={`rotate(${deg} 14 14)`}
          />
        ))}
        <circle cx="14" cy="14" r="2.4" fill="#e89e34" />
        <circle cx="14" cy="14" r=".9" fill="#fffdf4" />
      </svg>
    );
  }
  if (id === 'clover') {
    return (
      <svg className="post-seal-svg" width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M14 14.5 C14.2 19.2 16 22.4 19 24.4" stroke="#247c78" strokeWidth="1.5" strokeLinecap="round" />
        {[0, 90, 180, 270].map((deg) => (
          <path
            key={deg}
            d="M14 13.4 C10.6 9.8 10 5.4 12.6 4.6 C13.5 4.3 13.9 5.3 14 6.1 C14.1 5.3 14.5 4.3 15.4 4.6 C18 5.4 17.4 9.8 14 13.4 Z"
            fill="#8dd8c3"
            fillOpacity=".76"
            stroke="#227975"
            strokeWidth="1.2"
            strokeLinejoin="round"
            transform={`rotate(${deg - 12} 14 13.6)`}
          />
        ))}
        <circle cx="14" cy="13.6" r="1.7" fill="#e59b32" />
      </svg>
    );
  }
  if (id === 'sailboat') {
    return (
      <svg className="post-seal-svg" width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M13.5 4.6 18.8 6.4 13.5 8.2 Z" fill="#e69a30" />
        <path d="M13.5 5.2 C10.2 9.4 7.6 13 6.2 16.4 L13.5 16.4 Z" fill="#b7e5db" fillOpacity=".82" stroke="#247c78" strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M13.5 5.6 C17.8 8.8 20.6 12.6 21.8 16.4 L13.5 16.4 Z" fill="#fce4b2" fillOpacity=".9" stroke="#c88322" strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M4.6 18.4 Q14 19.6 23.4 18.4 C22.2 21.2 19.6 22.4 14 22.4 C8.4 22.4 5.8 21.2 4.6 18.4 Z" fill="#3a928d" fillOpacity=".78" stroke="#1e6664" strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M4.2 24.4 Q9 23.1 14 24.4 T23.8 24.4" stroke="#d48c28" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="post-seal-svg" width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M14 4 16.5 11.2 24 14 16.5 16.8 14 24 11.5 16.8 4 14 11.5 11.2 Z" fill="#f7dca4" stroke="#c88322" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

export default function CampusNote({ inline = false, stamps = null, stampPulse = 0, onLaunchNote = null }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('letters'); // 'letters' | 'stamps'
  const [index, setIndex] = useState(0);
  const [courierId, setCourierId] = useState('celadon');
  const [draft, setDraft] = useState('');
  const [sealId, setSealId] = useState('envelope');
  const [myLetters, setMyLetters] = useState([]);
  const [localStamps, setLocalStamps] = useState([]);
  const [showMine, setShowMine] = useState(false);
  const [statusTip, setStatusTip] = useState('');
  const trigger = useRef(null);

  const activeStamps = stamps ?? localStamps;
  const stampSet = useMemo(() => new Set(activeStamps), [activeStamps]);
  const baseUrl = import.meta.env.BASE_URL;

  useEffect(() => {
    setMyLetters(readMyLetters());
    if (stamps === null) setLocalStamps(readSkyStamps());
  }, [stamps]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    window.addEventListener('keydown', close, true);
    return () => window.removeEventListener('keydown', close, true);
  }, [open]);

  // Build available letter deck: curated + unlocked hidden-stamp bonus letters + user's own sent letters
  const deck = useMemo(() => {
    const list = [...CURATED_LETTERS];
    if (stampSet.has('sun')) list.push(BONUS_STAMP_LETTERS.sun);
    if (stampSet.has('gradcap')) list.push(BONUS_STAMP_LETTERS.gradcap);
    if (stampSet.has('fireworks')) list.push(BONUS_STAMP_LETTERS.fireworks);
    if (activeStamps.length >= SKY_STAMPS.length) list.push(BONUS_STAMP_LETTERS.all);
    return list;
  }, [stampSet, activeStamps.length]);

  const currentLetter = deck[index % deck.length] || CURATED_LETTERS[0];
  const displayCourier = COURIERS[courierId] || COURIERS[currentLetter.courier] || COURIERS.celadon;

  function cycleLetter() {
    const nextIdx = (index + 1) % deck.length;
    setIndex(nextIdx);
    const nextLetter = deck[nextIdx];
    if (nextLetter?.courier) setCourierId(nextLetter.courier);
    setStatusTip('');
  }

  function switchCourier() {
    setCourierId((prev) => (prev === 'celadon' ? 'silver' : 'celadon'));
    setStatusTip('');
  }

  function handleExport(text = currentLetter.text, tag = currentLetter.tag, useSeal = sealId) {
    const ok = exportPostcardPng({
      text,
      tag,
      courierId: displayCourier.id,
      stampId: useSeal,
      stampCount: activeStamps.length,
    });
    setStatusTip(ok ? '明信片 PNG 已保存至本机下载目录 ↗' : '当前环境暂不支持导出图片');
  }

  function handleSendPaperPlane(event) {
    event.preventDefault();
    const clean = draft.trim();
    if (!clean) {
      setStatusTip('先写一句话，再折成纸飞机寄向晴空吧~');
      return;
    }
    const updatedLetters = saveMyLetter({ text: clean, shapeId: sealId, courier: displayCourier.id });
    setMyLetters(updatedLetters);
    setDraft('');

    if (onLaunchNote) {
      const rect = trigger.current?.getBoundingClientRect();
      const clientX = rect ? rect.left + rect.width * 0.5 : null;
      const clientY = rect ? rect.top + rect.height * 0.5 : null;
      setOpen(false);
      onLaunchNote({
        text: clean,
        shapeId: sealId,
        courierId: displayCourier.id,
        clientX,
        clientY,
        flyOut: true,
      });
    } else {
      setShowMine(true);
      setStatusTip('已收入本机「我的来信夹」，回到序章还能折成纸飞机飞向天际 ✈');
    }
  }

  function handleReplayFromAlbum(stamp) {
    if (!stampSet.has(stamp.id)) return;
    if (onLaunchNote) {
      const rect = trigger.current?.getBoundingClientRect();
      setOpen(false);
      onLaunchNote({
        text: '',
        shapeId: stamp.id,
        courierId: displayCourier.id,
        clientX: rect ? rect.left + rect.width * 0.5 : null,
        clientY: rect ? rect.top + rect.height * 0.5 : null,
      });
    } else if (BONUS_STAMP_LETTERS[stamp.id]) {
      const idx = deck.findIndex((item) => item.id === BONUS_STAMP_LETTERS[stamp.id].id);
      if (idx >= 0) {
        setIndex(idx);
        setTab('letters');
      }
    }
  }

  function handleReflyMine(item) {
    if (onLaunchNote) {
      const rect = trigger.current?.getBoundingClientRect();
      setOpen(false);
      onLaunchNote({
        text: item.text,
        shapeId: item.shapeId,
        courierId: item.courier,
        clientX: rect ? rect.left + rect.width * 0.5 : null,
        clientY: rect ? rect.top + rect.height * 0.5 : null,
        flyOut: true,
      });
    } else {
      handleExport(item.text, '我的晴空来信', item.shapeId);
    }
  }

  function handleDeleteMine(id) {
    setMyLetters(deleteMyLetter(id));
  }

  return (
    <div className={`campus-note${inline ? ' campus-note--inline' : ''}`}>
      <button
        ref={trigger}
        className="campus-note-trigger"
        data-stamp-pulse={stampPulse > 0 ? (stampPulse % 2) : undefined}
        type="button"
        aria-label="打开校园来信"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="20" height="20" viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path d="m3 12 22-8-8 22-4-10-10-4Zm10 4L25 4" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
        <span>校园来信</span>
        {activeStamps.length > 0 && (
          <em className="campus-note-badge" aria-label={`已收集 ${activeStamps.length} 枚晴空邮戳`}>
            {activeStamps.length}/{SKY_STAMPS.length}
          </em>
        )}
      </button>

      {open && (
        <section className="campus-note-paper campus-post-card" aria-label="一封校园来信">
          <div className="campus-note-top">
            <span className="campus-post-kicker">CAMPUS POST · 晴空邮局</span>
            <button
              type="button"
              className="campus-post-close"
              aria-label="收起校园来信"
              onClick={() => { setOpen(false); trigger.current?.focus(); }}
            >
              ×
            </button>
          </div>

          <div className="campus-post-tabs" role="tablist" aria-label="校园来信功能切换">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'letters'}
              className={tab === 'letters' ? 'is-active' : ''}
              onClick={() => { setTab('letters'); setStatusTip(''); }}
            >
              来信 · 寄纸飞机
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'stamps'}
              className={tab === 'stamps' ? 'is-active' : ''}
              onClick={() => { setTab('stamps'); setStatusTip(''); }}
            >
              晴空集邮 {activeStamps.length}/{SKY_STAMPS.length}
            </button>
          </div>

          {tab === 'letters' ? (
            <div className="campus-post-body">
              <div className="campus-post-courier">
                <img
                  className="campus-post-avatar"
                  src={`${baseUrl}${displayCourier.avatar}`}
                  alt=""
                  width="36"
                  height="36"
                  draggable="false"
                />
                <div className="campus-post-courier-meta">
                  <strong>{displayCourier.name} · {displayCourier.role}</strong>
                  <small>{currentLetter.tag}</small>
                </div>
                <button type="button" className="campus-post-mini-btn" onClick={switchCourier}>
                  换邮差 ↻
                </button>
              </div>

              <div className="campus-post-letterbox">
                <h2>留给路过的你</h2>
                <p key={currentLetter.id} aria-live="polite">{currentLetter.text}</p>
                <div className="campus-note-bottom">
                  <span>{String((index % deck.length) + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}</span>
                  <div className="campus-post-actions">
                    <button type="button" onClick={() => handleExport()}>存明信片 ↓</button>
                    <button type="button" onClick={cycleLetter}>再读一张 ↗</button>
                  </div>
                </div>
              </div>

              <form className="campus-post-compose" onSubmit={handleSendPaperPlane}>
                <label className="campus-post-compose-label" htmlFor={`campus-post-input-${inline ? 'in' : 'op'}`}>
                  写一句折成纸飞机寄向晴空（仅存本机）
                </label>
                <input
                  id={`campus-post-input-${inline ? 'in' : 'op'}`}
                  type="text"
                  maxLength={42}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="比如：这学期也要好好去图书馆看落日…"
                />
                <div className="campus-post-compose-row">
                  <div className="campus-post-seals" role="group" aria-label="选择寄信专属图案">
                    {POST_SEALS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        className={`campus-post-seal${sealId === st.id ? ' is-picked' : ''}`}
                        onClick={() => setSealId(st.id)}
                        title={`${st.name} · ${st.hint}`}
                      >
                        <PostSealIcon id={st.id} size={22} />
                        <span>{st.short || st.name}</span>
                      </button>
                    ))}
                  </div>
                  <button type="submit" className="campus-post-send">
                    {onLaunchNote ? '折成纸飞机寄出 ✈' : '存入来信夹 ✈'}
                  </button>
                </div>
              </form>

              {statusTip && <p className="campus-post-status" role="status">{statusTip}</p>}

              {myLetters.length > 0 && (
                <div className="campus-post-mine">
                  <button
                    type="button"
                    className="campus-post-mine-toggle"
                    onClick={() => setShowMine((v) => !v)}
                  >
                    {showMine ? '收起' : '展开'}我的来信夹（{myLetters.length}）
                  </button>
                  {showMine && (
                    <ul className="campus-post-mine-list">
                      {myLetters.map((item) => {
                        const st = findSealOrStamp(item.shapeId);
                        return (
                          <li key={item.id}>
                            <span className="campus-post-mine-text">
                              <PostSealIcon id={st.id} size={15} /> {item.text}
                            </span>
                            <span className="campus-post-mine-ops">
                              <button type="button" onClick={() => handleReflyMine(item)} title={onLaunchNote ? '再次放飞这封信' : '导出明信片'}>
                                {onLaunchNote ? '重飞 ✈' : '存图 ↓'}
                              </button>
                              <button type="button" onClick={() => handleDeleteMine(item.id)} aria-label="删除这条来信">×</button>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="campus-post-stamps-wrap">
              <p className="campus-post-stamps-intro">
                {activeStamps.length >= SKY_STAMPS.length
                  ? '✦ 已集齐全部 8 枚晴空邮戳！隐藏纪念信已加入来信夹。'
                  : '点击中央纸飞机画图自动盖章；快速连点 ×3 / ×5 / ×7 解锁隐藏大图形与专属来信。'}
              </p>
              <div className="campus-post-stamp-grid">
                {SKY_STAMPS.map((st) => {
                  const unlocked = stampSet.has(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={`campus-post-stamp${unlocked ? ' is-unlocked' : ' is-locked'}${st.hidden ? ' is-hidden-tier' : ''}`}
                      disabled={!unlocked}
                      onClick={() => handleReplayFromAlbum(st)}
                      title={unlocked ? (onLaunchNote ? `点击再次放飞「${st.name}」` : `已收集：${st.name}`) : st.hint}
                    >
                      <span className="stamp-icon" aria-hidden="true">{unlocked ? st.icon : (st.hidden ? '?' : st.icon)}</span>
                      <strong>{unlocked ? st.name : (st.hidden ? '隐藏邮戳' : st.name)}</strong>
                      <small>{unlocked ? (onLaunchNote ? '点我重飞 ✈' : '已盖章 ✓') : st.hint}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
