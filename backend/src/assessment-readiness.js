import data from '../data/assessment-readiness.v1.json' with {type:'json'};
import {shuffle} from './assessment-adaptive-v2.js';
export const EXTENSION_VERSION=data.version;
export const EXTENSION_POLICY=Object.freeze({perDimension:2,familyCount:3,stopMisses:3});
export const READINESS_POLICY=Object.freeze({minimumApplicationAnswers:3,weakApplicationRate:1/3,minimumFoundationAnswers:3,weakFoundationRate:1/3,enoughApplicationCorrect:5,enoughFamilies:2});
export const DIMENSIONS=[
 {id:'context',label:'语境词义',action:'优先练习句中词义：每天选 5 个学术或日常场景词，写出本句含义，再与另一义项对照。'},
 {id:'paraphrase',label:'同义替换',action:'优先练习题干与原文的同义替换：每次配对 5 组表达，并标出意思未变的部分。'},
 {id:'collocation',label:'常见搭配',action:'优先整块学习常见搭配，如 take measures、pose a risk；用完整短句练习，避免只记单词中文。'}
];
export function validateExtension(source=data){
 const ids=new Set();
 const check=q=>{if(!q.id||ids.has(q.id)||!q.context||!q.prompt||!Array.isArray(q.choices)||q.choices.length!==4||q.choices.some(x=>typeof x!=='string'||!x.trim())||new Set(q.choices).size!==4)throw Error('Application bank invalid');ids.add(q.id)};
 for(const d of DIMENSIONS){const pool=source.applications.filter(q=>q.dimension===d.id);if(pool.length<3)throw Error('Application dimension coverage insufficient');pool.forEach(check)}
 if(source.applications.some(q=>!DIMENSIONS.some(d=>d.id===q.dimension)))throw Error('Unknown application dimension');
 if(source.families.length<EXTENSION_POLICY.familyCount)throw Error('Family coverage insufficient');
 const familyIds=new Set(),members=new Set();
 for(const f of source.families){
  if(!f.id||familyIds.has(f.id)||!Array.isArray(f.members)||f.members.length!==2||f.members[0]!==f.head||f.items.length!==2)throw Error('Family bank invalid');familyIds.add(f.id);
  for(const member of f.members){if(!/^[a-z]+$/.test(member)||members.has(member))throw Error('Family member invalid');members.add(member)}
  if(f.items[0].role!=='base'||f.items[1].role!=='derived'||f.items.some((q,i)=>q.word!==f.members[i]))throw Error('Family pair invalid');f.items.forEach(check);
 }
 return source;
}
export function extensionPlan({random=Math.random,idFactory=()=>crypto.randomUUID()}={}){
 validateExtension();
 const families=shuffle(data.families,random).slice(0,EXTENSION_POLICY.familyCount),words=families.flatMap(f=>f.members);
 // Do not let an earlier paraphrase question teach a sampled family member.
 const eligible=q=>!words.some(w=>new RegExp('\\b'+w+'\\b','i').test([q.context,q.prompt,...q.choices].join(' ')));
 const pools=DIMENSIONS.map(d=>shuffle(data.applications.filter(q=>q.dimension===d.id&&eligible(q)),random).slice(0,EXTENSION_POLICY.perDimension));
 if(pools.some(p=>p.length!==EXTENSION_POLICY.perDimension))throw Error('Application pool overlaps selected families');
 const application=[];for(let n=0;n<EXTENSION_POLICY.perDimension;n++)for(const pool of pools)application.push({...pool[n],kind:'application'});
 const pairItems=role=>shuffle(families,random).map(f=>({...f.items.find(q=>q.role===role),kind:'family',familyId:f.id,familyHead:f.head}));
 const queue=[...application,...pairItems('base'),...pairItems('derived')].map(q=>({id:idFactory(),sourceId:q.id,contentVersion:data.version,revision:q.revision||1,kind:q.kind,
  ...(q.dimension?{dimension:q.dimension}:{}),...(q.familyId?{familyId:q.familyId,familyHead:q.familyHead,role:q.role}:{}),
  displayVersion:2,displayKind:q.dimension==='paraphrase'?'paraphrase':q.dimension==='collocation'?'collocation':'context',
  prompt:q.prompt,context:q.context,...(q.word?{word:q.word}:{}),
  options:shuffle(q.choices.map((text,i)=>({text,correct:i===0})),random).map(o=>({id:idFactory(),...o}))}));
 return {queue,families:families.map(f=>({id:f.id,head:f.head,members:f.members.slice()})),excludedWords:words,
  policy:{...EXTENSION_POLICY},reportPolicy:{...READINESS_POLICY},reportPolicyVersion:'readiness-heuristic-v3-original',version:data.version,answers:[],missStreak:0,stopReason:null};
}
function tally(questions,answers){const ids=new Set(questions.map(q=>q.id)),a=answers.filter(x=>ids.has(x.questionId));return {n:a.length,correct:a.filter(x=>x.correct).length,unknown:a.filter(x=>x.optionId===null).length}}
export function readinessReport(recognition,extension){
 const policy=extension.reportPolicy;
 const application=DIMENSIONS.map(d=>{const s=tally(extension.queue.filter(q=>q.dimension===d.id),extension.answers);return {...d,...s,planned:extension.policy.perDimension,
  status:s.n<extension.policy.perDimension?'insufficient':s.correct===s.n?'supported':s.correct===0?'priority':'developing'}});
 const families=extension.families.map(f=>{
  const parts=Object.fromEntries(['base','derived'].map(role=>{const q=extension.queue.find(q=>q.familyId===f.id&&q.role===role),a=extension.answers.find(a=>a.questionId===q.id);return [role,!a?'not_tested':a.correct?'correct':a.optionId===null?'unknown':'wrong']}));
  const complete=Object.values(parts).every(p=>p!=='not_tested');
  return {...f,...parts,complete,status:!complete?'incomplete':parts.base==='correct'&&parts.derived==='correct'?'both_recognized':parts.base==='correct'||parts.derived==='correct'?'partial':'not_demonstrated'};
 });
 const familyProfile={unit:'受测基础词＋派生词配对组',planned:families.length,completed:families.filter(f=>f.complete).length,
  bothRecognized:families.filter(f=>f.status==='both_recognized').length,partial:families.filter(f=>f.status==='partial').length,
  notDemonstrated:families.filter(f=>f.status==='not_demonstrated').length,incomplete:families.filter(f=>!f.complete).length,
  families,limitation:'仅计本次受测的词族配对组；两词都答对不代表掌握整个词族，不外推英语总词族量。'};
 const n=application.reduce((v,d)=>v+d.n,0),correct=application.reduce((v,d)=>v+d.correct,0),complete=application.every(d=>d.status!=='insufficient');
 const high=recognition.bands.find(b=>b.id==='high'),mid=recognition.bands.find(b=>b.id==='mid');
 const foundationLow=high?.n>=policy.minimumFoundationAnswers&&high.correct/high.n<=policy.weakFoundationRate;
 const foundationSupported=high?.outcome==='promoted'&&mid?.outcome==='promoted';
 let status='inconclusive',label='暂时还不能判断够不够用',explanation='应用题证据不足，需要补做语境词义、同义替换与搭配确认。';
 if(n>=policy.minimumApplicationAnswers&&correct/n<=policy.weakApplicationRate){status='needs_support';label='词汇应用可能还不够用';explanation='本次应用题多处未能正确识别，词汇很可能妨碍理解题干或材料，建议先补强下面的短板。'}
 else if(complete&&foundationLow&&correct>=policy.enoughApplicationCorrect){explanation='基础词识别与应用题表现不一致，建议换一组题或由教师复核，暂不作够用判断。'}
 else if(complete&&foundationSupported&&correct>=policy.enoughApplicationCorrect&&application.every(d=>d.correct>=1)&&familyProfile.completed===extension.policy.familyCount&&familyProfile.bothRecognized>=policy.enoughFamilies){
  status='enough';label='所测阅读词汇应用初步够用';explanation='本次语境、替换和搭配总体能应付，可开始雅思阅读材料训练，再用完整文章检查是否仍被关键词卡住。';
 }else if(complete){status='borderline';label='基本能应付，但仍有短板';explanation='本次已表现出部分应用能力，尚有需要巩固或补测的环节。先按下面的优先项练习，再用完整阅读任务复核。'}
 const priorities=[];
 if(foundationLow)priorities.push({area:'基础词义',action:'先补常见词的核心义项：从短句中识别意思，再逐步加入同义改写。'});
 for(const d of [...application].filter(d=>d.status==='priority'||d.status==='developing').sort((a,b)=>a.correct-b.correct))priorities.push({area:d.label,action:d.action});
 if(families.some(f=>f.status==='partial'||f.status==='not_demonstrated'))priorities.push({area:'词族与派生词',action:'把报告中未完整识别的基础词和派生词成组学习，分别写一条短句；同时练习词义和词性变化。'});
 if(application.some(d=>d.status==='insufficient'))priorities.push({area:'补足应用证据',action:'本次有应用维度未测完，先补做短篇阅读和同义替换题，避免把未测试当成不会。'});
 if(familyProfile.incomplete)priorities.push({area:'补足词族证据',action:'本次词族题未测完，补测基础词和派生词，确认是否只认得其中一种形式。'});
 if(!priorities.length)priorities.push({area:'迁移到完整阅读',action:'进入一篇雅思风格文章练习，记录真正影响理解的陌生词和同义替换，再针对这些词复习；不必优先追逐冷僻词。'});
 return {readiness:{status,label,explanation,scope:'仅推测书面阅读中的词汇应用是否够用，不代表整个雅思考试的准备程度。',confidence:'初步判断 · 证据有限',
  evidence:`应用题 ${correct}/${n}；`+(familyProfile.completed?`完整配对识别 ${familyProfile.bothRecognized}/${familyProfile.completed} 组已完成词族。`:'词族配对尚未完成。'),
  untested:['听力中的声音识别','口语和写作的主动用词','完整文章理解与阅读速度'],priorities:priorities.slice(0,3)},application,familyProfile};
}
