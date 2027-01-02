// Supply the questionnaire's quick.ts + quick-service.ts with Cloudflare env injected by the fixture.
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),fs=require('node:fs');
(async()=>{
 const {handle}=await import('../backend/src/index.js');
 const {call,coverage}=await import(require('node:url').pathToFileURL(process.env.QUESTIONNAIRE_FIXTURE));
 const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync('backend/migrations/0011_diagnostic_quick.sql','utf8'));
 const DB={prepare:s=>({bind:(...args)=>({first:()=>sql.prepare(s).get(...args),run:()=>({meta:sql.prepare(s).run(...args)})})})};
 const env={DB,QUICK_ENABLED:'1',QUICK_SECRET:'fixture'};
 global.fetch=(url,init)=>handle(new Request(url,init),env);
 for(const form of ['QK01','QK02']){
  const base={mode:'diagnostic_quick_v1',form,attempt:crypto.randomUUID(),ownerHash:'b'.repeat(64)};
  const send=(op,extra)=>call({...base,op,...extra});
  const start=await send('start');base.assessmentId=start.assessmentId;
  assert.deepEqual(await send('resume'),start);
  for(const [index,option] of [2,null].entries()){
   const reply=await send('answer',{index,option,requestId:crypto.randomUUID()});
   assert.doesNotMatch(JSON.stringify(reply),/"(?:correct|correctId|history|stats|report|sourceId|strategy|order|ids)":/);
  }
  await assert.rejects(send('finish',{index:1}));
  await send('finish',{index:2});await send('finish',{index:2});
  const result=await send('result'),verified=coverage(result);
  assert.deepEqual([verified.answered,verified.skipped,verified.unseen,verified.planned],[1,1,14,16]);
  console.log(form,verified);
 }
})().catch(e=>{console.error(e);process.exitCode=1});
