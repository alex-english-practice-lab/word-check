// Diagnostic pilot, not a calibrated Vocabulary Size Test.
export const ALGORITHM = 'stratified-pilot-v1';
export const BANDS = [
  {id:'high', label:'较高词频 · Zipf ≥ 5', min:5},
  {id:'mid', label:'中等词频 · 4 ≤ Zipf < 5', min:4},
  {id:'low', label:'较低词频 · 3 ≤ Zipf < 4', min:3},
  {id:'rare', label:'低词频 · 0 < Zipf < 3', min:0}
];
const INITIAL = 8, EXTRA = 4;
export function shuffle(items, random=Math.random) {
  const result=items.slice();
  for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
  return result;
}
export function makeBank(source, frequencies) {
  const questions=new Map(source.questions.map(q=>[q.id,q])), seen=new Set();
  return frequencies.entries.map(entry=>{
    const q=questions.get(entry.id);
    if(!q||q.prompt_en!==entry.term||seen.has(entry.term)||!Number.isFinite(entry.zipf)||entry.zipf<=0||
      q.options?.length!==4||new Set(q.options.map(o=>o.id)).size!==4||new Set(q.options.map(o=>o.text)).size!==4||
      !q.options.some(o=>o.id===q.correct_option_id)||!['ready_for_pilot','context_checked_pilot'].includes(q.review_status))throw Error('Assessment bank invalid');
    seen.add(entry.term);
    return {id:q.id,word:q.prompt_en,band:BANDS.find(b=>entry.zipf>=b.min).id,
      options:q.options.map(o=>({...o})),correctId:q.correct_option_id};
  });
}
export function metadata(bank, version) {
  const bands=BANDS.map(b=>({...b,poolSize:bank.filter(q=>q.band===b.id).length}));
  return {version,algorithm:ALGORITHM,calibrated:false,unit:'题库词项',scope:'现有日常 Recognition 题库的单个小写英文词',
    poolSize:bank.length,bands,initialCount:bands.reduce((n,b)=>n+Math.min(INITIAL,b.poolSize),0),
    maxCount:bands.reduce((n,b)=>n+Math.min(INITIAL+EXTRA,b.poolSize),0),
    limitations:[
      '仅估计本题库中可识别的词项，不代表英语总词汇量；未校准，不能换算雅思、托福或 CEFR。',
      '词频来自 wordfreq 3.1.1 的词形统计，不是 BNC/COCA 千词族层级。词族可能包含 develop、development 等多个相关词；这里不按词族计数。',
      '题库偏重主题名词，基础高频词覆盖不足；中文阅读、猜测和重复练习都会影响结果。',
      '识别一个选项不证明会拼写、主动使用或掌握该词全部义项。',
      '现有题目可在公开练习题库查到，本测评不是保密考试。'
    ]};
}
function materialize(q, random, idFactory) {
  const options=shuffle(q.options,random).map(o=>({id:idFactory(),text:o.text,correct:o.id===q.correctId}));
  return {id:idFactory(),sourceId:q.id,word:q.word,band:q.band,options};
}
export function begin(bank,version,{random=Math.random,idFactory=()=>crypto.randomUUID(),now=new Date().toISOString()}={}) {
  const initial=[],reserve=[];
  for(const b of BANDS){const pool=shuffle(bank.filter(q=>q.band===b.id),random);initial.push(...pool.slice(0,INITIAL));reserve.push(...pool.slice(INITIAL,INITIAL+EXTRA))}
  return {version,algorithm:ALGORITHM,meta:metadata(bank,version),startedAt:now,completedAt:null,
    initialCount:initial.length,queue:shuffle(initial,random).map(q=>materialize(q,random,idFactory)),
    reserve:reserve.map(q=>materialize(q,random,idFactory)),answers:[],expanded:false,report:null};
}
function stats(state, band, initialOnly=false) {
  const questions=initialOnly?state.queue.slice(0,state.initialCount):state.queue;
  const ids=new Set(questions.filter(q=>q.band===band).map(q=>q.id));
  const answers=state.answers.filter(a=>ids.has(a.questionId));
  return {n:answers.length,correct:answers.filter(a=>a.correct).length,unknown:answers.filter(a=>a.optionId===null).length};
}
export function extraBands(state) {
  const rows=BANDS.map(b=>({id:b.id,...stats(state,b.id,true)}));
  return rows.filter((r,i)=>r.n&&((r.correct/r.n>0.2&&r.correct/r.n<0.9)||
    rows.slice(i+1).some(h=>h.n&&h.correct/h.n-r.correct/r.n>=0.25))).map(r=>r.id);
}
function wilson(c,n) {
  if(!n)return [0,1];
  const p=c/n,z=1.96,d=1+z*z/n,center=(p+z*z/(2*n))/d,half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
  return [Math.max(0,center-half),Math.min(1,center+half)];
}
export function report(state) {
  // Only the fixed first stage contributes to estimates. Outcome-dependent
  // follow-up questions are diagnostics, avoiding naive optional-stopping scores.
  let raw=0,adjusted=0,lower=0,upper=0;
  const bands=state.meta.bands.map(b=>{
    const initial=stats(state,b.id,true),all=stats(state,b.id),p=initial.n?initial.correct/initial.n:0;
    const wrong=initial.n-initial.correct-initial.unknown,[lo,hi]=wilson(initial.correct,initial.n);
    raw+=b.poolSize*p;adjusted+=b.poolSize*(initial.n?Math.max(0,(initial.correct-wrong/3)/initial.n):0);
    lower+=b.poolSize*lo;upper+=b.poolSize*hi;
    return {id:b.id,label:b.label,poolSize:b.poolSize,initial,...all,rate:all.n?all.correct/all.n:null};
  });
  const round=n=>Math.min(state.meta.poolSize,Math.max(0,Math.round(n/10)*10));
  const weak=bands.filter(b=>b.n&&b.rate<0.6);
  const inversion=bands.some((b,i)=>b.n&&bands.slice(i+1).some(h=>h.n&&h.rate-b.rate>=0.25));
  return {algorithm:state.algorithm,version:state.version,calibrated:false,scope:state.meta.scope,unit:state.meta.unit,
    poolSize:state.meta.poolSize,estimatedRecognized:round(raw),guessAdjusted:round(adjusted),
    samplingRange:[Math.max(0,Math.floor(lower/10)*10),Math.min(state.meta.poolSize,Math.ceil(upper/10)*10)],
    questionCount:state.answers.length,initialCount:state.initialCount,bands,
    ceiling:bands.every(b=>!b.n||b.rate>=0.9),
    durationSeconds:Math.max(0,Math.round((Date.parse(state.completedAt)-Date.parse(state.startedAt))/1000)),
    findings:[...(inversion?['本次呈现词频层级倒挂，可能来自抽样或主题熟悉度；不能据此确诊基础断层。']:[]),
      weak.length?'建议先复习：'+weak.map(b=>b.label).join('、')+'中的本题库词项，并补充基础词汇面测。':'本题库表现较好；建议用覆盖更广的词库复核。'],
    limitations:state.meta.limitations};
}
export function answer(state,{questionId,optionId},now=new Date().toISOString()) {
  const previous=state.answers.find(a=>a.questionId===questionId);
  if(previous){if(previous.optionId!==optionId)throw Error('已提交的答案不能修改');return state}
  if(state.report)throw Error('测试已结束');
  const q=state.queue[state.answers.length];
  if(!q||q.id!==questionId||!(optionId===null||q.options.some(o=>o.id===optionId)))throw Error('题目或选项无效，请恢复测试');
  const next=structuredClone(state);
  next.answers.push({questionId,optionId,correct:q.options.some(o=>o.id===optionId&&o.correct),answeredAt:now});
  if(next.answers.length===next.initialCount&&!next.expanded){
    const wanted=new Set(extraBands(next));next.queue.push(...next.reserve.filter(q=>wanted.has(q.band)));next.reserve=[];next.expanded=true;
  }
  if(next.answers.length===next.queue.length){next.completedAt=now;next.report=report(next)}
  return next;
}
export function publicSession(id,state) {
  const q=state.queue[state.answers.length];
  return {id,version:state.version,status:state.report?'completed':'in_progress',answered:state.answers.length,
    initialCount:state.initialCount,maxCount:state.meta.maxCount,stage:state.answers.length>=state.initialCount?'followup':'initial',
    question:q?{id:q.id,word:q.word,options:q.options.map(({id,text})=>({id,text}))}:null,
    report:state.report,startedAt:state.startedAt,completedAt:state.completedAt};
}
