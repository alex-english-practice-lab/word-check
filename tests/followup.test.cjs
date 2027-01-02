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
 const edit=await api.createDailyDraft(db,owner);
 const held=(await api.teacherDaily(db)).questions.find(x=>x.id===q.id);
 assert.equal(held.answer_snapshot.correct_answer_text,'花样滑冰');
 const shuffled=[...held.options].reverse();
 await api.saveDailyDraft(db,edit.id,owner,{revision:0,changes:[{kind:'question',id:q.id,action:'upsert',value:{options:shuffled},confirmed:true}]});
 const enabled=await api.publishDaily(db,edit.id,owner,{revision:1,note:'reviewed',requestId:crypto.randomUUID()});
 const active=(await api.publicRelease(db,enabled.releaseId)).recognition.questions.find(x=>x.id===q.id);
 assert.equal(active.answer_snapshot.correct_answer_text,'花样滑冰');
 assert.equal(core.grade(active,[active.options.find(o=>o.text==='花样滑冰').id]).correct,true);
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

test('102 D01 D02 D05 scheduled retries, make-up and practice isolation',async()=>{
 const {summarize}=await import('../backend/src/overview.js');
 const dates=['2026-12-21','2026-12-23','2026-12-25'];
 const tasks=dates.map((d,i)=>({student_id:'s',assignment_id:'a',task_id:'t'+i,task_day:d,deadline:d+'T23:59:59Z',type:'recognition_single'}));
 const submit=(id,i,when=i)=>({...tasks[i],kind:'daily',record_id:id,updated_at:dates[i]+'T20:00:00Z',received:dates[when]+'T20:00:00Z',
  payload:{finished:true,planned_question_ids:['one'],question_type:'recognition_single',answers:[{question_id:'one',correct:true}]}});
 const records=[submit('m',0),submit('redo',0),submit('f',2)];
 const view=()=>summarize(records,dates[0],dates[2],'',{},tasks).rows;
 assert.equal(view().length,3);assert.equal(view().filter(r=>r.firstComplete).length,2);
 assert.equal(view().find(r=>r.taskId==='t1').due,'逾期未完成');
 records.push(submit('late',1,2));
 assert.equal(view().find(r=>r.taskId==='t1').due,'已补交');
 assert.equal(view().filter(r=>r.due==='按时完成').length,2);
 tasks.push({...tasks[2],task_id:'extra',assignment_id:'b'});
 records.push({...submit('free',2),task_id:null,student_id:'other',assignment_id:null});
 assert.equal(view().filter(r=>r.taskId).length,4);
 assert.equal(new Set(view().filter(r=>r.taskId).map(r=>r.studentId)).size,1);
});
test('102 C03 C04 next-day corrections and unknown topic denominators',async()=>{
 const {summarize}=await import('../backend/src/overview.js');
 const p={question_type:'recognition_single',planned_question_ids:['x','y'],topics:{x:'A',y:'B'},answers:[{question_id:'x',correct:false}],finished:false};
 const r={student_id:'s',record_id:'a',kind:'daily',updated_at:'2026-01-12T21:00:00Z',payload:p};
 const retry={...r,record_id:'b',updated_at:'2026-01-13T21:00:00Z',payload:{attempt_type:'retry_wrong',root_attempt_id:'a',answers:[{question_id:'x',correct:true}]}};
 const view=(topic,to='2026-01-12')=>summarize([r,retry],'2026-01-12',to,topic).rows[0];
 assert.equal(view('B').first.answered,0);assert.equal(view('B').first.planned,1);
 assert.equal(view('A').corrected,0);assert.equal(view('A').status,'提前结束');
 assert.equal(view('A','2026-01-13').corrected,1);
 delete p.planned_question_ids;delete p.topics;
 assert.equal(view('未分类').first.planned,null);
});
test('102 B02 archive after successive edits retains last content',async()=>{
 const {api,db,release}=await setup();
 try{
 const word=release.master.entries[0],d=await api.createDailyDraft(db,owner);
 const change={kind:'word',id:word.id};
 const changes=[...['first','last'].map(meaning_zh=>({...change,action:'upsert',value:{meaning_zh}})),{...change,action:'archive'}];
 await api.saveDailyDraft(db,d.id,owner,{revision:0,changes});
 const copied=await api.copyDraft(db,d.id,owner,{revision:1,save:true,baseReleaseId:release.releaseId});
 await api.publishDaily(db,copied.id,owner,{revision:1,note:'archive',requestId:crypto.randomUUID()});
 const view=await api.teacherDaily(db);
 assert.equal(view.archived.find(x=>x.id===word.id).meaning_zh,'last');
 assert.ok(!view.questions.some(q=>q.word_id===word.id&&!q.disabled));
 const restore=await api.createDailyDraft(db,owner);
 await api.saveDailyDraft(db,restore.id,owner,{revision:0,changes:[{...change,action:'restore'},{...change,action:'upsert',value:{meaning_zh:'after restore'}}]});
 const again=await api.copyDraft(db,restore.id,owner,{revision:1,baseReleaseId:view.releaseId,save:true});
 await api.publishDaily(db,again.id,owner,{revision:1,note:'restore',requestId:crypto.randomUUID()});
 const final=await api.teacherDaily(db);
 assert.equal(final.words.find(x=>x.id===word.id).meaning_zh,'after restore');
 assert.ok(!final.questions.some(q=>q.word_id===word.id&&!q.disabled));
 }finally{db.close()}
});

