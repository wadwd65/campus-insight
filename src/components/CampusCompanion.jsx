import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EGG_CLICKS, EGG_WINDOW_MS, EGG_GREET, EGG_NO_DATA } from '../lib/egg.js';
import { clampCompanionPosition, readCompanionPosition, restoreCompanionPosition, saveCompanionPosition, clearCompanionPosition } from '../lib/companionPosition.js';

const LINES = [
  '摸摸头~ 我可以在底边自由左右溜达，也可以按住把我拎起来哦！',
  '答题没有标准答案；想改主意，随时可以点右侧星瓣跳回去。',
  '走累了我就会坐下来晃晃腿，眼睛还会跟着你到处看呢~',
  '连续多点我几下，说不定还能翻出隐藏小彩蛋！',
];
const DAY_LINES = [
  '先点地图或行动卡预览，确认之后才出发。',
  '带来的工具、伞和同伴，会影响后面的去处。',
  '想改路线，可以在下方退回一个决定。',
  '地图一天不用加入圈子；正式填报再去班级/社团工具。',
];
const ROAM_KEY = 'campus-insight:companion-roam';
const PET_KEY = 'campus-insight:companion-pet';
const PET_SIZE_DESKTOP = 192;
const PETS = [
  { id: 'celadon', label: '海盐青瓷', dir: 'art/pet-celadon', greet: '海盐青瓷来换班啦~ 我可以在底边溜达、晃腿看你，也可以拎起来哦！' },
  { id: 'silver', label: '月白青蓝', dir: 'art/pet-silver', greet: '月白青蓝报到~ 你鼠标移到哪，我的视线就会轻轻跟到哪哦！' },
];
const STATIC_FRAMES = ['idle-half', 'idle-2', 'walk-anim', 'curious', 'pet-anim', 'yawn', 'happy-anim', 'lift-anim', 'sleep'];
const usePlacementEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
function storage() { try { return window.localStorage; } catch { return null; } }
function viewport() { return { width: window.innerWidth, height: window.innerHeight }; }
function currentPetSize() {
  if (typeof window === 'undefined') return PET_SIZE_DESKTOP;
  if (window.innerWidth <= 850) return 140;
  if (window.innerWidth <= 1100) return 164;
  return PET_SIZE_DESKTOP;
}
function sizeOf(element) {
  const fallback = currentPetSize();
  const box = element?.getBoundingClientRect();
  return { width: Math.max(box?.width || 0, fallback), height: Math.max(box?.height || 0, fallback) };
}
function readRoamPref() {
  const val = storage()?.getItem(ROAM_KEY);
  return val === 'off' ? false : true;
}
function readPetPref() {
  const val = storage()?.getItem(PET_KEY);
  return PETS.some((p) => p.id === val) ? val : 'celadon';
}

