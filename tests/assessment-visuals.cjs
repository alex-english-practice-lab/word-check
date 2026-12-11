// Local, deterministic before/after evidence. Never contacts production.
const fs=require('node:fs'),{chromium}=require('playwright'),{start}=require('./assessment-server.cjs');
const prefix=process.env.ASSESSMENT_CAPTURE||'after';
(async()=>{
 const fixture=await start();let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage();
  await page.route('**/*',r=>r.request().url().startsWith(fixture.origin)?r.continue():r.abort());
  await page.goto(fixture.origin+'/word-check/preview/');await page.locator('#assessmentStart').click();await page.locator('#assessmentWord').waitFor();
  const C=await import('../backend/src/assessment-core.js');
  let row=fixture.db.prepare('SELECT * FROM vocabulary_assessments').get(),s=JSON.parse(row.state_json);
  const save=()=>fixture.db.prepare('UPDATE vocabulary_assessments SET state_json=?,completed_at=? WHERE id=?').run(JSON.stringify(s),s.completedAt,row.id);
  const correct=()=>{const q=s.phase==='recognition'?s.recognition.queue[s.recognition.answers.length]:s.extension.queue[s.extension.answers.length];s=C.answer(s,{questionId:q.id,optionId:q.options.find(o=>o.correct).id})};
  while(s.phase==='recognition')correct();
  fs.mkdirSync('test-artifacts/v4',{recursive:true});
  for(let n=0;n<12;n++){
   if([0,1,2,6].includes(n)){
    save();await page.locator('#assessmentResume').click();await page.locator('#assessmentProgress').filter({hasText:`确认 ${n+1} / 12`}).waitFor();
    for(const [label,width,height] of [['desktop',1280,900],['mobile',390,844]]){
     await page.setViewportSize({width,height});await page.screenshot({path:`test-artifacts/v4/${prefix}-${['context','paraphrase','collocation'][n]||'family'}-${label}.png`,fullPage:true});
    }
   }correct();
  }
  save();await page.locator('#assessmentResume').click();await page.locator('.assessment-report').waitFor();
  for(const [label,width,height] of [['desktop',1280,900],['mobile',390,844]]){await page.setViewportSize({width,height});await page.screenshot({path:`test-artifacts/v4/${prefix}-report-${label}.png`,fullPage:true})}
  console.log('PASS '+prefix+' screenshots: four question types and report, desktop/mobile');
 }finally{await browser?.close();await fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
