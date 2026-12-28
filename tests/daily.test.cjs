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
 const wrap=sql=>({async all(){return {results:sqlite.prepare(sql).all()}},bind(...args){const statement=sqlite.prepare(sql);return {
  async first(){return statement.get(...args)||null},
  async all(){return {results:statement.all(...args)}},
  async run(){return {meta:{changes:statement.run(...args).changes}}}
 }}});
 return {sqlite,prepare:wrap,async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());sqlite.exec('COMMIT');return results}catch(error){sqlite.exec('ROLLBACK');throw error}},close(){sqlite.close()}};
}
test('V3 seed is exact, idempotent and public versions omit drafts',async()=>{
 const api=await modulePromise,db=database();try{
  const first=await api.initializeDaily(db,'teacher@example.test');
  assert.deepEqual(first.counts,{words:1172,questions:309});
  const second=await api.initializeDaily(db,'teacher@example.test');assert.equal(second.releaseId,first.releaseId);assert.equal(second.alreadyInitialized,true);
  const content=await api.publicRelease(db,first.releaseId);assert.equal(content.master.entries.length,1172);assert.equal(content.recognition.questions.length,309);
  const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
  const sorted=value=>[...value].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const bytes=JSON.stringify(stable([{...content.master,entries:sorted(content.master.entries)},{...content.recognition,questions:sorted(content.recognition.questions)}]));
  assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),content.digest);
  assert.deepEqual(new Set(content.master.entries.map(x=>x.id)),new Set(require('../data/daily_v3_master.json').entries.map(x=>x.id)));
  assert.equal((await api.currentDaily(db)).releaseId,first.releaseId);
  await assert.rejects(()=>api.publicRelease(db,crypto.randomUUID()),error=>error.status===404);
 }finally{db.close()}
});

test('review v2 retains all editorial identities and correct choices, with 14 source holds',async()=>{
 const batch=require('../backend/data/recognition-59328531-v2.json');
 const core=require('../practice-core.js');
 assert.equal(batch.common.disabled,true);
 assert.equal(batch.questions.length,1001);
 assert.equal(new Set(batch.questions.map(q=>q.id)).size,1001);
 assert.equal(new Set(batch.questions.map(q=>q.word_id)).size,1001);
 assert.equal(batch.questions.filter(q=>q.question_version===2).length,221);
 assert.equal(batch.questions.filter(q=>q.review_status==='ready_for_pilot').length,987);
 assert.equal(batch.questions.filter(q=>q.review_status==='needs_review').length,14);
 for(const row of batch.questions){
  const q={...batch.common,...row};
  assert.equal(q.options.length,4);
  assert.equal(new Set(q.options.map(o=>o.id)).size,4);
  assert.equal(new Set(q.options.map(o=>o.text)).size,4);
  assert.ok(q.options.some(o=>o.id===q.correct_option_id));
  for(const o of q.options)assert.equal(core.grade(q,[o.id]).correct,q.correct_option_id===o.id);
 }
 const api=await modulePromise,db=database(),owner='teacher@example.test';
 try{
  await api.initializeDaily(db,owner);
  const draft=await api.createDailyDraft(db,owner);
  await assert.rejects(api.saveDailyDraft(db,draft.id,owner,{revision:0,changes:[{kind:'question',action:'reviewBatch',id:'recognition-59328531-v2'}]}),/版本不匹配/);
 }finally{db.close()}
});

