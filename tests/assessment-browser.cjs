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
  for(let n=1;n<32;n++){
   await page.getByRole('button',{name:'不认识 / 不确定',exact:true}).click();await page.locator('#assessmentSubmit').click();
   if(n<31)await page.locator('#assessmentProgress').filter({hasText:`已提交 ${n+1} 题`}).waitFor();
  }
  await page.getByRole('heading',{name:'Vocabulary Assessment Report',exact:true}).waitFor();
  assert.match(await page.locator('.assessment-report').innerText(),/约 0 \/ 256/);
  assert.match(await page.locator('.assessment-report').innerText(),/不是英语总词汇量/);
  assert.equal(fixture.db.prepare('SELECT COUNT(*) n FROM student_records').get().n,0);
  assert.equal(fixture.db.prepare('SELECT COUNT(*) n FROM email_reports').get().n,0);
  assert.equal(fixture.db.prepare('SELECT COUNT(*) n FROM vocabulary_assessments WHERE completed_at IS NOT NULL').get().n,1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'test-artifacts/assessment-report-mobile.png',fullPage:true});
  await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'test-artifacts/assessment-report-desktop.png',fullPage:true});
  await page.locator('#assessmentHistory').click();await page.locator('#assessmentHistoryList').getByRole('button',{name:'查看报告'}).click();
  await page.getByRole('heading',{name:'Vocabulary Assessment Report',exact:true}).waitFor();
  await page.setExtraHTTPHeaders({'Cf-Access-Jwt-Assertion':fixture.teacherToken});
  await page.goto(fixture.origin+'/word-check/teacher/dashboard.html');
  await page.locator('#dashStudent').selectOption('11111111-1111-4111-8111-111111111111');
  await page.locator('#teacherAssessments summary').filter({hasText:'已完成'}).click();
  await page.locator('#teacherAssessments .assessment-report').waitFor({state:'visible'});
  assert.match(await page.locator('#teacherAssessments').innerText(),/约 0 \/ 256/);
  await page.setExtraHTTPHeaders({});
  await page.goto(fixture.origin+'/word-check/');await page.locator('#goCheck').click();await page.locator('#start').waitFor();
  await page.locator('#sampling').selectOption('total');await page.locator('#count').fill('1');await page.locator('#start').click();
  await page.locator('#quiz').waitFor({state:'visible'});await page.evaluate(()=>{location.hash='assessment'});
  assert.ok(await page.locator('#quiz').isVisible());assert.ok(await page.locator('#assessmentPanel').isHidden());
  assert.deepEqual(errors,[]);console.log('Assessment browser: menu, identity, 32-question session, lost-response retry, refresh/resume, reports, isolation, desktop/mobile passed.');
 }finally{await browser?.close();await fixture.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
