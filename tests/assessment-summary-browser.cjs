const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright'),{start}=require('./assessment-server.cjs');
(async()=>{const f=await start();let b;try{
 const rows=await require('./assessment-scenarios.cjs').scenarios(),S=await import('../backend/src/assessment-summary.js'),N=await import('../backend/src/assessment-notification.js');
 for(const row of rows){row.id=crypto.randomUUID();f.db.prepare('INSERT INTO vocabulary_assessments(id,student_id,state_json,started_at,expires_at,completed_at) VALUES(?,?,?,?,?,?)').run(row.id,'11111111-1111-4111-8111-111111111111',JSON.stringify(row.state),row.state.startedAt,row.state.completedAt,row.state.completedAt)}
 b=await chromium.launch({headless:true});const p=await b.newPage({viewport:{width:1280,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(f.origin)?r.continue():r.abort());
 await p.goto(f.origin+'/word-check/preview/');await p.getByRole('button',{name:'查看报告',exact:true}).first().waitFor();
 fs.mkdirSync('test-artifacts/final-review',{recursive:true});const studentHtml=[];
 for(let n=0;n<rows.length;n++){
  const row=rows[rows.length-1-n],expected=S.studentSummary(row.report,row.state.completedAt);
  await p.getByRole('button',{name:'查看报告',exact:true}).nth(n).click();await p.getByRole('heading',{name:'你的词汇测评结果',exact:true}).waitFor();
  const summary=p.locator('.assessment-student-summary');assert.equal(await p.locator('.assessment-report').count(),0);assert.equal(await summary.locator('table').count(),0);
  assert.deepEqual(await summary.locator('dd').allTextContents(),[String(expected.total),expected.recognition.correct+'/'+expected.recognition.answered,expected.application.correct+'/'+expected.application.answered]);
  const text=await summary.innerText();assert.ok(!/老师可以查看|总题数含|只代表|不能单独预测|这次的表现|接下来|建议|练习|Zipf|阈值|词汇差|不够用|完全掌握/.test(text));
  const pairs=expected.families;assert.match(text,/词族配对/);if(pairs.completed)assert.ok(text.includes(pairs.bothRecognized+'/'+pairs.completed+' 组两词均答对'));else assert.match(text,/尚无完整配对/);if(pairs.completed<pairs.planned)assert.ok(text.includes('已完成 '+pairs.completed+'/'+pairs.planned+' 组'));
  studentHtml.push('<article><h2>'+row.name+'</h2>'+await summary.evaluate(el=>el.outerHTML)+'</article>');
  for(const width of [1280,390,320]){await p.setViewportSize({width,height:width===1280?900:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(width===390)assert.ok((await summary.boundingBox()).height<450);if(['all_correct','all_unknown','one_collocation_error'].includes(row.name)&&width!==320)await p.screenshot({path:'test-artifacts/final-review/'+row.name+'-'+width+'.png',fullPage:true})}
  await p.locator('#assessmentHistory').click();await p.getByRole('button',{name:'查看报告',exact:true}).first().waitFor();
 }
 const sample=rows.find(r=>r.name==='one_collocation_error'),row={assessment_id:sample.id,student_name:'Demo Student · 模拟学生',completed_at:sample.state.completedAt,report_json:JSON.stringify(sample.report)},email=N.buildAssessmentEmail(row);
 fs.writeFileSync('test-artifacts/final-review/completion-email.html',email.html);fs.writeFileSync('test-artifacts/final-review/completion-email.txt',email.subject+'\n\n'+email.text);
 const css=fs.readFileSync('assessment.css','utf8');fs.writeFileSync('test-artifacts/final-review/student-scenarios.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>最终学生成绩模拟</title><style>body{font:16px system-ui;background:#f4f6fa;color:#20304c}article{max-width:760px;padding:1.5rem;margin:2rem auto;background:white;border-radius:12px}'+css+'</style><p>十种模拟路径，非真实学生数据；邮件示例未发送。</p><a href="completion-email.html">查看模拟完成邮件</a>'+studentHtml.join('')+'</html>');
 assert.deepEqual(errors,[]);console.log('PASS ten real-history student summaries, actual counts, objective family counts, no analysis/advice, 1280/390/320 layout and simulated completion email (not sent)');
}finally{await b?.close();await f.close()}})().catch(e=>{console.error(e);process.exitCode=1});
