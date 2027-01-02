const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const out=process.env.WC_SHOTS||'test-artifacts';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.WORD_CHECK_CHROMIUM});
 try{
 const {topicIndex}=await import('../backend/src/daily-topics.js');
 const master=require('../data/daily_v3_master.json'),q=require('../data/recognition_v3_pilot.json').questions.find(q=>q.prompt_en==='figure skating'),word=master.entries.find(w=>w.id===q.word_id);
 const draft={id:'demo',state:'open',revision:1,baseReleaseId:'release',changes:[],count:1,updatedAt:new Date().toISOString()};
 const {summarize}=await import('../backend/src/overview.js');
 const at='2026-12-28T20:00:00.000Z';
 const attempt={record_id:'test',student_id:'a',display_name:'测试学生 A',assignment_id:'example1',updated_at:at,kind:'daily',payload:{question_type:'recognition_single',planned_question_ids:Array.from({length:20},(_,i)=>String(i)),answers:Array.from({length:20},(_,i)=>({question_id:String(i),correct:i<14})),finished:true}};
 const data=summarize([attempt,{...attempt,record_id:'retry',payload:{attempt_type:'retry_wrong',root_attempt_id:'test',answers:attempt.payload.answers.slice(14).map((a,i)=>({...a,correct:i<5}))}},
 {...attempt,student_id:'b',display_name:'测试学生 B',assignment_id:'example2',payload:{...attempt.payload,answers:attempt.payload.answers.slice(0,8),finished:false}}],'2026-12-28','2026-12-28');
 for(const width of [390,1280]){
 const page=await browser.newPage({viewport:{width,height:940}}),errors=[];page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message));
 let saved,legacyRound=0;const details=[];
 await page.route('**/*',r=>{
  const p=new URL(r.request().url()).pathname;
  if(p==='/student-config.js')return r.fulfill({contentType:'text/javascript',body:'window.WordCheckStudentConfig={apiBase:location.origin}'});
  if(!p.startsWith('/api/'))return fs.existsSync('.'+p)?r.fulfill({path:path.resolve('.'+p)}):r.fulfill({status:404});
  if(p.endsWith('/calendar')||p.endsWith('/schedule-preview'))return r.fulfill({json:{teachingDate:'2026-12-28',serverNow:at,nextDayStartUtc:'2026-12-29T08:00:00Z',count:3,soon:['2026-12-28','2026-12-30','2027-01-01']}});
  if(p.endsWith('/overview/detail')){
   const params=new URL(r.request().url()).searchParams;details.push([params.get('student'),params.get('id')]);
   return r.fulfill({json:{id:params.get('id'),kind:'daily',assignmentId:'example1',updatedAt:at,payload:params.get('id')==='retry'?{...attempt.payload,attempt_type:'retry_wrong'}:attempt.payload}});
  }
  if(p.endsWith('/corrections'))return r.fulfill({json:{history:[],revision:0,current:'demo',tasks:[{task_id:'demo',task_day:'2026-12-28'},{task_id:'old',task_day:'2026-12-25'}]}});
  if(p.endsWith('/students'))return r.fulfill({json:{students:[{displayName:'测试学生 A',id:'a'}]}});
  if(p.endsWith('/assignments'))return r.fulfill({json:{assignments:[]}});
  if(p.endsWith('/overview')&&new URL(r.request().url()).searchParams.get('student')==='a'){
   const rows=data.rows.filter(x=>x.studentId==='a').map(x=>({...x,taskId:'demo',due:'按时完成'}));
   return r.fulfill({json:{...data,homework:true,metrics:{recognition_single:{formal:{correct:14,planned:20}}},rows,updatedAt:at}});
  }
  if(p.endsWith('/overview'))return r.fulfill({json:{...data,rows:data.rows.filter(row=>!new URL(r.request().url()).searchParams.get('status')||row.missed>row.corrected),updatedAt:at}});
  if(p.endsWith('/daily'))return r.fulfill({json:{enabled:true,releaseId:'release',words:master.entries,questions:[q],archived:[],topics:master.original_sections,topicIndex:topicIndex(master.entries)}});
  if(p.endsWith('/releases'))return r.fulfill({json:{releases:[]}});
  if(p.endsWith('/drafts'))return r.fulfill({json:r.request().method()==='GET'?{drafts:[draft]}:draft});
  if(p.endsWith('/copy')){
   const input=r.request().postDataJSON();
   if(input.save){saved=input.decisions[0];return r.fulfill({json:{...draft,id:'copy'}})}
   const mine={...q,correct_option_id:'new0',options:['花样滑冰','速滑','冰上舞蹈','速度滑冰'].map((text,i)=>({text,id:'new'+i}))};
   if(++legacyRound===1)mine.options[1].text='单板滑雪';
   else mine.options[2].text='新干扰项';
   return r.fulfill({json:{count:0,conflicts:[{index:0,kind:'question',reason:'最新题目已停用',base:q,mine,current:{...q,disabled:true},word}]}});
  }
  return r.fulfill({json:{}});
 });
 await page.goto('https://teacher.test/teacher/daily.html');
 await page.evaluate(()=>{for(const d of document.querySelectorAll('details'))if(d.querySelector('#questionList'))d.open=true});
 await page.locator('#questionList button').first().click();
 assert.equal(await page.inputValue('#correctChoice'),q.correct_option_id);
 await page.getByText('下移',{exact:true}).nth(2).click();
 assert.equal(await page.inputValue('#correctChoice'),q.correct_option_id);
 for(let n=0;n<4;n++){
  await page.click('#tryQuestion');await page.locator('#questionPreview button').filter({hasText:'花样滑冰'}).click();
  assert.equal(await page.locator('#questionPreview span').innerText(),'正确');
 }
 await page.locator('.distractor').last().fill('');
 assert.equal(await page.inputValue('#correctChoice'),'');
 await page.locator('#questionList button').first().click();
 await page.locator('#questionSense').evaluate(s=>s.add(new Option('第二义项','sense2')));
 await page.selectOption('#questionSense','sense2');
 assert.equal(await page.inputValue('#correctChoice'),'');
 await page.locator('#questionList button').first().click();
 await page.locator('.distractor').nth(1).fill('修改正确文本');
 assert.equal(await page.inputValue('#correctChoice'),'');
 await page.locator('#draftManager summary').click();await page.getByText('另存合并',{exact:true}).click();
 await page.locator('#resolveDraft fieldset').waitFor();
 assert.equal(await page.getByLabel('合并正确答案').inputValue(),'');
 await page.locator('#resolveDraft').getByText('取消',{exact:true}).click();assert.equal(saved,undefined);
 await page.getByText('另存合并',{exact:true}).click();
 assert.equal(await page.getByLabel('合并正确答案').inputValue(),'');
 await page.getByLabel('处理方式').selectOption('hold');
 await page.getByLabel('选项 2',{exact:true}).fill('短道速滑');
 await page.getByLabel('合并正确答案').selectOption(q.correct_option_id);
 await page.locator('#resolveDraft').evaluate(n=>n.scrollIntoView());
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await page.screenshot({path:path.join(out,'merge-'+width+'.png')});
 await page.getByText('确认另存到最新版本',{exact:true}).click();
 await page.locator('#draftSummary').filter({hasText:'copy'}).waitFor({state:'attached'});
 assert.equal(saved.value.options.find(o=>o.id===saved.value.correct_option_id).text,'花样滑冰');assert.equal(saved.mode,'hold');assert.equal(saved.value.options[1].text,'短道速滑');
 await page.goto('https://teacher.test/teacher/dashboard.html');
 await page.locator('#overviewRows').filter({hasText:'已纠正 5/6'}).waitFor();
 await page.fill('#fromDay','2026-12-28');await page.fill('#toDay','2026-12-28');
 await page.locator('#overviewRefresh').click();
 await page.locator('#overviewRows').filter({hasText:'已纠正 5/6'}).waitFor();
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await page.locator('#received').evaluate(n=>n.scrollIntoView());
 await page.screenshot({path:path.join(out,'received-'+width+'.png')});
 await page.selectOption('#overviewStatus','待纠错');await page.waitForFunction(()=>document.querySelectorAll('#overviewRows button').length===2);
 await page.selectOption('#overviewStatus','');await page.selectOption('#overviewStudent','a');
 await page.locator('#trends').filter({hasText:'完成 100%'}).waitFor();
 await page.locator('#received').evaluate(n=>n.scrollIntoView());
 await page.screenshot({path:path.join(out,'trend-'+width+'.png')});
 await page.locator('#overviewRows > button').first().click();
 await page.locator('#overviewRows').getByText('错题重练 · 不计正式成绩',{exact:true}).waitFor();
 assert.deepEqual(details,[['a','test'],['a','retry']]);
 await page.locator('#overviewRows summary').filter({hasText:'更正作业日期'}).first().click();
 await page.getByLabel('目标任务').first().waitFor();
 await page.getByLabel('目标任务').first().evaluate(n=>n.scrollIntoView({block:'center'}));
 await page.screenshot({path:path.join(out,'correction-'+width+'.png')});
 await page.evaluate(()=>{
  const host=document.createElement('section');host.className='panel';host.style.padding='1rem';
  document.querySelector('#received').before(host);window.scheduleEditor(host,()=>30);
  host.id='sample';host.querySelector('details').open=true;host.scrollIntoView();
 });
 await page.selectOption('#sample select','weekly');
 await page.locator('#sample output').filter({hasText:'预计应交 3 次'}).waitFor();
 await page.screenshot({path:path.join(out,'schedule-'+width+'.png')});
 assert.deepEqual(errors,[]);await page.close();console.log('PASS forms / received',width);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
