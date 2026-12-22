const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch(process.env.WORD_CHECK_CHROMIUM?{executablePath:process.env.WORD_CHECK_CHROMIUM}:{});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.setDefaultTimeout(4000);
  page.on('pageerror',e=>errors.push(e.message));
  const master=require('../data/daily_v3_master.json');
  const changes=Array.from({length:141},(_,i)=>({kind:'word',action:'upsert',value:{term_en:'word '+i,meaning_zh:'测试',sections:['test']}}));
  let pass=false;
  await page.route('**/*',route=>{
   const p=new URL(route.request().url()).pathname;
   if(p.startsWith('/teacher/')||p==='/style.css')return route.fulfill({path:path.join(__dirname,'..',p)});
   if(p.endsWith('/preview'))return pass?route.fulfill({json:{revision:1,newWords:141,newSenses:141,newTopics:141,disabled:0,counts:{words:1313,questions:309}}}):route.fulfill({status:422,json:{error:'第 141 项缺少中文'}});
   if(p.endsWith('/drafts'))return route.fulfill({json:{changes,state:'open',id:'demo',baseReleaseId:'release',revision:1}});
   if(p.endsWith('/releases'))return route.fulfill({json:{releases:[]}});
   if(p.endsWith('/daily'))return route.fulfill({json:{enabled:true,releaseId:'release',words:master.entries,topics:master.original_sections,questions:[],archived:[],withoutQuestion:1172}});
   return route.abort();
  });
  await page.goto('https://teacher.test/teacher/daily.html');
  await page.waitForSelector('#draftChanges button',{state:'attached'});
  assert.equal(await page.locator('#groups button').count(),0);
  await page.click('#topics>summary');await page.click('#groups summary');
  assert.ok(await page.locator('#groups button').count());
  await page.click('#groups button');await page.click('#cancelEdit');
  await page.click('#review');await page.click('#checkDraft');
  await page.waitForSelector('#impact.error');
  assert.match(await page.textContent('#impact'),/141/);
  pass=true;await page.click('#checkDraft');
  await page.waitForFunction(()=>document.querySelector('#impact').textContent.includes('核对通过'));
  assert.equal(await page.isDisabled('#publish'),true);
  await page.fill('#note','发布测试');assert.equal(await page.isEnabled('#publish'),true);
  assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('Daily teacher mobile review passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
