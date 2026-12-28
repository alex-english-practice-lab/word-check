const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch(process.env.WORD_CHECK_CHROMIUM?{executablePath:process.env.WORD_CHECK_CHROMIUM}:{});
 try{
  const {topicIndex}=await import('../backend/src/daily-topics.js');
  for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:844}}),errors=[];
  page.setDefaultTimeout(4000);
  page.on('pageerror',e=>errors.push(e.message));
  const master=process.env.DAILY_SNAPSHOT?require(process.env.DAILY_SNAPSHOT).master:require('../data/daily_v3_master.json');
  const index=topicIndex(master.entries);
  const changes=Array.from({length:141},(_,i)=>({kind:'word',action:'upsert',value:{term_en:'word '+i,meaning_zh:'测试',sections:['test']}}));
  let pass=false,reviewing=false;
  const batch={id:'recognition-59328531-v2',ready:987,held:['actor','among']};
  await page.route('**/*',route=>{
   const p=new URL(route.request().url()).pathname;
   if(p.startsWith('/teacher/')||p==='/style.css')return route.fulfill({path:path.join(__dirname,'..',p)});
   if(reviewing&&p.endsWith('/drafts/demo')&&route.request().method()==='PATCH'){
    const body=route.request().postDataJSON();
    assert.deepEqual(body.changes,[{kind:'question',action:'reviewBatch',id:batch.id}]);
    return route.fulfill({json:{id:'demo',state:'open',changes:body.changes,baseReleaseId:'release',revision:2}});
   }
   if(reviewing&&p.endsWith('/preview'))return route.fulfill({json:{revision:2,newWords:0,newSenses:0,newTopics:0,disabled:0,counts:{words:1310,questions:1296}}});
   if(p.endsWith('/preview'))return pass?route.fulfill({json:{revision:1,newWords:141,newSenses:141,newTopics:141,disabled:0,counts:{words:1313,questions:309}}}):route.fulfill({status:422,json:{error:'第 141 项缺少中文'}});
   if(p.endsWith('/drafts'))return route.fulfill({json:{changes:reviewing?[]:changes,state:'open',id:'demo',baseReleaseId:'release',revision:1}});
   if(p.endsWith('/releases'))return route.fulfill({json:{releases:[]}});
   if(p.endsWith('/daily'))return route.fulfill({json:{enabled:true,reviewBatch:batch,releaseId:'release',words:master.entries,topicIndex:index,topics:master.original_sections,questions:[],archived:[],withoutQuestion:1172}});
   return route.abort();
  });
  await page.goto('https://teacher.test/teacher/daily.html');
  await page.waitForSelector('#draftChanges button',{state:'attached'});
  assert.equal(await page.locator('#groups button').count(),0);
  assert.equal(await page.locator('#groups>details').count(),10);
  assert.equal(await page.locator('#groups details[open]').count(),0);
  assert.equal(await page.locator('#groups details details').count(),0);
  for(const [i,g] of index.groups.entries()){
   const main=page.locator('#groups>details').nth(i);
   await main.locator(':scope>summary').click();
   await main.locator('details').first().waitFor();
   assert.equal(await main.locator('details').count(),g.children.length);
   assert.equal(await main.locator('button').count(),0);
   const leaf=main.locator('details').first();
   await leaf.locator('summary').click();
   await leaf.locator('button').first().waitFor();
   assert.equal(await leaf.locator('button').count(),g.children[0].ids.length);
   if(i===0){
    await leaf.locator('button').first().click();
    assert.equal(await page.isVisible('#editor'),true);
    await page.click('#cancelEdit');
   }
   await main.locator(':scope>summary').click();
   await main.locator('details').first().waitFor({state:'detached'});
  }
  await page.fill('#search','时间、数字与数据');
  assert.equal(await page.locator('#results button').count(),index.groups[8].count);
  await page.fill('#search','');
  await page.click('#batch');
  assert.equal(await page.locator('#choices option').count(),index.choices.length);
  await page.click('#review');await page.click('#checkDraft');
  await page.waitForSelector('#impact.error');
  assert.match(await page.textContent('#impact'),/141/);
  pass=true;await page.click('#checkDraft');
  await page.waitForFunction(()=>document.querySelector('#impact').textContent.includes('核对通过'));
  assert.equal(await page.isDisabled('#publish'),true);
  await page.fill('#note','发布测试');assert.equal(await page.isEnabled('#publish'),true);
  assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
  assert.ok(await page.isDisabled('#stageReview'));
  reviewing=true;await page.evaluate(()=>localStorage.clear());await page.reload();
  await page.click('#stageReview');
  await page.locator('#draftChanges').filter({hasText:'987'}).waitFor();
  assert.ok(await page.isDisabled('#publish'));
  await page.click('#checkDraft');
  await page.locator('#impact').filter({hasText:'1296'}).waitFor();
  assert.ok(await page.isDisabled('#publish'));
  await page.fill('#note','复审题库');
  assert.ok(await page.isEnabled('#publish'));
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.locator('#draftManager summary').click();
  if(process.env.WC_SHOTS)await page.screenshot({path:path.join(process.env.WC_SHOTS,'draft-'+width+'.png'),fullPage:true});
  await page.close();
  console.log('Daily teacher topic review passed at '+width+'px');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
