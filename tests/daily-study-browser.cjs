const assert=require('node:assert/strict');
const fs=require('node:fs');
const Study=require('../daily-study.js');
async function seed(db){
 if(!process.env.DAILY_SNAPSHOT){
  await (await import('../backend/src/daily.js')).initializeDaily(db,'test');
  return;
 }
 const {master,recognition,digest,releaseId}=JSON.parse(fs.readFileSync(process.env.DAILY_SNAPSHOT,'utf8'));
 const {entries,...m}=master,{questions,...q}=recognition;
 await db.prepare("INSERT INTO daily_releases(id,actor,note,master_meta,recognition_meta,word_count,question_count,active_words,active_questions,digest,created_at,state) VALUES(?,'test','test',?,?,?,?,?,?,?,?,'published')").bind(releaseId,JSON.stringify(m),JSON.stringify(q),entries.length,questions.length,entries.length,questions.length,digest,new Date().toISOString()).run();
 for(const [kind,rows] of [['word',entries],['question',questions]])for(const item of rows)await db.prepare('INSERT INTO daily_items(release_id,kind,id,payload_json) VALUES(?,?,?,?)').bind(releaseId,kind,item.id,JSON.stringify(item)).run();
 await db.prepare('INSERT INTO daily_head(library_id,release_id) VALUES(?,?)').bind(Study.id,releaseId).run();
}
require('./assigned-cloud-browser.cjs')(async({setup,browser,origin,db,A,B})=>{
 await seed(db);
 const api=await import('../backend/src/records.js');
 const count=(await (await import('../backend/src/daily.js')).currentDaily(db)).words;
 const page=await browser.newPage({viewport:{width:390,height:844}});
 for(const p of [page,setup]){p.setDefaultTimeout(6500);p.on('pageerror',e=>console.error(e.message))}
 const home=origin+'/word-check/';
 await page.goto(home);await page.fill('#studentAlias','irving');await page.click('#identitySelect');await page.waitForSelector('#identityTrigger:has-text("Irving")');await page.click('#goLearn');
 await page.selectOption('#learnLibrary',Study.id);
 await page.waitForFunction(()=>document.querySelector('#learnGroup').options[0]?.textContent.includes('ALL Topics'));
 assert.match(await page.locator('#learnGroup').innerText(),new RegExp(String(count)));
 await page.selectOption('#learnGroup',{index:1});await page.selectOption('#learnSub',{index:1});
 await page.selectOption('#learnGroup',{index:2});assert.equal(await page.inputValue('#learnSub'),'');
 await page.selectOption('#learnGroup','');await page.selectOption('#learnAmount','custom');await page.fill('#learnCustom','1');
 await page.click('#learnStart');const term=await page.innerText('#cardMain');
 await page.click('#flashcard');await page.click('#learnNext');await page.click('#learnContinue');
 assert.equal(await page.innerText('#cardMain'),term);assert.equal(await page.innerText('#cardMeaning'),'');
 await page.click('#flashcard');await page.click('#reviewAgain');await page.click('#learnContinue');
 await page.click('#learnPause');await page.reload();await page.click('#goLearn');await page.click('#learnResume');await page.waitForSelector('#flashcard');
 assert.equal(await page.innerText('#cardMain'),term);await page.click('#flashcard');await page.click('#reviewKnow');await page.click('#learnFinish');
 assert.ok(await page.isHidden('#learnCheck'));await page.click('#learnBack');
 await page.locator('#metricLast').filter({hasText:'自评认识 1'}).waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.route('**/api/daily/current',route=>route.abort());
 const offline=await page.evaluate(async()=>(await DailyPicker.load()).label);
 assert.match(offline,/离线缓存/);
 await page.unroute('**/api/daily/current');
 await setup.selectOption('#assignmentType','learning');await setup.selectOption('#tlLibrary',Study.id);
 await setup.click('#tlGenerate');await setup.locator('#tlLinkPanel').waitFor();
 const url=new URL(await setup.inputValue('#tlLink'));assert.ok(url.href.length<200);
 const assigned=await api.openAssignment(db,url.hash.split('=')[1]);
 assert.equal(JSON.parse(assigned.presetHash.slice(13)).wordIds.length,count);
 await setup.selectOption('#tlSelection','range');await setup.fill('#tlCount','21');await setup.click('#tlGenerate');await setup.locator('#tlLinkPanel').waitFor();
 const student=await browser.newPage();student.setDefaultTimeout(7000);student.on('pageerror',e=>console.error(e.message));
 await student.goto(home+new URL(await setup.inputValue('#tlLink')).hash);
 await student.waitForSelector('#flashcard');
 const snapshot=()=>student.evaluate(()=>WordCheckLearning.activeSession);
 await require('./stale-progress.cjs')(student,db,A);
 const initial=await snapshot();assert.equal(initial.pack.wordIds.length,21);
 for(let i=0;i<20;i++){await student.click('#flashcard');await student.click('#learnNext')}
 await student.click('#learnContinue');await student.click('#reviewEnd');await student.click('#learnFinish');
 assert.equal((await snapshot()).session.status,'in_progress');
 await student.reload();await student.waitForSelector('#flashcard');assert.deepEqual((await snapshot()).pack.wordIds,initial.pack.wordIds);
 assert.equal((await snapshot()).session.offset,20);
 await student.click('#flashcard');await student.click('#learnNext');await student.click('#learnContinue');await student.click('#flashcard');await student.click('#reviewAgain');await student.click('#learnFinish');
 assert.equal((await student.evaluate(()=>WordCloudSync.queue())).status,'blocked');
 await student.route('**/api/daily/releases/**',route=>route.abort());
 await assert.rejects(()=>student.evaluate(p=>DailyPicker.load(p,true),initial.pack),/无法验证指定版本/);
 const changed=structuredClone(initial);
 changed.pack.wordIds.reverse();
 await assert.rejects(()=>api.putRecord(db,A,{kind:'session',id:changed.session.id,assignmentId:initial.assignmentId,payload:changed}),/固定词单/);
 const records=(await api.listTeacherRecords(db,{studentId:A})).records;
 assert.equal(records.length,1);assert.equal(records[0].payload.session.status,'completed');
 assert.equal(records[0].study.pending.length,21);assert.match(records[0].study.summary,/不认识 1 · 未评 20/);
 assert.ok((await api.listTeacherRecords(db,{studentId:B})).records.every(r=>!r.assignmentId));
 console.log('PASS Daily study, '+count+' words, mobile, resume, fixed full library, multi-batch, reporting and isolation');
}).catch(e=>{console.error(e);process.exitCode=1});
