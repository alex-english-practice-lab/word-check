const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {DatabaseSync}=require('node:sqlite');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const modulePromise=import(pathToFileURL(resolve(__dirname,'../backend/src/daily.js')));
function database(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync(resolve(__dirname,'../backend/migrations/0006_daily_library.sql'),'utf8'));
 sqlite.exec(readFileSync(resolve(__dirname,'../backend/migrations/0009_draft_archive.sql'),'utf8'));
 for(const file of ['0001_students','0002_assignments_records','0003_assignment_revocation','0008_record_parts'])sqlite.exec(readFileSync(resolve(__dirname,'../backend/migrations/'+file+'.sql'),'utf8'));
 const wrap=sql=>({async all(){return {results:sqlite.prepare(sql).all()}},bind(...args){const statement=sqlite.prepare(sql);return {
  async first(){return statement.get(...args)||null},
  async all(){return {results:statement.all(...args)}},
  async run(){return {meta:{changes:statement.run(...args).changes}}}
 }}});
 return {sqlite,prepare:wrap,async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());sqlite.exec('COMMIT');return results}catch(error){sqlite.exec('ROLLBACK');throw error}},close(){sqlite.close()}};
}

const P=require('../preset-links.js'),core=require('../practice-core.js'),owner='t',now=()=>new Date().toISOString();
async function setup(){
 const api=await modulePromise,db=database(),student=crypto.randomUUID();
 db.sqlite.prepare("INSERT INTO students(id,display_name,status,created_at,updated_at) VALUES(?,'test','active','x','x')").run(student);
 const {releaseId}=await api.initializeDaily(db,owner),release=await api.publicRelease(db,releaseId);
 return {api,db,student,release,records:await import('../backend/src/records.js')};
}
test('A01 formal skip then retry one question',async()=>{
 const {db,student,release,records}=await setup();
 try{
 const qs=release.recognition.questions.slice(0,20),ids=qs.map(q=>q.id);
 const p={v:8,l:'practice:daily-v3',m:'recognition',a:'fixed',g:'',releaseId:release.releaseId,digest:release.digest,q:ids};
 const {id:assignmentId}=await records.createAssignment(db,{studentId:student,presetHash:'#preset='+await P.createToken(p)});
 const q=qs[0],answer={...core.snapshot(q,q.options,core.grade(q,[]),now()),skipped:true};
 const root={id:'formal',assignmentId,source:'assignment',library_id:'daily-common-v3',release_id:p.releaseId,question_type:q.question_type,planned_question_ids:ids,started_at:now(),completed_at:now(),finished:false,answers:[answer]};
 const retry={...root,id:'again',attempt_type:'retry_wrong',root_attempt_id:'formal',parent_attempt_id:'formal',planned_question_ids:[q.id],finished:true};
 const save=payload=>records.putRecord(db,student,{kind:'daily',id:payload.id,assignmentId,payload});
 await save(root);await save(retry);
 assert.equal((await records.listRecords(db,student)).records.length,2);
 assert.ok((await save(retry)).duplicate);
 await assert.rejects(save({...retry,id:'bad',planned_question_ids:[ids[1]]}));
 await assert.rejects(save({...retry,id:'other',release_id:'other'}));
 }finally{db.close()}
});
test('B01 expired session A cannot block unrelated B',async()=>{
 const vm=require('node:vm'),session={id:'a',profileId:'test',updatedAt:now()},storage={length:1,key:()=> 'word-check.learn.v1.session.a',getItem:key=>key.endsWith('session.a')?JSON.stringify({assignmentId:'old',session}):null};
 const window={crypto,WordLearnCore:{validateSession(){}},WordCheckPracticeCore:{readStoreDetailed:()=>({store:{attempts:[]}})},WordStudentIdentity:{assignmentId:'new',current:{id:'test'},mode:'named',token:'t',storage,apiBase:''},setTimeout,addEventListener(){},fetch:async(url,opts)=>opts.method==='GET'?Response.json({records:[],nextCursor:null}):Response.json({error:'expired'},{status:410})};
 vm.runInNewContext(readFileSync('cloud-sync.js','utf8'),{window,TextEncoder,document:{body:{dataset:{}},getElementById(){},querySelectorAll:()=>[],addEventListener(){}}});
 const result=await window.WordCloudSync.ready;assert.equal(result.status,'blocked');assert.equal(result.readable,true);
});
test('C01 concurrent disable requires a new decision',async()=>{
 const {api,db,release}=await setup();
 try{
 const q=release.recognition.questions.find(x=>x.prompt_en==='figure skating');assert.ok(q);
 const a=await api.createDailyDraft(db,owner),b=await api.createDailyDraft(db,owner);
 const options=q.options.map((o,i)=>o.id===q.correct_option_id?o:{...o,text:'备选'+i});
 await api.saveDailyDraft(db,a.id,owner,{revision:0,changes:[{kind:'question',action:'upsert',id:q.id,value:{options},confirmed:true}]});
 await api.saveDailyDraft(db,b.id,owner,{revision:0,changes:[{kind:'question',action:'disable',id:q.id}]});
 const latest=await api.publishDaily(db,b.id,owner,{revision:1,note:'disable',requestId:crypto.randomUUID()});
 const input={revision:1,baseReleaseId:latest.releaseId};
 const preview=await api.copyDraft(db,a.id,owner,input);
 assert.equal(preview.conflicts.length,1);
 const copy=await api.copyDraft(db,a.id,owner,{...input,save:true,decisions:{0:{mode:'hold',value:{options}}}});
 const next=await api.publishDaily(db,copy.id,owner,{revision:1,note:'keep disabled',requestId:crypto.randomUUID()});
 assert.ok(!(await api.publicRelease(db,next.releaseId)).recognition.questions.some(x=>x.id===q.id));
 }finally{db.close()}
});

