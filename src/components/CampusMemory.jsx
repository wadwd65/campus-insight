import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { memoryFor } from '../lib/campusMemory.js';
import { campusUrl } from '../lib/siteNavigation.js';
import './campus-memory.css';

const canWalk = () => typeof window !== 'undefined' &&
  window.matchMedia?.('(min-width: 761px) and (pointer: fine), (min-width: 1025px)')?.matches;
const photoFor = key => (import.meta.env.BASE_URL || '/') + 'art/memory/' + key + '.jpg';

// An HTML response alone says nothing about WebGL. Wait for this destination's
// first frame, and recover if the renderer fails later or the context is lost.
function VisitScene({ view, walk }) {
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const frame = useRef(null);
  const failed = state === 'failed';
  const photo = photoFor(view.key);
  useEffect(() => {
    const iframe = frame.current;
    if (!iframe || !walk || failed) return;
    let observer, closed = false;
    const fail = () => { if (!closed) setState('failed'); };
    const timer = setTimeout(fail, 18000);
    const connect = () => {
      if (closed) return;
      observer?.disconnect();
      const doc = iframe.contentDocument;
      if (doc?.URL === 'about:blank') return;
      const runtime = doc?.getElementById('runtime');
      if (!runtime || !doc.getElementById('scene') || doc.body.dataset.mobile==='true') return fail();
      const check = () => {
        if (closed) return;
        if (runtime.dataset.visitError) return fail();
        if (runtime.dataset.visit === view.key && doc.querySelector('#scene canvas')) {
          clearTimeout(timer);
          setState('ready');
        }
      };
      observer = new MutationObserver(check);
      observer.observe(runtime,{attributes:true,attributeFilter:['data-visit','data-visit-error']});
      check();
    };
    iframe.addEventListener('load',connect);
    if (iframe.contentDocument?.readyState === 'complete') connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      observer?.disconnect();
      iframe.removeEventListener('load',connect);
    };
  }, [view.key, walk, failed, attempt]);
  return <div className="visit-stage">
    {walk && !failed && <iframe ref={frame} key={attempt} title={view.place + ' · 第一人称漫游'}
      src={campusUrl(import.meta.env.BASE_URL,view.key)} referrerPolicy="no-referrer"
      onError={() => setState('failed')} />}
    {walk && state === 'loading' && <div className="visit-loading" role="status">
      <img src={photo} alt="" /><span>正在走进{view.place}…</span>
    </div>}
    {(!walk || failed) && <figure>
      <img src={photo} alt={view.place + '的三维场景'} />
      <figcaption>
        <strong>{view.title}</strong><p>{view.photoLine || view.line}</p>
        <small>{failed ? '漫游暂时未能打开，已显示校园留影。' : '这张留影来自 3D 校园。电脑端可进入这里漫步。'}</small>
        {walk && failed && <button type="button" onClick={()=>{setState('loading');setAttempt(n=>n+1)}}>重试 3D 漫游</button>}
      </figcaption>
    </figure>}
  </div>;
}

function MemoryViewer({ views, start, back, onClose }) {
  const dialog = useRef(null);
  const [walk, setWalk] = useState(canWalk);
  const [index, setIndex] = useState(start);
  const view = views[index];
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    const resize = () => setWalk(canWalk());
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      element.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  return createPortal(
    <dialog ref={dialog} className="campus-visit" aria-labelledby={id}
      onCancel={e => { e.preventDefault(); onClose(); }}>
      <header>
        <button type="button" onClick={onClose}>← {back}</button>
        {views.length>1 ? <label className="visit-switch"><span id={id}>沿途取景</span>
          <select aria-label="切换沿途地点" value={index} onChange={e=>setIndex(Number(e.target.value))}>
            {views.map((stop,i)=><option key={stop.key} value={i}>{i+1} / {views.length}　{stop.nearby?'附近 · ':''}{stop.place}</option>)}
          </select>
        </label> : <strong id={id}>{view.place}</strong>}
        <small>自由参观，不改变回答和分数</small>
      </header>
      <VisitScene key={view.key+(walk?'-walk':'-photo')} walk={walk} view={view} />
    </dialog>, document.body
  );
}

// Only the open destination owns a renderer. No route or answer is sent to 3D.
function VisitButton({ views, start=0, back, label, className, children }) {
  const trigger = useRef(null);
  const [open,setOpen] = useState(false);
  return <>
    <button type="button" ref={trigger} className={className} aria-haspopup="dialog" aria-label={label} onClick={()=>setOpen(true)}>
      {children}
    </button>
    {open && <MemoryViewer views={views} start={start} back={back} onClose={()=>{
      setOpen(false);
      requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
    }} />}
  </>;
}

export function RouteVisit({route, origin, back, compact=false}) {
  if(!route)return null;
  const {views,start,nearby,exact}=route;
  const view=views[start];
  const caption=nearby?'附近的取景点':exact?origin:'沿途可回看的地点';
  return <VisitButton views={views} start={start} back={back} className={'route-visit'+(compact?' is-compact':'')}>
    {!compact && <img loading="lazy" src={photoFor(view.key)} alt="" width="124" height="85" />}
    <span className="route-visit-copy">
      <small>{caption}{views.length>1 && ' · 可回看 '+views.length+' 处'}</small>
      <strong>{view.place}</strong>
    </span>
    <span className="route-visit-action"><span className="memory-desktop">走进 3D</span><span className="memory-handheld">看留影</span><i aria-hidden="true"> →</i></span>
  </VisitButton>;
}

export default function CampusMemory({ answers }) {
  const view = memoryFor(answers);
  if (!view) return null;
  return (
    <div className="memory-postcard">
      <VisitButton views={[view]} back="返回我的档案" label={'回到' + view.place + '，查看校园留影与漫游'}>
        <span className="memory-photo">
          <img src={photoFor(view.key)} loading="lazy" width="1060" height="662" alt="" />
          <span className="memory-place">{view.place}</span>
        </span>
        <span className="memory-caption">
          <span className="memory-quote">毕业那天，你选了「{view.choice}」</span>
          <strong>{view.title}</strong>
          <span>{view.line}</span>
          <span className="memory-link"><span className="memory-desktop">走进这段回忆 · 3D 漫游</span><span className="memory-handheld">放大校园留影</span><span aria-hidden="true">→</span></span>
        </span>
      </VisitButton>
    </div>
  );
}
