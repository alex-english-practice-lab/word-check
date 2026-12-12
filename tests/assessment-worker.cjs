// Exercises the bundled Worker in workerd with local D1. No cloud credentials.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Miniflare,convertV4MiniflareOptions}=require('../backend/node_modules/miniflare');
async function main(){
 const providerCalls=[];
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:"assessment",modules:true,scriptPath:path.resolve(process.argv[2]||'backend/.wrangler/assessment-test/index.js'),compatibilityDate:'2026-10-01',d1Databases:['DB'],
  bindings:{REPORT_EMAIL_ENABLED:'true',RESEND_API_KEY:'mock-local-only',TEACHER_EMAIL:'teacher@example.test'},
  outboundService:async request=>{assert.equal(request.url,'https://api.resend.com/emails');providerCalls.push({body:await request.json(),key:request.headers.get('Idempotency-Key')});return new Response(JSON.stringify({id:'mock-worker-provider-'+providerCalls.length}))}
 }]}));
 try{
  const db=await mf.getD1Database('DB');
  for(const file of fs.readdirSync('backend/migrations').filter(f=>f.endsWith('.sql')).sort()){
   const sql=fs.readFileSync('backend/migrations/'+file,'utf8').replace(/--[^\n]*/g,'');
   const triggers=[...sql.matchAll(/CREATE TRIGGER[\s\S]*?END;/g)].map(m=>m[0]);
   for(const statement of sql.replace(/CREATE TRIGGER[\s\S]*?END;/g,'').split(';').filter(s=>s.trim()))await db.prepare(statement).run();
   for(const trigger of triggers)await db.prepare(trigger).run();
  }
  const student=crypto.randomUUID(),now=new Date().toISOString();
  await db.prepare('INSERT INTO students(id,display_name,created_at,updated_at) VALUES(?,?,?,?)').bind(student,'Local Worker Test',now,now).run();
  const {issueSession}=await import('../backend/src/auth.js'),{accessToken}=await issueSession(db,student);
  const call=async(url,body)=>{
   const res=await mf.dispatchFetch('http://localhost'+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+accessToken,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
   const data=await res.json();assert.ok(res.ok,JSON.stringify(data));return data;
  };
  assert.equal((await call('/api/assessment/config')).poolSize,352);
  const id=crypto.randomUUID(),url='/api/student/assessments/'+id;
  let session=await call('/api/student/assessments',{id}),last;
  assert.deepEqual(await call('/api/student/assessments',{id}),session);
  while(!session.report){
   last={questionId:session.question.id,optionId:null};
   session=await call(url+'/answers',last);
   assert.deepEqual(await call(url+'/answers',last),session);
  }
  assert.equal(session.report.total,6);assert.equal(session.report.view,'student-summary-v1');
  assert.deepEqual(await call(url),session);
  assert.equal((await call('/api/student/assessments')).assessments.length,1);
  const promotedId=crypto.randomUUID(),promotedUrl='/api/student/assessments/'+promotedId;
  session=await call('/api/student/assessments',{id:promotedId});
  for(let n=0;n<28;n++){
   const row=await db.prepare('SELECT state_json FROM vocabulary_assessments WHERE id=?').bind(promotedId).first();
   const saved=JSON.parse(row.state_json),q=saved.phase==='recognition'?saved.recognition.queue[saved.recognition.answers.length]:saved.extension.queue[saved.extension.answers.length];
   if(n<16)assert.equal(q.band,['high','mid','low','rare'][Math.floor(n/4)]);
   const input={questionId:q.id,optionId:q.options.find(o=>o.correct).id};
   session=await call(promotedUrl+'/answers',input);
   assert.deepEqual(await call(promotedUrl+'/answers',input),session);
   assert.deepEqual(await call(promotedUrl),session);
  }
  assert.equal(session.report.total,28);assert.deepEqual(session.report.recognition,{correct:16,answered:16});assert.deepEqual(session.report.application,{correct:6,answered:6});
  assert.ok(!/"(bands|readiness|familyProfile|ruleSnapshot)"/.test(JSON.stringify(session)));
  const {getAssessmentReview}=await import('../backend/src/assessment.js'),trace=await getAssessmentReview(db,student,promotedId);
  assert.equal(trace.report.questionCount,session.report.total);assert.equal(trace.review.items.length,28);assert.equal(trace.report.familyProfile.bothRecognized,3);
  assert.ok(trace.review.items.every(q=>q.correctAnswer&&q.selected===q.correctAnswer));
  assert.equal((await mf.dispatchFetch('http://localhost/api/teacher/assessments/'+promotedId+'?studentId='+student,{headers:{Authorization:'Bearer '+accessToken}})).status,403);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM assessment_notification_outbox').first()).n,2);
  let savedNotification;
  for(let n=0;n<100;n++){savedNotification=await db.prepare('SELECT status,completed_at,email_sent_at,provider_id FROM assessment_notification_outbox WHERE assessment_id=?').bind(promotedId).first();if(savedNotification.status==='sent')break;await new Promise(r=>setTimeout(r,20))}
  assert.equal(savedNotification.status,'sent',JSON.stringify({savedNotification,providerCalls:providerCalls.length}));assert.equal(savedNotification.completed_at,session.completedAt);assert.ok(savedNotification.email_sent_at);
  assert.equal(providerCalls.length,2);assert.notEqual(providerCalls[0].key,providerCalls[1].key);const sentPayload=providerCalls[1].body;
  assert.match(sentPayload.text,/词汇识别：16\/16/);assert.match(sentPayload.text,/词汇应用：6\/6/);
  const {completionTime}=await import('../backend/src/assessment-notification.js');assert.ok(sentPayload.text.includes('完成时间（温哥华）：'+completionTime(session.completedAt,'America/Vancouver')));
  assert.equal((await call('/api/student/assessments')).assessments.length,2);
  for(const table of ['student_records','email_reports'])assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM '+table).first()).n,0);
  console.log('PASS workerd + D1: migrations, authenticated early stop and 28-answer application/family completion, retries/resume, student summaries, teacher detail, atomic notification outbox, Worker-origin mocked Resend delivery, named-zone time and practice/email isolation');
 }finally{await mf.dispose()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
