const test=require('node:test'),assert=require('node:assert/strict');
const {reportView,recognitionProfile}=require('../assessment-report.js'),{scenarios}=require('./assessment-scenarios.cjs');
const ready=scenarios();
test('V4 retains original verdict thresholds and all ten simulated classifications',async()=>{
 const rows=await ready;assert.deepEqual(rows.map(x=>x.report.readiness.status),['enough','enough','needs_support','borderline','borderline','inconclusive','needs_support','enough','enough','enough']);
 const {READINESS_POLICY}=await import('../backend/src/assessment-readiness.js');
 assert.deepEqual(READINESS_POLICY,{minimumApplicationAnswers:3,weakApplicationRate:1/3,minimumFoundationAnswers:3,weakFoundationRate:1/3,enoughApplicationCorrect:5,enoughFamilies:2});
 assert.equal(rows.find(r=>r.name==='forty_four').report.questionCount,44);
});
test('presentation separates actual observations, scoped judgment and priorities without mutating saved reports',async()=>{
 for(const {report} of await ready){const copy=structuredClone(report),v=reportView(report);assert.deepEqual(report,copy);assert.ok(v.label.startsWith('本次样本')||v.label.startsWith('当前证据'));assert.ok(v.priorities.length>=1&&v.priorities.length<=3);assert.equal(v.applicationAnswered+v.familyAnswered+report.recognitionCount,report.questionCount);assert.equal(report.applicationCount,v.applicationAnswered);assert.equal(report.familyCount,v.familyAnswered)}
 const r=(await ready).find(r=>r.name==='one_collocation_error');assert.match(r.view.observed,/常见搭配 1\/2/);assert.match(r.view.judgment,/常见搭配/);assert.equal(r.view.priorities[0].area,'常见搭配');
});
test('partial family pairs and unasked application items are missing evidence, not errors',async()=>{
 const incomplete=(await ready).find(r=>r.name==='family_incomplete');assert.equal(incomplete.report.familyProfile.completed,0);assert.equal(incomplete.report.familyProfile.notDemonstrated,0);assert.equal(incomplete.view.familyAnswered,3);assert.equal(incomplete.view.priorities[0].area,'补足词族证据');
 const unknown=(await ready).find(r=>r.name==='all_unknown');assert.equal(unknown.view.familyAnswered,0);assert.equal(unknown.view.applicationAnswered,3);assert.ok(unknown.report.application.every(d=>d.n===1&&d.planned===2));
});
test('observed span rejects untested, sparse, inverted and pool-limited evidence',async()=>{
 const perfect=(await ready)[0].report;assert.equal(recognitionProfile(perfect).rangeSupported,true);
 assert.equal((await ready).find(r=>r.name==='rare_mixed').view.recognition.rangeSupported,true);
 assert.equal((await ready).find(r=>r.name==='low_mixed').view.recognition.rangeSupported,false);
 for(const mutate of [b=>b[1].n=3,b=>b[1].outcome='mixed_evidence',b=>b[3].outcome='insufficient_items',b=>{b[3].outcome='not_tested';b[3].n=0}]){const r=structuredClone(perfect);mutate(r.bands);assert.equal(recognitionProfile(r).rangeSupported,false)}
});
test('historical V3 snapshots keep verdicts and render without new metadata or regrading',async()=>{
 const r=structuredClone((await ready)[0].report);delete r.ruleSnapshot;delete r.ruleVersion;delete r.recognitionPoolSize;delete r.applicationCount;delete r.familyCount;
 r.readiness.status='inconclusive';r.readiness.explanation='原始快照的复核建议';const copy=structuredClone(r),v=reportView(r);assert.equal(v.label,'当前证据不足，暂不判断');assert.equal(v.judgment,'原始快照的复核建议');assert.deepEqual(r,copy);
});
test('legacy V3 question display fallback is explicit, does not parse prompts and exposes no scoring state',async()=>{
 const C=await import('../backend/src/assessment-core.js'),s=structuredClone((await ready)[0].state);s.phase='application';s.report=null;s.extension.answers=[];
 const q=s.extension.queue[0];delete q.word;delete q.displayKind;delete q.displayVersion;q.sourceId='app_3';q.prompt='untrusted text with invented word';q.context='The city introduced an alternative route for cyclists.';
 const before=structuredClone(s),publicView=C.publicSession('old',s);assert.equal(publicView.question.focus,'alternative');assert.equal(publicView.question.displayVersion,1);assert.deepEqual(s,before);
 assert.ok(!/"(correct|sourceId|familyId|role|reportPolicy|reserve|queue)"/.test(JSON.stringify(publicView)));
});
test('in-flight V3 keeps its frozen application order, options and rule values across the UI update',async()=>{
 const C=await import('../backend/src/assessment-core.js');let s=structuredClone((await ready)[0].state);
 s.report=null;s.completedAt=null;s.phase='application';s.extension.answers=[];s.extension.stopReason=null;s.extension.missStreak=0;
 delete s.recognitionPoolSize;delete s.extension.reportPolicyVersion;
 for(const q of s.extension.queue){delete q.displayVersion;delete q.displayKind;if(q.dimension==='context')delete q.word}
 s.extension.reportPolicy.enoughApplicationCorrect=7; // A frozen alternate policy must not be replaced by today's default.
 const queue=structuredClone(s.extension.queue);
 while(!s.report){const q=s.extension.queue[s.extension.answers.length];s=C.answer(JSON.parse(JSON.stringify(s)),{questionId:q.id,optionId:q.options.find(o=>o.correct).id})}
 assert.deepEqual(s.extension.queue,queue);assert.equal(s.report.readiness.status,'borderline');assert.equal(s.report.ruleSnapshot.readiness.enoughApplicationCorrect,7);assert.equal(s.report.recognitionPoolSize,null);
});
