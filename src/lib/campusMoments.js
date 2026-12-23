import {QUESTIONS,isKnownOption} from './surveySchema.js';

export const MOMENTS={
  Q1:{line:'晚一点的灯光，也有你的落脚处。',title:'夜里还亮着的灯',mark:'月',color:'#686792'},Q2:{line:'这一次，复习节奏由你来定。',title:'期末前的一页',mark:'书',color:'#aa7a4e'},
  Q3:{line:'这一口日常，已经记下了。',title:'夜宵的约定',mark:'食',color:'#b47850'},Q4:{line:'想加入的热闹，你已经选好了。',title:'想加入的热闹',mark:'友',color:'#748967'},
  Q5:{line:'日子里的小计划，按自己的节奏来。',title:'口袋里的小计划',mark:'记',color:'#8c7a58'},Q6:{line:'这一幕，想留到毕业以后。',title:'想留住的大学',mark:'留',color:'#aa796c'},
  Q7:{line:'早晨这一幕，按你的时间开场。',title:'早八前的开场',mark:'早',color:'#b17c48'},Q8:{line:'操场上的这一刻，留给你自己。',title:'操场边的自己',mark:'动',color:'#578474'},
  Q9:{line:'给不顺心的日子，留一个停靠。',title:'不顺心时的停靠',mark:'歇',color:'#74869b'},Q10:{line:'这一帧，留给以后翻相册的自己。',title:'相册里的定格',mark:'影',color:'#9d7586'},
};
const sceneSpecs=[
  {id:'morning',questionId:'Q7',time:'07:50',label:'早八开场',title:'今天的第一幕，你会怎样出场？',sky:'#f2cfa4',ground:'#d9dfc2',ink:'#745639',choices:[
    [0,'前排，留给提前到的自己。','书'],[1,'铃声响起，刚好赶上这一幕。','跑'],[4,'你的清晨，有自己的开场时间。','晴'],
  ]},
  {id:'afternoon',questionId:'Q8',time:'17:40',label:'课后留白',title:'下课后的这段时间，镜头给谁？',sky:'#b9dcd8',ground:'#d8e6c1',ink:'#3c6e62',choices:[
    [0,'耳机一戴，这圈跑道只属于你。','跑'],[1,'球落地的声音里，还有队友的回应。','球'],[4,'今天，坐在树下看看也很好。','歇'],
  ]},
  {id:'night',questionId:'Q1',time:'22:30',label:'深夜收尾',title:'忙完一天，你想把结尾留在哪儿？',sky:'#797caa',ground:'#b7c7b9',ink:'#5b5b82',choices:[
    [1,'把最后一盏灯，留给还没翻完的那一页。','书'],[2,'晚风顺着跑道，把这一天吹慢一点。','跑'],[3,'从窗口接过一份热乎的收尾。','食'],
  ]},
];
export const THEATRE_SCENES=sceneSpecs.map(spec=>{
  const question=QUESTIONS.find(q=>q.id===spec.questionId);
  return {...spec,field:question.field,choices:spec.choices.map(([index,line,mark])=>({text:question.options[index].text,line,mark}))};
});
export function keepsakeMoments(answers){
  return ['Q6','Q8','Q10'].flatMap(id=>{const q=QUESTIONS.find(q=>q.id===id),text=answers?.[q.field];return isKnownOption(q.field,text)?[{id,field:q.field,answer:text,...MOMENTS[id]}]:[];});
}
const xml=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const lines=(text,length)=>{const chars=Array.from(text),result=[];for(let i=0;i<chars.length;i+=length)result.push(chars.slice(i,i+length).join(''));return result;};
export function keepsakeSvg(moment,caption=''){
  const question=QUESTIONS.find(q=>q.id===moment?.id);
  if(!question||!isKnownOption(question.field,moment.answer))throw new Error('请选择一条有效的校园片段。');
  const meta=MOMENTS[question.id],note=Array.from(typeof caption==='string'?caption.trim():'').slice(0,40).join('');
  const answer=lines(moment.answer,15).map((text,i)=>`<tspan x="78" y="${712+i*50}">${xml(text)}</tspan>`).join('');
  const words=lines(note||'这一幕，我想留给以后的自己。',19).map((text,i)=>`<tspan x="78" y="${904+i*40}">${xml(text)}</tspan>`).join('');
  const motif=question.id==='Q8'
    ? `<ellipse cx="450" cy="496" rx="236" ry="52" fill="none" stroke="#2c8a85" stroke-width="10" opacity=".48"/><ellipse cx="450" cy="496" rx="200" ry="34" fill="none" stroke="#fff9eb" stroke-width="3"/><ellipse cx="450" cy="496" rx="164" ry="20" fill="none" stroke="#e29a34" stroke-width="2.2" stroke-dasharray="10 8"/><path d="M580 412v-54l34 11-34 12" fill="#e59c34" stroke="#b97218" stroke-width="2.5" stroke-linejoin="round"/>`
    : question.id==='Q10'
      ? `<rect x="318" y="346" width="264" height="174" rx="18" fill="#fffdf6" fill-opacity=".86" stroke="#267b78" stroke-width="5"/><circle cx="450" cy="433" r="46" fill="#d7eee8" stroke="#267b78" stroke-width="5"/><circle cx="450" cy="433" r="24" fill="#fffaf0" stroke="#dc902c" stroke-width="3.5"/><path d="M354 346v-18h58v18" fill="#f7e2b4" stroke="#267b78" stroke-width="4" stroke-linejoin="round"/><path d="M542 374h18" stroke="#dc902c" stroke-width="5" stroke-linecap="round"/><path d="M450 403l5 22 22 5-22 5-5 22-5-22-22-5 22-5z" fill="#e29830" opacity=".88"/>`
      : `<path d="M236 516V330l110-34v-44l104-46 104 46v44l110 34v186z" fill="#fffdf7" fill-opacity=".9" stroke="#2a8682" stroke-width="3"/><path d="M214 334 450 250l236 84" fill="none" stroke="#c88322" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M450 206v28M402 516v-76a48 48 0 0 1 96 0v76" fill="#d7eee8" stroke="#2a8682" stroke-width="3"/><g fill="#e8b25a" opacity=".78"><rect x="278" y="364" width="44" height="48" rx="6"/><rect x="342" y="364" width="36" height="48" rx="6"/><rect x="522" y="364" width="36" height="48" rx="6"/><rect x="578" y="364" width="44" height="48" rx="6"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1160" viewBox="0 0 900 1160"><defs><linearGradient id="kp-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fffef9"/><stop offset="56%" stop-color="#f2faf6"/><stop offset="100%" stop-color="#e8f5ef"/></linearGradient><linearGradient id="kp-sky" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0%" stop-color="#fff4da"/><stop offset="52%" stop-color="#e2f3ee"/><stop offset="100%" stop-color="#c8e7df"/></linearGradient><radialGradient id="kp-sun" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffd584" stop-opacity=".95"/><stop offset="55%" stop-color="#f6c46a" stop-opacity=".35"/><stop offset="100%" stop-color="#f6c46a" stop-opacity="0"/></radialGradient></defs><rect width="900" height="1160" fill="url(#kp-bg)"/><rect x="26" y="26" width="848" height="1108" rx="22" fill="none" stroke="#2a8682" stroke-opacity=".34" stroke-width="2"/><rect x="36" y="36" width="828" height="1088" rx="16" fill="none" stroke="#d88f2a" stroke-opacity=".34" stroke-width="1.2"/><g font-family="Microsoft YaHei,PingFang SC,sans-serif"><text x="78" y="96" fill="#9a6418" font-size="19" font-weight="600" letter-spacing="3">CAMPUS INSIGHT · 我的晴空校园片段</text><text x="78" y="128" fill="#286666" font-size="17">${xml(meta.title)} / 来自我的问卷选择</text><g transform="translate(778 96)"><circle r="44" fill="#fffaf0" stroke="#d88f2a" stroke-width="2" stroke-dasharray="5 4"/><circle r="35" fill="none" stroke="#2a8682" stroke-opacity=".45" stroke-width="1.2"/><text y="-2" text-anchor="middle" fill="#1e5c5d" font-size="24" font-weight="700">${xml(meta.mark)}</text><text y="20" text-anchor="middle" fill="#a86a18" font-size="10" letter-spacing="1.5">KEEPSAKE</text></g><rect x="66" y="156" width="768" height="416" rx="18" fill="url(#kp-sky)" stroke="#2a8682" stroke-opacity=".22" stroke-width="1.5"/><circle cx="678" cy="242" r="108" fill="url(#kp-sun)"/><circle cx="678" cy="242" r="42" fill="#f7c86f" opacity=".88"/><path d="M126 306Q312 186 520 264T744 218" fill="none" stroke="#d88f2a" stroke-width="2.5" stroke-dasharray="6 8" opacity=".72"/><g transform="translate(744 218) rotate(-18)"><path d="M22 0-20-12-10 0-20 12Z" fill="#fffef9" stroke="#247875" stroke-width="2.2" stroke-linejoin="round"/><path d="M22 0-10 0" stroke="#d88f2a" stroke-width="1.8"/></g><path d="M66 492Q272 406 476 478T834 456V572H66Z" fill="#95cfc2" opacity=".48"/><path d="M66 518Q308 462 544 514T834 494V572H66Z" fill="#5daea0" opacity=".32"/>${motif}<g fill="#e8a43e" opacity=".72"><ellipse cx="182" cy="246" rx="9" ry="4" transform="rotate(-24 182 246)"/><ellipse cx="566" cy="204" rx="8" ry="3.5" transform="rotate(18 566 204)"/><ellipse cx="268" cy="306" rx="7" ry="3" transform="rotate(-12 268 306)"/></g><text x="78" y="644" fill="#9c671a" font-size="21" font-weight="600">${xml(meta.title)} · 实录片段</text><text fill="#174147" font-size="38" font-weight="600">${answer}</text><line x1="78" y1="836" x2="424" y2="836" stroke="#2a8682" stroke-opacity=".26" stroke-width="1.4"/><path d="M450 822l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#d88f2a"/><line x1="476" y1="836" x2="822" y2="836" stroke="#2a8682" stroke-opacity=".26" stroke-width="1.4"/><text fill="#385b5f" font-size="27">${words}</text><line x1="78" y1="1014" x2="822" y2="1014" stroke="#d88f2a" stroke-opacity=".28" stroke-width="1.2"/><text x="78" y="1056" fill="#236566" font-size="20" font-weight="600">自己选的一幕，自己写的一句话。</text><text x="78" y="1090" fill="#5b797c" font-size="16.5">个人校园记录 · 非测评结论 · 你的大学平行宇宙</text><text x="822" y="1090" text-anchor="end" fill="#a06a1c" font-size="15">海盐青瓷 × 月白青蓝 监制</text></g></svg>`;
}
export async function downloadKeepsake(moment,caption){
  const source=URL.createObjectURL(new Blob([keepsakeSvg(moment,caption)],{type:'image/svg+xml;charset=utf-8'}));
  try{
    const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('图片未能生成'));image.src=source;});
    const canvas=document.createElement('canvas');canvas.width=900;canvas.height=1160;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('图片未能生成');ctx.drawImage(image,0,0);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('图片未能生成')),'image/png'));
    const target=URL.createObjectURL(blob),a=document.createElement('a');a.href=target;a.download='campus-insight-我的校园片段.png';a.click();window.setTimeout(()=>URL.revokeObjectURL(target),1000);
  }finally{URL.revokeObjectURL(source);}
}
