const {chromium}=require('playwright');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
async function main(){
 const {handle}=await import('../backend/src/index.js'),{createStudent}=await import('../backend/src/identity.js'),{createAssignment,putRecord}=await import('../backend/src/records.js');
 const sql=new DatabaseSync(':memory:');for(const file of fs.readdirSync(path.join(root,'backend/migrations')).sort())sql.exec(fs.readFileSync(path.join(root,'backend/migrations',file),'utf8'));
 const prep=(query,args=[])=>({bind:(...a)=>prep(query,a),first:async()=>sql.prepare(query).get(...args)||null,all:async()=>({results:sql.prepare(query).all(...args)}),run:async()=>({meta:sql.prepare(query).run(...args)})});
 const DB={prepare:prep,batch:async statements=>{sql.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
 const api=await import('../backend/src/daily.js');
 if(process.env.RECOGNITION_SNAPSHOT){
  const db={...DB,sqlite:sql},owner='test',readFileSync=fs.readFileSync;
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

 }else await api.initializeDaily(DB,'test');
 const person=await createStudent(DB,{displayName:'Student A',aliases:['a','alpha']}),other=await createStudent(DB,{displayName:'Student B',aliases:['b']});
 const task=await createAssignment(DB,{studentId:person.id,presetHash:'#preset=abc'});
 await putRecord(DB,person.id,{id:'old-result',kind:'daily',assignmentId:task.id,payload:{id:'old-result',completed_at:new Date().toISOString(),answers:[]}});
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']),jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='test';
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),issuer='https://teacher.example',claims={iss:issuer,aud:'test',email:'teacher@example.test',exp:Math.floor(Date.now()/1000)+3600},data=enc({alg:'RS256',kid:'test'})+'.'+enc(claims),jwt=data+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(data))).toString('base64url');

 const origin='https://practice.test',errors=[];let browser;
 const library=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/second-library.json'),'utf8'));library.source.type='builtin';library.lists=library.lists.slice(0,1);library.lists[0].number=1;
 const template=library.lists[0].words[0];library.lists[0].words=Array.from({length:12},(_,i)=>({...template,id:library.id+'/word/'+i,order:i,text:'word'+i,acceptedAnswers:['word'+i],senses:['meaning '+i]}));
 const entries=library.lists[0].words.map(w=>({id:w.id,term_en:w.text,meaning_zh:w.senses[0],sections:['test']}));
 const questions=entries.map((w,i)=>({id:'q'+i,question_type:'recognition_single',word_id:w.id,tested_sense_id:'sense'+i,prompt_en:w.term_en,category:'test',options:['a','b','c','d'].map((id,j)=>({id,text:'option '+j})),correct_option_id:'a'}));
 const jsonFiles={'data/catalog.json':{schemaVersion:1,defaultLibraryId:library.id,libraries:[{id:library.id,name:'Test library',version:library.version,url:'fixture.json'}]},'data/fixture.json':library,'data/daily_v3_master.json':{entries},'data/recognition_v3_pilot.json':{questions},'data/synonyms_v3_questions.json':{questions:questions.map(q=>({...q,question_type:'synonym_multi',headword:q.prompt_en,correct_option_ids:['a','b']}))}};
 try{
  browser=await chromium.launch({headless:true,...(process.env.WORD_CHECK_CHROMIUM?{executablePath:process.env.WORD_CHECK_CHROMIUM}:{})});
  const context=await browser.newContext();context.setDefaultTimeout(10000);context.setDefaultNavigationTimeout(10000);await context.route('**/*',async route=>{try{
   const request=route.request(),url=new URL(request.url());
   if(url.pathname.startsWith('/api/')){const headers=new Headers(request.headers());if(url.pathname.startsWith('/api/teacher/'))headers.set('Cf-Access-Jwt-Assertion',jwt);
    const response=await handle(new Request(url,{method:request.method(),headers,...(request.postData()?{body:request.postData()}:{})}),{DB,SELECT_LIMITER:{limit:async()=>({success:true})},FRONTEND_ORIGIN:origin,ACCESS_ISSUER:issuer,ACCESS_AUD:'test',TEACHER_EMAIL:claims.email},{fetcher:async()=>new Response(JSON.stringify({keys:[jwk]}))});
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});return}
   let name=url.pathname.slice(1);if(!name||name.endsWith('/'))name+='index.html';
   if(name==='student-config.js'){await route.fulfill({contentType:'text/javascript',body:'window.WordCheckStudentConfig={apiBase:location.origin,studentHome:location.origin+"/"};'});return}
   if(jsonFiles[name]){await route.fulfill({contentType:'application/json',body:JSON.stringify(jsonFiles[name])});return}
   const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){await route.fulfill({status:404,body:''});return}
   await route.fulfill({contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html',body:fs.readFileSync(file,'utf8')});
  }catch(e){errors.push(e.message);await route.fulfill({status:500,body:''})}});
  const teacher=await context.newPage();teacher.on('pageerror',e=>errors.push(e.message));await teacher.goto(origin+'/teacher/');await teacher.locator('#assignmentStudent').selectOption(person.id);
  await teacher.locator('#sampling').selectOption('total');await teacher.locator('#count').fill('2');await teacher.locator('#linkType').selectOption('random');
  async function generate(){const previous=await teacher.locator('#presetLink').inputValue();await teacher.locator('#createPreset').click();await teacher.waitForFunction(old=>document.querySelector('#presetLink').value!==old,previous);return teacher.locator('#presetLink').inputValue()}
  const link=await generate();assert.match(link,/#assigned=/);
  const student=await context.newPage();student.on('pageerror',e=>errors.push(e.message));student.on('dialog',d=>d.accept());
  // Two deterministic RNG values make different subsets, avoiding probabilistic assertions.
  await student.addInitScript(()=>{Math.random=()=>Number(sessionStorage.getItem('test-rng')||'0.1')});
  await student.goto(link);await student.locator('#quiz').waitFor({state:'visible'});assert.equal(await student.evaluate(()=>WordStudentIdentity.current.id),person.id);
  const first=await student.evaluate(()=>queue.map(w=>w.id).sort());const aid=await student.evaluate(()=>WordStudentIdentity.assignmentId);
  async function finishSpelling(){for(let i=0;i<2;i++){await student.locator('#answer').fill('wrong');await student.locator('#submit').click();await student.locator('#next').click()}await student.evaluate(()=>WordCloudSync.queue())}
  await finishSpelling();await student.evaluate(()=>sessionStorage.setItem('test-rng','0.9'));await student.reload();await student.locator('#quiz').waitFor({state:'visible'});const second=await student.evaluate(()=>queue.map(w=>w.id).sort());assert.notDeepEqual(second,first);await finishSpelling();
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM student_records WHERE assignment_id=? AND kind='check'").get(aid).n,2);assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM student_records WHERE student_id=?').get(other.id).n,0);
  await student.locator('#restart').click();await student.locator('#quiz').waitFor({state:'visible'});await finishSpelling();assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM student_records WHERE assignment_id=? AND kind='check'").get(aid).n,3);
  // Daily Recognition and Synonym use the same assigned recipe path.
  await teacher.locator('#librarySelect').selectOption('practice:daily-v3');await teacher.locator('#v3QuestionCount').fill('2');
  for(const mode of ['recognition','synonym']){
   await teacher.locator('[name=v3PracticeMode][value='+mode+']').check();const dailyLink=await generate();
   await student.evaluate(()=>sessionStorage.setItem('test-rng','0.1'));await student.goto('about:blank');await student.goto(dailyLink);await student.locator('#v3Quiz').waitFor({state:'visible'});const dailyId=await student.evaluate(()=>WordStudentIdentity.assignmentId);
   async function finishDaily(){for(let i=0;i<2;i++){await student.locator('#v3Skip').click();await student.locator('#v3Next').click()}await student.evaluate(()=>WordCloudSync.queue())}
   await finishDaily();await student.evaluate(()=>sessionStorage.setItem('test-rng','0.9'));await student.reload();await student.locator('#v3Quiz').waitFor({state:'visible'});await finishDaily();
   const rows=sql.prepare("SELECT payload_json FROM student_records WHERE assignment_id=? AND kind='daily' ORDER BY rowid").all(dailyId);assert.equal(rows.length,2);const ids=r=>JSON.parse(r.payload_json).answers.map(a=>a.question_id).sort();assert.notDeepEqual(ids(rows[0]),ids(rows[1]));
  }
  // Fixed assignment remains fixed across opens.
  await teacher.locator('#linkType').selectOption('fixed');const fixed=await generate();
  for(const random of ['0.1','0.9']){await student.evaluate(v=>sessionStorage.setItem('test-rng',v),random);await student.goto('about:blank');await student.goto(fixed);await student.locator('#v3Quiz').waitFor({state:'visible'});for(let i=0;i<2;i++){await student.locator('#v3Skip').click();await student.locator('#v3Next').click()}await student.evaluate(()=>WordCloudSync.queue())}
  const fixedId=await student.evaluate(()=>WordStudentIdentity.assignmentId),fixedRows=sql.prepare("SELECT payload_json FROM student_records WHERE assignment_id=? AND kind='daily'").all(fixedId);assert.equal(fixedRows.length,2);assert.deepEqual(...fixedRows.map(r=>JSON.parse(r.payload_json).answers.map(a=>a.question_id).sort()));
  if(process.env.RECOGNITION_SNAPSHOT){
   await teacher.locator('[name=v3PracticeMode][value=recognition]').check();
   await teacher.selectOption('#v3Category','高频动作 Verbs');
   await teacher.fill('#v3QuestionCount','20');
   assert.match(await teacher.innerText('#presetHelp'),/40.*20/);
   for(const width of [390,1280]){
    await teacher.setViewportSize({width,height:900});
    assert.ok(await teacher.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.WC_SHOTS)await teacher.screenshot({path:path.join(process.env.WC_SHOTS,'release-'+width+'.png'),fullPage:true});
   }
   await teacher.selectOption('#assignmentStudent','');
   await teacher.selectOption('#v3Category','');
   await teacher.fill('#v3QuestionCount','100');
   const hundred=await generate();
   assert.ok(hundred.length<16000);
   await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
   await teacher.bringToFront();await teacher.click('#copyPreset');
   await teacher.waitForFunction(()=>document.querySelector('#copyPreset').textContent==='已复制');
   assert.equal(await teacher.evaluate(()=>navigator.clipboard.readText()),hundred);
   await student.goto(hundred);
   await student.locator('#v3Quiz').waitFor({state:'visible'});
   assert.equal(await student.innerText('#v3ProgressText'),'1 / 100');
   await createAssignment(DB,{studentId:person.id,presetHash:new URL(hundred).hash});
   await teacher.selectOption('#v3Category','高频动作 Verbs');
   await teacher.fill('#v3QuestionCount','20');
   for(const target of ['',person.id]){
    await teacher.selectOption('#assignmentStudent',target);
    const url=await generate();
    await student.goto('about:blank');await student.goto(url);
    await student.locator('#v3Quiz').waitFor({state:'visible'});
    assert.equal(await student.innerText('#v3ProgressText'),'1 / 20');
    await student.click('#v3Skip');await student.click('#v3Exit');
    if(target){
     await student.evaluate(()=>WordCloudSync.queue());
     const id=await student.evaluate(()=>WordStudentIdentity.assignmentId);
     const payload=JSON.parse(sql.prepare('SELECT payload_json FROM student_records WHERE assignment_id=?').get(id).payload_json);
     const preset=await require('../preset-links.js').readHash(sql.prepare('SELECT preset_hash FROM assignments WHERE id=?').get(id).preset_hash);
     assert.deepEqual(payload.planned_question_ids,preset.q);assert.equal(payload.finished,false);
     await student.click('#v3RetryWrong');await student.click('#v3Skip');await student.click('#v3Next');
     await student.evaluate(()=>WordCloudSync.queue());
     const retries=sql.prepare('SELECT payload_json FROM student_records WHERE assignment_id=? ORDER BY rowid').all(id);
     assert.equal(retries.length,2);
     const retry=JSON.parse(retries[1].payload_json);
     assert.equal(retry.parent_attempt_id,payload.id);assert.equal(retry.root_attempt_id,payload.id);
     assert.equal(retry.finished,true);assert.deepEqual(retry.planned_question_ids,[payload.answers[0].question_id]);
     payload.answers[0].correct=true;
     await assert.rejects(putRecord(DB,person.id,{kind:'daily',assignmentId:id,id:payload.id,payload}),/快照/);
    }
   }
  }
  assert.deepEqual(errors,[]);console.log('PASS assigned recurring spelling, Recognition, Synonym: repeated opens, resampling, separate results, student isolation, fixed-link regression');
 }finally{await browser?.close();sql.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