test('102 F02 replay multipart 1296 and update session through queue',async()=>{
 const {db,student,records}=await setup();
 try{
 db.sqlite.exec(readFileSync('backend/migrations/0012_task_overview.sql','utf8'));
 const {overview,rebuild,detail}=await import('../backend/src/overview.js');
 const {receive}=await import('../backend/src/record-parts.js'),{digest}=await import('../backend/src/auth.js');
 const id='large',ids=Array.from({length:1296},(_,i)=>String(i)),stamp=now();
 const payload={id,completed_at:stamp,finished:true,planned_question_ids:ids,question_type:'recognition_single',answers:ids.map(question_id=>({question_id,correct:true,prompt:'sample'.repeat(30)}))};
 const raw=JSON.stringify({kind:'daily',id,payload}),parts=raw.match(/.{1,65000}/g),meta={id,total:parts.length,checksum:await digest(raw)};
 for(const [part,data] of parts.entries())await receive(db,student,{...meta,op:'part',part,data});
 const submit=async()=>{
  const result=await receive(db,student,{...meta,op:'finish'});
  return records.putRecord(db,student,result.input,result);
 };
 assert.ok((await submit()).saved);assert.ok((await submit()).duplicate);
 const report=()=>overview(db,new URLSearchParams(),{REPORT_FACTS:'on'});
 assert.equal((await report()).metrics.recognition_single.practice.correct,1296);
 assert.equal((await detail(db,new URLSearchParams({student,kind:'daily',id}))).payload.answers.length,1296);
 const update=(offset,status)=>records.putRecord(db,student,{kind:'session',id:'s1',payload:{session:{id:'s1',status,profileId:student,startedAt:stamp,updatedAt:new Date(Date.parse(stamp)+offset).toISOString()}}});
 await update(0,'in_progress');assert.equal((await report()).rows.find(r=>r.type==='session').status,'进行中');
 await update(1000,'completed');await rebuild(db,true);
 const final=await report();
 assert.equal(final.rows.length,2);assert.equal(final.rows.find(r=>r.type==='session').status,'已完成');
 }finally{db.close()}
});

test('H01 H02 server calendar and inclusive deadline',async()=>{
 const {calendar,dates,deadline}=await import('../backend/src/tasks.js');
 const now=Date.parse('2027-01-01T07:34:23.904Z'),ctx=calendar(now);
 const until=Date.parse(ctx.nextDayStartUtc);
 assert.ok(until>now);
 assert.equal(calendar(until-1).teachingDate,ctx.teachingDate);
 assert.notEqual(calendar(until).teachingDate,ctx.teachingDate);
 const c={mode:'once',teachingDate:ctx.teachingDate,start:ctx.teachingDate,end:ctx.teachingDate,time:'23:59'};
 assert.equal(dates(c,'2028',until-1000)[0].due,deadline(c.start,c.time));
 assert.throws(()=>dates(c,'2028',until+1000),e=>e.status===409);
});

