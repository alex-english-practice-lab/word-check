const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {DatabaseSync}=require('node:sqlite');
const core=require('../practice-core.js');
const student='11111111-1111-4111-8111-111111111111';
function database(){
 const sql=new DatabaseSync(':memory:');
 for(const file of fs.readdirSync('backend/migrations').sort())sql.exec(fs.readFileSync('backend/migrations/'+file,'utf8'));
 sql.prepare("INSERT INTO students(id,display_name,status,created_at,updated_at) VALUES(?,'Test','active','x','x')").run(student);
 const prep=(query,args=[])=>({bind:(...a)=>prep(query,a),first:async()=>sql.prepare(query).get(...args)||null,all:async()=>({results:sql.prepare(query).all(...args)}),run:async()=>sql.prepare(query).run(...args)});
 return {prepare:prep,sql};
}

async function run(n){
 const db=database(),{listRecords,changesSince}=await import('../backend/src/records.js');
 const insert=db.sql.prepare('INSERT INTO student_records(student_id,kind,record_id,payload_json,payload_hash,updated_at) VALUES(?,?,?,?,?,?)');
 const add=i=>{
  const kind=['session','daily','check'][i%3],id='r'+i;
  const payload=kind==='daily'?{id,answers:[]}:{[kind==='check'?'attempt':'session']:{id,updatedAt:new Date().toISOString(),status:'completed'}};
  insert.run(student,kind,id,JSON.stringify(payload),'h'+i,new Date().toISOString());
 };
 for(let i=0;i<n-1;i++)add(i);
 const {receive}=await import('../backend/src/record-parts.js'),{digest}=await import('../backend/src/auth.js'),{putRecord}=await import('../backend/src/records.js');
 const answers=Array.from({length:1296},(_,i)=>({question_id:'q'+i,prompt:'中文选项'.repeat(32),correct:i%3>0}));
 const raw=JSON.stringify({id:'big',kind:'daily',payload:{id:'big',planned_question_ids:answers.map(a=>a.question_id),answers,finished:true,completed_at:new Date().toISOString()}});
 const chunks=raw.match(/[\s\S]{1,35000}/g),meta={id:'big',total:chunks.length,checksum:await digest(raw)};
 for(const [part,data] of chunks.entries())await receive(db,student,{...meta,op:'part',part,data});
 const result=await receive(db,student,{...meta,op:'finish'});await putRecord(db,student,result.input,result);
 async function measure(modern,after=0){
  const start=performance.now();let requests=0,bytes=0,records=0,high=null,first;
  do{
   const page=modern?await changesSince(db,student,after,high):await listRecords(db,student,after);
   first??=performance.now()-start;
   requests++;bytes+=Buffer.byteLength(JSON.stringify(page));records+=page.records.length;
   high=page.high;after=page.nextCursor;
  }while(after!==null);
  return {requests,bytes,records,firstPageMs:+first.toFixed(2),totalMs:+(performance.now()-start).toFixed(2),high};
 }
 const old=await measure(false),full=await measure(true),empty=await measure(true,full.high);
 add(n);db.sql.prepare("UPDATE student_records SET payload_hash='new',payload_json=json_set(payload_json,'$.session.status','updated') WHERE record_id='r0'").run();
 const delta=await measure(true,full.high);
 assert.equal(full.records,n);assert.equal(empty.records,0);assert.equal(delta.records,2);
 const first=await changesSince(db,student,0);add(n+1);
 assert.equal((await changesSince(db,student,first.high)).records.length,1);
 assert.ok((await changesSince(db,student,0)).records.length<=100);
 await assert.rejects(changesSince(db,student,9999999));
 db.sql.close();console.log(JSON.stringify({n,old,full,empty,delta}));
}
(async()=>{for(const n of [100,1000,5000])await run(n)})().catch(e=>{console.error(e);process.exitCode=1});
