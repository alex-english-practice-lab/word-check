const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{DatabaseSync}=require('node:sqlite');
const ready=Promise.all([import('../backend/src/assessment-notification.js'),import('../backend/src/index.js'),import('../backend/src/auth.js'),require('./assessment-scenarios.cjs').scenarios()]);
const student='11111111-1111-4111-8111-111111111111';
async function fixture({migration=true}={}){
 const [N,W,A,rows]=await ready,raw=new DatabaseSync(':memory:');raw.exec('PRAGMA foreign_keys=ON');
 for(const file of fs.readdirSync('backend/migrations').sort().filter(f=>migration||!f.startsWith('0006')))raw.exec(fs.readFileSync('backend/migrations/'+file,'utf8'));
 const prep=(sql,args=[])=>({bind:(...v)=>prep(sql,v),first:async()=>raw.prepare(sql).get(...args)||null,all:async()=>({results:raw.prepare(sql).all(...args)}),run:async()=>raw.prepare(sql).run(...args)});
 const DB={prepare:prep},now=new Date().toISOString();raw.prepare('INSERT INTO students(id,display_name,created_at,updated_at) VALUES(?,?,?,?)').run(student,'Demo Student',now,now);
 const {accessToken}=await A.issueSession(DB,student),env={DB,REPORT_EMAIL_ENABLED:'true',RESEND_API_KEY:'re_test_never_real',REPORT_TO_EMAIL:'teacher@example.test'};
 const call=async(path,body,fetcher=async()=>new Response(JSON.stringify({id:'provider-1'})))=>{const response=await W.handle(new Request('https://local.test'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}),env,{fetcher});return {status:response.status,data:await response.json()}};
 const seed=(index=0)=>{const id=crypto.randomUUID(),state=structuredClone(rows[index].state);state.completedAt=new Date().toISOString();const before={...state,completedAt:null,report:null};raw.prepare('INSERT INTO vocabulary_assessments(id,student_id,state_json,started_at,expires_at) VALUES(?,?,?,?,?)').run(id,student,JSON.stringify(before),now,now);return {id,state,finish:()=>raw.prepare('UPDATE vocabulary_assessments SET state_json=?,completed_at=? WHERE id=?').run(JSON.stringify(state),state.completedAt,id)}};
 const outbox=id=>raw.prepare('SELECT * FROM assessment_notification_outbox WHERE assessment_id=?').get(id);
 return {N,W,raw,DB,env,call,seed,outbox};
}
test('only a persisted completion queues once; retries, history, config and recognition transition never notify',async()=>{
 const f=await fixture();try{
  const id=crypto.randomUUID(),url='/api/student/assessments/'+id,calls=[];const fetcher=async(u,o)=>{calls.push(JSON.parse(o.body));return new Response(JSON.stringify({id:'email-1'}))};
  let s=(await f.call('/api/student/assessments',{id},fetcher)).data,last;
  for(let n=0;n<6;n++){assert.equal(calls.length,0);assert.equal(f.outbox(id),undefined);last={questionId:s.question.id,optionId:null};s=(await f.call(url+'/answers',last,fetcher)).data;if(n===2)assert.equal(s.stage,'application')}
  assert.equal(s.status,'completed');assert.equal(s.report.total,6);assert.equal(calls.length,1);assert.equal(f.outbox(id).status,'sent');assert.equal(f.outbox(id).provider_id,'email-1');assert.equal((await f.N.assessmentNotificationStates(f.DB,student,f.env,[id])).get(id).status,'sent');
  assert.equal(f.outbox(id).completed_at,s.completedAt);assert.ok(f.outbox(id).notification_queued_at);assert.ok(f.outbox(id).email_sent_at);
  assert.deepEqual((await f.call(url+'/answers',last,fetcher)).data,s);await f.call(url);await f.call('/api/student/assessments');await f.call('/api/student/assessments',{id},fetcher);assert.equal(calls.length,1);
  assert.equal(f.raw.prepare('SELECT COUNT(*) n FROM assessment_notification_outbox').get().n,1);assert.equal(f.raw.prepare('SELECT COUNT(*) n FROM email_reports').get().n,0);assert.equal(f.raw.prepare('SELECT COUNT(*) n FROM student_records').get().n,0);
 }finally{f.raw.close()}
});
test('outbox trigger and final result commit atomically, without backfilling existing completed history',async()=>{
 const f=await fixture({migration:false});try{
  const old=f.seed();old.finish();f.raw.exec(fs.readFileSync('backend/migrations/0006_assessment_notifications.sql','utf8'));assert.equal(f.outbox(old.id),undefined);
  const current=f.seed();f.raw.exec("CREATE TRIGGER fail_outbox BEFORE INSERT ON assessment_notification_outbox BEGIN SELECT RAISE(ABORT,'forced failure'); END;");
  assert.throws(current.finish,/forced failure/);assert.equal(f.raw.prepare('SELECT completed_at FROM vocabulary_assessments WHERE id=?').get(current.id).completed_at,null);assert.equal(f.outbox(current.id),undefined);
  f.raw.exec('DROP TRIGGER fail_outbox');current.finish();assert.equal(f.outbox(current.id).completed_at,current.state.completedAt);assert.equal(f.outbox(old.id),undefined);
 }finally{f.raw.close()}
});
test('failure preserves completion; cron retries with frozen content, recipient and stable provider key',async()=>{
 const f=await fixture();try{
  const s=f.seed(1);s.finish();const calls=[],fetcher=async(u,o)=>{calls.push(o);return calls.length===1?new Response(JSON.stringify({message:'temporary failure'}),{status:503}):new Response(JSON.stringify({id:'retry-id'}))};
  assert.equal((await f.N.deliverAssessmentNotification(f.env,s.id,{fetcher})).status,'pending');assert.ok(f.raw.prepare('SELECT completed_at FROM vocabulary_assessments WHERE id=?').get(s.id).completed_at);assert.equal((await f.N.assessmentNotificationStates(f.DB,student,f.env,[s.id])).get(s.id).status,'retry_pending');
  f.raw.prepare('UPDATE students SET display_name=? WHERE id=?').run('Renamed',student);f.env.REPORT_TO_EMAIL='changed@example.test';f.raw.prepare('UPDATE assessment_notification_outbox SET next_attempt_at=? WHERE assessment_id=?').run('2000-01-01T00:00:00.000Z',s.id);
  const originalFetch=global.fetch;try{global.fetch=fetcher;let task;f.W.default.scheduled({},f.env,{waitUntil:p=>task=p});await task}finally{global.fetch=originalFetch}
  assert.equal(f.outbox(s.id).status,'sent',JSON.stringify({row:f.outbox(s.id),now:Date.now()}));assert.equal(calls.length,2);assert.equal(calls[0].body,calls[1].body);assert.equal(calls[0].headers['Idempotency-Key'],calls[1].headers['Idempotency-Key']);assert.match(calls[0].headers['Idempotency-Key'],/^word-check\/assessment\/[a-f0-9]{64}$/);
  const body=JSON.parse(calls[1].body);assert.deepEqual(body.to,['teacher@example.test']);assert.match(body.subject,/Demo Student/);assert.match(body.text,/词汇应用：5\/6/);assert.ok(!/Bearer|re_test|correctAnswer|未完成题.*答案/.test(body.text));
 }finally{f.raw.close()}
});
test('provider acceptance followed by database acknowledgement loss safely retries within the key window',async()=>{
 const f=await fixture();try{
  const s=f.seed();s.finish();let fail=true;const original=f.DB.prepare;
  f.DB.prepare=sql=>{const p=original(sql);if(!sql.includes("SET status='sent'"))return p;return {bind:(...args)=>{const stmt=p.bind(...args);return {...stmt,run:async()=>{if(fail){fail=false;throw Error('ack lost')}return stmt.run()}}}}};
  const accepted=new Map();let requests=0;const fetcher=async(u,o)=>{requests++;const key=o.headers['Idempotency-Key'];if(!accepted.has(key))accepted.set(key,'only-one');return new Response(JSON.stringify({id:accepted.get(key)}))};
  await f.N.deliverAssessmentNotification(f.env,s.id,{fetcher});assert.equal(f.outbox(s.id).status,'pending');f.raw.prepare('UPDATE assessment_notification_outbox SET next_attempt_at=?').run('2000-01-01T00:00:00.000Z');
  const outcome=await f.N.processAssessmentNotifications(f.env,{fetcher});assert.equal(requests,2,JSON.stringify({outcome,row:f.outbox(s.id),now:Date.now()}));assert.equal(accepted.size,1);assert.equal(f.outbox(s.id).provider_id,'only-one');
 }finally{f.raw.close()}
});
test('concurrent workers claim once and a stale lease cannot overwrite a newer sender',async()=>{
 const f=await fixture();try{
  const s=f.seed();s.finish();let release,entered;const gate=new Promise(r=>entered=r);let requests=0;
  const first=f.N.deliverAssessmentNotification(f.env,s.id,{fetcher:async()=>{requests++;entered();await new Promise(r=>release=r);return new Response(JSON.stringify({id:'stale'}))}});await gate;
  assert.equal((await f.N.deliverAssessmentNotification(f.env,s.id,{fetcher:async()=>{throw Error('duplicate')}})).status,'sending');assert.equal(requests,1);
  f.raw.prepare('UPDATE assessment_notification_outbox SET lease_until=?').run('2000-01-01T00:00:00.000Z');
  await f.N.deliverAssessmentNotification(f.env,s.id,{fetcher:async()=>new Response(JSON.stringify({id:'current'}))});release();assert.equal((await first).status,'lease_lost');assert.equal(f.outbox(s.id).provider_id,'current');
 }finally{f.raw.close()}
});
test('unknown-result retries stop before provider key expiry; missing config never pretends sent',async()=>{
 const f=await fixture();try{
  const s=f.seed();s.finish();let calls=0;const fetcher=async()=>{calls++;throw Error('unexpected')};
  const disabled={...f.env,REPORT_EMAIL_ENABLED:'false'},missing={...f.env,RESEND_API_KEY:''};
  assert.equal((await f.N.deliverAssessmentNotification(disabled,s.id,{fetcher})).status,'disabled');assert.equal((await f.N.deliverAssessmentNotification(missing,s.id,{fetcher})).status,'not_configured');
  assert.equal((await f.N.assessmentNotificationStates(f.DB,student,missing,[s.id])).get(s.id).status,'not_configured');
  f.raw.prepare('UPDATE assessment_notification_outbox SET first_attempt_at=?').run(new Date(Date.now()-24*3600000).toISOString());
  assert.equal((await f.N.deliverAssessmentNotification(f.env,s.id,{fetcher})).status,'needs_review');assert.equal(calls,0);assert.equal((await f.N.assessmentNotificationStates(f.DB,student,f.env,[s.id])).get(s.id).status,'needs_review');
 }finally{f.raw.close()}
});
test('completion times use named zones, historical DST transitions and current Vancouver rules',async()=>{
 const [N]=await ready;
 assert.equal(N.completionTime('2026-03-08T09:59:59Z','America/Vancouver'),'2026-03-08 01:59:59');assert.equal(N.completionTime('2026-03-08T10:00:00Z','America/Vancouver'),'2026-03-08 03:00:00');
 assert.equal(N.completionTime('2026-11-01T08:59:59Z','America/Vancouver'),'2026-11-01 01:59:59');assert.equal(N.completionTime('2026-11-01T09:00:00Z','America/Vancouver'),'2026-11-01 02:00:00');
 assert.equal(N.completionTime('2025-11-02T08:59:59Z','America/Vancouver'),'2025-11-02 01:59:59');assert.equal(N.completionTime('2025-11-02T09:00:00Z','America/Vancouver'),'2025-11-02 01:00:00');
 assert.equal(N.completionTime('2026-12-11T23:30:00Z','Asia/Shanghai'),'2026-12-12 07:30:00');
});
test('a fresh event is deliverable despite database clock skew, but retry backoff is respected',async()=>{
 const f=await fixture();try{
  const s=f.seed();s.finish();const future=new Date(Date.now()+60000).toISOString();f.raw.prepare('UPDATE assessment_notification_outbox SET next_attempt_at=? WHERE assessment_id=?').run(future,s.id);
  let requests=0;const fetcher=async()=>{requests++;return new Response(JSON.stringify({message:'retry later'}),{status:503})};
  await f.N.deliverAssessmentNotification(f.env,s.id,{fetcher});assert.equal(requests,1);assert.equal(f.outbox(s.id).attempts,1);
  await f.N.deliverAssessmentNotification(f.env,s.id,{fetcher});assert.equal(requests,1);assert.equal(f.outbox(s.id).status,'pending');
 }finally{f.raw.close()}
});
test('email uses the completion snapshot and escaped identity; failures redact API credentials',async()=>{
 const f=await fixture();try{
  const s=f.seed();s.finish();const row=f.outbox(s.id),email=f.N.buildAssessmentEmail({...row,student_name:'Demo <script>alert(1)</script>\nName'});
  assert.ok(!email.subject.includes('\n'));assert.ok(!email.html.includes('<script>'));assert.match(email.html,/&lt;script&gt;/);assert.match(email.text,new RegExp(s.id));assert.match(email.text,/总题数：28/);assert.match(email.text,/词汇识别：16\/16/);assert.match(email.text,/词族配对：3\/3/);
  await f.N.deliverAssessmentNotification(f.env,s.id,{fetcher:async()=>{throw Error('Bearer '+f.env.RESEND_API_KEY)}});assert.ok(!f.outbox(s.id).last_error.includes(f.env.RESEND_API_KEY));
 }finally{f.raw.close()}
});