if(process.env.RECOGNITION_SNAPSHOT)test('59328531 review preview, release, held edits, idempotency and rollback',async()=>{
 const api=await modulePromise,db=database(),owner='teacher@example.test',core=require('../practice-core.js');
 try{
  const {releaseId,digest,master,recognition}=JSON.parse(readFileSync(process.env.RECOGNITION_SNAPSHOT,'utf8'));
  const {entries,...m}=master,{questions,...q}=recognition;
  db.sqlite.prepare("INSERT INTO daily_releases(id,actor,note,master_meta,recognition_meta,word_count,question_count,active_words,active_questions,digest,created_at,state) VALUES(?,'test','test',?,?,?,?,?,?,?,?,'published')").run(releaseId,JSON.stringify(m),JSON.stringify(q),entries.length,questions.length,entries.length,questions.length,digest,new Date().toISOString());
  const add=db.sqlite.prepare('INSERT INTO daily_items(release_id,kind,id,payload_json) VALUES(?,?,?,?)');
  for(const [kind,rows] of [['word',entries],['question',questions]])for(const item of rows)add.run(releaseId,kind,item.id,JSON.stringify(item));
  db.sqlite.prepare('INSERT INTO daily_head(library_id,release_id) VALUES(?,?)').run('daily-common-v3',releaseId);
  const view=await api.teacherDaily(db),{id}=await api.createDailyDraft(db,owner);
  assert.equal(view.reviewBatch.ready,987);assert.equal(view.reviewBatch.held.length,14);
  const change={kind:'question',action:'reviewBatch',id:view.reviewBatch.id};
  await assert.rejects(api.saveDailyDraft(db,id,owner,{revision:0,changes:[change,change]}),/空草稿/);
  await api.saveDailyDraft(db,id,owner,{revision:0,changes:[change]});
  const check=await api.previewDailyDraft(db,id,owner);
  assert.equal(check.questionDelta,987);assert.equal(check.wordDelta,0);
  assert.equal((await api.currentDaily(db)).questions,309);
  const input={revision:1,requestId:crypto.randomUUID(),note:'review'};
  const next=await api.publishDaily(db,id,owner,input);
  assert.equal((await api.publishDaily(db,id,owner,input)).releaseId,next.releaseId);
  const current=await api.publicRelease(db,next.releaseId),prior=await api.publicRelease(db,releaseId);
  assert.deepEqual(current.master,prior.master);
  const old=new Set(questions.map(q=>q.id));
  assert.deepEqual(current.recognition.questions.filter(q=>old.has(q.id)),prior.recognition.questions);
  assert.equal(current.recognition.questions.length,1296);
  core.validateQuestions(current.recognition,core.TYPES.recognition,current.master);
  const links=require('../preset-links.js'),content=require('../daily-content.js');
  const verbs=current.recognition.questions.filter(q=>q.category==='高频动作 Verbs');
  assert.equal(verbs.length,40);assert.ok(verbs.every(q=>!old.has(q.id)));
  for(const n of [1,20,100]){
   const p={v:8,l:'practice:daily-v3',m:'recognition',a:'fixed',releaseId:current.releaseId,digest:current.digest,g:n===20?'高频动作 Verbs':'',q:(n===20?verbs:current.recognition.questions).slice(0,n).map(q=>q.id)};
   const hash='#preset='+await links.createToken(p);assert.ok(hash.length<16000);
   assert.deepEqual(links.releasedPool(await links.readHash(hash),current).map(q=>q.id),p.q);
   assert.throws(()=>links.releasedPool(p,prior));
   assert.throws(()=>links.validate({...p,q:[p.q[0],p.q[0]]}));
   assert.throws(()=>links.validate({...p,n:1}));
   const {q,...rest}=p,random={...rest,a:'random',n};
   for(const count of [0,101])assert.throws(()=>links.validate({...random,n:count}));
   assert.equal(core.pickQuestions(links.releasedPool(random,current),n).length,n);
   await assert.rejects(content.pinned(p,{core,fetchJson:async()=>prior}),/指定发布版/);
  }
  const teacher=await api.teacherDaily(db);
  assert.equal(teacher.withoutQuestion,14);assert.equal(teacher.reviewBatch,null);
  const holds=teacher.questions.filter(q=>q.disabled);
  assert.equal(holds.length,14);assert.equal(new Set(teacher.questions.map(q=>q.word_id)).size,1310);
  const edit=await api.createDailyDraft(db,owner);
  await assert.rejects(api.saveDailyDraft(db,edit.id,owner,{revision:0,changes:[change]}),/版本不匹配/);
  await assert.rejects(api.previewDailyDraft(db,edit.id,owner,[{kind:'question',action:'upsert',id:holds[0].id,value:holds[0]}]),/修订源义项/);
  const held=holds[0],word=teacher.words.find(w=>w.id===held.word_id),meaning='修订后的义项';
  const revise={kind:'word',action:'upsert',id:word.id,value:{...word,senses:word.senses.map(s=>s.id===held.tested_sense_id?{...s,meaning_zh:meaning}:s)}};
  const confirm={kind:'question',action:'upsert',id:held.id,confirmed:true,value:{...held,options:held.options.map(o=>o.id===held.correct_option_id?{...o,text:meaning}:o)}};
  await assert.rejects(api.previewDailyDraft(db,edit.id,owner,[confirm]),/修订源义项/);
  const {id:ignored,...value}=confirm.value;
  await assert.rejects(api.previewDailyDraft(db,edit.id,owner,[revise,{...confirm,id:undefined,value}]),/修订源义项/);
  const changes=[confirm,revise];
  await api.saveDailyDraft(db,edit.id,owner,{revision:0,changes});
  assert.equal((await api.previewDailyDraft(db,edit.id,owner)).counts.questions,1297);
  const second=await api.publishDaily(db,edit.id,owner,{revision:1,requestId:crypto.randomUUID(),note:'one hold'});
  assert.equal((await api.teacherDaily(db)).questions.filter(q=>q.disabled).length,13);
  assert.equal((await api.publicRelease(db,next.releaseId)).digest,current.digest);
  const rollback=await api.restoreDaily(db,releaseId,owner,{baseReleaseId:second.releaseId,note:'rollback',requestId:crypto.randomUUID()});
  assert.equal((await api.publicRelease(db,rollback.releaseId)).digest,digest);
  assert.equal((await api.teacherDaily(db)).reviewBatch.ready,987);
  const again=await api.createDailyDraft(db,owner);
  await api.saveDailyDraft(db,again.id,owner,{revision:0,changes:[change]});
  assert.equal((await api.previewDailyDraft(db,again.id,owner)).counts.questions,1296);
  for(const version of [releaseId,next.releaseId,second.releaseId,rollback.releaseId]){
   const r=await api.publicRelease(db,version);
   console.log('isolated release',version,r.sourceDigest,r.digest,r.recognition.questions.length);
  }
 }finally{db.close()}
});
test('paste checks duplicates, conflict and short phrase; publication and restore preserve history',async()=>{
 const api=await modulePromise,db=database();try{
  const base=await api.initializeDaily(db,'teacher@example.test');
  const view=await api.teacherDaily(db),rows=api.previewPaste('flood\t洪水\t天气、自然与环境\ndrought\t干旱\t天气、自然与环境\nmortality rate\t死亡率\t社会与统计\nmortality rate\t死亡率', '社会与统计',view.words);
  assert.deepEqual(rows.map(x=>x.status),['existing','existing','new','duplicate']);
  let draft=await api.createDailyDraft(db,'teacher@example.test');
  draft=await api.saveDailyDraft(db,draft.id,'teacher@example.test',{revision:0,changes:[{kind:'word',action:'upsert',value:{term_en:rows[2].term,meaning_zh:rows[2].meaning,sections:[rows[2].section],senses:[{meaning_zh:rows[2].meaning}]}}]});
  assert.equal((await api.teacherDaily(db)).words.length,1172);
  assert.equal((await api.previewDailyDraft(db,draft.id,'teacher@example.test')).wordDelta,1);
  await assert.rejects(()=>api.saveDailyDraft(db,draft.id,'teacher@example.test',{revision:0,changes:[]}),error=>error.status===409);
  const publishKey=crypto.randomUUID(),next=await api.publishDaily(db,draft.id,'teacher@example.test',{revision:1,note:'Add mortality rate',requestId:publishKey});
  assert.equal((await api.publishDaily(db,draft.id,'teacher@example.test',{revision:1,note:'Add mortality rate',requestId:publishKey})).releaseId,next.releaseId);
  assert.equal(next.words,1173);assert.equal(next.questions,309);
  const updated=await api.publicRelease(db,next.releaseId);assert.equal(updated.master.entries.find(x=>x.term_en==='mortality rate').meaning_zh,'死亡率');
  const restoreKey=crypto.randomUUID(),restored=await api.restoreDaily(db,base.releaseId,'teacher@example.test',{baseReleaseId:next.releaseId,note:'restore baseline',requestId:restoreKey});
  assert.equal((await api.restoreDaily(db,base.releaseId,'teacher@example.test',{baseReleaseId:next.releaseId,note:'restore baseline',requestId:restoreKey})).releaseId,restored.releaseId);
  assert.equal(restored.words,1172);assert.equal((await api.listDailyReleases(db)).length,3);
 }finally{db.close()}
});
test('archiving a tested word disables its old question, and stale drafts cannot publish',async()=>{
 const api=await modulePromise,db=database();try{
  await api.initializeDaily(db,'teacher@example.test');
  const view=await api.teacherDaily(db),q=view.questions[0],word=view.words.find(w=>w.id===q.word_id);
  const one=await api.createDailyDraft(db,'teacher@example.test'),two=await api.createDailyDraft(db,'teacher@example.test');
  for(const draft of [one,two])await api.saveDailyDraft(db,draft.id,'teacher@example.test',{revision:0,changes:[{kind:'word',action:'archive',id:word.id}]});
  const impact=await api.previewDailyDraft(db,one.id,'teacher@example.test');assert.ok(impact.questionDelta<0);
  const release=await api.publishDaily(db,one.id,'teacher@example.test',{revision:1,note:'Archive word',requestId:crypto.randomUUID()});
  const data=await api.publicRelease(db,release.releaseId);assert.ok(!data.master.entries.some(w=>w.id===word.id));assert.ok(!data.recognition.questions.some(x=>x.word_id===word.id));
  await assert.rejects(()=>api.publishDaily(db,two.id,'teacher@example.test',{revision:1,note:'stale',requestId:crypto.randomUUID()}),error=>error.status===409);
  const restore=await api.createDailyDraft(db,'teacher@example.test');await api.saveDailyDraft(db,restore.id,'teacher@example.test',{revision:0,changes:[{kind:'word',action:'restore',id:word.id}]});
  assert.equal((await api.previewDailyDraft(db,restore.id,'teacher@example.test')).questionDelta,0);
  await assert.rejects(()=>api.getDailyDraft(db,restore.id,'other@example.test'),error=>error.status===404);
 }finally{db.close()}
});
test('new question rejects repeated options and invalid references',async()=>{
 const api=await modulePromise,db=database();try{
  await api.initializeDaily(db,'teacher@example.test');const view=await api.teacherDaily(db),word=view.words[0],draft=await api.createDailyDraft(db,'teacher@example.test');
  const options=Array.from({length:4},(_,i)=>({id:'o_'+i,text:i===0?'中文':'重复'}));
  await api.saveDailyDraft(db,draft.id,'teacher@example.test',{revision:0,changes:[{kind:'question',action:'upsert',value:{word_id:word.id,tested_sense_id:word.senses[0].id,prompt_en:word.term_en,options,correct_option_id:options[0].id}}]});
  await assert.rejects(()=>api.previewDailyDraft(db,draft.id,'teacher@example.test'),error=>error.status===422);
 }finally{db.close()}
});
test('incomplete pasted word stays in draft until Chinese and senses are completed',async()=>{
 const api=await modulePromise,db=database();try{
  await api.initializeDaily(db,'teacher@example.test');
  const rows=api.previewPaste('rain garden\t\tEnvironment','Environment',(await api.teacherDaily(db)).words);
  assert.equal(rows[0].status,'new');assert.match(rows[0].reason,/中文/);
  const draft=await api.createDailyDraft(db,'teacher@example.test');
  const incomplete={kind:'word',action:'upsert',value:{term_en:rows[0].term,meaning_zh:'',sections:[rows[0].section],senses:[{meaning_zh:''}]}};
  const saved=await api.saveDailyDraft(db,draft.id,'teacher@example.test',{revision:0,changes:[incomplete]});
  assert.equal(saved.changes.length,1);
  await assert.rejects(()=>api.previewDailyDraft(db,draft.id,'teacher@example.test'),/中文/);
  const complete={...incomplete,value:{...incomplete.value,meaning_zh:'雨水花园',senses:[{meaning_zh:'雨水花园'},{meaning_zh:'吸收雨水的花园'}]}};
  await api.saveDailyDraft(db,draft.id,'teacher@example.test',{revision:1,changes:[complete]});
  assert.equal((await api.previewDailyDraft(db,draft.id,'teacher@example.test')).wordDelta,1);
  const published=await api.publishDaily(db,draft.id,'teacher@example.test',{revision:2,note:'Complete garden',requestId:crypto.randomUUID()});
  const word=(await api.publicRelease(db,published.releaseId)).master.entries.find(w=>w.term_en==='rain garden');
  assert.deepEqual(word.senses.map(x=>x.meaning_zh),['雨水花园','吸收雨水的花园']);
 }finally{db.close()}
});
test('paste accepts spaced dashes while retaining hyphens inside English terms',async()=>{
 const api=await modulePromise;
 const rows=api.previewPaste('plague – 瘟疫\ndisease - 疾病\ninfection — 感染\nwell-being – 福祉\nwell-being – 福利\nplain word','公共卫生',[]);
 assert.deepEqual(rows.map(x=>x.status),['new','new','new','new','duplicate','new']);
 assert.deepEqual(rows.slice(0,4).map(x=>[x.term,x.meaning]),[['plague','瘟疫'],['disease','疾病'],['infection','感染'],['well-being','福祉']]);
 assert.equal(rows[5].term,'plain word');assert.equal(rows[5].meaning,'');
});
test('public reads never expose candidates, drafts or teacher write routes',async()=>{
 const api=await modulePromise,{handle}=await import('../backend/src/index.js'),db=database();try{
  const env={DB:db,FRONTEND_ORIGIN:'https://school.test'};
  const call=async(path,method='GET',body)=>{const response=await handle(new Request('https://api.test'+path,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined}),env);return {status:response.status,data:await response.json()}};
  assert.deepEqual((await call('/api/daily/current')).data,{enabled:false});
  assert.equal((await call('/api/teacher/daily/initialize','POST',{})).status,403);
  const current=await api.initializeDaily(db,'teacher@example.test');
  const draft=await api.createDailyDraft(db,'teacher@example.test');
  assert.equal((await call('/api/teacher/daily/drafts/'+draft.id)).status,403);
  assert.equal((await call('/api/daily/releases/'+draft.id)).status,404);
  assert.equal((await call('/api/daily/releases/'+current.releaseId)).data.master.entries.length,1172);
  env.DAILY_READ_ENABLED='false';assert.deepEqual((await call('/api/daily/current')).data,{enabled:false});
 }finally{db.close()}
});
test('homepage and practice loader verify a complete release, then use cached or static fallback',async()=>{
 const api=await modulePromise,db=database();try{
  const {load}=require('../daily-content.js'),core=require('../practice-core.js'),release=await api.initializeDaily(db,'teacher@example.test'),published=await api.publicRelease(db,release.releaseId),store=new Map();
  const storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
  const files={'data/daily_v3_master.json':require('../data/daily_v3_master.json'),'data/recognition_v3_pilot.json':require('../data/recognition_v3_pilot.json')};
  const fetchJson=async path=>path.endsWith('/current')?{enabled:true,releaseId:release.releaseId}:path.includes('/releases/')?published:files[path];
  const first=await load({fetchJson,core,storage,apiBase:'https://api.test'});assert.equal(first.label.startsWith('发布版'),true);
  const cached=await load({fetchJson:async path=>{if(path.includes('/api/'))throw Error('offline');return files[path]},core,storage,apiBase:'https://api.test'});assert.equal(cached.label.startsWith('离线缓存版'),true);
  store.set('wordcheck.daily.lastRelease.v1','{"corrupt":true}');
  const staticVersion=await load({fetchJson:async path=>{if(path.includes('/api/'))throw Error('offline');return files[path]},core,storage,apiBase:'https://api.test'});assert.equal(staticVersion.releaseId,null);
 }finally{db.close()}
});

