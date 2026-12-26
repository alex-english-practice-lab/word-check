const assert=require('node:assert/strict'),{chromium}=require('playwright'),{start}=require('./assessment-server.cjs');
(async()=>{
 const fixture=await start();let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(fixture.origin)?r.continue():r.abort());
  await page.goto(fixture.origin+'/word-check/preview/');await page.locator('#assessmentStart').click();await page.locator('#assessmentWord').waitFor();
  // Keyboard choice survives a reload without submitting it or adding a response.
  const choice=page.locator('#assessmentPanel .p-option').first();await choice.focus();await page.keyboard.press('Space');
  assert.equal(await choice.getAttribute('aria-pressed'),'true');await page.reload();
  await page.getByRole('button',{name:'继续测试',exact:true}).click();await page.locator('#assessmentWord').waitFor();
  assert.equal(await page.locator('#assessmentPanel .p-option').first().getAttribute('aria-pressed'),'true');
  assert.equal(JSON.parse(fixture.db.prepare('SELECT state_json FROM vocabulary_assessments').get().state_json).recognition.answers.length,0);
  const C=await import('../backend/src/assessment-core.js');const row=fixture.db.prepare('SELECT * FROM vocabulary_assessments').get();let s=JSON.parse(row.state_json);
  // Assessment-only sense contexts must reach the actual student screen.
  const frozen=structuredClone(s);
  for(const term of ['diving','plain','fly','seal','coach','train','squash']){
   const q=[...frozen.recognition.queue,...frozen.recognition.reserve].find(q=>q.word===term);
   const contextState=structuredClone(frozen);contextState.recognition.queue=[q];
   fixture.db.prepare('UPDATE vocabulary_assessments SET state_json=? WHERE id=?').run(JSON.stringify(contextState),row.id);
   await page.locator('#assessmentResume').click();await page.locator('#assessmentWord').filter({hasText:term}).waitFor();
   assert.equal(await page.locator('.assessment-context').innerText(),q.context);
  }
  fixture.db.prepare('UPDATE vocabulary_assessments SET state_json=? WHERE id=?').run(JSON.stringify(frozen),row.id);
  const reviewUrl=fixture.origin+'/api/teacher/assessments/'+row.id+'?studentId=11111111-1111-4111-8111-111111111111';
  assert.equal((await page.request.get(reviewUrl)).status(),403);
  assert.equal((await page.request.get(reviewUrl,{headers:{'Cf-Access-Jwt-Assertion':fixture.teacherToken}})).status(),409);
  const correct=()=>{const q=s.phase==='recognition'?s.recognition.queue[s.recognition.answers.length]:s.extension.queue[s.extension.answers.length];s=C.answer(s,{questionId:q.id,optionId:q.options.find(o=>o.correct).id})};
  while(s.phase==='recognition')correct();
  for(let n=0;n<12;n++){
   const q=s.extension.queue[n];
   fixture.db.prepare('UPDATE vocabulary_assessments SET state_json=? WHERE id=?').run(JSON.stringify(s),row.id);
   await page.locator('#assessmentResume').click();await page.locator('#assessmentProgress').filter({hasText:`确认 ${n+1} / 12`}).waitFor();
   const focus=q.displayKind==='context'?q.word:q.context;
   assert.equal(await page.locator('#assessmentWord').innerText(),focus);assert.notEqual(focus,'词汇应用');
   assert.ok(await page.locator('#assessmentSubmit').isDisabled());
   if(q.displayKind!=='context')assert.equal(await page.locator('.assessment-context').count(),0);
   assert.ok(await page.locator('#assessmentWord').evaluate(node=>!!(node.compareDocumentPosition(document.getElementById('assessmentPrompt'))&Node.DOCUMENT_POSITION_FOLLOWING)));
   for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const unknown=await page.locator('.assessment-unknown').boundingBox(),group=await page.locator('#assessmentPanel .p-options').boundingBox();assert.ok(Math.abs(unknown.width-group.width)<2);
   }
   assert.ok(!/正确答案|基础词|派生词|配对关系/.test(await page.locator('#assessmentPanel').innerText()));correct();
  }
  const bank=C.addIndependentBank(C.makeBank(require('../data/recognition_v3_pilot.json'),require('../data/assessment-frequency.v1.json')),require('../backend/data/assessment-independent.v1.json'),require('../backend/data/assessment-independent-frequency.v1.json'));
  for(const name of ['assessment-legacy','assessment-adaptive-v2']){
   const engine=await import('../backend/src/'+name+'.js');let old=engine.begin(bank,'historical');
   while(!old.report)old=engine.answer(old,{questionId:old.queue[old.answers.length].id,optionId:null});
   const text=await page.evaluate(report=>window.WordAssessmentReport.render(report).textContent,old.report);
   assert.match(text,name==='assessment-legacy'?/旧版固定抽样报告/:/分层识别证据/);
  }
  assert.deepEqual(errors,[]);console.log('PASS V4 question hierarchy, all types, standalone unknown, keyboard, unsubmitted draft restore, no leaks, historical renderers and 1280/390/320 layouts');
 }finally{await browser?.close();await fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
