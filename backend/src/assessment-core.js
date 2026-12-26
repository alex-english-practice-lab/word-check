// Compose the frozen v2 adaptive engine with a brief application/family check.
import * as adaptive from './assessment-adaptive-v2.js';
import {extensionPlan,readinessReport,EXTENSION_VERSION,EXTENSION_POLICY} from './assessment-readiness.js';
export {BANDS,POLICY,shuffle,makeBank,addIndependentBank,RECOGNITION_VERSION} from './assessment-adaptive-v2.js';
export const ALGORITHM='adaptive-readiness-v3';
// Immutable display-only fallback for v3 snapshots created before display v2.
// Never parse a Chinese prompt or look up live bank answers to render old items.
const V3_CONTEXT_WORDS=Object.freeze({app_0:'impact',app_1:'restricted',app_2:'significant',app_3:'alternative'});
function questionDisplay(q){
 const displayKind=q.displayKind||(q.dimension==='paraphrase'?'paraphrase':q.dimension==='collocation'?'collocation':'context');
 const word=q.word||V3_CONTEXT_WORDS[q.sourceId];
 return {displayVersion:q.displayVersion||1,displayKind,word:word||'',focus:displayKind==='context'&&word?word:q.context||'',
  prompt:displayKind==='context'?'在下面这个句子中，该词最接近哪个意思？':q.prompt};
}
export function metadata(bank,version){
 const meta=adaptive.metadata(bank,version);
 return {...meta,algorithm:ALGORITHM,version:version+'+'+EXTENSION_VERSION,recognitionMaxCount:meta.maxCount,maxCount:meta.maxCount+12,
  extension:{maxCount:12,applicationCount:6,familyQuestions:6,familyCount:EXTENSION_POLICY.familyCount},
  limitations:[
   '结论是有限题目支持的教学推测，只针对所测书面词汇应用，不预测雅思分数，也不估算英语总词汇量。',
   '追加最多 12 题：语境词义、同义替换、搭配各 2 题，另测 3 组基础词与派生词；连续 3 次选错或不认识可提前结束。',
   '词族仅报告受测配对组的识别数量，不外推总词族量；同组两词存在关联，不能当成独立的代表性样本。',
   '未测听觉词汇识别、主动口语写作或完整文章理解。新增题为原创试测题，未经独立教师审题或学生校准。',
   ...meta.limitations.slice(1)
  ]};
}
export function begin(bank,version,options={}){
 const extension=extensionPlan(options),excluded=new Set(extension.excludedWords);
 const eligible=bank.filter(q=>!excluded.has(q.word)),recognition=adaptive.begin(eligible,version,options),meta=metadata(eligible,version);
 return {algorithm:ALGORITHM,version:meta.version,meta,recognitionPoolSize:bank.length,startedAt:recognition.startedAt,completedAt:null,
  phase:recognition.report?'application':'recognition',recognition,extension,report:null};
}
function finish(state,reason,now){state.extension.stopReason=reason;state.completedAt=now;state.phase='completed';state.report=report(state);return state}
export function report(state){
 if(state.algorithm!==ALGORITHM)return adaptive.report(state);
 const base=state.recognition.report;
 if(!base)throw Error('识别阶段尚未完成');
 const diagnostics=readinessReport(base,state.extension);
 return {...base,...diagnostics,algorithm:ALGORITHM,version:state.version,readinessVersion:state.extension.version,
  questionCount:state.recognition.answers.length+state.extension.answers.length,recognitionCount:state.recognition.answers.length,
  extensionCount:state.extension.answers.length,extensionStopReason:state.extension.stopReason,
  applicationCount:state.extension.answers.filter(a=>state.extension.queue.find(q=>q.id===a.questionId)?.kind==='application').length,
  familyCount:state.extension.answers.filter(a=>state.extension.queue.find(q=>q.id===a.questionId)?.kind==='family').length,
  recognitionPoolSize:state.recognitionPoolSize??null,ruleVersion:state.extension.reportPolicyVersion||'readiness-heuristic-v3-original',
  ruleSnapshot:{recognition:{...state.recognition.policy},extension:{...state.extension.policy},readiness:{...state.extension.reportPolicy}},
  durationSeconds:Math.max(0,Math.round((Date.parse(state.completedAt)-Date.parse(state.startedAt))/1000)),limitations:state.meta.limitations};
}
export function answer(state,input,now=new Date().toISOString()){
 if(state.algorithm!==ALGORITHM)return adaptive.answer(state,input,now);
 const {questionId,optionId}=input;
 const previous=[...state.recognition.answers,...state.extension.answers].find(a=>a.questionId===questionId);
 if(previous){if(previous.optionId!==optionId)throw Error('已提交的答案不能修改');return state}
 if(state.report)throw Error('测试已结束');
 const next=structuredClone(state);
 if(state.phase==='recognition'){
  next.recognition=adaptive.answer(next.recognition,input,now);
  if(next.recognition.report)next.phase='application';
  return next;
 }
 const q=next.extension.queue[next.extension.answers.length];
 if(!q||q.id!==questionId||!(optionId===null||q.options.some(o=>o.id===optionId)))throw Error('题目或选项无效，请恢复测试');
 const correct=q.options.some(o=>o.id===optionId&&o.correct);
 next.extension.answers.push({questionId,optionId,correct,answeredAt:now});
 next.extension.missStreak=correct?0:next.extension.missStreak+1;
 if(next.extension.answers.length===next.extension.queue.length)return finish(next,'completed',now);
 if(next.extension.missStreak>=next.extension.policy.stopMisses)return finish(next,'consecutive_misses',now);
 return next;
}
export function publicSession(id,state){
 if(state.algorithm!==ALGORITHM)return adaptive.publicSession(id,state);
 const n=state.extension.answers.length,q=state.report?null:state.phase==='recognition'?adaptive.publicSession(id,state.recognition).question:state.extension.queue[n];
 return {id,version:state.version,status:state.report?'completed':'in_progress',answered:state.recognition.answers.length+n,
  initialCount:null,maxCount:state.meta.maxCount,stage:state.phase==='recognition'?'adaptive':'application',
  extensionAnswered:n,extensionMax:state.extension.queue.length,
  question:q?{id:q.id,word:q.word||'',...(state.phase==='application'?questionDisplay(q):{}),...(q.context?{context:q.context}:{}),options:q.options.map(({id,text})=>({id,text}))}:null,
  report:state.report,startedAt:state.startedAt,completedAt:state.completedAt};
}
export function answerCount(state){return state.algorithm===ALGORITHM?state.recognition.answers.length+state.extension.answers.length:state.answers.length}