test('server merge compares published, archived, pending and same-batch entries and rechecks revision',async()=>{
 const api=await modulePromise,db=database(),owner='teacher@example.test';
 try{
  await api.initializeDaily(db,owner);
  const view=await api.teacherDaily(db),[a,b]=view.words;
  const {id}=await api.createDailyDraft(db,owner);
  await api.saveDailyDraft(db,id,owner,{revision:0,changes:[{kind:'word',action:'archive',id:b.id}]});
  const merge=body=>api.mergeDaily(db,id,owner,body);
  const rows=[{term:a.term_en,meaning:a.meaning_zh,section:a.sections[0]},
    {term:b.term_en,meaning:b.meaning_zh,section:'test'},
    {term:'Rain garden',meaning:'雨水花园',section:'test'},
    {term:'Ｒain  GARDEN',meaning:'雨水花园',section:'test'},
    {term:a.term_en,meaning:'其他翻译',section:'test'},
    {term:a.term_en,meaning:a.meaning_zh,section:'test'},
    {term:'=abc',section:'test'}];
  const p=await merge({revision:1,rows});
  assert.deepEqual(p.rows.map(x=>x.status),['duplicate','archived','new','duplicate','conflict','topic','invalid']);
  assert.equal(p.count,1);
  assert.equal((await api.getDailyDraft(db,id,owner)).changes.length,1);
  await merge({revision:1,rows,save:true,count:1});
  assert.equal((await merge({revision:2,rows})).count,0);
  await assert.rejects(merge({revision:1,rows,save:true,count:1}),e=>e.status===409);
  rows[4].approveSense=true;
  await merge({revision:2,rows,link:true,save:true,count:1});
  const impact=await api.previewDailyDraft(db,id,owner);
  assert.equal(impact.newWords,1);assert.equal(impact.newSenses,2);
  await api.publishDaily(db,id,owner,{revision:3,note:'merge',requestId:crypto.randomUUID()});
  const updated=(await api.teacherDaily(db)).words.find(w=>w.id===a.id);
  assert.ok(updated.sections.includes('test'));assert.equal(updated.senses[0].id,a.senses[0].id);
  assert.equal(updated.senses.at(-1).meaning_zh,'其他翻译');
 }finally{db.close()}
});
test('local import extracts plain text, quoted CSV, TSV and V3 without executing formulas',async()=>{
 const imp=require('../teacher/import.js');
 const read=async(name,text)=>(await imp.file(new File([text],name)))[0].read();
 assert.deepEqual(await read('a.csv','word,meaning\n"ice, water","冰,水"'),[['word','meaning'],['ice, water','冰,水']]);
 assert.deepEqual(await read('a.tsv','a\tb'),[['a','b']]);
 assert.deepEqual(await read('a.txt','well-being – 幸福'),[['well-being','幸福']]);
 assert.deepEqual(await read('a.json','{"entries":[{"term_en":"word","sections":["topic"]}]}'),[['term_en','sections'],['word','topic']]);
 await assert.rejects(read('a.csv','"abc'));
});

