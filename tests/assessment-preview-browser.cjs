// Exercise the human preview URL without typing or manually seeding an identity.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {start}=require('./assessment-server.cjs');
(async()=>{
 const fixture=await start();let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url().startsWith(fixture.origin)?route.continue():route.abort());
  await page.goto(fixture.origin+'/word-check/preview/');
  await page.locator('#assessmentStart').click();await page.locator('#assessmentWord').waitFor();
  assert.equal(await page.locator('#assessmentPanel .p-option').count(),5);
  assert.ok(await page.locator('#identityDialog').isHidden());
  await page.getByRole('button',{name:'不认识 / 不确定',exact:true}).click();await page.locator('#assessmentSubmit').click();
  await page.locator('#assessmentProgress').filter({hasText:'已提交 1 题'}).waitFor();
  await page.reload();await page.locator('#assessmentHistoryList').getByRole('button',{name:'继续测试'}).click();
  await page.locator('#assessmentProgress').filter({hasText:'已提交 1 题'}).waitFor();
  // Re-entering the helper also recovers from Guest or a stale local profile.
  await page.evaluate(()=>{sessionStorage.setItem('word-check.identity.v1.guest','1');localStorage.setItem('word-check.identity.v1.selected',JSON.stringify({id:'22222222-2222-4222-8222-222222222222',alias:'missing-student',displayName:'Stale profile'}))});
  await page.goto(fixture.origin+'/word-check/preview/');
  await page.locator('#assessmentHistoryList').getByRole('button',{name:'继续测试'}).click();
  await page.locator('#assessmentProgress').filter({hasText:'已提交 1 题'}).waitFor();
  assert.equal(fixture.db.prepare('SELECT COUNT(*) n FROM student_records').get().n,0);
  assert.deepEqual(errors,[]);
  console.log('PASS local preview: no-ID entry, first question, answer/save, refresh/resume, Guest/stale identity recovery and practice isolation');
 }finally{await browser?.close();await fixture.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
