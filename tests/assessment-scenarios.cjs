const fs=require('node:fs');
const {reportView}=require('../assessment-report.js');
async function scenarios(){
 const C=await import('../backend/src/assessment-core.js');
 const bank=C.addIndependentBank(C.makeBank(require('../data/recognition_v3_pilot.json'),require('../data/assessment-frequency.v1.json')),require('../backend/data/assessment-independent.v1.json'),require('../backend/data/assessment-independent-frequency.v1.json'));
 const definitions=[
  ['all_correct',()=>true],
  ['one_collocation_error',(s,q)=>q.dimension==='collocation'&&s.extension.answers.length===2?false:true],
  ['application_difficulties',(s,q)=>q.kind==='application'?q.dimension==='paraphrase':true],
  ['family_incomplete',(s,q)=>q.kind==='family'?null:true],
  ['family_partly_completed',(s,q)=>q.kind==='family'&&s.extension.answers.length>=8?null:true],
  ['foundation_conflict',s=>s.phase==='recognition'?null:true],
  ['all_unknown',()=>null],
  ['rare_mixed',(s,q)=>q.band==='rare'?s.recognition.answers.filter(a=>s.recognition.queue.find(q=>q.id===a.questionId).band==='rare').length%2===0:true],
  ['low_mixed',(s,q)=>q.band==='low'?s.recognition.answers.filter(a=>s.recognition.queue.find(q=>q.id===a.questionId).band==='low').length%2===0:true],
  ['forty_four',(s,q)=>s.phase==='recognition'?[true,false,true,false,true,true,true,true][s.recognition.answers.filter(a=>s.recognition.queue.find(q=>q.id===a.questionId).band===q.band).length]:true]
 ];
 const results=[];
 for(const [name,choose] of definitions){
  let seed=87,id=0;let s=C.begin(bank,'simulation',{random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),idFactory:()=>String(++id),now:'2026-12-11T10:00:00Z'});
  while(!s.report){const q=s.phase==='recognition'?s.recognition.queue[s.recognition.answers.length]:s.extension.queue[s.extension.answers.length],mode=choose(s,q);s=C.answer(s,{questionId:q.id,optionId:mode===null?null:q.options.find(o=>o.correct===mode).id},'2026-12-11T10:02:00Z')}
  results.push({name,state:s,report:s.report,view:reportView(s.report)});
 }
 return results;
}
module.exports={scenarios};
if(require.main===module)scenarios().then(rows=>{fs.mkdirSync('test-artifacts/v4',{recursive:true});fs.writeFileSync('test-artifacts/v4/simulated-reports.json',JSON.stringify(rows.map(({state,...r})=>r),null,2));console.log(rows.map(r=>({case:r.name,total:r.report.questionCount,status:r.report.readiness.status,range:r.view.recognition.rangeSupported,application:r.view.applicationAnswered,family:r.view.familyAnswered}))) });
