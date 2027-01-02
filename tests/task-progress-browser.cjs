const run=require('./assigned-cloud-browser.cjs'),assert=require('node:assert/strict');
const RealDate=Date,instant=Date.parse('2027-01-01T07:34:23.904Z');
global.Date=class extends RealDate{
 constructor(...args){super(...(args.length?args:[instant]))}
 static now(){return instant}
};
run(async({setup,browser,origin,db,A})=>{
 const {calendar}=await import('../backend/src/tasks.js');
 const {initializeDaily}=await import('../backend/src/daily.js');await initializeDaily(db,'test');
 const ctx=calendar();
 await setup.clock.setFixedTime(new RealDate(instant));
 console.log('server',ctx,'browser',await setup.evaluate(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver'}).format(new Date())));
 for(const lib of ['daily-common-v3','lib:difficulty-100-120']){
  setup.setDefaultTimeout(9000);
  await setup.reload();await setup.selectOption('#assignmentStudent',A);
  await setup.selectOption('#assignmentType','learning');await setup.selectOption('#tlLibrary',lib);
  await setup.getByText('作业排期 · 温哥华',{exact:true}).click();
  await setup.getByLabel('频率').selectOption('once');
  await setup.locator('output').filter({hasText:'预计应交 1 次'}).waitFor();
  assert.equal(await setup.getByLabel('生效日').inputValue(),ctx.teachingDate);
  if(lib!=='daily-common-v3'){
   await setup.selectOption('#tlSelection','range');await setup.selectOption('#tlScope','prefix');await setup.fill('#tlPrefix','60');await setup.fill('#tlCount','2');
  }
  await setup.click('#tlGenerate');await setup.locator('#tlLinkPanel').waitFor();
  const hash=new URL(await setup.inputValue('#tlLink')).hash;
  const job=await db.prepare('SELECT * FROM homework ORDER BY rowid DESC LIMIT 1').first();
  for(const n of [2,4])await db.prepare("INSERT INTO homework SELECT ?,version,student_id,assignment_id,date(task_day,?),deadline,type,0 FROM homework WHERE task_id=?").bind(crypto.randomUUID(),'-'+n+' days',job.task_id).run();
  const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(9000);
  const sessions=new Map();
  for(const index of [2,1,0,2,1,3]){
   await page.goto('about:blank');await page.goto(origin+'/word-check/'+hash);
   await page.locator('dialog[open] button').nth(index).click();
   await page.locator('#learnCards').waitFor({state:'visible'});
   const id=await page.evaluate(()=>WordCheckLearning.activeSession.session.id);
   if(sessions.has(index))assert.equal(id,sessions.get(index));
   else{
    assert.ok(![...sessions.values()].includes(id));sessions.set(index,id);
    await page.click('#flashcard');await page.evaluate(()=>WordCloudSync.queue());
   }
  }
  assert.equal(sessions.size,4);console.log('PASS',lib,'three tasks + practice');
  await page.close();
 }
 const next=calendar(Date.parse(ctx.nextDayStartUtc)+1000);
 await setup.route('**/api/teacher/calendar',r=>r.fulfill({json:next}));
 const before=await setup.getByLabel('生效日').inputValue();
 await setup.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await setup.getByText(/教学日已切换/).waitFor();
 assert.equal(await setup.getByLabel('生效日').inputValue(),before);
 console.log('PASS midnight refresh preserved input',before,next.teachingDate);
},{HOMEWORK:'on',REPORT_FACTS:'on'}).catch(e=>{console.error(e);process.exitCode=1});