test('topic tree is lossless, deduplicates IDs within each level and flags unmapped sections',async()=>{
 const {topicIndex,review}=await import('../backend/src/daily-topics.js');
 const original=require('../data/daily_v3_master.json').entries;
 const before=JSON.stringify(original),index=topicIndex(original);
 assert.equal(index.groups.length,10);
 assert.deepEqual(new Set(index.groups.flatMap(g=>g.children.flatMap(c=>c.ids))),new Set(original.map(w=>w.id)));
 assert.equal(JSON.stringify(original),before);
 assert.equal(index.mapping.filter(m=>m.target===review).length,0);
 const mixed=topicIndex([{id:'w',sections:['地貌｜Landforms','地貌','大洋','球拍运动','新分类','高频动作 Verbs']}]);
 assert.equal(mixed.groups[0].count,1);
 assert.equal(mixed.groups[0].children.length,2);
 assert.equal(mixed.groups[2].count,1);
 assert.equal(mixed.groups.at(-1).name,review);
 assert.deepEqual(mixed.labels.w,['词性 · 动词']);
 assert.equal(mixed.total,1);
});
test('topic-only merge, publish and rollback preserve links, student history, IDs and answers',async()=>{
 const api=await modulePromise,db=database(),owner='teacher@example.test';
 try{
  for(const file of ['0001_students.sql','0002_assignments_records.sql'])
   db.sqlite.exec(readFileSync(resolve(__dirname,'../backend/migrations',file),'utf8'));
  db.sqlite.exec(`INSERT INTO students VALUES ('s','Student','active','then','then');
   INSERT INTO assignments VALUES ('job','token','s','preset','then','later');
   INSERT INTO student_records VALUES ('s','daily','record','{"wrong":["item"],"score":1}','hash','then','job');`);
  const history=()=>db.sqlite.prepare('SELECT * FROM student_records JOIN assignments ON assignment_id=id').all();
  const snapshot=history();
  const seed=await api.initializeDaily(db,owner),old=await api.publicRelease(db,seed.releaseId);
  const view=await api.teacherDaily(db),word=view.words.find(w=>w.id===view.questions[0].word_id);
  const choices=view.topicIndex.choices;
  const target=choices.find(t=>!view.topicIndex.groups.some(g=>g.children.some(c=>g.name+' / '+c.title===t&&c.ids.includes(word.id))));
  const {id}=await api.createDailyDraft(db,owner);
  const rows=[{term:word.term_en,meaning:word.meaning_zh,section:target}];
  const merge=params=>api.mergeDaily(db,id,owner,{rows,link:true,...params});
  assert.equal((await merge({revision:0})).count,1);
  await merge({revision:0,save:true,count:1});
  assert.equal((await merge({revision:1})).count,0);
  assert.equal((await api.previewDailyDraft(db,id,owner)).newWords,0);
  const next=await api.publishDaily(db,id,owner,{revision:1,note:'link',requestId:crypto.randomUUID()});
  const data=await api.publicRelease(db,next.releaseId);
  assert.deepEqual(data.recognition,old.recognition);
  const ids=release=>release.master.entries.map(w=>[w.id,w.senses.map(s=>s.id)]);
  assert.deepEqual(ids(data),ids(old));
  assert.ok(data.master.entries.find(w=>w.id===word.id).sections.includes(target));
  assert.deepEqual(history(),snapshot);
  const restored=await api.restoreDaily(db,seed.releaseId,owner,{baseReleaseId:next.releaseId,note:'restore',requestId:crypto.randomUUID()});
  assert.equal((await api.publicRelease(db,restored.releaseId)).digest,old.digest);
  assert.deepEqual(history(),snapshot);
 }finally{db.close()}
});