test('H07–H16 formal metrics, topic backfill, pause, transfer and undo with retries',async()=>{
 const {db,student,release,records}=await setup();
 try{
 const {overview,rebuild,day}=await import('../backend/src/overview.js'),{correction}=await import('../backend/src/corrections.js');
 db.sqlite.exec(readFileSync('backend/migrations/0012_task_overview.sql','utf8'));
 const q=release.recognition.questions.find(x=>x.category),today=day(Date.now()),shift=n=>new Date(Date.parse(today)+86400000*n).toISOString().slice(0,10);
 const p={v:8,l:'practice:daily-v3',m:'recognition',a:'fixed',g:'',releaseId:release.releaseId,digest:release.digest,q:[q.id]};
 const job=await records.createAssignment(db,{studentId:student,presetHash:'#preset='+await P.createToken(p),schedule:{mode:'daily',start:today,end:shift(5),time:'23:59'}},true);
 const task=db.sqlite.prepare('SELECT * FROM homework WHERE task_day=?').get(today);
 db.sqlite.exec("UPDATE schedules SET config=json_remove(config,'$.scope')");
 db.sqlite.exec(readFileSync('backend/migrations/0013_task_corrections.sql','utf8'));
 const view=(indexed,params={})=>overview(db,new URLSearchParams(params),{HOMEWORK:'on',REPORT_FACTS:indexed?'on':'off'});
 const topic={topic:q.category};
 for(const indexed of [false,true]){
  const report=await view(indexed,topic);
  assert.equal(report.rows.length,1);assert.equal(report.rows[0].status,'暂无提交');assert.equal(report.planned,0);
 }
 const change=mode=>records.updateAssignment(db,job.id,{schedule:{mode}},true);
 await change('pause');
 assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM homework').get().n,1);
 await records.updateAssignment(db,job.id,{schedule:{mode:'weekly',start:shift(1),end:shift(15),weekdays:[1,3,5],time:'20:00'}},true);
 assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM homework').get().n,1);
 await change('resume');await assert.rejects(change('resume'));
 const future=db.sqlite.prepare('SELECT * FROM homework WHERE task_day>?').all(today);
 assert.ok(future.length>=6&&future.every(t=>[1,3,5].includes(new Date(t.task_day).getUTCDay())));
 assert.equal(new Set(future.map(t=>t.task_day)).size,future.length);
 await records.updateAssignment(db,job.id,{schedule:{mode:'daily',start:shift(1),end:shift(5),time:'23:59'}},true);
 assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM homework').get().n,6);
 assert.equal(db.sqlite.prepare('SELECT task_id FROM homework WHERE task_day=?').get(today).task_id,task.task_id);
 const old=crypto.randomUUID();
 db.sqlite.prepare("INSERT INTO homework SELECT ?,version,student_id,assignment_id,?,'2000-01-01T00:00:00Z',type,0 FROM homework WHERE task_id=?").run(old,shift(-1),task.task_id);
 const prior={from:shift(-1),to:shift(-1),...topic};
 assert.equal((await view(false,prior)).rows[0].due,'逾期未完成');
 const root={id:'root',taskId:task.task_id,assignmentId:job.id,source:'assignment',library_id:'daily-common-v3',release_id:p.releaseId,question_type:q.question_type,planned_question_ids:p.q,started_at:now(),completed_at:now(),finished:true,answers:[{...core.snapshot(q,q.options,core.grade(q,[q.correct_option_id]),now()),skipped:false}]};
 const wrong={...root,id:'wrong',answers:[{...core.snapshot(q,q.options,core.grade(q,[q.options.find(o=>o.id!==q.correct_option_id).id]),now()),skipped:false}]};
 const save=payload=>records.putRecord(db,student,{kind:'daily',id:payload.id,assignmentId:payload.assignmentId,payload},false,true);
 await save({...wrong,id:'free',assignmentId:null,taskId:null});
 await save({...wrong,id:'unbound',taskId:null});
 assert.equal((await view(true)).planned,0);
 await save(root);await save(wrong);
 await save({...root,id:'retry',attempt_type:'retry_wrong',root_attempt_id:'wrong',parent_attempt_id:'wrong'});
 for(const indexed of [true,false]){
  const {formal,practice,unassigned}=(await view(indexed)).metrics.recognition_single;
  assert.deepEqual([formal.correct,formal.planned,practice.correct,practice.planned,unassigned.planned],[1,1,0,1,1]);
 }
 const api=input=>correction(db,'teacher',{kind:'daily',student,id:'wrong',...input});
 const args={action:'preview',target:old,revision:0};
 await assert.rejects(api({...args,target:'invalid'}));await assert.rejects(api({...args,student:'other'}));
 const preview=await api(args);assert.deepEqual(preview.chain,['wrong','retry']);
 const submit={...args,action:'save',token:preview.token,reason:'人工核对',requestId:crypto.randomUUID()};
 const original=db.sqlite.prepare('SELECT payload_json,payload_hash,updated_at FROM student_records ORDER BY rowid').all();
 db.sqlite.exec("CREATE TRIGGER stop_test AFTER UPDATE OF task_id ON student_records BEGIN SELECT RAISE(ABORT,'test'); END;");
 await assert.rejects(api(submit));db.sqlite.exec('DROP TRIGGER stop_test');
 assert.equal((await api({action:'list'})).revision,0);
 const race=await Promise.allSettled([api(submit),api({...submit,requestId:crypto.randomUUID()})]);
 assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
 const winner=(await api({action:'list'})).history[0];
 assert.ok((await api({...submit,requestId:winner.event_id})).duplicate);
 await assert.rejects(api({...submit,requestId:crypto.randomUUID()}));
 assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM student_records WHERE task_id=?').get(old).n,2);
 for(const indexed of [false,true])assert.equal((await view(indexed,prior)).rows[0].due,'已补交');
 assert.ok((await save(wrong)).duplicate);
 const undo={...args,undo:true,revision:1,target:task.task_id};
 await api({...undo,action:'save',token:(await api(undo)).token,reason:'撤销',requestId:crypto.randomUUID()});
 assert.equal((await api({action:'list'})).history.length,2);
 assert.deepEqual(db.sqlite.prepare('SELECT payload_json,payload_hash,updated_at FROM student_records ORDER BY rowid').all(),original);
 await rebuild(db,true);assert.equal((await view(true,prior)).rows[0].due,'逾期未完成');
 const offline={...root,taskId:old,id:'offline',started_at:shift(-1)+'T23:59:00.000Z'};
 await save(offline);assert.ok((await save(offline)).duplicate);
 for(const indexed of [false,true]){
  const late=(await view(indexed,prior)).rows[0];
  assert.equal(late.due,'已补交');assert.equal(late.taskId,old);assert.ok(late.firstComplete.received);
  assert.equal((await view(indexed)).rows.find(r=>r.taskId).attempts,2);
 }
 db.sqlite.prepare('UPDATE assignments SET expires_at=? WHERE id=?').run('2000-01-01',job.id);
 await assert.rejects(save({...offline,id:'expired'}),e=>e.status===410);
 await records.updateAssignment(db,job.id,{expiresAt:new Date(Date.now()+10*86400000).toISOString()},true);
 await save({...offline,id:'extended'});
 const fs=require('node:fs'),path=require('node:path'),dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'wc-h16-'));
 const filename=path.join(dir,'restart.sqlite');
 await require('node:sqlite').backup(db.sqlite,filename);
 const reopened=new DatabaseSync(filename);
 try{
  const prep=(sql,params=[])=>({bind:(...values)=>prep(sql,values),first:()=>reopened.prepare(sql).get(...params),all:()=>({results:reopened.prepare(sql).all(...params)}),run:()=>reopened.prepare(sql).run(...params)});
  const copy={prepare:prep,batch:statements=>statements.map(x=>x.run())};
  await rebuild(copy,true);
  for(const indexed of ['off','on']){
   const snapshot=await overview(copy,new URLSearchParams(prior),{HOMEWORK:'on',REPORT_FACTS:indexed});
   assert.equal(snapshot.rows[0].taskId,old);assert.equal(snapshot.rows[0].due,'已补交');
  }
  assert.equal(reopened.prepare('SELECT COUNT(*) AS n FROM task_corrections').get().n,2);
 }finally{reopened.close();fs.unlinkSync(filename);fs.rmdirSync(dir)}
 await records.updateAssignment(db,job.id,{revoke:true},true);
 await assert.rejects(save({...offline,id:'revoked'}),e=>e.status===410);
 }finally{db.close()}
});

