const test=require('node:test'),assert=require('node:assert/strict'),{scenarios}=require('./assessment-scenarios.cjs');
const ready=Promise.all([import('../backend/src/assessment-summary.js'),scenarios()]);
test('student summaries expose only actual counts and one action, without teacher diagnostics',async()=>{
 const [S,rows]=await ready;
 for(const {state,report} of rows){const copy=structuredClone(report),s=S.studentSummary(report,state.completedAt),facts=S.assessmentFacts(report,state.completedAt);
  assert.equal(s.total,facts.total);assert.deepEqual(s.recognition,facts.recognition);assert.deepEqual(s.application,facts.application);assert.equal(s.completedAt,state.completedAt);
  assert.equal(typeof s.nextStep,'string');assert.ok(!/Zipf|掌握同义替换|词汇差|不够用|Band|非常好/.test(JSON.stringify(s)));assert.ok(!/"(bands|rules|ruleSnapshot|familyProfile|correctAnswer|readiness|priorities)"/.test(JSON.stringify(s)));assert.deepEqual(report,copy);
 }
});
test('feedback stays specific when good, honest with errors, and neutral for early or incomplete evidence',async()=>{
 const [S,rows]=await ready,summary=name=>{const r=rows.find(r=>r.name===name);return S.studentSummary(r.report,r.state.completedAt)};
 assert.match(summary('all_correct').positive,/语境词义和同义替换各有两道题，你都答对/);
 assert.match(summary('one_collocation_error').nextStep,/一道常见搭配题没答对/);
 assert.match(summary('application_difficulties').nextStep,/两道语境词义题都还没答对/);
 assert.match(summary('all_unknown').positive,/初步信息/);assert.match(summary('all_unknown').nextStep,/常见词/);
 assert.match(summary('family_incomplete').positive,/初步信息/);assert.match(summary('family_incomplete').nextStep,/补测/);
 assert.equal(summary('all_unknown').application.answered,3);assert.equal(summary('family_incomplete').total,25);
 assert.equal(S.studentSummary(null,null),null);assert.equal(S.studentSummary(rows[0].report,null),null);
});
test('legacy reports keep observed counts and do not invent application evidence or regrade',async()=>{
 const [S]=await ready,C=await import('../backend/src/assessment-core.js');
 const bank=C.makeBank(require('../data/recognition_v3_pilot.json'),require('../data/assessment-frequency.v1.json'));
 for(const name of ['assessment-legacy','assessment-adaptive-v2']){const E=await import('../backend/src/'+name+'.js');let s=E.begin(bank,'old');while(!s.report)s=E.answer(s,{questionId:s.queue[s.answers.length].id,optionId:null});const copy=structuredClone(s.report),summary=S.studentSummary(s.report,s.completedAt);assert.equal(summary.total,s.answers.length);assert.equal(summary.application,null);assert.equal(summary.recognition.answered,s.answers.length);assert.deepEqual(s.report,copy)}
});
