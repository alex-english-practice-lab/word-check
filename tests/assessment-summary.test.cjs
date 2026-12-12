const test=require('node:test'),assert=require('node:assert/strict'),{scenarios}=require('./assessment-scenarios.cjs');
const ready=Promise.all([import('../backend/src/assessment-summary.js'),scenarios()]);
test('student objective counts agree with submitted answers and teacher report without diagnostics or advice',async()=>{
 const [S,rows]=await ready;
 for(const {state,report} of rows){const copy=structuredClone(report),summary=S.studentSummary(report,state.completedAt),a=state.extension.answers;
  const application=a.filter(x=>state.extension.queue.find(q=>q.id===x.questionId).kind==='application');
  assert.deepEqual(Object.keys(summary).sort(),['view','completedAt','total','recognition','application','families'].sort());
  assert.equal(summary.view,'student-summary-v2');assert.equal(summary.total,state.recognition.answers.length+a.length);
  assert.deepEqual(summary.recognition,{answered:state.recognition.answers.length,correct:state.recognition.answers.filter(a=>a.correct).length});
  assert.deepEqual(summary.application,{answered:application.length,correct:application.filter(a=>a.correct).length});
  const pairs=state.extension.families.map(f=>state.extension.queue.filter(q=>q.familyId===f.id).map(q=>a.find(a=>a.questionId===q.id)));
  assert.equal(summary.families.completed,pairs.filter(p=>p.every(Boolean)).length);assert.equal(summary.families.bothRecognized,pairs.filter(p=>p.every(a=>a?.correct)).length);assert.equal(summary.families.planned,pairs.length);
  assert.deepEqual(summary.families,{bothRecognized:report.familyProfile.bothRecognized,completed:report.familyProfile.completed,planned:report.familyProfile.planned});assert.deepEqual(report,copy);
 }
});
test('early and incomplete family counts distinguish completed from planned, and unfinished reports never show success',async()=>{
 const [S,rows]=await ready,summary=name=>{const r=rows.find(r=>r.name===name);return S.studentSummary(r.report,r.state.completedAt)};
 assert.deepEqual(summary('all_correct').families,{bothRecognized:3,completed:3,planned:3});
 assert.deepEqual(summary('all_unknown').families,{bothRecognized:0,completed:0,planned:3});
 assert.deepEqual(summary('family_incomplete').families,{bothRecognized:0,completed:0,planned:3});
 assert.deepEqual(summary('family_partly_completed').families,{bothRecognized:0,completed:2,planned:3});
 assert.equal(summary('all_unknown').application.answered,3);assert.equal(summary('family_incomplete').total,25);
 assert.equal(S.studentSummary(null,null),null);assert.equal(S.studentSummary(rows[0].report,null),null);
});
test('legacy reports keep observed counts and do not invent application evidence or regrade',async()=>{
 const [S]=await ready,C=await import('../backend/src/assessment-core.js');
 const bank=C.makeBank(require('../data/recognition_v3_pilot.json'),require('../data/assessment-frequency.v1.json'));
 for(const name of ['assessment-legacy','assessment-adaptive-v2']){const E=await import('../backend/src/'+name+'.js');let s=E.begin(bank,'old');while(!s.report)s=E.answer(s,{questionId:s.queue[s.answers.length].id,optionId:null});const copy=structuredClone(s.report),summary=S.studentSummary(s.report,s.completedAt);assert.equal(summary.total,s.answers.length);assert.equal(summary.application,null);assert.equal(summary.recognition.answered,s.answers.length);assert.deepEqual(s.report,copy)}
});