for(const mode of ['fixed','random'])test('A02–04, F03 '+mode+' correction chain and first score',async()=>{
 const {db,student,release,records}=await setup();
 try{
 const {overview}=await import('../backend/src/overview.js');
 const qs=release.recognition.questions.slice(0,20),ids=qs.map(q=>q.id);
 const p={v:8,l:'practice:daily-v3',m:'recognition',a:mode,g:'',releaseId:release.releaseId,digest:release.digest,...(mode==='fixed'?{q:ids}:{n:20})};
 const {id:assignmentId}=await records.createAssignment(db,{studentId:student,presetHash:'#preset='+await P.createToken(p)});
 const build=(id,questions,count,parent)=>({id,assignmentId,source:'assignment',library_id:'daily-common-v3',release_id:p.releaseId,question_type:qs[0].question_type,planned_question_ids:questions.map(q=>q.id),started_at:now(),completed_at:now(),finished:true,
  ...(parent?{attempt_type:'retry_wrong',parent_attempt_id:parent,root_attempt_id:'first'}:{}),
  answers:questions.map((q,i)=>{
   const skip=i>=count&&i>=questions.length-2;
   return {...core.snapshot(q,q.options,core.grade(q,skip?[]:[i<count?q.correct_option_id:q.options.find(o=>o.id!==q.correct_option_id).id]),now()),skipped:skip};
  })});
 const root=build('first',qs,14),one=build('one',qs.slice(14),4,'first'),two=build('two',qs.slice(18),1,'one');
 const save=payload=>records.putRecord(db,student,{kind:'daily',id:payload.id,assignmentId,payload});
 await assert.rejects(save(two),e=>e.status===424);
 await save(root);await save(one);await save(two);assert.ok((await save(two)).duplicate);
 await assert.rejects(save({...one,id:'mix',planned_question_ids:ids.slice(0,6)}));
 await assert.rejects(save({...one,id:'repeat',planned_question_ids:Array(6).fill(ids.at(-1))}));
 const summary=await overview(db,new URLSearchParams());
 assert.equal(summary.rows.length,1);
 const r=summary.rows[0];
 assert.deepEqual([r.attempts,r.first.correct,r.first.skipped,r.missed,r.covered,r.corrected],[1,14,2,6,6,5]);
 }finally{db.close()}
});
test('F02 Vancouver midnight and DST',async()=>{
 const {day}=await import('../backend/src/overview.js');
 assert.equal(day('2026-03-08T07:59:00Z'),'2026-03-07');
 assert.equal(day('2026-03-08T08:00:00Z'),'2026-03-08');
 assert.equal(day('2026-07-01T07:00:00Z'),'2026-07-01');
});

