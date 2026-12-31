const run=require('./assigned-cloud-browser.cjs'),assert=require('node:assert/strict');
run(async({setup,browser,origin,db})=>{
 const {overview}=await import('../backend/src/overview.js');
 await (await import('../backend/src/daily.js')).initializeDaily(db,'demo');
 await setup.reload();
 await setup.selectOption('#assignmentStudent','11111111-1111-4111-8111-111111111111');
 await setup.selectOption('#librarySelect','practice:daily-v3');
 await setup.fill('#v3QuestionCount','2');
 await setup.getByText('作业排期 · 温哥华',{exact:true}).click();
 await setup.getByLabel('频率').selectOption('once');
 await setup.click('#createPreset');
 await setup.locator('#presetLinkPanel').waitFor({state:'visible',timeout:6000});
 const hash=new URL(await setup.inputValue('#presetLink')).hash;
 const page=await browser.newPage({viewport:{width:390,height:850}});
 page.setDefaultTimeout(8000);
 for(let i=1;i<=2;i++){
  await page.goto('about:blank');await page.goto(origin+'/word-check/'+hash);
  await page.locator('dialog[open] button').first().click();
  await page.locator('#v3Quiz').waitFor({state:'visible'});
  for(let j=0;j<2;j++){await page.click('#v3Skip');await page.click('#v3Next')}
  await page.evaluate(()=>WordCloudSync.queue());
  await page.getByText(/作业日期 .*温哥华/).waitFor();
  const report=await overview(db,new URLSearchParams(),{HOMEWORK:'on',REPORT_FACTS:'on'});
  assert.equal(report.rows.length,1);assert.ok(report.rows[0].taskId);
  assert.equal(report.rows[0].attempts,i);assert.equal(report.rows[0].status,'已完成');
 }
 console.log('PASS mobile scheduled link, two submissions, one task');
},{HOMEWORK:'on',REPORT_FACTS:'on'}).catch(e=>{console.error(e);process.exitCode=1});