test('C01/C02/C04: draft isolation, stale copy, conflicts, reordering and soft discard',async()=>{
 const api=await modulePromise,db=database(),owner='teacher';
 try{
  await api.initializeDaily(db,owner);
  const view=await api.teacherDaily(db),q=view.questions[0],w=view.words.find(x=>x.id===q.word_id);
  const a=await api.createDailyDraft(db,owner),b=await api.createDailyDraft(db,owner);
  const change=senses=>({kind:'word',action:'upsert',id:w.id,value:{...w,senses}});
  const revised=meaning=>change(w.senses.map(s=>s.id===q.tested_sense_id?{...s,meaning_zh:meaning}:s));
  assert.equal((await api.previewDailyDraft(db,a.id,owner,[change([...w.senses,{id:'extra',meaning_zh:'补充'}].reverse())])).disabled,0);
  for(const [draft,value] of [[a,'甲'],[b,'乙']])await api.saveDailyDraft(db,draft.id,owner,{revision:0,changes:[revised(value)]});
  assert.equal((await api.previewDailyDraft(db,a.id,owner)).disabled,1);
  await assert.rejects(api.saveDailyDraft(db,a.id,owner,{revision:0,changes:[]}),/已变更/);
  const unrelated=await api.createDailyDraft(db,owner);
  const other=view.words.find(o=>o.id!==w.id);
  await api.saveDailyDraft(db,unrelated.id,owner,{revision:0,changes:[{kind:'word',action:'upsert',id:other.id,value:{...other,meaning_zh:'独立修改'}}]});
  const head=await api.publishDaily(db,b.id,owner,{revision:1,note:'edit',requestId:crypto.randomUUID()});
  const input={baseReleaseId:head.releaseId,revision:1,save:true};
  assert.equal((await api.copyDraft(db,unrelated.id,owner,input)).changes.length,1);
  assert.equal((await api.copyDraft(db,a.id,owner,input)).conflicts.length,1);
  const copy=await api.copyDraft(db,a.id,owner,{...input,decisions:{0:'mine'}});
  assert.notEqual(copy.id,a.id);
  assert.deepEqual(copy.changes,(await api.getDailyDraft(db,a.id,owner)).changes);
  assert.deepEqual((await api.listDrafts(db,'other')).drafts,[]);
  await api.discardDraft(db,a.id,owner,{revision:1});
  assert.equal((await api.getDailyDraft(db,a.id,owner)).state,'discarded');
  await assert.rejects(api.saveDailyDraft(db,a.id,owner,{revision:2,changes:[]}));
 }finally{db.close()}
});
