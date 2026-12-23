import { RouteVisit } from './CampusMemory.jsx';
import { visitRoute } from '../lib/campusVisits.js';
import {readSurveyDraft} from '../lib/surveyDraft.js';
import {dayAnswerStatus} from '../lib/daySurveyBridge.js';
import {buildDaySurveyBridge} from '../lib/daySurveyBridge.js';
import {useEffect,useMemo,useRef,useState} from 'react';
import {DAY_EVENT,readDay,dayView,saveDay,chooseDay,continueDay,rewindDay,newDay,placeName,dayCaption,dayText} from '../lib/campusDay.js';
import {dayStorage} from './CampusDayEntry.jsx';
import {useExperience} from './ExperienceSettings.jsx';
import {downloadText} from '../lib/exportProfile.js';
import CampusDayMap from './CampusDayMap.jsx';
import CampusDayTimeline from './CampusDayTimeline.jsx';
const BAG={notes:'笔记',partner:'同伴',tool:'小工具',shelter:'避雨点',umbrella:'伞',ticket:'手绘小票',melody:'合奏',photo:'现场照片',helped:'一起救场'};
function Stats({view}){return <div className="day-resources" aria-label="本次模拟资源"><span><small>精力</small><b>{view.energy}<i>/5</i></b></span><span><small>模拟餐券</small><b>{view.coins}</b></span><span><small>现在在</small><strong>{placeName(view.place)}</strong></span></div>;}
function Bag({view}){return <div className="day-bag" aria-label="这次拿到的物品与同行"><span>随身带着</span>{view.flags.size?[...view.flags].map(flag=><b key={flag}>{BAG[flag]}</b>):<small>还没有准备；接下来的选择会留下东西。</small>}</div>;}
export default function CampusDay({scope='guest',onExit,onComplete,onGoQuiz}){
 const [loaded]=useState(()=>readDay(dayStorage(),scope)),[progress,setProgress]=useState(loaded.progress),[available,setAvailable]=useState(loaded.available),[selected,setSelected]=useState(null),[inspect,setInspect]=useState(null),[confirm,setConfirm]=useState(null),[note,setNote]=useState('');
 const view=useMemo(()=>dayView(progress),[progress]),heading=useRef(null),confirmHeading=useRef(null),mapColumn=useRef(null),{moving,setStoryCue}=useExperience();
 const sceneIndex=view.pending?view.steps.length-1:view.steps.length,rain=progress.variant===0&&[4,5].includes(sceneIndex);
 useEffect(()=>{const cue={label:rain?'午后阵雨 · 路线等待你的决定':'地图中的校园一天',mood:rain?'rain':'campus',weather:rain?'rain':'dry',effect:'none',musicScene:rain?'story-rain':sceneIndex<3?'story-start':sceneIndex<7?'story-workshop':'story-live',eventKey:'day:'+sceneIndex};setStoryCue(cue);return()=>setStoryCue(null);},[sceneIndex,rain,setStoryCue]);
 useEffect(()=>{
  heading.current?.focus({preventScroll:true});
  if(progress.history.length&&window.matchMedia('(max-width: 850px)').matches){
   heading.current?.closest('article')?.scrollIntoView({block:'start',behavior:'instant'});
  }
 },[progress.history.length,progress.pending]);
 useEffect(()=>{if(confirm){confirmHeading.current?.focus();confirmHeading.current?.scrollIntoView({block:'center',behavior:'instant'});}},[confirm]);
 function commit(next){setProgress(next);setSelected(null);setInspect(null);setConfirm(null);setNote('');setAvailable(saveDay(dayStorage(),scope,next));window.dispatchEvent(new Event(DAY_EVENT));}
 function choose(id){if(view.pending||view.complete)return;const choice=view.task.choices.find(c=>c.id===id&&c.available);if(!choice)return;setSelected(choice);setInspect(choice.place);setNote('');}
 useEffect(()=>{
  if(!selected)return;
  const footer=heading.current?.closest('article')?.querySelector('.day-action-footer');
  if(footer && footer.getBoundingClientRect().bottom>window.innerHeight){
   footer.scrollIntoView({block:'nearest',behavior:moving?'smooth':'instant'});
  }
 },[selected]);
 function depart(){if(!selected)return;try{commit(chooseDay(progress,selected.id));}catch{setNote('这个决定暂时不能执行，请选另一种方案。');}}
 function rewind(index){setConfirm({kind:'rewind',index});}
 function applyConfirm(){if(confirm.kind==='rewind')commit(rewindDay(progress,confirm.index));else commit(newDay(1-progress.variant));}
 function inspectPlace(id){
  const choices=view.task?.choices.filter(choice=>choice.place===id&&choice.available)||[];
  if(choices.length===1)choose(choices[0].id);
  else {setInspect(id);setSelected(null);setNote(choices.length>1?'这里有不止一种行动，请在行动卡中选择。':'这里本次条件不足，看看行动卡上的说明。');}
  if(window.matchMedia('(max-width: 850px)').matches){
   window.requestAnimationFrame(()=>heading.current?.closest('article')?.scrollIntoView({block:'start',behavior:'instant'}));
  }
 }
 const returnToMap=<button type="button" className="day-show-map" onClick={()=>{mapColumn.current?.scrollIntoView({block:'start',behavior:'instant'});mapColumn.current?.focus({preventScroll:true});}}>查看地图 · 当前在{placeName(view.place)} <span aria-hidden="true">↑</span></button>;
 const selectedChoices=inspect&&!selected?view.task?.choices.filter(choice=>choice.place===inspect):null;
 return <section className={`campus-day ${rain?'has-rain':''}`} aria-label="在校园地图里做十个决定"><header className="day-heading"><div><span>校园一天</span><h1>把这一天，走成你的样子。</h1><p>在地图上选去处，做十个决定。部分行动会给出建议，问卷由你确认。</p></div><button type="button" className="story-text-button" onClick={onExit}>先存着，回首页 ↗</button></header>
  <div className="day-status-bar"><span>{progress.variant===0?'今日剧本 · 午后阵雨':'今日剧本 · 晴天留白'}</span><b>{view.complete?'10个决定，已收好':`第 ${progress.history.length+(view.pending?0:1)} / 10 个决定`}</b><span role="status">{!available?'本机暂时不能存档；离开可能丢失。':loaded.recovered&&!progress.history.length?'旧存档无法读取，已安全回到开场。':'本机自动存档 · 随时能接着走'}</span></div>
  <CampusDayTimeline progress={progress} view={view} onRewind={rewind}/>
  {onGoQuiz&&progress.history.length>0&&<button type="button" className="day-survey-transfer" onClick={()=>onGoQuiz(progress)}>带着已有选择，去核对校园问卷 →</button>}<div className="day-workspace"><aside className="day-map-column" ref={mapColumn} tabIndex={-1}><Stats view={view}/><CampusDayMap view={view} weather={rain?'rain':'clear'} selected={selected} onPlace={inspectPlace} moving={moving}/><Bag view={view}/></aside>
  <div className="day-decision-column">{view.complete?<article className="day-finale"><span className="day-time">22:15 / DAY COMPLETE</span>{returnToMap}<h2 ref={heading} tabIndex={-1}>{dayCaption(progress)}</h2><p>九次行动已经连成路线。第十个决定，把「{placeName(view.keepsake)}」留下作封面。</p><div className="day-keepsake"><span aria-hidden="true">✦</span><div><small>今天的纪念章</small><b>{placeName(view.keepsake)}</b></div></div><RouteVisit route={visitRoute(view.visits.map(v=>v.place),view.keepsake)} origin="再走一段" back="回到校园一天" />
    <p>可以回到下方任意一站，试试另一条路。</p><button type="button" className="day-confirm" onClick={()=>onComplete(progress)}>收好路线，看看这一天 →</button><button type="button" className="story-text-button" onClick={()=>setConfirm({kind:'reset'})}>换成{progress.variant===0?'晴天':'阵雨'}，重新过一天</button></article>
   :view.pending?<article className="day-consequence"><span className="day-time">{view.last.task.time} / 已到达{placeName(view.place)}</span>{returnToMap}<h2 ref={heading} tabIndex={-1}>{view.last.choice.label}</h2><p>{view.last.choice.reply}</p><DaySurveyImpact progress={progress}/><div className="day-aftermath"><b>地图已更新</b><span>现在在{placeName(view.place)} · 精力{view.energy}/5 · 还剩{view.coins}枚餐券</span></div><button type="button" className="day-confirm" onClick={()=>commit(continueDay(progress))}>接着走 · {view.task.time} →</button><button type="button" className="story-text-button" onClick={()=>rewind(progress.history.length-1)}>刚才选错了，退回这个决定</button></article>
   :<article className={`day-question kind-${view.task.kind}`}><div className="day-question-meta"><span className="day-time">{view.task.time} / 决定 {progress.history.length+1}</span><span>{view.task.kind==='memory'?'回看地图':'当前位置 · '+placeName(view.place)}</span></div>{returnToMap}<h2 ref={heading} tabIndex={-1}>{view.task.title}</h2><p>{view.task.text}</p><div className="day-action-cards" aria-label="现在可以做的决定">{view.task.choices.map((choice,index)=><button type="button" key={choice.id} data-day-choice={choice.id} aria-pressed={selected?.id===choice.id} disabled={!choice.available} className={`${selected?.id===choice.id?'is-selected':''} ${selectedChoices?.some(c=>c.id===choice.id)?'is-inspected':''}`} onClick={()=>choose(choice.id)}><span className="day-action-top"><i aria-hidden="true">{String(index+1).padStart(2,'0')}</i><b>{choice.label}</b><em>{selected?.id===choice.id?'✓':'↗'}</em></span><span>{choice.available?choice.line:choice.locked}</span><small>{placeName(choice.place)}{choice.energy?` · 精力${choice.energy>0?'+':''}${choice.energy}`:''}{choice.coins?` · 餐券${choice.coins}`:''}</small></button>)}</div>{selected&&<DaySurveyImpact progress={chooseDay(progress,selected.id)} preview/>}<div className="day-action-footer"><div className="day-selection" role="status">{note||(!selected?'先选地图上的地点或行动卡，确认后才出发。':view.task.kind==='memory'?`准备把${placeName(selected.place)}留作封面，不增加虚构行程。`:`准备前往${placeName(selected.place)}。虚线预览已出现，确认才会出发。`)}</div><button type="button" className="day-confirm" disabled={!selected} onClick={depart}>{view.task.kind==='memory'?'盖上纪念章，收好这一天':selected?'就这样，'+selected.label:'选好去处，再出发'} <span aria-hidden="true">→</span></button></div></article>}
  </div></div>
  {view.steps.length>0&&<section className="day-route-log" aria-label="已发生的决定和改线入口"><div><h2>你的决定，已经在路上。</h2><p>可以退回任意一站改选，后续决定会清除并重新走，避免保留不可能的路线。</p></div><ol>{view.steps.map((step,index)=><li key={step.task.id}><button type="button" onClick={()=>rewind(index)} data-day-rewind={index}><small>{step.task.time} / {index+1}</small><strong>{placeName(step.choice.place)}</strong><span>{step.choice.label}</span><b>改这个决定 ↶</b></button></li>)}</ol></section>}
  {confirm&&<section className="day-reset-panel" role="group" aria-label="确认重新走路线"><h3 ref={confirmHeading} tabIndex={-1}>{confirm.kind==='rewind'?'从这里改一条路？':'换一种天气，重新开始？'}</h3><p>{confirm.kind==='rewind'?`保留前${confirm.index}个决定；从第${confirm.index+1}个起重新选择，之后的行程、精力和物品也会重新计算。`:'本次十个决定会清空。旧版网站和圈子真实答卷不受影响。'}</p><button type="button" className="day-confirm" onClick={applyConfirm}>确认，重新走这一段</button><button type="button" className="story-text-button" onClick={()=>setConfirm(null)}>保留现在的路线</button></section>}
 </section>;
}
function DaySurveyImpact({progress,preview=false}) {
 const bridge=buildDaySurveyBridge(progress),last=dayView(progress).last;
 const links=bridge?.links.filter(link=>link.source.step===progress.history.length&&link.source.choice===last?.choice.id)||[];
 if(!links.length)return null;
 return <aside className="day-survey-impact" aria-label="这次行动会怎样影响问卷"><b>{preview?'确认这个选择后，将带入问卷':'这次选择已关联问卷'}</b>{links.map(link=><p key={link.id}><span>{link.field}</span>{link.value?`建议「${link.value}」`:'需要你补充真实情况'}</p>)}<small>最终答案可在问卷里核对和修改。</small></aside>;
}
export function CampusDayResult({progress,onBack,onGoQuiz,answers,scope=''}){
 const view=dayView(progress),[saved,setSaved]=useState(false);
 if(!view.complete)return null;
 const bridge=buildDaySurveyBridge(progress);
 const draft=readSurveyDraft(undefined,scope)?.answers;
 const chosen=draft && Object.keys(draft).length ? draft : (answers || {});
 const summary=dayAnswerStatus(bridge,chosen);
 return <section className="day-result" aria-label="这次校园一天的路线回顾">
  <span className="day-time">ONE DAY / 10 DECISIONS</span>
  <h1>{dayCaption(progress)}</h1>
  <p>十个决定连成了现在这张路线图，每一站都能回看，也能回去改走另一条路。</p>
  <div className="day-next-step">
   <div><small>下一步 / 回到真实的你</small><h2>把这一天，带回校园问卷。</h2><p>{summary}</p></div>
   <button type="button" className="day-confirm" onClick={onGoQuiz}>带入这些选择，核对问卷并生成个人档案 ↗</button>
  </div>
  <RouteVisit route={visitRoute(view.visits.map(v=>v.place),view.keepsake)} origin="今天的纪念章" back="回到路线回顾" />
  <CampusDayMap view={view}/><Stats view={view}/><Bag view={view}/>
  <div className="day-result-actions">
   <button type="button" onClick={onBack}>回到地图，改一个决定 →</button>
   <button type="button" onClick={()=>{downloadText('校园行迹-我的地图一天.txt',dayText(progress),'text/plain;charset=utf-8');setSaved(true);}}>保存这一天的路线小记 ↓</button>
  </div>
  {saved&&<p role="status">路线小记已生成，请在浏览器下载中查看。</p>}
  <div className="day-recap"><h2>把今天再走一遍。</h2>{view.steps.map((step,index)=><article key={step.task.id}><span>{step.task.time} / {String(index+1).padStart(2,'0')}</span><h3>{step.choice.label}</h3><p>{step.choice.reply}</p></article>)}</div>
  <div className="day-rules-note"><b>路线是模拟体验，问卷请按真实习惯核对。</b><p>游戏行动会带出可修改的问卷建议。核对并补充十题后，再统一生成个人解读和图表。加入圈子后，答卷也需要你明确确认提交。</p></div>
 </section>;
}
