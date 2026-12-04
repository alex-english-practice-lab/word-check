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
  assert.equal((await call('/api/assessment/config')).poolSize,256);
  const id=crypto.randomUUID(),url='/api/student/assessments/'+id;
  let session=await call('/api/student/assessments',{id}),last;
  assert.deepEqual(await call('/api/student/assessments',{id}),session);
  while(!session.report){
   last={questionId:session.question.id,optionId:null};
   session=await call(url+'/answers',last);
   assert.deepEqual(await call(url+'/answers',last),session);
  }
  assert.equal(session.report.questionCount,32);assert.equal(session.report.estimatedRecognized,0);
  assert.deepEqual(await call(url),session);
  assert.equal((await call('/api/student/assessments')).assessments.length,1);
  for(const table of ['student_records','email_reports'])assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM '+table).first()).n,0);
  console.log('PASS workerd + D1: all migrations, authenticated assessment, 32 answers, idempotent retries, report/history and practice/email isolation');
 }finally{await mf.dispose()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
