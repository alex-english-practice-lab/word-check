const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const {start}=require('./assessment-server.cjs');
(async()=>{
 const fixture=await start();let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.WORD_CHECK_CHROMIUM?{executablePath:process.env.WORD_CHECK_CHROMIUM}:{})});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Block external requests: this test must not reach any production service.
  await page.route('**/*',route=>route.request().url().startsWith(fixture.origin)?route.continue():route.abort());
  await page.goto(fixture.origin+'/word-check/sub-menu');
  await page.locator('#studentAlias').fill('assessment-test');await page.locator('#identitySelect').click();
  await page.locator('#subMenu').waitFor({state:'visible'});assert.ok(page.url().endsWith('/word-check/#sub-menu'));
  await page.getByRole('button',{name:'Vocabulary Assessment · 词汇量测试',exact:true}).click();
  await page.locator('#assessmentStart').click();await page.locator('#assessmentWord').waitFor();
  assert.equal(await page.locator('#assessmentPanel .p-option').count(),5);
  assert.ok(await page.locator('#assessmentSubmit').isDisabled());
  assert.ok(!/[?&](answer|word|correct)=/.test(page.url()));
  const first=await page.locator('#assessmentWord').innerText();
  // Server committed, response lost: identical retry must advance only once.
  let dropped=false;
  await page.route('**/api/student/assessments/*/answers',async route=>{
   if(!dropped){dropped=true;await route.fetch();await route.abort('failed')}else await route.continue();
  });
  await page.getByRole('button',{name:'不认识 / 不确定',exact:true}).click();await page.locator('#assessmentSubmit').click();
  await page.locator('#assessmentMessage').filter({hasText:'重试'}).waitFor();assert.equal(await page.locator('#assessmentWord').innerText(),first);
  await page.locator('#assessmentSubmit').click();await page.locator('#assessmentProgress').filter({hasText:'已提交 1 题'}).waitFor();
  assert.ok(!/回答正确|正确答案|答错/.test(await page.locator('#assessmentPanel').innerText()));
  await page.reload();await page.locator('#assessmentHistoryList').getByRole('button',{name:'继续测试'}).click();
  await page.locator('#assessmentProgress').filter({hasText:'已提交 1 题'}).waitFor();
  fs.mkdirSync('test-artifacts',{recursive:true});
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
   await page.setViewportSize(viewport);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:'test-artifacts/assessment-question-'+viewport.width+'.png',fullPage:true});
  }
  for(let n=1;n<6;n++){
   await page.getByRole('button',{name:'不认识 / 不确定',exact:true}).click();await page.locator('#assessmentSubmit').click();
   if(n<5)await page.locator('#assessmentProgress').filter({hasText:`已提交 ${n+1} 题`}).waitFor();
  }
  await page.getByRole('heading',{name:'Vocabulary Assessment Report',exact:true}).waitFor();
  assert.match(await page.locator('.assessment-report').innerText(),/IELTS 阅读词汇准备度/);
  assert.match(await page.locator('.assessment-report').innerText(),/不外推英语总词族量/);
  assert.equal(fixture.db.prepare('SELECT COUNT(*) n FROM student_records').get().n,0);
  assert.equal(fixture.db.prepare('SELECT COUNT(*) n FROM email_reports').get().n,0);
  assert.equal(fixture.db.prepare('SELECT COUNT(*) n FROM vocabulary_assessments WHERE completed_at IS NOT NULL').get().n,1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'test-artifacts/assessment-report-mobile.png',fullPage:true});
  await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'test-artifacts/assessment-report-desktop.png',fullPage:true});
  await page.locator('#assessmentHistory').click();await page.locator('#assessmentHistoryList').getByRole('button',{name:'查看报告'}).click();
  await page.getByRole('heading',{name:'Vocabulary Assessment Report',exact:true}).waitFor();
  // A lost response exactly at promotion must restore the same next-tier item.
  await page.locator('#assessmentHistory').click();await page.locator('#assessmentStart').click();
  await page.locator('#assessmentWord').waitFor();await page.unroute('**/api/student/assessments/*/answers');
  const dropAt=new Set([3,15,17,27]);
  await page.route('**/api/student/assessments/*/answers',async route=>{
   const saved=JSON.parse(fixture.db.prepare('SELECT state_json FROM vocabulary_assessments ORDER BY rowid DESC LIMIT 1').get().state_json);
   const count=saved.recognition.answers.length+saved.extension.answers.length;
   if(dropAt.has(count)){dropAt.delete(count);await route.fetch();await route.abort('failed')}else await route.continue();
  });
  for(let n=0;n<28;n++){
   const saved=JSON.parse(fixture.db.prepare('SELECT state_json FROM vocabulary_assessments ORDER BY rowid DESC LIMIT 1').get().state_json);
   const q=saved.phase==='recognition'?saved.recognition.queue[saved.recognition.answers.length]:saved.extension.queue[saved.extension.answers.length];
   assert.equal(saved.recognition.answers.length+saved.extension.answers.length,n);
   if(n<16)assert.equal(q.band,['high','mid','low','rare'][Math.floor(n/4)]);
   await page.locator('#assessmentPanel').getByRole('button',{name:q.options.find(o=>o.correct).text,exact:true}).click();
   await page.locator('#assessmentSubmit').click();
   if([3,15,17,27].includes(n)){
    await page.locator('#assessmentMessage').filter({hasText:'重试'}).waitFor();await page.reload();
    await page.locator('#assessmentHistoryList').getByRole('button',{name:n===27?'查看报告':'继续测试'}).first().click();
   }
   if(n<27)await page.locator('#assessmentProgress').filter({hasText:`已提交 ${n+1} 题`}).waitFor();
  }
  await page.getByRole('heading',{name:'Vocabulary Assessment Report',exact:true}).waitFor();
  const evidence=await page.locator('.assessment-report').innerText();assert.match(evidence,/已答 28 题/);assert.match(evidence,/本次样本未显示明显的词汇应用障碍/);assert.match(evidence,/词族配对表现/);assert.match(evidence,/优先练习/);assert.match(evidence,/不预测雅思分数/);assert.ok(!/约 \d+|猜测修正|抽样波动参考/.test(evidence));
  await page.screenshot({path:'test-artifacts/assessment-promoted-desktop.png',fullPage:true});
  assert.deepEqual(await page.locator('.assessment-report [data-section]').evaluateAll(nodes=>nodes.map(n=>n.dataset.section)),['readiness','recognition','application','priorities','scope']);
  assert.ok(await page.locator('[data-section="recognition"] table').isVisible());
  assert.equal(await page.locator('[data-section="recognition"] tbody tr').count(),4);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-artifacts/assessment-readiness-mobile.png',fullPage:true});
  await page.setViewportSize({width:1280,height:900});
  assert.equal(fixture.db.prepare('SELECT COUNT(*) n FROM student_records').get().n,0);
  await page.setExtraHTTPHeaders({'Cf-Access-Jwt-Assertion':fixture.teacherToken});
  await page.goto(fixture.origin+'/word-check/teacher/dashboard.html');
  await page.locator('#dashStudent').selectOption('11111111-1111-4111-8111-111111111111');
  await page.locator('#teacherAssessments summary').filter({hasText:'已完成'}).first().click();
  await page.locator('#teacherAssessments .assessment-report').first().waitFor({state:'visible'});
  assert.match(await page.locator('#teacherAssessments').innerText(),/IELTS 阅读词汇准备度/);
  assert.equal(await page.locator('#teacherAssessments .assessment-report').first().innerText(),evidence);
  await page.locator('.assessment-teacher-review > summary').first().click();
  await page.locator('.assessment-teacher-review').first().getByText(/学生选择：/).first().waitFor();
  assert.equal(await page.locator('.assessment-teacher-review').first().locator('ol > li').count(),28);
  const completed=fixture.db.prepare('SELECT id FROM vocabulary_assessments ORDER BY rowid DESC LIMIT 1').get().id;
  const teacherResponse=await page.request.get(fixture.origin+'/api/teacher/assessments/'+completed+'?studentId=11111111-1111-4111-8111-111111111111',{headers:{'Cf-Access-Jwt-Assertion':fixture.teacherToken}});
  assert.equal(teacherResponse.status(),200);const trace=await teacherResponse.json();assert.equal(trace.review.items.length,28);assert.equal(trace.report.questionCount,28);
  assert.deepEqual(trace.report,JSON.parse(fixture.db.prepare('SELECT state_json FROM vocabulary_assessments WHERE id=?').get(completed).state_json).report);
  await page.setExtraHTTPHeaders({});
  await page.goto(fixture.origin+'/word-check/');await page.locator('#goCheck').click();await page.locator('#start').waitFor();
  await page.locator('#sampling').selectOption('total');await page.locator('#count').fill('1');await page.locator('#start').click();
  await page.locator('#quiz').waitFor({state:'visible'});await page.evaluate(()=>{location.hash='assessment'});
  assert.ok(await page.locator('#quiz').isVisible());assert.ok(await page.locator('#assessmentPanel').isHidden());
  assert.deepEqual(errors,[]);console.log('Assessment browser: menu, identity, adaptive session, lost-response retry, refresh/resume, reports, isolation, desktop/mobile passed.');
 }finally{await browser?.close();await fixture.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
