const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
function database(){const db=new DatabaseSync(':memory:');for(const file of ['0001_students.sql','0002_assignments_records.sql','0003_assignment_revocation.sql','0006_daily_library.sql','0010_record_changes.sql','0012_task_overview.sql','0013_task_corrections.sql'])db.exec(fs.readFileSync(path.join(root,'backend/migrations',file),'utf8'));
 const prep=(sql,args=[])=>({bind:(...values)=>prep(sql,values),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
 return {prepare:sql=>prep(sql),async batch(statements){db.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}},count:()=>db.prepare('SELECT COUNT(*) AS n FROM student_records').get().n,close:()=>db.close()};
}
const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
async function main(scenario,features={}){await import('../scripts/build-teacher-assets.mjs');const {handle}=await import('../backend/src/index.js'),db=database();let browser,server;
 try{
  if(!scenario)await (await import('../backend/src/daily.js')).initializeDaily(db,'test');
  const at=new Date().toISOString();for(const [id,name,alias] of [[A,'Zining','isabella'],[B,'Irving','irving']]){await db.prepare('INSERT INTO students(id,display_name,status,created_at,updated_at) VALUES(?,?,?,?,?)').bind(id,name,'active',at,at).run();await db.prepare('INSERT INTO student_aliases(normalized_alias,student_id,active,created_at) VALUES(?,?,1,?)').bind(alias,id,at).run()}
  const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']),jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='browser-test';
  const issuer='https://teacher.cloudflareaccess.com',claims={iss:issuer,aud:'word-check-test',email:'teacher@example.test',sub:'teacher',exp:Math.floor(Date.now()/1000)+3600},head=enc({alg:'RS256',kid:jwk.kid}),body=enc(claims),signature=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(head+'.'+body))).toString('base64url'),jwt=head+'.'+body+'.'+signature;
  let origin;server=http.createServer(async(req,res)=>{try{const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/teacher/setup'||pathname.startsWith('/teacher/setup-assets/')){
     if(!req.headers.cookie?.includes('teacher=1')){res.writeHead(403);res.end();return}
     const file=path.join(root,'backend/public',pathname==='/teacher/setup'?'teacher/setup.html':pathname);
     res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html'})[path.extname(file)]);res.end(fs.readFileSync(file));return
    }
    if(pathname==='/word-check/student-config.js'){res.setHeader('Content-Type','text/javascript');res.end(`window.WordCheckStudentConfig={apiBase:${JSON.stringify(origin)}};`);return}
    if(pathname.startsWith('/api/')){const chunks=[];for await(const chunk of req)chunks.push(chunk);const headers=new Headers(req.headers);if(pathname.startsWith('/api/teacher/')&&req.headers.cookie?.includes('teacher=1'))headers.set('Cf-Access-Jwt-Assertion',jwt);
     const request=new Request(origin+req.url,{method:req.method,headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})});const response=await handle(request,{...features,DB:db,SELECT_LIMITER:{limit:async()=>({success:true})},FRONTEND_ORIGIN:origin,ACCESS_ISSUER:issuer,ACCESS_AUD:'word-check-test',TEACHER_EMAIL:'teacher@example.test'},{fetcher:async()=>new Response(JSON.stringify({keys:[jwk]}))});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return}
    let name=pathname.replace(/^\/word-check\//,'');if(!name||name.endsWith('/'))name+='index.html';const file=path.resolve(root,decodeURIComponent(name));if(!file.startsWith(root+path.sep))throw Error('path');res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'text/plain');res.end(fs.readFileSync(file));
   }catch(e){res.writeHead(404);res.end('missing')}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.WORD_CHECK_CHROMIUM?{executablePath:process.env.WORD_CHECK_CHROMIUM}:{})});
  const teacherContext=await browser.newContext({viewport:{width:1280,height:900}});await teacherContext.addCookies([{name:'teacher',value:'1',url:origin}]);const teacher=await teacherContext.newPage();await teacher.goto(origin+'/word-check/teacher/');
  assert.equal(await teacher.locator('a').filter({hasText:'查看学生记录'}).getAttribute('href'),origin+'/teacher/dashboard.html');
  const setup=await teacherContext.newPage();await setup.goto(origin+'/teacher/setup');
  await setup.locator('#assignmentStudent').selectOption(A);
  if(scenario)return await scenario({setup,browser,origin,db,A,B,teacherContext});
  await setup.locator('#librarySelect').selectOption('practice:daily-v3');
  await setup.locator('#v3QuestionCount').fill('20');
  await setup.locator('#createPreset').click();await setup.locator('#presetLinkPanel').waitFor({state:'visible'});
  const dailyLink=new URL(await setup.locator('#presetLink').inputValue());
  assert.equal(dailyLink.origin+dailyLink.pathname,'https://alex-english-practice-lab.github.io/word-check/');
  assert.match(dailyLink.hash,/^#assigned=/);
  const trial=await browser.newPage();await trial.goto(origin+'/word-check/'+dailyLink.hash);
  await trial.locator('#v3Quiz').waitFor({state:'visible'});
  assert.equal(await trial.evaluate(()=>WordStudentIdentity.current.id),A);
  assert.match(await trial.locator('#v3Quiz').innerText(),/1\s*\/\s*20/);
  await trial.close();await setup.close();
  const unauthorized=await browser.newPage();await unauthorized.goto(origin+'/word-check/teacher/');await unauthorized.locator('#assignmentStudentNotice').filter({hasText:'加载失败'}).waitFor();assert.equal(await unauthorized.locator('#assignmentStudent option').count(),1);await unauthorized.close();
  await teacher.waitForFunction(id=>!!document.querySelector('#assignmentStudent option[value="'+id+'"]'),A);await teacher.locator('#assignmentStudent').selectOption(A);await teacher.waitForFunction(()=>!document.querySelector('#createPreset').disabled);await teacher.locator('[name=mode][value=single]').check();await teacher.locator('#sampling').selectOption('total');await teacher.locator('#count').fill('1');await teacher.locator('#linkType').selectOption('fixed');await teacher.locator('#createPreset').click();
  await teacher.locator('#presetLinkPanel').waitFor({state:'visible'});const url=await teacher.locator('#presetLink').inputValue();assert.match(url,/#assigned=[A-Za-z0-9_-]{40,64}$/);assert.ok(url.length<200);
  await teacher.setViewportSize({width:390,height:844});assert.ok(await teacher.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile teacher overflow');await teacher.setViewportSize({width:1280,height:900});
  const context=await browser.newContext({viewport:{width:390,height:844}}),student=await context.newPage(),errors=[];student.on('pageerror',e=>errors.push(e.message));await student.goto(url);await student.locator('#quiz').waitFor({state:'visible',timeout:15000});
  assert.equal(await student.evaluate(()=>WordStudentIdentity.current.id),A);assert.ok(await student.locator('#identityNoRecord').isHidden());assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const visible=await student.evaluate(()=>({prompt:questionPrompts[0],pos:document.querySelector('#pos').textContent,meaning:document.querySelector('#meaning').textContent,cue:document.querySelector('#initialCue').textContent}));assert.equal(visible.prompt.meaning,visible.meaning);assert.equal(visible.prompt.pos,visible.pos);assert.equal(visible.cue,'首字母：'+visible.prompt.initial);
  await student.locator('#identityTrigger').click();await student.locator('#identitySwitch').click();await student.locator('#studentAlias').fill('irving');await student.locator('#identitySelect').click();await student.locator('#identityError').filter({hasText:'另一位学生'}).waitFor();await student.locator('#identityDialog').evaluate(node=>node.close());
  await student.locator('#answer').fill(await student.evaluate(()=>queue[0].word));await student.locator('#submit').click();await student.locator('#next').click();
  for(let i=0;i<100&&!(await db.prepare('SELECT record_id FROM student_records WHERE kind=?').bind('check').first());i++)await new Promise(resolve=>setTimeout(resolve,100));
  const saved=await db.prepare('SELECT student_id,kind,assignment_id FROM student_records WHERE kind=?').bind('check').first();if(!saved)console.error('sync diagnostic',await student.evaluate(()=>({status:document.querySelector('#results [data-cloud-status]')?.textContent,identity:WordStudentIdentity.current,token:!!WordStudentIdentity.token,checks:Object.keys(localStorage).filter(k=>k.includes('check.')).map(k=>{let v;try{v=JSON.parse(localStorage.getItem(k));return {k,status:v.attempt?.status,userId:v.attempt?.identity.userId,assignmentId:v.assignmentId,answers:v.answers?.length}}catch{return {k}}}),error:WordCloudSync.lastError})),db.count());assert.ok(saved,'completed check should reach the server');assert.equal(saved.student_id,A);assert.ok(saved.assignment_id);assert.deepEqual(errors,[]);
  const cloudPrompt=JSON.parse((await db.prepare('SELECT payload_json FROM student_records WHERE kind=? AND assignment_id=?').bind('check',saved.assignment_id).first()).payload_json);assert.deepEqual(cloudPrompt.attempt.questions[0].prompt,visible.prompt);assert.equal(cloudPrompt.answers[0].result.outcome,'correct');assert.equal(cloudPrompt.answers[0].response.hintCount,0);assert.equal(cloudPrompt.answers[0].response.spellingChecks,0);
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
   const device=await browser.newContext({viewport}),visitor=await device.newPage();await visitor.goto(origin+'/word-check/');
   await visitor.locator('#studentAlias').fill('irving');await visitor.locator('#identitySelect').click();await visitor.waitForFunction(id=>WordStudentIdentity.current?.id===id,B);
   await visitor.evaluate(()=>WordStudentIdentity.storage.setItem('identity-isolation','Irving local record'));
   await visitor.goto(url);await visitor.locator('#quiz').waitFor({state:'visible',timeout:15000});
   assert.equal(await visitor.evaluate(()=>WordStudentIdentity.current.id),A);
   assert.equal(await visitor.evaluate(()=>WordStudentIdentity.storage.getItem('identity-isolation')),null);
   assert.equal(await visitor.evaluate(()=>JSON.parse(localStorage.getItem(WordStudentIdentityCore.KEY)).id),B);
   assert.ok(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await visitor.goto(origin+'/word-check/');await visitor.waitForFunction(id=>WordStudentIdentity.current?.id===id,B);
   assert.equal(await visitor.evaluate(()=>WordStudentIdentity.storage.getItem('identity-isolation')),'Irving local record');
   await device.close();
  }
  const beforeRetry=db.count();await student.route('**/api/student/records*',route=>route.request().method()==='POST'?route.abort('failed'):route.continue());
  await student.locator('#restart').click();await student.locator('#answer').fill('wrong');await student.locator('#submit').click();await student.locator('#next').click();
  await student.locator('#results [data-cloud-status]').filter({hasText:'尚未提交'}).waitFor({timeout:15000});assert.equal(db.count(),beforeRetry);assert.ok(await student.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.check.')).length>=2));
  await student.unroute('**/api/student/records*');await student.locator('#results [data-cloud-status] + button').click();
  for(let i=0;i<100&&db.count()===beforeRetry;i++)await new Promise(resolve=>setTimeout(resolve,100));assert.ok(db.count()>beforeRetry,'retry should upload locally retained answer');
  const other=await browser.newContext({viewport:{width:1280,height:900}}),fresh=await other.newPage();await fresh.goto(origin+'/word-check/');await fresh.locator('#studentAlias').fill('isabella');await fresh.locator('#identitySelect').click();await fresh.waitForFunction(id=>window.WordStudentIdentity?.current?.id===id,A);await fresh.locator('#goLearn').click();await fresh.waitForFunction(()=>document.querySelector('#metricChecked')?.textContent==='1',null,{timeout:15000});assert.ok(await fresh.locator('#metricChecked').isVisible());
  const restored=await fresh.evaluate(id=>Object.keys(localStorage).filter(k=>k.includes('.check.')).map(k=>JSON.parse(localStorage.getItem(k))).find(b=>b.attempt.id===id)?.attempt.questions[0].prompt,cloudPrompt.attempt.id);assert.deepEqual(restored,visible.prompt);
  await fresh.locator('#learnHome').click();await fresh.locator('#goCheck').click();await fresh.locator('#librarySelect').selectOption('practice:daily-v3');await fresh.locator('#v3QuestionCount').fill('1');await fresh.locator('#start').click();await fresh.locator('#v3Quiz').waitFor({state:'visible'});await fresh.locator('#v3Skip').click();await fresh.locator('#v3Next').click();
  for(let i=0;i<100&&!(await db.prepare('SELECT record_id FROM student_records WHERE kind=?').bind('daily').first());i++)await new Promise(resolve=>setTimeout(resolve,100));assert.ok(await db.prepare('SELECT record_id FROM student_records WHERE kind=? AND student_id=?').bind('daily',A).first());
  const dailyContext=await browser.newContext(),dailyReader=await dailyContext.newPage();await dailyReader.goto(origin+'/word-check/');await dailyReader.locator('#studentAlias').fill('isabella');await dailyReader.locator('#identitySelect').click();await dailyReader.waitForFunction(()=>window.WordStudentIdentity?.current?.id);await dailyReader.waitForFunction(()=>WordCheckPracticeCore.readStore(WordStudentIdentity.storage).attempts.length>0,null,{timeout:15000});
  const guestContext=await browser.newContext(),guest=await guestContext.newPage();await guest.goto(origin+'/word-check/');await guest.locator('#identityGuest').click();await guest.locator('#goLearn').click();assert.equal(await guest.locator('#metricChecked').innerText(),'0');const before=db.count();assert.equal(await guest.evaluate(()=>WordStudentIdentity.mode),'guest');assert.equal(db.count(),before);
  await teacher.locator('#assignmentType').selectOption('learning');await teacher.waitForFunction(()=>!document.querySelector('#tlGroup').disabled);
  await teacher.locator('#tlLibrary').selectOption('lib:difficulty-100-120');await teacher.waitForFunction(()=>!document.querySelector('#tlGroup').disabled);
  await teacher.locator('#tlSelection').selectOption('range');await teacher.locator('#tlScope').selectOption('prefix');await teacher.locator('#tlPrefix').fill('60');await teacher.locator('#tlCount').fill('2');await teacher.waitForFunction(()=>!document.querySelector('#tlGenerate').disabled);await teacher.locator('#tlGenerate').click();
  await teacher.locator('#tlLinkPanel').waitFor({state:'visible'});const learnUrl=await teacher.locator('#tlLink').inputValue();assert.match(learnUrl,/#assigned=/);
  const learnContext=await browser.newContext({viewport:{width:390,height:844}}),learner=await learnContext.newPage();await learner.goto(learnUrl);await learner.locator('#learnCards').waitFor({state:'visible',timeout:15000});assert.equal(await learner.evaluate(()=>WordStudentIdentity.current.id),A);const learningId=await learner.evaluate(()=>WordStudentIdentity.assignmentId);
  await require('./stale-progress.cjs')(learner,db,A);
  await learner.locator('#flashcard').click();const firstSeen=await learner.evaluate(()=>WordCheckLearning.activeSession.session.seenIds[0]);
  for(let i=0;i<100;i++){const row=await db.prepare('SELECT payload_json FROM student_records WHERE kind=? AND assignment_id=?').bind('session',learningId).first();if(row&&JSON.parse(row.payload_json).session.seenIds.includes(firstSeen))break;await new Promise(resolve=>setTimeout(resolve,100))}
  const resumedContext=await browser.newContext({viewport:{width:1280,height:900}}),resumed=await resumedContext.newPage();await resumed.goto(learnUrl);await resumed.locator('#learnCards').waitFor({state:'visible',timeout:15000});assert.deepEqual(await resumed.evaluate(()=>WordCheckLearning.activeSession.session.seenIds),[firstSeen]);
  while((await resumed.evaluate(()=>WordCheckLearning.activeSession.session.currentStage))==='learn'){if(await resumed.locator('#learnNext').isDisabled())await resumed.locator('#flashcard').click();await resumed.locator('#learnNext').click()}
  await resumed.locator('#learnContinue').click();while((await resumed.evaluate(()=>WordCheckLearning.activeSession.session.currentStage))==='review'){await resumed.locator('#flashcard').click();await resumed.locator('#reviewKnow').click()}
  await resumed.locator('#learnCheck').click();await resumed.locator('#quiz').waitFor({state:'visible'});for(let i=0;i<2;i++){await resumed.locator('#answer').fill(i===0?await resumed.evaluate(()=>queue[index].word):'wrong');await resumed.locator('#submit').click();await resumed.locator('#next').click()}
  for(let i=0;i<100&&!(await db.prepare('SELECT record_id FROM student_records WHERE kind=? AND assignment_id=?').bind('check',learningId).first());i++)await new Promise(resolve=>setTimeout(resolve,100));
  assert.ok(await db.prepare('SELECT record_id FROM student_records WHERE kind=? AND assignment_id=?').bind('check',learningId).first());assert.ok(await db.prepare('SELECT record_id FROM student_records WHERE kind=? AND assignment_id=?').bind('session',learningId).first());assert.equal(await resumed.locator('#independent').innerText(),'1');assert.ok(await learner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const invalid=await browser.newPage();await invalid.goto(origin+'/word-check/#assigned=invalid');await invalid.locator('#presetError').waitFor({state:'visible'});assert.match(await invalid.locator('#presetErrorMessage').innerText(),/过期|无效/);
  await db.prepare('UPDATE assignments SET expires_at=? WHERE id=?').bind('2020-01-01T00:00:00.000Z',saved.assignment_id).run();const expired=await browser.newPage();await expired.goto(url);await expired.locator('#presetError').waitFor({state:'visible'});assert.match(await expired.locator('#presetErrorMessage').innerText(),/过期/);
  // Teacher Dashboard reads through Access, never a student bearer token.
  const blocked=await browser.newPage();await blocked.goto(origin+'/word-check/teacher/dashboard.html');await blocked.locator('#dashError').filter({hasText:'未授权'}).waitFor({timeout:5000}).catch(async e=>{console.error('dashboard blocked diagnostic',await blocked.evaluate(()=>({base:WordCheckStudentConfig.apiBase,error:document.querySelector('#dashError')?.textContent,status:document.querySelector('#dashStatus')?.textContent,ready:document.readyState})));throw e});assert.equal(await blocked.locator('#dashRecords article').count(),0);
  const standalone=await other.newPage(),faults=[];
  standalone.on('pageerror',e=>faults.push(e.message));
  await standalone.goto(origin+'/word-check/practice.html');
  await standalone.waitForFunction(()=>window.WordStudentIdentity.current?.id);
  const status=await standalone.evaluate(()=>WordCloudSync.ready);assert.equal(status.status,'synced',await standalone.locator('[data-issues]').first().textContent({timeout:500}).catch(()=>status.error));
  assert.deepEqual(faults,[]);
  await standalone.fill('#questionCount','1');await standalone.click('#start');
  await standalone.click('#skip');
  await standalone.evaluate(()=>{window.restoreStorage=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')}});
  await standalone.click('#next');
  await standalone.locator('#storageMessage').filter({hasText:'尚未保存'}).waitFor({timeout:5000});
  const exportAttempt=standalone.waitForEvent('download');
  await standalone.getByText('导出本轮',{exact:true}).click();assert.ok(await exportAttempt);
  await standalone.evaluate(()=>Storage.prototype.setItem=window.restoreStorage);
  await standalone.getByText('重试保存',{exact:true}).click();
  await standalone.locator('#storageMessage').filter({hasText:'本轮已同步'}).waitFor({timeout:10000});
  await guest.goto(origin+'/word-check/practice.html');
  assert.equal((await guest.evaluate(()=>WordCloudSync.ready)).status,'guest');
  assert.deepEqual(faults,[]);
  const dashboard=await teacherContext.newPage();await dashboard.goto(origin+'/word-check/teacher/dashboard.html');await dashboard.locator('#dashStudent').selectOption(B);await dashboard.locator('#dashRecords').filter({hasText:'尚无已提交记录'}).waitFor();
  for(let i=0;i<26;i++)await db.prepare('INSERT INTO student_records(student_id,kind,record_id,payload_json,payload_hash,updated_at,assignment_id) VALUES(?,?,?,?,?,?,?)').bind(A,'daily','dashboard-page-'+i,JSON.stringify({id:'dashboard-page-'+i,finished:true,answers:[],completed_at:at}),'test-hash-'+i,at,null).run();

  await dashboard.locator('summary').filter({hasText:'添加学生'}).click();
  await dashboard.locator('#rosterEntries').fill('Test C | trial-c, trial-c-alt\nTest D | trial-d');
  await dashboard.locator('#rosterSubmit').click();
  await dashboard.locator('#rosterStatus').filter({hasText:'已建立：Test C、Test D'}).waitFor();
  const aliases=await db.prepare('SELECT student_id FROM student_aliases WHERE normalized_alias IN (?,?)').bind('trial-c','trial-c-alt').all();
  assert.equal(aliases.results.length,2);assert.equal(aliases.results[0].student_id,aliases.results[1].student_id);
  await dashboard.locator('#rosterEntries').fill('Test E | trial-e\nExisting | trial-c');
  await dashboard.locator('#rosterSubmit').click();
  await dashboard.locator('#rosterStatus').filter({hasText:'Student ID 已被使用'}).waitFor();
  assert.equal(await dashboard.locator('#rosterEntries').inputValue(),'Existing | trial-c');
  await dashboard.locator('summary').filter({hasText:'添加学生'}).click();
  await dashboard.locator('#dashStudent').selectOption(A);await dashboard.locator('#dashRecords article').first().waitFor();assert.equal(await dashboard.locator('#dashRecords article').count(),25);await dashboard.locator('#dashMore').click();await dashboard.waitForFunction(()=>document.querySelectorAll('#dashRecords article').length>25);assert.equal(await dashboard.locator('#dashMore').isHidden(),true);
  await dashboard.locator('#dashAssignment').selectOption(saved.assignment_id);await dashboard.locator('#dashRecords article').first().waitFor();await dashboard.locator('#dashRecords details').first().evaluate(node=>node.open=true);assert.match((await dashboard.locator('#dashRecords table').allTextContents()).join(' '),new RegExp('首字母：'+visible.prompt.initial));
  await dashboard.locator('#dashAssignment').selectOption(learningId);await dashboard.locator('#dashRecords article').first().waitFor();assert.ok(await dashboard.locator('#dashRecords article').count()>=2);assert.match(await dashboard.locator('#dashRecords').innerText(),/自评不计入正式正确率/);assert.match(await dashboard.locator('#dashRecords').innerText(),/客户端提交/);
  await dashboard.locator('#dashAssignment').selectOption('');await dashboard.locator('#dashRecords article').first().waitFor();await dashboard.locator('#dashRecords details').first().evaluate(node=>node.open=true);assert.ok(await dashboard.locator('#dashRecords table').count()>=1);
  await dashboard.setViewportSize({width:390,height:844});assert.ok(await dashboard.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile dashboard overflow');
  await dashboard.route('**/api/teacher/records?*',route=>route.abort('failed'));await dashboard.locator('#dashRefresh').click();await dashboard.locator('#dashError').filter({hasText:/fetch|Failed|服务/i}).waitFor();await dashboard.unroute('**/api/teacher/records?*');await dashboard.locator('#dashRefresh').click();await dashboard.locator('#dashRecords article').first().waitFor();
  console.log('PASS assigned fixed and learning links, temporary assigned identity, named spelling/Daily sync, cross-device progress, offline retry, Guest isolation, invalid/expired links, desktop/mobile');
 }finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));db.close()}}
module.exports=main;
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1});