test('completion emails match student and teacher facts across every scenario, without automated advice',async()=>{
 const [N]=await ready,S=await import('../backend/src/assessment-summary.js'),rows=await require('./assessment-scenarios.cjs').scenarios();
 const old=require('./fixtures/assessment-pre-quality.json').completed;rows.push({state:old,report:old.report});
 for(const {state,report} of rows){
  const copy=structuredClone(report),summary=S.studentSummary(report,state.completedAt),row={assessment_id:'example-assessment',student_name:'Example Student',completed_at:state.completedAt,report_json:JSON.stringify(report)};
  const email=N.buildAssessmentEmail(row);
  assert.ok(email.text.includes('总题数：'+summary.total));
  assert.ok(email.text.includes('词汇识别：'+summary.recognition.correct+'/'+summary.recognition.answered));
  assert.ok(email.text.includes('词汇应用：'+summary.application.correct+'/'+summary.application.answered));
  const f=summary.families;
  if(f.completed)assert.ok(email.text.includes('词族配对：'+f.bothRecognized+'/'+f.completed+' 组已完成配对两词均答对'));
  else assert.match(email.text,/词族配对：尚无已完成配对/);
  assert.ok(email.text.includes('计划 '+f.planned+' 组'));assert.ok(email.text.includes(N.completionTime(state.completedAt,'America/Vancouver')));assert.ok(email.text.includes(N.completionTime(state.completedAt,'Asia/Shanghai')));
  assert.ok(email.html.includes('href="'+N.TEACHER_DASHBOARD_URL+'"'));assert.ok(!/初步观察：|下一步：|undefined|Zipf|correctAnswer|token=/.test(email.text));assert.deepEqual(report,copy);
 }
});
