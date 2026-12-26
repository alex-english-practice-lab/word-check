const test=require('node:test'),assert=require('node:assert/strict');
const source=require('../data/recognition_v3_pilot.json'),frequency=require('../data/assessment-frequency.v1.json'),independent=require('../backend/data/assessment-independent.v1.json'),extra=require('../backend/data/assessment-independent-frequency.v1.json');
const ready=Promise.all([import('../backend/src/assessment-core.js'),import('../backend/src/assessment-readiness.js'),import('../backend/src/assessment-adaptive-v2.js')]);
const bank=C=>C.addIndependentBank(C.makeBank(source,frequency),independent,extra);
const current=s=>s.phase==='recognition'?s.recognition.queue[s.recognition.answers.length]:s.extension.queue[s.extension.answers.length];
function respond(C,s,mode=true){const q=current(s);return C.answer(s,{questionId:q.id,optionId:mode===null?null:q.options.find(o=>o.correct===mode).id})}
function recognition(C,s,mode=()=>true){while(s.phase==='recognition')s=respond(C,s,mode(s));return s}
function finish(C,s,mode=()=>true){while(!s.report){s=respond(C,s,mode(s));assert.ok(C.answerCount(s)<=52)}return s}
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
test('application bank has original items and valid explicit family pairs, with no fabricated frequency or family total',async()=>{
 const [C,R]=await ready,d=require('../backend/data/assessment-readiness.v1.json');assert.equal(R.validateExtension(),d);
 assert.equal(d.applications.length,12);assert.equal(d.families.length,6);
 const bad=structuredClone(d);bad.families[0].items[1].word='unrelated';assert.throws(()=>R.validateExtension(bad));
 const m=C.metadata(bank(C),'test');assert.equal(m.maxCount,52);assert.equal(m.extension.maxCount,12);assert.equal(m.extension.familyCount,3);
 assert.ok(!JSON.stringify(d).includes('zipf'));
});
test('perfect path preserves 16-question adaptive speed and adds exactly 6 applications plus 6 family items',async()=>{
 const [C]=await ready;let s=recognition(C,C.begin(bank(C),'test'));
 assert.equal(s.recognition.answers.length,16);assert.equal(s.phase,'application');assert.equal(s.report,null);
 s=finish(C,s);assert.equal(C.answerCount(s),28);assert.equal(s.report.recognitionCount,16);assert.equal(s.report.extensionCount,12);
 assert.equal(s.report.readiness.status,'enough');assert.equal(s.report.familyProfile.bothRecognized,3);assert.equal(s.report.familyProfile.completed,3);
 assert.ok(s.report.application.every(d=>d.n===2&&d.correct===2));assert.equal(C.publicSession('id',s).question,null);
 for(const k of ['estimatedRecognized','guessAdjusted','samplingRange','estimatedFamilies','ieltsBand','scorePrediction'])assert.equal(s.report[k],undefined);
});
test('low-frequency misses alone do not downgrade useful IELTS-style application evidence',async()=>{
 const [C]=await ready;let s=recognition(C,C.begin(bank(C),'test'),s=>current(s).band==='rare'?null:true);
 assert.equal(s.recognition.stopReason,'consecutive_misses');s=finish(C,s);
 assert.equal(s.report.readiness.status,'enough');assert.ok(s.report.readiness.priorities.every(p=>!p.area.includes('冷僻')));
});
test('weak application dimensions produce targeted priorities even when individual word recognition is strong',async()=>{
 const [C]=await ready;let s=recognition(C,C.begin(bank(C),'test'));
 for(const mode of [false,true,false,false,true,false])s=respond(C,s,mode);
 s=finish(C,s);assert.equal(s.report.readiness.status,'needs_support');
 assert.deepEqual(s.report.readiness.priorities.map(p=>p.area),['语境词义','常见搭配']);
 assert.equal(s.report.application.find(d=>d.id==='paraphrase').status,'supported');
});
test('mixed evidence and incomplete families remain visible instead of being called mastery or zero knowledge',async()=>{
 const [C]=await ready;let s=recognition(C,C.begin(bank(C),'test'));
 for(let n=0;n<6;n++)s=respond(C,s);
 for(let n=0;n<3;n++)s=respond(C,s,null);
 assert.equal(s.report.readiness.status,'borderline');assert.equal(s.report.familyProfile.completed,0);assert.equal(s.report.familyProfile.incomplete,3);
 assert.equal(s.report.familyProfile.notDemonstrated,0);assert.ok(s.report.familyProfile.families.every(f=>f.derived==='not_tested'));
 assert.ok(s.report.readiness.priorities.some(p=>p.area==='补足词族证据'));
});
test('partial family recognition counts a pair once and does not generalize from a known base to its derivative',async()=>{
 const [C]=await ready;let s=recognition(C,C.begin(bank(C),'test'));
 const missing=s.extension.families[0].id;
 s=finish(C,s,s=>{const q=current(s);return !(q.kind==='family'&&q.familyId===missing&&q.role==='derived')});
 assert.equal(s.report.familyProfile.bothRecognized,2);assert.equal(s.report.familyProfile.partial,1);
 assert.ok(s.report.readiness.priorities.some(p=>p.area==='词族与派生词'));
 assert.equal(s.report.familyProfile.families.find(f=>f.id===missing).status,'partial');
});
test('three extension misses end quickly, leave missing evidence unscored, and do not overstate confidence',async()=>{
 const [C]=await ready;let s=recognition(C,C.begin(bank(C),'test'),()=>null);assert.equal(s.recognition.answers.length,3);
 s=finish(C,s,()=>null);assert.equal(C.answerCount(s),6);assert.equal(s.report.extensionStopReason,'consecutive_misses');
 assert.ok(s.report.application.every(d=>d.n===1&&d.status==='insufficient'));
 assert.equal(s.report.familyProfile.completed,0);assert.equal(s.report.familyProfile.notDemonstrated,0);
 assert.equal(s.report.readiness.confidence,'初步判断 · 证据有限');assert.ok(s.report.readiness.untested.length===3);
});
test('contradictory foundation and application results request a recheck',async()=>{
 const [C]=await ready;let s=recognition(C,C.begin(bank(C),'test'),()=>null);s=finish(C,s);
 assert.equal(s.report.readiness.status,'inconclusive');assert.match(s.report.readiness.explanation,/不一致/);
});
test('selection is balanced, frozen, nonduplicating, and avoids priming sampled families',async()=>{
 const [C]=await ready;
 for(let seed=0;seed<40;seed++){
  const s=C.begin(bank(C),'test',{random:rng(seed)}),q=s.extension.queue;
  assert.equal(q.length,12);assert.equal(new Set(q.map(q=>q.sourceId)).size,12);
  assert.deepEqual(q.slice(0,6).map(q=>q.dimension),['context','paraphrase','collocation','context','paraphrase','collocation']);
  const words=s.extension.families.flatMap(f=>f.members);
  for(const item of q.slice(0,6))assert.ok(words.every(w=>!new RegExp('\\b'+w+'\\b','i').test([item.context,...item.options.map(o=>o.text)].join(' '))));
  assert.ok([...s.recognition.queue,...s.recognition.reserve].every(q=>!words.includes(q.word)));
  assert.deepEqual(JSON.parse(JSON.stringify(s.extension)),s.extension);
 }
});
test('transition and final response retries are idempotent; JSON restore keeps the exact application question and answer isolation',async()=>{
 const [C]=await ready;let s=C.begin(bank(C),'test');for(let n=0;n<15;n++)s=respond(C,s);
 const q=current(s),input={questionId:q.id,optionId:q.options.find(o=>o.correct).id};
 const next=C.answer(s,input,'2026-12-10T12:00:00Z'),restored=C.answer(JSON.parse(JSON.stringify(s)),input,'2026-12-10T12:00:00Z');assert.deepEqual(next,restored);
 assert.equal(C.answer(next,input),next);assert.throws(()=>C.answer(next,{...input,optionId:null}));
 const view=C.publicSession('id',next);assert.equal(view.stage,'application');assert.equal(view.answered,16);
 assert.ok(!/"(correct|sourceId|familyId|familyHead|role|dimension|reportPolicy|recognition|extension|answers)"/.test(JSON.stringify(view)));
 assert.throws(()=>C.answer(next,{questionId:next.extension.queue[1].id,optionId:null}));
 s=finish(C,next);const a=s.extension.answers.at(-1);assert.equal(C.answer(s,a),s);
});
test('existing v2 and v1 sessions finish without receiving new questions or changing saved reports',async()=>{
 const [C,,V2]=await ready,L=await import('../backend/src/assessment-legacy.js');
 for(const engine of [V2,L]){
  let s=engine.begin(bank(C),'old');while(!s.report){const q=s.queue[s.answers.length];s=C.answer(JSON.parse(JSON.stringify(s)),{questionId:q.id,optionId:null})}
  assert.equal(s.answers.length,engine===V2?3:32);assert.equal(s.report.readiness,undefined);
  assert.deepEqual(C.publicSession('id',s),engine.publicSession('id',s));
 }
});
