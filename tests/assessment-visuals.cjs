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
  save();await page.locator('#assessmentResume').click();await page.locator('.assessment-student-summary').waitFor();
  for(const [label,width,height] of [['desktop',1280,900],['mobile',390,844]]){await page.setViewportSize({width,height});await page.screenshot({path:`test-artifacts/v4/${prefix}-report-${label}.png`,fullPage:true})}
  if(prefix==='after'){
   const gallery=['context','paraphrase','collocation','family','report'].map(kind=>['desktop','mobile'].map(size=>'<section><h2>'+kind+' · '+size+'</h2><div class="pair">'+['before','after'].map(stage=>'<figure><figcaption>'+stage+'</figcaption><a href="'+stage+'-'+kind+'-'+size+'.png"><img loading="lazy" src="'+stage+'-'+kind+'-'+size+'.png" alt="'+stage+' '+kind+' '+size+'"></a></figure>').join('')+'</div></section>').join('')).join('');
   fs.writeFileSync('test-artifacts/v4/review.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>V4 改动前后对照</title><style>body{font:16px system-ui;max-width:1200px;margin:2rem auto;padding:1rem;background:#f4f6fa;color:#20304c}.pair{display:grid;grid-template-columns:1fr 1fr;gap:1rem}figure{margin:0}img{max-width:100%;height:auto}section{margin:3rem 0}@media(max-width:700px){.pair{grid-template-columns:1fr}}</style><h1>V4 改动前后对照</h1><p>仅本地模拟截图；随机题目不同。点击图片查看原图。</p><p><a href="simulated-reports.html">查看九种模拟路径报告</a></p>'+gallery+'</html>');
   const rows=await require('./assessment-scenarios.cjs').scenarios();
   const rendered=await page.evaluate(rows=>rows.map(({name,report})=>'<article><h1>'+name+'</h1>'+window.WordAssessmentReport.render(report).outerHTML+'</article>').join(''),rows);
   const css=fs.readFileSync('style.css','utf8')+'\n'+fs.readFileSync('assessment.css','utf8');
   fs.writeFileSync('test-artifacts/v4/simulated-reports.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>V4 模拟答题报告</title><style>'+css+'\narticle{max-width:960px;margin:2rem auto;padding:1rem;background:white}</style><body><p>模拟路径，仅用于功能验收，不是真实学生数据。</p>'+rendered+'</body></html>');
  }
  console.log('PASS '+prefix+' screenshots: four question types and report, desktop/mobile');
 }finally{await browser?.close();await fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