export default function CampusCompanion({ dock = null, moving = false, notice, eggData = null, mode = 'entry' }) {
  const [foldPreference, setFoldPreference] = useState(null);
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 850px)').matches);
  const folded = foldPreference ?? compact;
  const setFolded = (value) => setFoldPreference(value);

  const [roamOn, setRoamOn] = useState(readRoamPref);
  const [petId, setPetId] = useState(readPetPref);
  const [customLine, setCustomLine] = useState('');
  const [step, setStep] = useState(0);
  const [broken, setBroken] = useState(false);
  const [showLine, setShowLine] = useState(false);
  const [localBeat, setLocalBeat] = useState(0);
  const [dismissedNotice, setDismissedNotice] = useState(null);
  const [position, setPosition] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [bubblePosition, setBubblePosition] = useState(null);
  const [viewportRevision, setViewportRevision] = useState(0);
  const [eggOpen, setEggOpen] = useState(false);
  const [actionDone, setActionDone] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [footerNear, setFooterNear] = useState(false);

  // Full-body Plan B + High-FPS Animated WebP state machine:
  // 'idle' | 'curious' | 'walk' | 'sit' | 'pet' | 'happy' | 'lift' | 'yawn' | 'sleep'
  const [petAction, setPetAction] = useState('idle');
  const [blinkStage, setBlinkStage] = useState(0); // 0 = open, 1 = half-closed, 2 = closed (22 FPS smooth blink)
  const [reducedMotion, setReducedMotion] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  const [facing, setFacing] = useState(1);     // 1 = natural/right, -1 = walking left
  const [roamX, setRoamX] = useState(null);    // null => right anchor; number => bottom-edge left px
  const [walkDurMs, setWalkDurMs] = useState(0);
  const [squashKey, setSquashKey] = useState(0);

  const actionRef = useRef('idle');
  actionRef.current = petAction;
  const dragRef = useRef(false);
  dragRef.current = dragging;
  const roamXRef = useRef(null);
  roamXRef.current = roamX;
  const roamOnRef = useRef(true);
  roamOnRef.current = roamOn;
  const hoverRef = useRef(false);
  const lastCuriousAt = useRef(0);

  const container = useRef(null);
  const spriteRef = useRef(null);
  const message = useRef(null);
  const gesture = useRef(null);
  const currentPosition = useRef(null);
  const suppressClick = useRef(false);
  const stamps = useRef([]);
  const foldedState = useRef(false);
  foldedState.current = folded;

  const brainTimer = useRef(null);
  const frameTimer = useRef(null);
  const reactionTimer = useRef(null);
  const sleepyTimer = useRef(null);
  const yawnTimer = useRef(null);
  const dropTimer = useRef(null);
  const swingResetTimer = useRef(null);
  const noticeTimer = useRef(null);

  const baseUrl = import.meta.env.BASE_URL;
  const activePet = PETS.find((p) => p.id === petId) || PETS[0];
  const petDir = `${baseUrl}${activePet.dir}`;
  const fallbackSrc = `${baseUrl}art/mascot.webp`;
  const activeLines = mode === 'day' ? DAY_LINES : LINES;
  const noticeActive = Boolean(notice && notice.id !== dismissedNotice);
  const line = noticeActive ? notice.text : (customLine || activeLines[step % activeLines.length]);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 850px)');
    const update = () => setCompact(query.matches);
    query.addEventListener('change', update);
    const rmQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const updateRm = () => setReducedMotion(Boolean(rmQuery?.matches));
    rmQuery?.addEventListener?.('change', updateRm);
    return () => {
      query.removeEventListener('change', update);
      rmQuery?.removeEventListener?.('change', updateRm);
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const footer = document.querySelector('footer.product-footer');
    if (!footer) return undefined;
    const obs = new IntersectionObserver((entries) => {
      setFooterNear(entries.some((e) => e.isIntersecting));
    }, { threshold: 0.05 });
    obs.observe(footer);
    return () => obs.disconnect();
  }, [mode]);

  function triggerSquash() {
    setSquashKey((k) => k + 1);
  }

  function freezeWalkAtCurrentX() {
    if (actionRef.current === 'walk' && container.current && !currentPosition.current) {
      const box = container.current.getBoundingClientRect();
      setWalkDurMs(0);
      setRoamX(Math.round(box.left));
      setFacing(1);
    }
  }

  function playReaction(nextAction, ms = 1900, bounce = true) {
    window.clearTimeout(reactionTimer.current);
    window.clearTimeout(yawnTimer.current);
    freezeWalkAtCurrentX();
    setFacing(1);
    setPetAction(nextAction);
    setBlinkStage(0);
    if (bounce) triggerSquash();
    reactionTimer.current = window.setTimeout(() => {
      reactionTimer.current = null;
      if (!dragRef.current && actionRef.current === nextAction) {
        setPetAction('idle');
      }
    }, ms);
  }

  // Cheer happily when user answers a survey choice, then gently tuck the notice bubble after 3.8s
  useEffect(() => {
    window.clearTimeout(noticeTimer.current);
    if (notice?.id && !folded && !dragging) {
      playReaction('happy', 1800, true);
      const id = notice.id;
      noticeTimer.current = window.setTimeout(() => {
        setDismissedNotice((prev) => (prev === id ? prev : id));
      }, 3800);
    }
    return () => window.clearTimeout(noticeTimer.current);
  }, [notice?.id, folded]);

  // Smooth 4-step 22 FPS natural blink during idle (open -> half -> closed -> half -> open)
  // All cyclical actions (walk/sit/lift/pet/happy) run natively via 10-12 FPS Animated WebP!
  useEffect(() => {
    if (typeof window === 'undefined' || folded || broken || reducedMotion || petAction !== 'idle') {
      setBlinkStage(0);
      return undefined;
    }
    let alive = true;

    function scheduleBlink() {
      const wait = 3200 + Math.round(Math.random() * 2400);
      frameTimer.current = window.setTimeout(() => {
        if (!alive || actionRef.current !== 'idle') return;
        setBlinkStage(1); // half-closed (45ms)
        frameTimer.current = window.setTimeout(() => {
          if (!alive || actionRef.current !== 'idle') return;
          setBlinkStage(2); // fully closed (85ms)
          frameTimer.current = window.setTimeout(() => {
            if (!alive || actionRef.current !== 'idle') return;
            setBlinkStage(1); // half-open (45ms)
            frameTimer.current = window.setTimeout(() => {
              if (!alive) return;
              setBlinkStage(0); // fully open
              scheduleBlink();
            }, 45);
          }, 85);
        }, 45);
      }, wait);
    }

    setBlinkStage(0);
    scheduleBlink();
    return () => {
      alive = false;
      window.clearTimeout(frameTimer.current);
    };
  }, [petAction, folded, broken, reducedMotion]);

  // Autonomous full-width bottom-edge left & right roaming pool
  useEffect(() => {
    if (typeof window === 'undefined' || folded || broken) return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;
    let alive = true;

    function scheduleNextBehavior(initialDelay) {
      const wait = initialDelay ?? (4600 + Math.round(Math.random() * 3800));
      brainTimer.current = window.setTimeout(() => {
        if (!alive) return;
        const act = actionRef.current;
        if (
          document.hidden ||
          dragRef.current ||
          hoverRef.current ||
          act === 'happy' ||
          act === 'pet' ||
          act === 'yawn' ||
          act === 'sleep' ||
          act === 'lift' ||
          act === 'curious'
        ) {
          scheduleNextBehavior(3800);
          return;
        }
        const vw = window.innerWidth;
        const petW = currentPetSize();
        const canWalk = roamOnRef.current && !currentPosition.current && vw >= 760;
        const roll = Math.random();

        if (canWalk && roll < 0.58) {
          // Free full-width bottom-edge strolling from far-left to far-right!
          const minX = 24;
          const maxX = Math.max(minX + 80, vw - petW - 18);
          const span = maxX - minX;
          const curX = roamXRef.current ?? (container.current ? Math.round(container.current.getBoundingClientRect().left) : maxX);
          const clampedCur = Math.max(minX, Math.min(maxX, curX));
          const ratio = span > 0 ? (clampedCur - minX) / span : 1;
          const goLeft = ratio > 0.72 ? true : ratio < 0.28 ? false : Math.random() < 0.5;
          const maxStep = Math.max(160, Math.round(span * 0.62));
          const dist = Math.min(maxStep, 220 + Math.round(Math.random() * 340));
          const nextX = Math.max(minX, Math.min(maxX, goLeft ? clampedCur - dist : clampedCur + dist));
          const delta = nextX - clampedCur;
          if (Math.abs(delta) > 48) {
            const dur = Math.round(Math.abs(delta) * 20.8); // cozy ~48 px/s leisurely chibi stroll
            const startWalk = () => {
              if (!alive || dragRef.current || hoverRef.current) {
                scheduleNextBehavior(4800);
                return;
              }
              setFacing(delta >= 0 ? 1 : -1);
              setWalkDurMs(dur);
              setPetAction('walk');
              setRoamX(nextX);
              brainTimer.current = window.setTimeout(() => {
                if (!alive || dragRef.current || actionRef.current !== 'walk') return;
                setWalkDurMs(0);
                setFacing(1);
                setPetAction(Math.random() < 0.58 ? 'sit' : 'idle');
                scheduleNextBehavior(6500 + Math.round(Math.random() * 4000));
              }, dur + 80);
            };
            if (roamXRef.current === null) {
              setWalkDurMs(0);
              setRoamX(clampedCur);
              brainTimer.current = window.setTimeout(startWalk, 40);
            } else {
              startWalk();
            }
            return;
          }
        }

        if (act === 'idle' && roll < 0.70) {
          playReaction('curious', 2400, false);
          scheduleNextBehavior(5600 + Math.round(Math.random() * 3200));
        } else if (act !== 'sit' && roll < 0.88) {
          setFacing(1);
          setPetAction('sit');
          scheduleNextBehavior(6600 + Math.round(Math.random() * 3600));
        } else {
          setFacing(1);
          setPetAction('idle');
          scheduleNextBehavior(4600 + Math.round(Math.random() * 3200));
        }
      }, wait);
    }

    scheduleNextBehavior(3200);
    return () => {
      alive = false;
      window.clearTimeout(brainTimer.current);
    };
  }, [folded, broken, roamOn]);

  // Smooth GPU eye tracking (--eye-x / --eye-y / --head-tilt) + yawn -> sleep cycle
  // ZERO React setState on pointermove => zero re-renders & zero surrounding flicker!
  useEffect(() => {
    if (typeof window === 'undefined' || folded || broken) return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    function resetSleepy() {
      window.clearTimeout(sleepyTimer.current);
      window.clearTimeout(yawnTimer.current);
      sleepyTimer.current = window.setTimeout(() => {
        if (!document.hidden && !dragRef.current && !hoverRef.current && actionRef.current !== 'walk') {
          setFacing(1);
          setPetAction('yawn');
          yawnTimer.current = window.setTimeout(() => {
            if (!document.hidden && !dragRef.current && !hoverRef.current && actionRef.current === 'yawn') {
              setPetAction('sleep');
            }
          }, 2600);
        }
      }, 24000);
    }
    resetSleepy();

    function onMove(e) {
      resetSleepy();
      if (actionRef.current === 'sleep' || actionRef.current === 'yawn') {
        setPetAction('idle');
      }
      const stage = spriteRef.current;
      const boxEl = container.current;
      if (!stage || !boxEl || dragRef.current) return;
      const r = boxEl.getBoundingClientRect();
      // Approximate eye center (~38% down the 192px square for standing/sitting chibi)
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.38;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const damp = dist > 900 ? 0.65 : 1;
      const nx = Math.max(-1, Math.min(1, dx / 360)) * damp;
      const ny = Math.max(-1, Math.min(1, dy / 300)) * damp;
      stage.style.setProperty('--eye-x', `${(nx * 2.2).toFixed(2)}px`);
      stage.style.setProperty('--eye-y', `${(ny * 1.5).toFixed(2)}px`);
      stage.style.setProperty('--head-tilt', `${(nx * 2.0).toFixed(2)}deg`);
    }

    function onLeaveWindow() {
      const stage = spriteRef.current;
      if (!stage) return;
      stage.style.setProperty('--eye-x', '0px');
      stage.style.setProperty('--eye-y', '0px');
      stage.style.setProperty('--head-tilt', '0deg');
    }

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeaveWindow);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeaveWindow);
      window.clearTimeout(sleepyTimer.current);
      window.clearTimeout(yawnTimer.current);
    };
  }, [folded, broken]);

  function place(next, persist = false) {
    if (!container.current) return;
    const view = viewport(), size = sizeOf(container.current), safe = clampCompanionPosition(next, view, size);
    currentPosition.current = safe;
    setPosition(safe);
    if (persist) saveCompanionPosition(storage(), safe, view, size);
  }

  function finishDrag(event, cancelled = false) {
    const active = gesture.current;
    if (!active || (event && event.pointerId !== active.id)) return;
    gesture.current = null;
    setDragging(false);
    document.documentElement.classList.remove('pet-is-dragging');
    suppressClick.current = cancelled || active.moved;
    try { active.target.releasePointerCapture?.(active.id); } catch { /* ignore */ }
    if (spriteRef.current) spriteRef.current.style.setProperty('--drag-swing', '0deg');

    if (active.moved && currentPosition.current && container.current) {
      const view = viewport();
      const petW = currentPetSize();
      const box = container.current.getBoundingClientRect();
      if (roamOnRef.current && !cancelled) {
        const landedX = Math.max(20, Math.min(view.width - petW - 18, Math.round(box.left)));
        currentPosition.current = null;
        clearCompanionPosition(storage());
        setPosition(null);
        setWalkDurMs(0);
        setFacing(1);
        setRoamX(landedX);
        setDropping(true);
        setPetAction('idle');
        window.clearTimeout(dropTimer.current);
        dropTimer.current = window.setTimeout(() => {
          setDropping(false);
          triggerSquash();
        }, 280);
      } else {
        setFacing(1);
        setPetAction('idle');
        triggerSquash();
        saveCompanionPosition(storage(), currentPosition.current, view, sizeOf(container.current));
      }
    } else if (actionRef.current === 'lift') {
      setFacing(1);
      setPetAction('idle');
    }
  }

  usePlacementEffect(() => {
    const saved = readCompanionPosition(storage());
    const restored = restoreCompanionPosition(saved, viewport(), sizeOf(container.current));
    if (restored) { currentPosition.current = restored; setPosition(restored); }
    const resize = () => {
      finishDrag(null, true);
      if (roamXRef.current !== null) {
        const maxX = Math.max(20, window.innerWidth - currentPetSize() - 18);
        if (roamXRef.current > maxX) setRoamX(maxX);
      }
      if (currentPosition.current) {
        if (foldedState.current) setPosition(clampCompanionPosition(currentPosition.current, viewport(), sizeOf(container.current)));
        else place(currentPosition.current, true);
      }
      setViewportRevision((v) => v + 1);
    };
    const cancel = () => finishDrag(null, true);
    window.addEventListener('resize', resize);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', cancel);
      document.documentElement.classList.remove('pet-is-dragging');
      window.clearTimeout(reactionTimer.current);
      window.clearTimeout(dropTimer.current);
      window.clearTimeout(yawnTimer.current);
      window.clearTimeout(swingResetTimer.current);
      window.clearTimeout(noticeTimer.current);
      const active = gesture.current;
      gesture.current = null;
      try { active?.target.releasePointerCapture?.(active.id); } catch { /* ignore */ }
    };
  }, []);

  useEffect(() => { stamps.current = []; setEggOpen(false); setActionDone(false); setActionError(false); }, [eggData]);
  usePlacementEffect(() => {
    if (currentPosition.current) {
      if (folded) setPosition(clampCompanionPosition(currentPosition.current, viewport(), sizeOf(container.current)));
      else place(currentPosition.current, true);
    }
  }, [folded]);

  usePlacementEffect(() => {
    if (folded || !message.current || !container.current) return;
    const anchor = container.current.getBoundingClientRect(), box = message.current.getBoundingClientRect(), view = viewport();
    const width = Math.min(box.width || 226, view.width - 24);
    const height = box.height || (eggOpen ? 220 : 104);
    const petCenterX = anchor.left + anchor.width * 0.5;
    const preferred = petCenterX < view.width * 0.5
      ? anchor.right + 12
      : anchor.left - width - 12;
    const x = Math.max(12, Math.min(view.width - width - 12, preferred));
    const y = Math.max(56, Math.min(view.height - height - 18, anchor.bottom - height - 20));
    setBubblePosition({ x, y });
  }, [position, roamX, folded, eggOpen, showLine, noticeActive, notice, localBeat, eggData, viewportRevision, actionDone, actionError]);

  function startDrag(event) {
    if (event.isPrimary === false || (event.button !== undefined && event.button !== 0) || gesture.current) return;
    event.stopPropagation();
    document.documentElement.classList.add('pet-is-dragging');
    const box = container.current.getBoundingClientRect();
    suppressClick.current = false;
    gesture.current = {
      id: event.pointerId,
      target: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      x: box.left,
      y: box.top,
      moved: false,
    };
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* ignore */ }
  }

  function moveDrag(event) {
    const active = gesture.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.startX, dy = event.clientY - active.startY;
    if (!active.moved && Math.hypot(dx, dy) < 6) return;
    if (!active.moved) {
      active.moved = true;
      setDragging(true);
      try { window.getSelection?.()?.removeAllRanges?.(); } catch { /* ignore */ }
      setWalkDurMs(0);
      setFacing(1);
      setPetAction('lift');
    }
    const vx = event.clientX - active.lastX;
    active.lastX = event.clientX;
    if (spriteRef.current) {
      const deg = Math.max(-22, Math.min(22, -vx * 1.35));
      spriteRef.current.style.setProperty('--drag-swing', `${deg.toFixed(1)}deg`);
      window.clearTimeout(swingResetTimer.current);
      swingResetTimer.current = window.setTimeout(() => {
        spriteRef.current?.style.setProperty('--drag-swing', '0deg');
      }, 110);
    }
    event.preventDefault();
    event.stopPropagation();
    place({ x: active.x + dx, y: active.y + dy });
  }

  function resetPosition(event) {
    event?.stopPropagation();
    finishDrag(null, true);
    currentPosition.current = null;
    setPosition(null);
    setWalkDurMs(0);
    setFacing(1);
    setRoamX(null);
    setPetAction('idle');
    clearCompanionPosition(storage());
    triggerSquash();
  }

  function switchPet(event) {
    event?.stopPropagation();
    const idx = PETS.findIndex((p) => p.id === petId);
    const nextPet = PETS[(idx + 1) % PETS.length];
    setPetId(nextPet.id);
    setBroken(false);
    setCustomLine(nextPet.greet);
    setShowLine(true);
    setEggOpen(false);
    setDismissedNotice(notice?.id);
    setLocalBeat((v) => v + 1);
    try { storage()?.setItem(PET_KEY, nextPet.id); } catch { /* ignore */ }
    playReaction('happy', 1900, true);
  }

  function toggleRoam(event) {
    event?.stopPropagation();
    const next = !roamOn;
    setRoamOn(next);
    try { storage()?.setItem(ROAM_KEY, next ? 'on' : 'off'); } catch { /* ignore */ }
    if (!next && actionRef.current === 'walk') {
      freezeWalkAtCurrentX();
      setPetAction('sit');
    } else if (next && currentPosition.current) {
      const vw = window.innerWidth, petW = currentPetSize();
      const landedX = Math.max(24, Math.min(vw - petW - 18, Math.round(currentPosition.current.x)));
      currentPosition.current = null;
      clearCompanionPosition(storage());
      setPosition(null);
      setWalkDurMs(0);
      setRoamX(landedX);
    }
  }

  function moveWithKeys(event) {
    if (event.key === 'Home') { event.preventDefault(); resetPosition(); return; }
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const box = container.current.getBoundingClientRect(), distance = event.shiftKey ? 40 : 16;
    place({ x: box.left + direction[0] * distance, y: box.top + direction[1] * distance }, true);
  }

  function poke(event) {
    event.stopPropagation();
    const ignored = suppressClick.current;
    suppressClick.current = false;
    if (ignored && event.detail !== 0) return;
    const now = Date.now();
    stamps.current = [...stamps.current, now].filter((time) => now - time < EGG_WINDOW_MS);
    if (stamps.current.length >= EGG_CLICKS) {
      stamps.current = [];
      setEggOpen(true);
      setActionDone(false);
      setActionError(false);
      playReaction('happy', 2800, true);
    } else {
      playReaction('pet', 2000, true);
    }
    setCustomLine('');
    setStep((v) => v + 1);
    setShowLine(true);
    setLocalBeat((v) => v + 1);
    setDismissedNotice(notice?.id);
  }

  function handleMouseEnter() {
    hoverRef.current = true;
    const now = Date.now();
    if (
      !dragRef.current &&
      actionRef.current === 'idle' &&
      now - lastCuriousAt.current > 12000
    ) {
      lastCuriousAt.current = now;
      playReaction('curious', 1650, false);
    }
  }

  function closeMessage(event) {
    event?.stopPropagation();
    setShowLine(false);
    setEggOpen(false);
    setDismissedNotice(notice?.id);
  }

  function runEggAction(event) {
    event?.stopPropagation();
    try {
      eggData?.action?.run();
      if (eggData?.action?.kind === 'download') setActionDone(true);
      setActionError(false);
    } catch { setActionError(true); }
  }

  const dragEvents = {
    onPointerDown: startDrag,
    onPointerMove: moveDrag,
    onPointerUp: finishDrag,
    onPointerCancel: (event) => finishDrag(event, true),
    onLostPointerCapture: (event) => finishDrag(event, true),
  };

  // Determine active layer mode:
  // - reducedMotion => static idle 3-layer frame only (zero animation)
  // - idle open eyes => 3-layer eye-tracking (idle-eye-base + idle-eye-pupils + idle-eye-lids)
  // - idle blinking => 22 FPS 4-step half-blink (idle-half / idle-2)
  // - sit => 10 FPS Animated WebP swinging legs + 3-layer eye-tracking on locked head!
  // - walk/lift/pet/happy => 9.1-11.8 FPS native Animated WebP!
  const isIdleLiveEyes = reducedMotion || (petAction === 'idle' && blinkStage === 0);
  const isSitLiveEyes = !reducedMotion && petAction === 'sit';
  const activeStatic =
    isIdleLiveEyes || isSitLiveEyes ? null :
    petAction === 'idle' ? (blinkStage === 1 ? 'idle-half' : 'idle-2') :
    petAction === 'walk' ? 'walk-anim' :
    petAction === 'lift' ? 'lift-anim' :
    petAction === 'pet' ? 'pet-anim' :
    petAction === 'happy' ? 'happy-anim' :
    petAction; // 'curious' | 'yawn' | 'sleep'

  const posStyle = position
    ? { left: position.x, top: position.y, right: 'auto', bottom: 'auto', transition: 'none' }
    : roamX !== null
      ? { left: roamX, right: 'auto', bottom: 4, top: 'auto', transition: walkDurMs > 0 ? `left ${walkDurMs}ms linear` : 'transform .32s ease' }
      : undefined;

  const isLeftEdge = (position ? position.x : roamX !== null ? roamX : 999) < 240;

  // A folded companion belongs in the home header. It must not cover the
  // controls below when the viewport or a saved drag position changes.
  if (folded && dock) {
    return createPortal(
      <button type="button" className="pet-docked" onClick={() => setFolded(false)}>打开同行小人</button>,
      dock
    );
  }

  return (
    <aside
      ref={container}
      data-mode={mode}
      data-pet-id={activePet.id}
      data-pet-action={petAction}
      className={`campus-companion campus-companion--pet ${moving ? 'is-moving' : 'is-still'} ${folded ? 'is-folded' : ''} ${dragging ? 'is-dragging' : ''} ${position ? 'has-position' : ''} ${isLeftEdge ? 'is-left-edge' : ''} ${footerNear && !position && !dragging ? 'is-footer-clear' : ''}`}
      style={posStyle}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => { hoverRef.current = false; }}
      aria-label="校园同行小人"
    >
      {folded ? (
        <button type="button" className="companion-reopen" onClick={(e) => { e.stopPropagation(); setFolded(false); }}>
          打开同行小人
        </button>
      ) : (
        <div className={`pet-drop-wrap${dropping ? ' is-dropping' : ''}`}>
          <div className="companion-tools" onPointerDown={(e) => e.stopPropagation()}>
            <button type="button" className="companion-switch" onClick={switchPet} title={`当前：${activePet.label}，点击切换另一只小桌宠`}>
              换一只 ↻
            </button>
            <button type="button" className="companion-roam" onClick={toggleRoam} title="开启或暂停小人在底边自由左右漫步">
              {roamOn ? '漫步:开' : '漫步:关'}
            </button>
            <button type="button" className="companion-drag" {...dragEvents} onKeyDown={moveWithKeys} aria-label="移动小人：按住拎起拖动，Home归位" title="按住把我拎起来拖动，松手会弹落回底边">
              拎起
            </button>
            <button type="button" className="companion-reset" onClick={resetPosition} aria-label="小人回到原位">
              归位
            </button>
            <button type="button" className="companion-hide" onClick={(e) => { closeMessage(e); setFolded(true); }} aria-label="收起同行小人">
              收起 −
            </button>
          </div>
          <button
            type="button"
            className="companion-hit"
            {...dragEvents}
            onClick={poke}
            aria-label="和校园小桌宠互动"
            title="点一下摸头害羞 · 按住拎起晃腿 · 连续点击有隐藏彩蛋"
          >
            <span className="companion-breath">
              <span className={`companion-pose pet-pose pet-act-${petAction}`}>
                {broken ? (
                  <img src={fallbackSrc} alt="" width="192" height="192" draggable="false" />
                ) : (
                  <span
                    ref={spriteRef}
                    className={`pet-sprite-stage${facing < 0 ? ' is-flip' : ''}${petAction === 'lift' ? ' is-lifted' : ''}`}
                    aria-hidden="true"
                  >
                    <span className="pet-squash-box" data-sq={squashKey > 0 ? (squashKey % 2) : undefined}>
                      <span className="pet-tilt-box">
                        {/* Standing idle 3-layer live eye tracking */}
                        <img
                          className={`pet-frame${isIdleLiveEyes ? ' is-on' : ''}`}
                          src={`${petDir}/idle-eye-base.webp`}
                          alt=""
                          width="192"
                          height="192"
                          draggable="false"
                          onError={() => setBroken(true)}
                        />
                        <img
                          className={`pet-frame pet-eye-pupils${isIdleLiveEyes ? ' is-on' : ''}`}
                          src={`${petDir}/idle-eye-pupils.webp`}
                          alt=""
                          width="192"
                          height="192"
                          draggable="false"
                        />
                        <img
                          className={`pet-frame${isIdleLiveEyes ? ' is-on' : ''}`}
                          src={`${petDir}/idle-eye-lids.webp`}
                          alt=""
                          width="192"
                          height="192"
                          draggable="false"
                        />

                        {/* Sitting 10 FPS Animated WebP swinging legs + 3-layer live eye tracking */}
                        <img
                          className={`pet-frame${isSitLiveEyes ? ' is-on' : ''}`}
                          src={`${petDir}/sit-anim-eye-base.webp`}
                          alt=""
                          width="192"
                          height="192"
                          draggable="false"
                        />
                        <img
                          className={`pet-frame pet-eye-pupils${isSitLiveEyes ? ' is-on' : ''}`}
                          src={`${petDir}/sit-eye-pupils.webp`}
                          alt=""
                          width="192"
                          height="192"
                          draggable="false"
                        />
                        <img
                          className={`pet-frame${isSitLiveEyes ? ' is-on' : ''}`}
                          src={`${petDir}/sit-eye-lids.webp`}
                          alt=""
                          width="192"
                          height="192"
                          draggable="false"
                        />

                        {/* Crisp 0ms-switched full-body action & micro-expression frames */}
                        {STATIC_FRAMES.map((fname) => (
                          <img
                            key={fname}
                            className={`pet-frame${activeStatic === fname ? ' is-on' : ''}`}
                            src={`${petDir}/${fname}.webp`}
                            alt=""
                            width="192"
                            height="192"
                            draggable="false"
                          />
                        ))}
                      </span>
                    </span>

                    {/* Expressive floating emotes */}
                    {petAction === 'sleep' && <span className="cr-emote cr-zzz">zZ</span>}
                    {petAction === 'happy' && <span className="cr-emote cr-spark">✦</span>}
                    {petAction === 'pet' && <span className="cr-emote cr-heart">♡</span>}
                    {petAction === 'curious' && <span className="cr-emote cr-curious">?</span>}
                    {petAction === 'walk' && <span className="cr-emote cr-note">♪</span>}
                    {petAction === 'lift' && <span className="cr-emote cr-sweat">💧</span>}
                  </span>
                )}
              </span>
            </span>
            <span className="companion-name">校园小桌宠</span>
          </button>
          {(eggOpen || noticeActive || showLine) && (() => {
            const bubbleEl = (
              <div
                ref={message}
                className={`companion-message companion-message--peek ${eggOpen ? 'companion-egg' : ''}`}
                style={bubblePosition ? { left: bubblePosition.x, top: bubblePosition.y, right: 'auto', bottom: 'auto', transform: 'none' } : undefined}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <strong>{eggOpen ? '发现隐藏彩蛋' : `校园小桌宠 · ${activePet.label}`}</strong>
                {eggOpen ? (
                  <>
                    <p role="status">{EGG_GREET}</p>
                    <p className="companion-egg-quip">{eggData?.quip || EGG_NO_DATA}</p>
                    {eggData?.action && (
                      <button type="button" className="companion-egg-action" onClick={runEggAction}>
                        {actionDone ? '已下载档案 ↓' : eggData.action.label}
                      </button>
                    )}
                    {actionError && <p role="alert">刚才没能完成，请再试一次。</p>}
                  </>
                ) : (
                  <p role={showLine && !noticeActive ? 'status' : undefined} aria-live={showLine && !noticeActive ? 'polite' : 'off'}>
                    {line}
                  </p>
                )}
                <button type="button" className="companion-dismiss" aria-label="关闭同行提示" onClick={closeMessage}>×</button>
              </div>
            );
            return typeof document !== 'undefined' ? createPortal(bubbleEl, document.body) : bubbleEl;
          })()}
        </div>
      )}
    </aside>
  );
}
