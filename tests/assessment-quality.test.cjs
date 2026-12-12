const test=require('node:test'),assert=require('node:assert/strict');
const source=require('../data/recognition_v3_pilot.json'),freq=require('../data/assessment-frequency.v1.json'),ind=require('../backend/data/assessment-independent.v1.json'),extra=require('../backend/data/assessment-independent-frequency.v1.json'),ext=require('../backend/data/assessment-readiness.v1.json'),revisions=require('../backend/data/assessment-recognition-revisions.v1.json');
const ready=import('../backend/src/assessment-core.js');
test('quality edits leave daily practice bytes and original measured frequency entries untouched',()=>{
 const hash=x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
 assert.equal(hash(require('node:fs').readFileSync('data/recognition_v3_pilot.json')),'132d5cb210605b38e7489595198ad04e00249f52ac8fb333005b27d0207b0d2f');
 assert.equal(hash(JSON.stringify(freq.entries)),'02fead48558c17bcf2d0e6bf80f59066e3a006e98c8289a2d2d1d3ee603fd1ce');
 assert.equal(hash(JSON.stringify(extra.entries)),'5015167b614d3c37c00cbd51dce56e996a830d65a5ea0ab6bb045a46db367128');
});
test('quality bank has 352 unique targets, valid answers, versioned revisions and unchanged word frequencies',async()=>{
 const C=await ready,b=C.addIndependentBank(C.makeBank(source,freq),ind,extra);
 assert.equal(b.length,352);assert.equal(new Set(b.map(q=>q.word)).size,352);assert.equal(new Set(b.map(q=>q.id)).size,352);
 for(const q of b){assert.ok(q.id&&q.contentVersion&&q.revision);assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(o=>o.text.trim())).size,4);assert.equal(q.options.filter(o=>o.id===q.correctId).length,1);const f=[...freq.entries,...extra.entries].find(e=>e.id===q.id);assert.equal(f.term,q.word);assert.equal(q.band,C.BANDS.find(b=>f.zipf>=b.min).id)}
 for(const edit of revisions.changes){const q=b.find(q=>q.id===edit.id);assert.equal(q.word,edit.term);assert.equal(q.revision,2);if(edit.context)assert.equal(q.context,edit.context)}
 for(const term of ['diving','plain','fly','seal','coach','train','squash'])assert.ok(b.find(q=>q.word===term).context);
 const key=w=>{const q=b.find(q=>q.word===w);return q.options.find(o=>o.id===q.correctId).text};
 assert.equal(key('plausible'),'看起来合理可信的');assert.equal(key('implicit'),'隐含的；未明确表达的');assert.equal(key('reify'),'将抽象概念当作具体事物');assert.equal(key('elk'),'北美马鹿');assert.equal(key('equestrian'),'马术的');
 assert.equal(b.find(q=>q.word==='sunny').pos,'adjective');assert.ok(!b.find(q=>q.word==='canoeing').options.some(o=>o.text==='皮划艇运动'));
 assert.deepEqual(C.POLICY,{promoteStreak:4,stopMisses:3,maxPerBand:10,animalPerBand:1,animalTotal:2,topicPerBand:2,topicTotal:6});
});
test('revised extension content is traceable without changing family count or readiness thresholds',async()=>{
 const E=await import('../backend/src/assessment-readiness.js');E.validateExtension();
 assert.equal(ext.applications.length,12);assert.equal(ext.families.flatMap(f=>f.items).length,12);
 assert.equal(ext.applications.find(q=>q.id==='app_4').choices[0],'At the end of the decade, fewer homes were available for rent than at the beginning.');
 for(let seed=1;seed<=100;seed++){let n=seed;const s=E.extensionPlan({random:()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)});assert.equal(s.queue.length,12);for(const q of s.queue){assert.equal(q.contentVersion,ext.version);assert.equal(q.options.filter(o=>o.correct).length,1);assert.ok(q.revision)}assert.deepEqual(s.policy,{perDimension:2,familyCount:3,stopMisses:3});assert.equal(s.reportPolicyVersion,'readiness-heuristic-v3-original')}
});
test('actual pre-quality snapshots resume, retry and review frozen old answers without live-bank replacement',async()=>{
 const C=await ready,fixtures=require('./fixtures/assessment-pre-quality.json');
 let s=structuredClone(fixtures.inProgress);assert.equal(s.extension.queue.find(q=>q.sourceId==='app_4').options.find(o=>o.correct).text,'Fewer homes were available to rent after ten years.');
 while(!s.report){const q=s.extension.queue[s.extension.answers.length];s=C.answer(JSON.parse(JSON.stringify(s)),{questionId:q.id,optionId:q.options.find(o=>o.correct).id},'2026-12-01T10:02:00.000Z')}
 assert.deepEqual(s,fixtures.completed);const last=s.extension.answers.at(-1);assert.deepEqual(C.answer(s,last),s);
 const A=await import('../backend/src/assessment.js');const db={prepare:()=>({bind:()=>({first:async()=>({id:'old',state_json:JSON.stringify(s)})})})};
 const review=await A.getAssessmentReview(db,'11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
 const rental=review.review.items.find(q=>q.sourceId==='app_4');assert.equal(rental.correctAnswer,'Fewer homes were available to rent after ten years.');assert.equal(rental.revision,1);assert.deepEqual(review.report,fixtures.completed.report);
 let old=structuredClone(fixtures.recognition);const q=old.queue[0];old=C.answer(old,{questionId:q.id,optionId:q.options.find(o=>o.correct).id});assert.deepEqual(old.queue[0],q);assert.deepEqual(old.reserve,fixtures.recognition.reserve.filter(x=>x.id!==old.queue[1].id));
});
