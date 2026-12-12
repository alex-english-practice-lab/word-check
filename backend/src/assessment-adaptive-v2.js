// Evidence-only adaptive pilot. Frequency is not calibrated item difficulty.
import * as legacy from './assessment-legacy.js';
import revisions from '../data/assessment-recognition-revisions.v1.json' with {type:'json'};
export const RECOGNITION_VERSION=revisions.version;
export const ALGORITHM = 'adaptive-evidence-v2';
export const BANDS = legacy.BANDS;
export const shuffle = legacy.shuffle;
export const POLICY = Object.freeze({promoteStreak:4,stopMisses:3,maxPerBand:10,animalPerBand:1,animalTotal:2,topicPerBand:2,topicTotal:6});
const animalCategories = /Mammals|Farm Animals|Birds|Aquatic Animals|Reptiles|Insects|Animal Classification/;
function topic(category='') {
  if(animalCategories.test(category))return 'animals';
  if(/Continents|Oceans|Landforms|Geography/.test(category))return 'geography';
  if(/Sports|Athletics|Outdoor|Combat/.test(category))return 'sports';
  if(/Sciences|Subjects|Humanities/.test(category))return 'education';
  return category || 'unclassified';
}
export function makeBank(source,frequencies) {
  const byId=new Map(source.questions.map(q=>[q.id,q]));
  const overrides=new Map(revisions.changes.map(q=>[q.id,q]));
  return legacy.makeBank(source,frequencies).map(q=>{
    const change=overrides.get(q.id);
    if(change&&change.term!==q.word)throw Error('Assessment revision target invalid');
    return {...q,topic:topic(byId.get(q.id).category),pos:change?.pos||'noun',origin:'legacy-daily',
      contentVersion:revisions.version,revision:change?.revision||1,...(change?.context?{context:change.context}:{}),
      options:q.options.map(o=>({...o,text:change?.choices?change.choices[q.options.findIndex(x=>x.id===o.id)]:
        o.id===q.correctId&&change?.correctText?change.correctText:change?.replacements?.[o.text]||o.text}))};
  });
}
export function addIndependentBank(bank,source,frequencies) {
  const terms=new Set(bank.map(q=>q.word)),freq=new Map(frequencies.entries.map(e=>[e.term,e]));
  if(source.questions.length!==freq.size)throw Error('Independent frequency coverage invalid');
  const extra=source.questions.map(q=>{
    const f=freq.get(q.term);
    if(terms.has(q.term)||!f||f.id!==q.id||!Number.isFinite(f.zipf)||f.zipf<=0||!q.context||!q.topic||
      !['verb','adjective','abstract-noun'].includes(q.pos)||q.choices.length!==4||new Set(q.choices).size!==4)throw Error('Independent bank invalid');
    terms.add(q.term);
    return {id:q.id,word:q.term,context:q.context,pos:q.pos,topic:q.topic,origin:source.version,contentVersion:source.version,revision:q.revision||1,
      band:BANDS.find(b=>f.zipf>=b.min).id,options:q.choices.map((text,i)=>({id:String(i),text})),correctId:'0'};
  });
  return [...bank,...extra];
}
export function metadata(bank,version) {
  return {version,algorithm:ALGORITHM,calibrated:false,unit:'词形的单个受测义项',scope:'有限题库的词义识别证据',poolSize:bank.length,
    bands:BANDS.map(b=>({...b,poolSize:bank.filter(q=>q.band===b.id).length,
      posCounts:Object.fromEntries(['noun','verb','adjective','abstract-noun'].map(pos=>[pos,bank.filter(q=>q.band===b.id&&q.pos===pos).length]))})),
    initialCount:null,maxCount:BANDS.length*POLICY.maxPerBand,policy:{...POLICY},limitations:[
      '本报告只呈现实际答题证据，不估算题库掌握量或英语总词汇量；未校准，不能换算雅思、托福或 CEFR。',
      '连续答对 4 题只触发晋级，不代表该层完全掌握。自适应提前停止和主题配额使样本不适合固定抽样外推。',
      '词频来自 wordfreq 3.1.1 的词形统计，不是千词族分级，也不保证词频较低的每道题都更难。这里按一个词形的单个受测义项记录，不按词族计数。',
      '题库及新增动词、形容词、抽象名词均为有限试测内容；新增题由 AI 辅助原创，未经独立教师审题或学生校准，不能视为代表性英语样本。',
      '未测层级表示没有证据，不能计零分；观察正确率不是该层掌握率。识别释义不证明会拼写、主动使用或掌握全部义项。',
      '中文阅读、猜测和重复练习都会影响表现；公开仓库中的内容不能作为保密考试。'
    ]};
}
function materialize(q,random,idFactory) {
  return {id:idFactory(),sourceId:q.id,contentVersion:q.contentVersion,revision:q.revision||1,word:q.word,...(q.context?{context:q.context}:{}),pos:q.pos,topic:q.topic,band:q.band,
    options:shuffle(q.options,random).map(o=>({id:idFactory(),text:o.text,correct:o.id===q.correctId}))};
}
// Frozen reserve order breaks ties reproducibly across refresh, retries and deploys.
function selectNext(state) {
  const band=BANDS[state.bandIndex].id,used=state.queue,local=used.filter(q=>q.band===band),p=state.policy;
  const count=(qs,key,value)=>qs.filter(q=>q[key]===value).length;
  const candidates=state.reserve.filter(q=>q.band===band&&
    count(local,'topic',q.topic)<(q.topic==='animals'?p.animalPerBand:p.topicPerBand)&&
    count(used,'topic',q.topic)<(q.topic==='animals'?p.animalTotal:p.topicTotal));
  // Balance parts of speech, then topics; never relax hard quotas to fill a tier.
  candidates.sort((a,b)=>count(local,'pos',a.pos)-count(local,'pos',b.pos)||count(local,'topic',a.topic)-count(local,'topic',b.topic));
  const q=candidates[0];
  if(!q)return false;
  state.reserve=state.reserve.filter(x=>x.id!==q.id);state.queue.push(q);return true;
}
function finish(state,reason,now) {state.stopReason=reason;state.completedAt=now;state.report=report(state);return state}
export function begin(bank,version,{random=Math.random,idFactory=()=>crypto.randomUUID(),now=new Date().toISOString()}={}) {
  const state={version,algorithm:ALGORITHM,meta:metadata(bank,version),policy:{...POLICY},startedAt:now,completedAt:null,
    initialCount:null,queue:[],reserve:shuffle(bank,random).map(q=>materialize(q,random,idFactory)),answers:[],
    bandIndex:0,correctStreak:0,missStreak:0,decisions:{},report:null};
  if(!selectNext(state)){state.decisions.high='insufficient_items';finish(state,'insufficient_items',now)}
  return state;
}
function stats(state,band) {
  const ids=new Set(state.queue.filter(q=>q.band===band).map(q=>q.id)),answers=state.answers.filter(a=>ids.has(a.questionId));
  return {n:answers.length,correct:answers.filter(a=>a.correct).length,unknown:answers.filter(a=>a.optionId===null).length};
}
export function report(state) {
  if(state.algorithm===legacy.ALGORITHM)return legacy.report(state);
  const bands=state.meta.bands.map(b=>{const s=stats(state,b.id);return {...b,...s,wrong:s.n-s.correct-s.unknown,
    observedRate:s.n?s.correct/s.n:null,outcome:state.decisions[b.id]||'not_tested',
    topics:[...new Set(state.queue.filter(q=>q.band===b.id).map(q=>q.topic))],
    partsOfSpeech:[...new Set(state.queue.filter(q=>q.band===b.id).map(q=>q.pos))]}});
  return {algorithm:state.algorithm,version:state.version,calibrated:false,evidenceOnly:true,scope:state.meta.scope,unit:state.meta.unit,
    poolSize:state.meta.poolSize,questionCount:state.answers.length,bands,stopReason:state.stopReason,ceiling:state.stopReason==='bank_ceiling',
    durationSeconds:Math.max(0,Math.round((Date.parse(state.completedAt)-Date.parse(state.startedAt))/1000)),
    findings:[state.stopReason==='bank_ceiling'?'已通过当前四层的晋级规则；当前题库无法进一步区分，请使用覆盖更广并经审定的测评复核。':
      state.stopReason==='consecutive_misses'?'本层连续 3 题选错或不认识，已停止；建议结合本次词义表现进行面测复核，不能据此确诊能力边界。':
      state.stopReason==='insufficient_items'?'满足主题配额的可用题目不足，已停止；这是题库覆盖限制，不是学生能力结论。':
      '本层达到题量上限仍未满足晋级规则，证据混合；建议针对本层复核。'],limitations:state.meta.limitations};
}
export function answer(state,{questionId,optionId},now=new Date().toISOString()) {
  if(state.algorithm===legacy.ALGORITHM)return legacy.answer(state,{questionId,optionId},now);
  if(state.algorithm!==ALGORITHM)throw Error('测试算法版本不支持，请联系教师');
  const previous=state.answers.find(a=>a.questionId===questionId);
  if(previous){if(previous.optionId!==optionId)throw Error('已提交的答案不能修改');return state}
  if(state.report)throw Error('测试已结束');
  const q=state.queue[state.answers.length];
  if(!q||q.id!==questionId||!(optionId===null||q.options.some(o=>o.id===optionId)))throw Error('题目或选项无效，请恢复测试');
  const next=structuredClone(state),correct=q.options.some(o=>o.id===optionId&&o.correct);
  next.answers.push({questionId,optionId,correct,answeredAt:now});
  next.correctStreak=correct?next.correctStreak+1:0;next.missStreak=correct?0:next.missStreak+1;
  if(next.correctStreak>=next.policy.promoteStreak){
    next.decisions[q.band]='promoted';
    if(next.bandIndex===BANDS.length-1)return finish(next,'bank_ceiling',now);
    next.bandIndex++;next.correctStreak=0;next.missStreak=0;
  }else if(next.missStreak>=next.policy.stopMisses){next.decisions[q.band]='consecutive_misses';return finish(next,'consecutive_misses',now)}
  else if(stats(next,q.band).n>=next.policy.maxPerBand){next.decisions[q.band]='mixed_evidence';return finish(next,'tier_limit',now)}
  if(!selectNext(next)){next.decisions[BANDS[next.bandIndex].id]='insufficient_items';return finish(next,'insufficient_items',now)}
  return next;
}
export function publicSession(id,state) {
  if(state.algorithm===legacy.ALGORITHM)return legacy.publicSession(id,state);
  const q=state.report?null:state.queue[state.answers.length];
  return {id,version:state.version,status:state.report?'completed':'in_progress',answered:state.answers.length,
    initialCount:null,maxCount:state.meta.maxCount,stage:'adaptive',
    question:q?{id:q.id,word:q.word,...(q.context?{context:q.context}:{}),options:q.options.map(({id,text})=>({id,text}))}:null,
    report:state.report,startedAt:state.startedAt,completedAt:state.completedAt};
}
