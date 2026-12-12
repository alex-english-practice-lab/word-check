const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),cryptoNode=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const source=require('../data/recognition_v3_pilot.json'),frequency=require('../data/assessment-frequency.v1.json');
const ready=Promise.all([import('../backend/src/assessment-legacy.js'),import('../backend/src/index.js'),import('../backend/src/auth.js')]);
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
function database(){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const f of fs.readdirSync('backend/migrations').filter(x=>x.endsWith('.sql')).sort())db.exec(fs.readFileSync('backend/migrations/'+f,'utf8'));
 const prepare=(sql,args=[])=>({bind:(...values)=>prepare(sql,values),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
 return {prepare:sql=>prepare(sql),raw:db};
}
async function setup(){
 const [core,{handle},{issueSession}]=await ready,DB=database(),at=new Date().toISOString();
 for(const id of [A,B])DB.raw.prepare('INSERT INTO students(id,display_name,created_at,updated_at) VALUES(?,?,?,?)').run(id,id,at,at);
 const auth=await issueSession(DB,A),authB=await issueSession(DB,B),env={DB,FRONTEND_ORIGIN:'https://school.test'};
 const call=async(path,method='GET',body,token=auth.accessToken)=>{
  const response=await handle(new Request('https://api.test'+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})}),env);
  return {status:response.status,data:await response.json()};
 };
 return {core,DB,call,authB,env};
}
test('frequency data is traceable to unchanged source; no synthetic words or bands',async()=>{
 const [C]=await ready,bank=C.makeBank(source,frequency),meta=C.metadata(bank,frequency.version);
 assert.equal(frequency.questionSourceSha256,cryptoNode.createHash('sha256').update(fs.readFileSync('data/recognition_v3_pilot.json')).digest('hex'));
 assert.equal(bank.length,256);assert.equal(frequency.excluded.length,53);assert.equal(meta.initialCount,32);assert.equal(meta.maxCount,45);
 assert.deepEqual(meta.bands.map(b=>b.poolSize),[9,107,123,17]);assert.equal(meta.calibrated,false);
 assert.throws(()=>C.makeBank(source,{entries:[{...frequency.entries[0],term:'invented'}]}));
});
test('stratified random sampling, opaque randomized options, and no intermediate answer feedback',async()=>{
 const [C]=await ready,bank=C.makeBank(source,frequency),state=C.begin(bank,frequency.version);
 assert.equal(new Set(state.queue.map(q=>q.sourceId)).size,32);
 for(const b of C.BANDS)assert.equal(state.queue.filter(q=>q.band===b.id).length,8);
 const positions=new Set();for(let i=0;i<20;i++)positions.add(C.begin(bank,frequency.version).queue[0].options.findIndex(o=>o.correct));assert.equal(positions.size,4);
 const view=C.publicSession('session',state);assert.deepEqual(Object.keys(view.question).sort(),['id','options','word']);assert.equal(view.report,null);
 assert.ok(view.question.options.every(o=>Object.keys(o).sort().join(',')==='id,text'));
 assert.ok(!JSON.stringify(view).includes('correct'));assert.ok(!JSON.stringify(view).includes('sourceId'));
});
test('unknown, all-correct and all-wrong terminate at initial stage; no fabricated total vocabulary',async()=>{
 const [C]=await ready,bank=C.makeBank(source,frequency);
 for(const mode of ['unknown','correct','wrong']){
  let s=C.begin(bank,frequency.version);
  while(!s.report){const q=s.queue[s.answers.length];s=C.answer(s,{questionId:q.id,optionId:mode==='unknown'?null:q.options.find(o=>o.correct===(mode==='correct')).id})}
  assert.equal(s.answers.length,32);assert.equal(s.report.estimatedRecognized,mode==='correct'?256:0);
  assert.equal(s.report.ceiling,mode==='correct');assert.equal(s.report.unit,'题库词项');
  assert.ok(s.report.samplingRange.every(x=>x>=0&&x<=256));assert.equal(s.report.guessAdjusted,mode==='correct'?256:0);
 }
});
test('uncertain and inverted layers get bounded nonrepeating followups; estimates use initial stage only',async()=>{
 const [C]=await ready;let s=C.begin(C.makeBank(source,frequency),frequency.version);const counts={};
 for(let i=0;i<32;i++){
  const q=s.queue[i],n=counts[q.band]=(counts[q.band]||0)+1;
  s=C.answer(s,{questionId:q.id,optionId:q.options.find(o=>o.correct===(n<=4)).id});
 }
 assert.equal(s.queue.length,45);assert.equal(new Set(s.queue.map(q=>q.sourceId)).size,45);
 const finish=correct=>{let copy=structuredClone(s);while(!copy.report){const q=copy.queue[copy.answers.length];copy=C.answer(copy,{questionId:q.id,optionId:q.options.find(o=>o.correct===correct).id})}return copy.report};
 const yes=finish(true),no=finish(false);assert.equal(yes.estimatedRecognized,no.estimatedRecognized);assert.equal(yes.guessAdjusted,no.guessAdjusted);assert.notDeepEqual(yes.bands,no.bands);
  assert.equal(yes.estimatedRecognized,130);assert.equal(yes.guessAdjusted,90);
 assert.deepEqual(yes.samplingRange,no.samplingRange);
});
test('frequency inversions trigger followup even for a zero-scoring high-frequency layer',async()=>{
 const [C]=await ready;let s=C.begin(C.makeBank(source,frequency),frequency.version);
 for(let i=0;i<32;i++){const q=s.queue[i];s=C.answer(s,{questionId:q.id,optionId:q.band==='high'?null:q.options.find(o=>o.correct).id})}
 assert.equal(s.queue.length,33);assert.equal(s.queue[32].band,'high');
 s=C.answer(s,{questionId:s.queue[32].id,optionId:null});
 assert.ok(s.report.findings.some(t=>t.includes('倒挂')));
});
test('assessment routes enforce identity, ownership, request limits and answer validation',async()=>{
 const {DB,call,authB}=await setup();try{
  assert.equal((await call('/api/student/assessments','GET',undefined,null)).status,401);
  assert.equal((await call('/api/teacher/assessments?studentId='+A)).status,403);
  assert.equal((await call('/api/student/assessments','POST',{id:'bad'})).status,400);
  const id=crypto.randomUUID(),start=await call('/api/student/assessments','POST',{id});assert.equal(start.status,201);
  assert.equal((await call('/api/student/assessments/'+id,'GET',undefined,authB.accessToken)).status,404);
  assert.equal((await call('/api/student/assessments','POST',{id},authB.accessToken)).status,409);
  assert.equal((await call('/api/student/assessments/'+id+'/answers','POST',{questionId:start.data.question.id,optionId:'spoof'})).status,409);
  assert.equal((await call('/api/student/assessments/'+id+'/answers','POST',{questionId:'future',optionId:null})).status,409);
  assert.equal((await call('/api/student/assessments/'+id+'/answers','POST',null)).status,400);
  assert.equal((await call('/api/student/assessments?before=NaN')).status,400);
 }finally{DB.raw.close()}
});
test('start and answers are idempotent, conflicting concurrent answers cannot overwrite, and state resumes',async()=>{
 const {DB,call}=await setup();try{
  const id=crypto.randomUUID(),a=(await call('/api/student/assessments','POST',{id})).data;
  assert.deepEqual((await call('/api/student/assessments','POST',{id})).data,a);
  const path='/api/student/assessments/'+id+'/answers',input={questionId:a.question.id,optionId:null};
  const result=await Promise.all([call(path,'POST',input),call(path,'POST',input)]);assert.ok(result.every(r=>r.status===200));
  const resumed=(await call('/api/student/assessments/'+id)).data;assert.equal(resumed.answered,1);assert.notEqual(resumed.question.id,a.question.id);
  assert.equal((await call(path,'POST',{...input,optionId:a.question.options[0].id})).status,409);
  const q=resumed.question,race=await Promise.all([call(path,'POST',{questionId:q.id,optionId:null}),call(path,'POST',{questionId:q.id,optionId:q.options[0].id})]);
  assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
  assert.equal((await call('/api/student/assessments/'+id)).data.answered,2);
 }finally{DB.raw.close()}
});
test('completion persists an immutable report, is independent of bank updates and never enters practice or email tables',async()=>{
 const {DB,call}=await setup();try{
  const id=crypto.randomUUID();let state=(await call('/api/student/assessments','POST',{id})).data,last;
  while(!state.report){last={questionId:state.question.id,optionId:null};state=(await call('/api/student/assessments/'+id+'/answers','POST',last)).data}
  assert.equal(state.report.estimatedRecognized,undefined);assert.equal(state.report.view,'student-summary-v2');assert.equal(state.status,'completed');assert.equal(state.question,null);
  assert.deepEqual((await call('/api/student/assessments/'+id+'/answers','POST',last)).data,state);
  assert.deepEqual((await call('/api/student/assessments/'+id)).data,state);
  assert.equal((await call('/api/student/assessments')).data.assessments[0].report.total,6);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM student_records').get().n,0);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM email_reports').get().n,0);
 }finally{DB.raw.close()}
});
test('unfinished expiry, daily start quota, disabled students and paginated history',async()=>{
 const {DB,call}=await setup();try{
  const id=crypto.randomUUID(),start=(await call('/api/student/assessments','POST',{id})).data;
  DB.raw.prepare('UPDATE vocabulary_assessments SET expires_at=? WHERE id=?').run('2020-01-01T00:00:00.000Z',id);
  assert.equal((await call('/api/student/assessments/'+id+'/answers','POST',{questionId:start.question.id,optionId:null})).status,410);
  for(let i=0;i<9;i++)assert.equal((await call('/api/student/assessments','POST',{id:crypto.randomUUID()})).status,201);
  assert.equal((await call('/api/student/assessments','POST',{id:crypto.randomUUID()})).status,429);
  for(let i=0;i<15;i++)DB.raw.prepare('INSERT INTO vocabulary_assessments(id,student_id,state_json,started_at,expires_at) SELECT ?,student_id,state_json,started_at,expires_at FROM vocabulary_assessments WHERE id=?').run(crypto.randomUUID(),id);
  const page=(await call('/api/student/assessments')).data,next=(await call('/api/student/assessments?before='+page.nextCursor)).data;
  assert.equal(page.assessments.length,20);assert.equal(next.assessments.length,5);assert.equal(next.nextCursor,null);assert.equal(new Set([...page.assessments,...next.assessments].map(s=>s.id)).size,25);
  DB.raw.prepare('UPDATE students SET status=? WHERE id=?').run('disabled',A);assert.equal((await call('/api/student/assessments/'+id)).status,401);
 }finally{DB.raw.close()}
});
test('teacher review uses only completed frozen submitted items and never leaks through student routes',async()=>{
 const {DB,call}=await setup(),{getAssessmentReview}=await import('../backend/src/assessment.js');try{
  const id=crypto.randomUUID();let s=(await call('/api/student/assessments','POST',{id})).data;
  assert.equal((await call('/api/teacher/assessments/'+id+'?studentId='+A)).status,403);
  await assert.rejects(getAssessmentReview(DB,A,id),/完成后/);
  while(!s.report)s=(await call('/api/student/assessments/'+id+'/answers','POST',{questionId:s.question.id,optionId:null})).data;
  const before=DB.raw.prepare('SELECT state_json FROM vocabulary_assessments WHERE id=?').get(id).state_json;
  const review=await getAssessmentReview(DB,A,id);assert.equal(review.report.questionCount,s.report.total);assert.equal(review.review.items.length,6);
  assert.ok(review.review.items.every(q=>q.selected===null&&q.correctAnswer&&q.options.length===4));
  assert.ok(!JSON.stringify(s).includes('correctAnswer'));assert.ok(!JSON.stringify((await call('/api/student/assessments')).data).includes('correctAnswer'));
  const checks=[s,(await call('/api/student/assessments/'+id+'?view=teacher')).data,(await call('/api/student/assessments','POST',{id})).data,(await call('/api/student/assessments')).data];
  for(const payload of checks)assert.ok(!/"(bands|readiness|familyProfile|ruleSnapshot|correctAnswer)"/.test(JSON.stringify(payload)));
  assert.equal(DB.raw.prepare('SELECT state_json FROM vocabulary_assessments WHERE id=?').get(id).state_json,before);
  await assert.rejects(getAssessmentReview(DB,B,id),/不存在/);
 }finally{DB.raw.close()}
});