test('H06 guard local conflicts, export and late progress replies by task',async()=>{
 const vm=require('node:vm'),disk=new Map();
 const storage={getItem:k=>disk.get(k)||null,setItem:(k,v)=>disk.set(k,v),keys:()=>[...disk.keys()]};
 const ctrl={current:{id:'test'},assignmentId:'a',mode:'guest',storage,token:'t',apiBase:''};
 const record=(task,id)=>({id,kind:'session',assignmentId:'a',payload:{taskId:task,assignmentId:'a',session:{id,profileId:'test',status:'in_progress',updatedAt:now()}}});
 const rows=[record('m','remote'),record('w','other')];
 const window={crypto,WordLearnCore:{validateSession(){}},WordCheckPracticeCore:{readStoreDetailed:()=>({store:{attempts:[]}})},WordStudentIdentity:ctrl,setTimeout,addEventListener(){},fetch:async()=>Response.json({records:rows})};
 vm.runInNewContext(readFileSync('cloud-sync.js','utf8'),{window,TextEncoder,document:{body:{dataset:{}},createElement:()=>({}),getElementById(){},querySelectorAll:()=>[],addEventListener(){}}});
 const sync=window.WordCloudSync;await sync.ready;ctrl.mode='named';
 disk.set('word-check.learn.v1.session.local',JSON.stringify(record('m','local').payload));
 const check=task=>{ctrl.taskId=task;return sync.checkProgress('test','a',task)};
 await assert.rejects(check('m'),/多份进度/);
 const buttons=[];sync.recovery({append:b=>buttons.push(b.textContent)});assert.ok(buttons.includes('导出两份进度'));
 await check('f');await check(null);assert.equal(disk.size,1);
 let release;
 window.fetch=()=>new Promise(r=>release=r);
 const stale=check('w');ctrl.taskId='m';release(Response.json({records:rows}));
 await assert.rejects(stale);assert.equal(disk.size,1);
});

