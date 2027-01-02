const {DatabaseSync}=require('node:sqlite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const {overview,rebuild,detail}=await import('../backend/src/overview.js');
 for(const size of [100,1000,5000]){
 const sql=new DatabaseSync(':memory:');
 for(const file of ['0001_students','0002_assignments_records','0003_assignment_revocation'])sql.exec(fs.readFileSync('backend/migrations/'+file+'.sql','utf8'));
 let queries=0,rows=0;
 const prepare=text=>{
  const stmt=sql.prepare(text);
  const bind=(...args)=>({
   first(){queries++;const r=stmt.get(...args);if(r)rows++;return r},
   all(){queries++;const results=stmt.all(...args);rows+=results.length;return {results}},
   run(){return stmt.run(...args)}
  });
  return {bind,...bind()};
 };
 const db={prepare,batch:w=>w.map(x=>x.run())};
 const insert=sql.prepare('INSERT INTO student_records(student_id,kind,record_id,payload_json,payload_hash,updated_at) VALUES(?,?,?,?,?,?)');
 for(let i=0;i<10;i++)sql.prepare("INSERT INTO students(id,display_name,status,created_at,updated_at) VALUES(?,?,'active','x','x')").run('s'+i,'demo'+i);
 for(let i=0;i<size;i++){
  const date=(i<20?'2026-12-28':i<40?'2026-12-10':i<60?'2025-12-28':'2026-04-01')+'T18:00:00Z';
  const ids=Array.from({length:i===0?1296:20},(_,k)=>String(k));
  const p=i%5===4?{session:{status:'completed',seenIds:ids},pack:{wordIds:ids}}:
   {question_type:'recognition_single',planned_question_ids:ids,answers:ids.map((question_id,k)=>({question_id,correct:k%5!==0})),finished:true};
  insert.run('s'+i%10,p.session?'session':'daily','r'+i,JSON.stringify(p),'h'+i,date);
 }
 sql.exec(fs.readFileSync('backend/migrations/0012_task_overview.sql','utf8'));
 const today='2026-12-28',env={REPORT_FACTS:'on'};
 assert.ok((await overview(db,new URLSearchParams({from:today}),env)).pending);
 while((await rebuild(db)).processed){}
 assert.equal(sql.prepare('SELECT count(*) AS n FROM report_facts').get().n,size);
 for(const [scope,params] of Object.entries({today:{from:today},month:{from:'2026-11-29',to:today,student:'s0'},past:{from:'2025-12-28'},detail:{student:'s0',kind:'daily',id:'r0'}})){
  const q=new URLSearchParams(params);
  let compare;
  for(const indexed of scope==='detail'?[true]:[false,true]){
   const times=[];let bytes;
   for(let repeat=0;repeat<11;repeat++){
    queries=rows=0;const start=performance.now();
    const data=scope==='detail'?await detail(db,q):await overview(db,q,indexed?env:{});
    bytes=Buffer.byteLength(JSON.stringify(data));
    if(repeat)times.push(performance.now()-start);
    if(scope==='detail')assert.equal(data.payload.answers.length,1296);
    else if(!repeat){
     const {serverNow,coverage,updatedAt,...report}=data;
     if(!indexed)compare=report;else assert.deepEqual(report,compare);
    }
   }
   times.sort((a,b)=>a-b);
   console.log([size,scope,indexed?'indexed':'raw',queries,rows,bytes,times[4].toFixed(2),times[9].toFixed(2)].join(','));
  }
 }
 sql.close();
 }
})().catch(e=>{console.error(e.message.slice(0,800));process.exitCode=1});
