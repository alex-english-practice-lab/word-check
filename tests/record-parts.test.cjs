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
function attempt(n){
 const q=require('../data/recognition_v3_pilot.json').questions[0],at=new Date().toISOString();
 const answers=Array.from({length:n},(_,i)=>({...core.snapshot(q,q.options,core.grade(q,i%2?[q.correct_option_id]:[]),at),question_id:'q'+i,prompt:'中文'.repeat(100)}));
 return {id:'test'+n,completed_at:at,answers,finished:true,planned_question_ids:answers.map(a=>a.question_id)};
}
async function client(attempts,post){
 const storage=new Map(),ctrl={mode:'named',apiBase:'',token:'test',current:{id:student},storage:{length:0,getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 const window={WordCheckPracticeCore:{readStoreDetailed:()=>({store:{attempts}})},WordStudentIdentity:ctrl,crypto,addEventListener(){},setTimeout:(cb,t)=>t<1000?setTimeout(cb,1):123,
 fetch:async(url,opts)=>{
  if(opts.method==='GET')return Response.json({records:[],nextCursor:null});
  assert.ok(Buffer.byteLength(opts.body)<200000);
  return post(JSON.parse(opts.body));
 }};
 vm.runInNewContext(fs.readFileSync('cloud-sync.js','utf8'),{window,TextEncoder,document:{body:{dataset:{}},getElementById(){},querySelectorAll:()=>[],addEventListener(){}}});
 return window.WordCloudSync;
}
test('B01–03: byte sizing, missing parts, response loss, ordered history, account isolation',async()=>{
 const db=database(),{receive,cleanParts}=await import('../backend/src/record-parts.js'),{listRecords,putRecord,listTeacherRecords,changesSince}=await import('../backend/src/records.js');
 const attempts=[309,20,400,1296].map(attempt),sent=[],seen=new Set();let offline=true,lost=true;
 const sync=await client(attempts,async b=>{
  sent.push(b.id);
  if(!b.op){assert.equal(b.id,'test20');return Response.json(await putRecord(db,student,b))}
  if(b.op==='part'){
   if(b.part===1&&offline){offline=false;throw Error('offline')}
   const key=b.id+'-'+b.part;assert.ok(!seen.has(key));seen.add(key);
   await receive(db,student,b);
   await assert.rejects(receive(db,student,{...b,data:'changed'}),/冲突/);
   assert.equal((await receive(db,'other',{...b,op:'status'})).parts.length,0);
  }
  const result=await receive(db,student,b);
  if(result.input){
   const saved=await putRecord(db,student,result.input,result);
   if(lost){lost=false;throw Error('response lost')}
   return Response.json(saved);
  }
  return Response.json(result);
 });
 assert.equal((await sync.ready).status,'pending');assert.ok(sent.includes('test20'));
 assert.equal((await sync.queue()).status,'synced');
 db.sql.exec("UPDATE record_parts SET created_at='2000-01-01'");await cleanParts(db);
 for(const teacher of [true,false]){
  let cursor,all=[];
  do{const page=teacher?await listTeacherRecords(db,{studentId:student,before:cursor}):await listRecords(db,student,cursor);
   all.push(...page.records);cursor=page.nextCursor}while(cursor);
  assert.equal(all.length,4);
  for(const p of attempts)assert.deepEqual(all.find(r=>r.id===p.id).payload,p);
 }
 let after=0,upper,large;
 do{
  const response=await changesSince(db,student,after,upper);
  upper=response.high;after=response.nextCursor;
  large??=response.records.find(r=>r.id==='test1296');
 }while(after!==null);
 assert.deepEqual(large.payload,attempts.at(-1));
 assert.equal((await changesSince(db,student,upper)).records.length,0);
 db.sql.close();
});
test('B03–04: isolate permanent errors, retry temporary errors and stop on identity failure',async()=>{
 const sent=[],sync=await client([409,410,413,429,503,20].map(attempt),async b=>{
  sent.push(b.id);const n=Number(b.id.slice(4));return Response.json({error:'test'},{status:n===20?200:n});
 });
 await sync.ready;const count=sent.length;await sync.queue();
 assert.deepEqual(sent.slice(count),['test429','test503','test20']);
 const stop=await client([401,20].map(attempt),async b=>{assert.equal(b.id,'test401');return Response.json({},{status:401})});
 assert.match((await stop.ready).error,/身份/);
});

test('A03/A05 retry dependency order and unique association',async()=>{
 const base={assignmentId:'job',release_id:'release',library_id:'daily',source:'assignment',question_type:'recognition_single',started_at:'2026-12-12',completed_at:'2026-12-12',planned_question_ids:['q'],answers:[{question_id:'q',correct:false}]};
 const formal={...base,id:'formal'},one={...base,id:'one',parent_attempt_id:'formal'},two={...base,id:'two',parent_attempt_id:'one'};
 const sent=[],sync=await client([two,one,formal],async b=>{sent.push(b.id);return Response.json({saved:true})});
 await sync.ready;assert.deepEqual(sent,['formal','one','two']);
 const old={...base,id:'unknown'};
 assert.equal(sync.candidates(old,[formal]).length,1);
 assert.equal(sync.candidates(old,[formal,one]).length,2);
 assert.equal(sync.candidates(old,[{...formal,assignmentId:'elsewhere'}]).length,0);
});
