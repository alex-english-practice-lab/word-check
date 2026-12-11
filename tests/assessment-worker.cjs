// Exercises the bundled Worker in workerd with local D1. No cloud credentials.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Miniflare,convertV4MiniflareOptions}=require('../backend/node_modules/miniflare');
async function main(){
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:"assessment",modules:true,scriptPath:path.resolve(process.argv[2]||'backend/.wrangler/assessment-test/index.js'),compatibilityDate:'2026-10-01',d1Databases:['DB']}]}));
 try{
  const db=await mf.getD1Database('DB');
  for(const file of fs.readdirSync('backend/migrations').filter(f=>f.endsWith('.sql')).sort()){
   const sql=fs.readFileSync('backend/migrations/'+file,'utf8').replace(/--[^\n]*/g,'');
   for(const statement of sql.split(';').filter(s=>s.trim()))await db.prepare(statement).run();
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
  assert.equal(session.report.questionCount,6);assert.equal(session.report.evidenceOnly,true);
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
  assert.equal(session.report.questionCount,28);assert.equal(session.report.stopReason,'bank_ceiling');
  assert.equal(session.report.estimatedRecognized,undefined);assert.equal(session.report.readiness.status,'enough');assert.equal(session.report.familyProfile.bothRecognized,3);
  assert.equal(session.report.recognitionCount+session.report.applicationCount+session.report.familyCount,28);
  const {getAssessmentReview}=await import('../backend/src/assessment.js');
  const trace=await getAssessmentReview(db,student,promotedId);assert.deepEqual(trace.report,session.report);assert.equal(trace.review.items.length,28);
  assert.ok(trace.review.items.every(q=>q.correctAnswer&&q.selected===q.correctAnswer));
  assert.equal((await mf.dispatchFetch('http://localhost/api/teacher/assessments/'+promotedId+'?studentId='+student,{headers:{Authorization:'Bearer '+accessToken}})).status,403);
  assert.equal((await call('/api/student/assessments')).assessments.length,2);
  for(const table of ['student_records','email_reports'])assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM '+table).first()).n,0);
  console.log('PASS workerd + D1: migrations, authenticated early stop and 28-answer application/family completion, retries/resume, reports/history and practice/email isolation');
 }finally{await mf.dispose()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