test('H10 mixed scopes do not manufacture task coverage',async()=>{
 const {db,release}=await setup();
 try{
 const {scopeFor}=await import('../backend/src/tasks.js'),{summarize}=await import('../backend/src/overview.js');
 const first=release.recognition.questions.find(x=>x.category),second=release.recognition.questions.find(x=>x.category&&x.category!==first.category);
 const base={v:8,l:'practice:daily-v3',m:'recognition',a:'random',g:'',releaseId:release.releaseId,digest:release.digest};
 const scopes=[];
 for(const props of [{a:'fixed',q:[first.id,second.id]},{n:1,g:first.category},{n:1}])scopes.push(await scopeFor(db,'#preset='+await P.createToken({...base,...props})));
 scopes.push(await scopeFor(db,'#preset=old'));
 const tasks=scopes.map((scope,i)=>({scope,task_day:'2027-01-01',type:'recognition_single',task_id:String(i)}));
 const view=topic=>summarize([],'2027-01-01','2027-01-01',topic,{},tasks).rows;
 assert.equal(view('').length,4);assert.equal(view(first.category).length,2);
 for(const topic of [second.category,'全库随机','分类未知'])assert.equal(view(topic).length,1);
 }finally{db.close()}
});

test('E02 C04 mixed measures and cross-page correction detail keep historical identity',async()=>{
 const {db,student}=await setup();
 try{
 const {overview,detail}=await import('../backend/src/overview.js');
 const insert=db.sqlite.prepare('INSERT INTO student_records(student_id,kind,record_id,payload_json,payload_hash,updated_at) VALUES(?,?,?,?,?,?)');
 const add=(id,p,kind='daily',at='2026-02-10T18:00:00.000Z')=>insert.run(student,kind,id,JSON.stringify(p),'hash'+id,at);
 const root={question_type:'recognition_single',planned_question_ids:['q'],topics:{q:'Animals'},finished:true,answers:[{question_id:'q',prompt:'bat',correct:false,sense_id:'s1'}]};
 add('r1',root);add('r2',{...root,answers:[{...root.answers[0],sense_id:'s2'}]});
 for(let i=0;i<105;i++)add('s'+i,{session:{status:'completed',seenIds:['w']},pack:{wordIds:['w']}},'session');
 add('sp',{attempt:{status:'completed',questions:[{id:'a'}]},answers:[{questionId:'a',result:{outcome:'assisted',isCorrect:false}}]},'check');
 add('retry',{attempt_type:'retry_wrong',root_attempt_id:'r1',answers:[{question_id:'q',correct:true}]},'daily','2026-02-11T09:00:00.000Z');
 db.sqlite.exec(readFileSync('backend/migrations/0012_task_overview.sql','utf8'));
 const from='2026-02-10',to='2026-02-11';
 for(const flag of ['off','on']){
  const read=async params=>{
   let result;
   do{result=await overview(db,new URLSearchParams(params),{REPORT_FACTS:flag})}while(result.pending);
   return result;
  };
  assert.equal((await read({from})).rows.find(r=>r.first.id==='r1').corrected,0);
  const {rows,metrics,repeated}=await read({from,to});
  assert.equal(metrics.session,undefined);assert.equal(repeated.length,0);
  assert.equal(rows.find(r=>r.type==='check').first.spelling.assisted,1);
  const selected=await read({from,to,topic:'Animals'});
  const r=selected.rows.find(r=>r.first.id==='r1');
  assert.equal(r.corrected,1);assert.deepEqual(r.records.map(x=>x.id),['r1','retry']);
  const record=await detail(db,new URLSearchParams({student,topic:'Animals',...r.records[1]}));
  assert.equal(record.payload.answers[0].question_id,'q');
 }
 }finally{db.close()}
});