test('B03/B04 cross-device optimistic concurrency, scoped readiness, expiry and revocation',async()=>{
 const {records,student,db}=await setup();
 try{
 const job=await records.createAssignment(db,{studentId:student,presetHash:'#preset=demo'});
 const input=(time,baseHash)=>({kind:'session',id:'s',assignmentId:job.id,baseHash,payload:{assignmentId:job.id,session:{id:'s',profileId:student,updatedAt:time}}});
 const save=(time,baseHash)=>records.putRecord(db,student,input(time,baseHash));
 await save('2026-01-01T00:00:00.000Z',null);
 const progress=()=>records.jobProgress(db,student,job.id);
 const hash=(await progress()).records[0].hash;
 await save('2026-01-02T00:00:00.000Z',hash);
 await assert.rejects(save('2026-01-03T00:00:00.000Z',hash),e=>e.status===409);
 assert.equal((await progress()).records[0].updatedAt,'2026-01-02T00:00:00.000Z');
 await assert.rejects(records.jobProgress(db,crypto.randomUUID(),job.id),e=>e.status===403);
 db.sqlite.prepare("UPDATE assignments SET revoked_at='2026-01-01' WHERE id=?").run(job.id);
 await assert.rejects(progress(),e=>e.status===410);
 db.sqlite.prepare("UPDATE assignments SET revoked_at=NULL,expires_at='2000-01-01' WHERE id=?").run(job.id);
 await assert.rejects(progress(),e=>e.status===410);
 }finally{db.close()}
});
test('C02 archive on latest requires separate restoration; stale copy cannot insert partial row',async()=>{
 const {api,db,release}=await setup();
 try{
 const w=release.master.entries[0],a=await api.createDailyDraft(db,owner),b=await api.createDailyDraft(db,owner);
 await api.saveDailyDraft(db,a.id,owner,{revision:0,changes:[{kind:'word',action:'upsert',id:w.id,value:{meaning_zh:'新释义'}}]});
 await api.saveDailyDraft(db,b.id,owner,{revision:0,changes:[{kind:'word',action:'archive',id:w.id}]});
 const h=await api.publishDaily(db,b.id,owner,{revision:1,note:'archive',requestId:crypto.randomUUID()});
 const args={revision:1,baseReleaseId:h.releaseId};
 assert.equal((await api.copyDraft(db,a.id,owner,args)).conflicts.length,1);
 await assert.rejects(api.copyDraft(db,a.id,owner,{...args,save:true,decisions:{0:{mode:'edit',value:{meaning_zh:'修订'}}}}),/确认/);
 assert.equal((await api.listDrafts(db,owner)).drafts.length,2);
 }finally{db.close()}
});
test('C03 a changed tested sense invalidates an existing review',async()=>{
 const {api,db,release}=await setup();
 try{
 const q=release.recognition.questions[0],w=release.master.entries.find(x=>x.id===q.word_id),a=await api.createDailyDraft(db,owner);
 const saved=await api.saveDailyDraft(db,a.id,owner,{revision:0,changes:[{kind:'question',id:q.id,action:'upsert',confirmed:true,value:q}]});
 const updated=await api.saveDailyDraft(db,a.id,owner,{revision:1,changes:[...saved.changes,{kind:'word',id:w.id,action:'upsert',value:{senses:w.senses.map(s=>s.id===q.tested_sense_id?{...s,meaning_zh:'已改动'}:s)}}]});
 assert.equal(updated.changes[0].keepDisabled,true);
 assert.equal((await api.previewDailyDraft(db,a.id,owner)).disabled,1);
 }finally{db.close()}
});

