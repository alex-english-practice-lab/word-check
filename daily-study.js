/* Shared compact Learn v2 state. Indices refer to the immutable Word ID list. */
(function(root){
'use strict';
const id='daily-common-v3',name='日常常见词汇',size=20;
const is=p=>p?.libraryId===id;
function assert(ok){if(!ok)throw Error('日常学习包或进度无效，请核对原版本。')}
function selection(entries,groups,topic='',sub=''){
 if(!topic){assert(!sub);return entries}
 const group=groups.find(g=>g.name===topic);
 assert(group);
 const leaves=group.children.filter(c=>!sub||c.title===sub);
 assert(!sub||leaves.length);
 const ids=new Set(leaves.flatMap(c=>c.ids));
 return entries.filter(w=>ids.has(w.id));
}
function packFor(spec,assignmentId){
 const {releaseId,digest,topic,sub,wordIds,name}=spec;
 return {schemaVersion:2,id:assignmentId?'assignment:'+assignmentId:crypto.randomUUID(),libraryId:id,libraryVersion:releaseId,digest,topic,sub,wordIds,name,
 source:assignmentId?{type:'teacher',assignmentId}:{type:'user'},settings:{learnDirection:'en-zh',reviewDirection:'en-zh',includeFinalCheck:false}};
}
function validatePack(p){
 assert(is(p)&&p.schemaVersion===2&&p.id&&p.name?.trim()&&p.libraryVersion&&p.digest&&typeof p.topic==='string'&&typeof p.sub==='string'&&
 Array.isArray(p.wordIds)&&p.wordIds.length&&new Set(p.wordIds).size===p.wordIds.length&&p.wordIds.every(x=>typeof x==='string'&&x.length)&&
 p.settings?.learnDirection==='en-zh'&&p.settings.reviewDirection==='en-zh'&&p.settings.includeFinalCheck===false&&['user','teacher'].includes(p.source?.type));
 return p;
}
const end=(s,p)=>Math.min(s.offset+size,p.wordIds.length);
const batch=(s,p)=>Array.from({length:end(s,p)-s.offset},(_,i)=>i+s.offset);
function stats(s,p){
 const latest=new Map(s.ratings.map(([i,t])=>[i,t>0]));
 const pending=batch(s,p).filter(i=>!latest.get(i));
 const know=[...latest.values()].filter(Boolean).length;
 return {pending,know,again:latest.size-know,unrated:p.wordIds.length-latest.size,viewed:s.views.filter(Boolean).length,latest};
}
function validate(s,p){
 validatePack(p);
 const n=p.wordIds.length,stage=s.currentStage;
 assert(s.id&&s.profileId&&s.packId===p.id&&Number.isFinite(Date.parse(s.updatedAt))&&
 ['learn','learn_complete','review','review_complete','completed'].includes(stage)&&
 s.status===(stage==='completed'?'completed':'in_progress')&&Number.isInteger(s.offset)&&s.offset>=0&&s.offset<n&&s.offset%size===0);
 const stop=end(s,p),validTime=t=>Number.isSafeInteger(t)&&t>0&&t<8640000000000000;
 assert(Array.isArray(s.views)&&s.views.length===n&&s.views.every((t,i)=>t?i<stop&&validTime(t):t===0&&i>=(stage==='learn'?s.offset:stop)));
 assert(Array.isArray(s.ratings)&&s.ratings.every(([i,t])=>Number.isInteger(i)&&i>=0&&i<stop&&s.views[i]&&validTime(Math.abs(t))));
 assert(Array.isArray(s.queue)&&s.queue.length&&new Set(s.queue).size===s.queue.length&&s.queue.every(i=>Number.isInteger(i)&&i>=s.offset&&i<stop)&&Number.isInteger(s.index)&&s.index>=0&&s.index<s.queue.length);
 assert(stage!=='completed'||stop===n);
 return s;
}
function create(p,profileId){
 const s={id:crypto.randomUUID(),profileId,packId:p.id,offset:0,index:0,flipped:false,currentStage:'learn',status:'in_progress',updatedAt:new Date().toISOString(),views:p.wordIds.map(()=>0),ratings:[]};
 s.queue=batch(s,p);return validate(s,p);
}
function shuffle(items){
 const a=[...items];
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
function transition(session,p,action){
 const s=structuredClone(validate(session,p)),stage=s.currentStage,learn=stage==='learn',review=stage==='review',i=s.queue[s.index];
 const at=Math.max(Date.now(),Date.parse(s.updatedAt)+1);
 s.updatedAt=new Date(at).toISOString();
 if(action==='flip'&&(learn||review)){
  s.flipped=!s.flipped;if(s.flipped&&!s.views[i])s.views[i]=at;
  return s;
 }
 if(action==='previous'&&learn&&s.index)s.index--;
 else if(action==='next'&&learn&&s.views[i]){
  if(s.index+1===s.queue.length)s.currentStage='learn_complete';else s.index++;
 }else if(action==='review'&&['learn_complete','review_complete'].includes(stage)){
  s.queue=shuffle(stats(s,p).pending);s.index=0;s.currentStage='review';
 }else if(review&&action==='end-review')s.currentStage='review_complete';
 else if(review&&s.flipped&&['know','again'].includes(action)){
  s.ratings.push([i,action==='know'?at:-at]);
  if(s.index+1===s.queue.length)s.currentStage='review_complete';else s.index++;
 }else if(action==='finish'&&stage==='review_complete'){
  if(end(s,p)<p.wordIds.length){s.offset+=size;s.queue=batch(s,p);s.index=0;s.currentStage='learn'}
  else{s.status='completed';s.currentStage='completed'}
 }else assert(false);
 s.flipped=false;return validate(s,p);
}
function report(s,p,entries){
 const {know,again,unrated,viewed,latest}=stats(s,p),map=new Map(entries.map(w=>[w.id,w]));
 const pending=p.wordIds.flatMap((id,i)=>{
  if(latest.get(i)||!s.views[i])return [];
  const w=map.get(id);return [(w?w.term_en+' · '+w.meaning_zh:id)+(latest.has(i)?'':'（未评）')];
 });
 return {summary:p.name+' · '+(p.sub||p.topic||'全部主题')+' · 版本 '+p.libraryVersion+' · 总计 '+p.wordIds.length+' · 已学习 '+viewed+' · 已评 '+latest.size+' · 自评认识 '+know+' · 不认识 '+again+' · 未评 '+unrated,pending};
}
const api={id,name,size,is,packFor,selection,validatePack,validate,create,transition,shuffle,stats,end,report};
if(typeof module!=='undefined')module.exports=api;else root.DailyStudy=api;
})(globalThis);
