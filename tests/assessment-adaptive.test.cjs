const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const source=require('../data/recognition_v3_pilot.json'),frequency=require('../data/assessment-frequency.v1.json');
const independent=require('../backend/data/assessment-independent.v1.json'),extraFrequency=require('../backend/data/assessment-independent-frequency.v1.json');
const ready=import('../backend/src/assessment-adaptive-v2.js');
const bank=C=>C.addIndependentBank(C.makeBank(source,frequency),independent,extraFrequency);
const respond=(C,s,mode=true)=>{const q=s.queue[s.answers.length];return C.answer(s,{questionId:q.id,optionId:mode===null?null:q.options.find(o=>o.correct===mode).id})};
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function quotas(C,s){
 const questions=s.queue,counts=(qs,topic)=>qs.filter(q=>q.topic===topic).length;
 assert.equal(new Set(questions.map(q=>q.sourceId)).size,questions.length);
 assert.ok(counts(questions,'animals')<=2);
 for(const band of C.BANDS){const local=questions.filter(q=>q.band===band.id);assert.ok(local.length<=10);assert.ok(counts(local,'animals')<=1);
 for(const topic of new Set(local.map(q=>q.topic)))assert.ok(counts(local,topic)<=2)}
 for(const topic of new Set(questions.map(q=>q.topic)))assert.ok(counts(questions,topic)<=6);
}
test('independent source is pinned, counted by word form, and supplies all three missing parts of speech in every band',async()=>{
 const C=await ready,b=bank(C),m=C.metadata(b,'test');
 assert.equal(b.length,352);assert.equal(new Set(b.map(q=>q.word)).size,352);
 assert.equal(independent.questions.length,96);assert.equal(extraFrequency.license,'CC-BY-SA-4.0');
 assert.equal(extraFrequency.questionSourceSha256,createHash('sha256').update(fs.readFileSync('backend/data/assessment-independent.v1.json')).digest('hex'));
 assert.deepEqual(m.bands.map(x=>x.poolSize),[38,129,143,42]);
 for(const row of m.bands)for(const pos of ['verb','adjective','abstract-noun'])assert.ok(row.posCounts[pos]>=5);
 const bad=structuredClone(extraFrequency);bad.entries[0].zipf=0;assert.throws(()=>C.addIndependentBank(C.makeBank(source,frequency),independent,bad));
});
test('four consecutive correct answers promote immediately from high to rare; counts and percentages never become a vocabulary estimate',async()=>{
 const C=await ready;let s=C.begin(bank(C),'test');
 for(let tier=0;tier<4;tier++)for(let n=0;n<4;n++){
  assert.equal(s.queue[s.answers.length].band,C.BANDS[tier].id);s=respond(C,s);
 }
 assert.equal(s.answers.length,16);assert.equal(s.stopReason,'bank_ceiling');assert.equal(s.report.ceiling,true);
 assert.ok(s.report.bands.every(b=>b.n===4&&b.correct===4&&b.outcome==='promoted'));
 for(const field of ['estimatedRecognized','guessAdjusted','samplingRange','mastery','vocabularySize'])assert.equal(s.report[field],undefined);
 assert.ok(s.report.limitations.some(x=>x.includes('不代表该层完全掌握')));quotas(C,s);
});
test('an error resets promotion streak and adds confirmation, without requiring eight per band',async()=>{
 const C=await ready;let s=C.begin(bank(C),'test');
 for(const mode of [true,false,true,true])s=respond(C,s,mode);
 assert.equal(s.bandIndex,0);assert.equal(s.answers.length,4);assert.equal(s.correctStreak,2);
 s=respond(C,s);assert.equal(s.bandIndex,0);s=respond(C,s);assert.equal(s.bandIndex,1);
 assert.equal(s.answers.length,6);assert.equal(s.queue[6].band,'mid');
});
test('three consecutive wrong or unknown answers stop; untested tiers remain null rather than zero',async()=>{
 const C=await ready;for(const prefix of [0,4]){
 let s=C.begin(bank(C),'test');for(let i=0;i<prefix;i++)s=respond(C,s);
 for(const mode of [false,null,false])s=respond(C,s,mode);
 assert.equal(s.answers.length,prefix+3);assert.equal(s.stopReason,'consecutive_misses');assert.equal(s.report.ceiling,false);
 assert.ok(s.report.bands.slice(prefix?2:1).every(b=>b.n===0&&b.observedRate===null&&b.outcome==='not_tested'));
 assert.equal(C.publicSession('x',s).question,null);
 }
});
test('mixed evidence stops at the tier cap, while the fourth consecutive success at the cap still promotes',async()=>{
 const C=await ready;let s=C.begin(bank(C),'test');for(let n=0;n<10;n++)s=respond(C,s,n%2===0);
 assert.equal(s.stopReason,'tier_limit');assert.equal(s.report.bands[0].outcome,'mixed_evidence');
 s=C.begin(bank(C),'test');for(const mode of [false,true,true,false,true,false,true,true,true,true])s=respond(C,s,mode);
 assert.equal(s.bandIndex,1);assert.equal(s.answers.length,10);assert.equal(s.report,null);
});
test('quota shortages terminate explicitly; animal categories are coalesced and hard caps never relaxed',async()=>{
 const C=await ready,animals=bank(C).filter(q=>q.topic==='animals');assert.ok(animals.length>30);
 const local=animals.slice(0,8).map(q=>({...q,band:'high'}));let s=C.begin(local,'tiny');s=respond(C,s);
 assert.equal(s.stopReason,'insufficient_items');assert.equal(s.answers.length,1);assert.equal(s.report.ceiling,false);
 assert.match(s.report.findings[0],/题库覆盖限制/);
 const synthetic=C.BANDS.flatMap((b,i)=>Array.from({length:6},(_,j)=>({...local[0],id:b.id+j,word:b.id+j,band:b.id,topic:j===0?'animals':'topic-'+i+'-'+j,pos:j===0?'noun':'verb'})));
 s=C.begin(synthetic,'quota',{random:()=>0.999});while(!s.report)s=respond(C,s);quotas(C,s);assert.equal(s.queue.filter(q=>q.topic==='animals').length,2);
 s=C.begin([],'empty');assert.equal(s.report.questionCount,0);assert.equal(s.report.ceiling,false);
});
test('many deterministic paths obey quotas, POS coverage, ordering and bounded termination',async()=>{
 const C=await ready,b=bank(C);
 for(let seed=1;seed<=100;seed++){
  let s=C.begin(b,'test',{random:rng(seed)});
  // Nine answers per tier: mixed evidence followed by four successes.
  while(!s.report){const band=s.queue[s.answers.length].band,n=s.queue.filter(q=>q.band===band).length;s=respond(C,s,![1,3,5].includes(n));assert.ok(s.answers.length<=40)}
  quotas(C,s);assert.equal(s.stopReason,'bank_ceiling');assert.equal(s.answers.length,36);
  for(const row of s.report.bands)assert.ok(['verb','adjective','abstract-noun'].every(p=>row.partsOfSpeech.includes(p)));
 }
});
test('frozen state survives JSON roundtrip; promotion and terminal answer retries are identical, conflicting retries fail',async()=>{
 const C=await ready;let s=C.begin(bank(C),'test');for(let i=0;i<3;i++)s=respond(C,s);
 const q=s.queue[3],input={questionId:q.id,optionId:q.options.find(o=>o.correct).id};
 const advanced=C.answer(s,input,'2026-12-05T12:00:00Z'),resumed=C.answer(JSON.parse(JSON.stringify(s)),input,'2026-12-05T12:00:00Z');
 assert.deepEqual(resumed,advanced);assert.equal(C.answer(resumed,input),resumed);assert.throws(()=>C.answer(resumed,{...input,optionId:null}));
 s=resumed;while(!s.report)s=respond(C,s);const a=s.answers.at(-1);assert.equal(C.answer(s,a),s);
 const publicView=C.publicSession('x',resumed);assert.equal(publicView.stage,'adaptive');assert.equal(publicView.initialCount,null);
 assert.ok(!/"(correct|band|topic|pos|reserve|correctStreak|decisions|sourceId)"/.test(JSON.stringify(publicView)));
});
test('in-flight legacy sessions retain fixed sampling, retries and historical report semantics',async()=>{
 const C=await ready,L=await import('../backend/src/assessment-legacy.js');let s=L.begin(L.makeBank(source,frequency),'old');
 for(let n=0;n<32;n++)s=respond(C,JSON.parse(JSON.stringify(s)),null);
 assert.equal(s.algorithm,'stratified-pilot-v1');assert.equal(s.report.estimatedRecognized,0);assert.equal(s.report.questionCount,32);
 assert.deepEqual(C.publicSession('x',s),L.publicSession('x',s));
});