test('102 B01 edit before disable',async()=>{
 const {api,db,release}=await setup();
 try{
 const q=release.recognition.questions.find(x=>x.prompt_en==='figure skating'),draft=await api.createDailyDraft(db,owner);
 const options=q.options.map((o,i)=>o.id===q.correct_option_id?o:{...o,text:'备选'+i});
 await api.saveDailyDraft(db,draft.id,owner,{revision:0,changes:[{kind:'question',action:'upsert',id:q.id,value:{options},confirmed:true},{kind:'question',action:'disable',id:q.id}]});
 const copy=await api.copyDraft(db,draft.id,owner,{revision:1,baseReleaseId:release.releaseId,save:true});
 await api.publishDaily(db,copy.id,owner,{revision:1,note:'hold',requestId:crypto.randomUUID()});
 const result=(await api.teacherDaily(db)).questions.find(x=>x.id===q.id);
 assert.ok(result.disabled);assert.deepEqual(result.options,options);assert.equal(result.answer_snapshot.correct_answer_text,'花样滑冰');
 }finally{db.close()}
});
test('102 C01 topic projection',async()=>{
 const {summarize}=await import('../backend/src/overview.js');
 const row={kind:'daily',updated_at:'2026-12-28T18:00:00Z',payload:{planned_question_ids:['a','b','c','d'],topics:{a:'A',b:'B',c:'B',d:'B'},answers:[{question_id:'a'},{question_id:'b',correct:true},{question_id:'c',skipped:true}]}};
 for(const [topic,...expected] of [['A',1,1,0,0],['B',3,2,1,1],['',4,3,1,1]]){
 const {planned,answered,correct,skipped}=summarize([row],'2026-12-28','2026-12-28',topic).rows[0].first;
 assert.deepEqual([planned,answered,correct,skipped],expected)}
});
test('102 C02 scoped mistakes',async()=>{
 const {overview}=await import('../backend/src/overview.js'),{db,student}=await setup();
 try{
 for(const id of ['a','b'])db.sqlite.prepare("INSERT INTO student_records(student_id,kind,record_id,payload_json,payload_hash,updated_at) VALUES(?,'daily',?,?,?,?)").run(student,id,JSON.stringify({question_type:'recognition_single',answers:[{question_id:'a',correct:false}]}),id,now());
 for(const query of ['type=check','status=进行中'])assert.equal((await overview(db,new URLSearchParams(query))).repeated.length,0);
 }finally{db.close()}
});

test('102 D F task remains attached on replay and facts reconcile',async()=>{
 const {db,release,records,student}=await setup();
 try{
 db.sqlite.exec(readFileSync('backend/migrations/0012_task_overview.sql','utf8'));
 const {day,overview,rebuild}=await import('../backend/src/overview.js');
 const {deadline,dates}=await import('../backend/src/tasks.js');
 assert.equal(deadline('2026-03-07','23:59'),'2026-03-08T07:59:59.999Z');
 assert.equal(deadline('2026-03-08','23:59'),'2026-03-09T06:59:59.999Z');
 assert.throws(()=>deadline('2026-03-08','02:30'));
 assert.deepEqual(dates({mode:'weekly',weekdays:[1,3,5],start:'2026-12-21',end:'2026-12-27',time:'23:59'},'2027',Date.parse('2026-12-21T12:00Z')).map(t=>t.date),['2026-12-21','2026-12-23','2026-12-25']);
 const q=release.recognition.questions[0],p={v:8,l:'practice:daily-v3',m:'recognition',a:'fixed',g:'',releaseId:release.releaseId,digest:release.digest,q:[q.id]};
 const today=day(Date.now()),schedule={mode:'once',start:today,end:today,time:'23:59'};
 const job=await records.createAssignment(db,{studentId:student,presetHash:'#preset='+await P.createToken(p),schedule},true);
 const task=db.sqlite.prepare('SELECT * FROM homework').get();
 const args=new URLSearchParams(),view=()=>overview(db,args,{HOMEWORK:'on',REPORT_FACTS:'on'});
 assert.equal((await view()).rows[0].status,'暂无提交');
 const payload={id:'official',taskId:task.task_id,assignmentId:job.id,source:'assignment',library_id:'daily-common-v3',release_id:p.releaseId,question_type:q.question_type,planned_question_ids:p.q,started_at:now(),completed_at:now(),finished:true,answers:[{...core.snapshot(q,q.options,core.grade(q,[q.correct_option_id]),now()),skipped:false}]};
 const save=value=>records.putRecord(db,student,{kind:'daily',id:value.id,assignmentId:job.id,payload:value},false,true);
 await assert.rejects(save({...payload,taskId:'other'}));
 await save(payload);assert.ok((await save(payload)).duplicate);
 await save({...payload,id:'redo'});
 const report=await view();
 assert.equal(report.rows.length,1);assert.equal(report.rows[0].attempts,2);assert.equal(report.correct,1);assert.equal(report.rows[0].due,'按时完成');
 await rebuild(db,true);assert.deepEqual((await view()).rows,report.rows);
 await records.updateAssignment(db,job.id,{revoke:true},true);
 assert.equal((await view()).rows.length,1);
 await assert.rejects(save({...payload,id:'expired'}));
 }finally{db.close()}
});
