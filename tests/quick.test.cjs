const {test}=require('node:test'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {readFileSync}=require('node:fs')
function fixture(){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('backend/migrations/0011_diagnostic_quick.sql','utf8'))
 return {prepare(sql){const q=db.prepare(sql);return {bind(...args){return {first:()=>q.get(...args),run:()=>({meta:q.run(...args)})}}}}}
}
test('QK01 substitutes within strata only',async()=>{
 const {assemble}=await import('../backend/src/quick.js')
 const q=assemble()
 assert.equal(q.length,16)
 assert.equal(new Set(q.map(x=>x.term)).size,16)
 assert.deepEqual(q.map(x=>x.tier),('high '.repeat(4)+'mid '.repeat(4)+'low '.repeat(4)+'context context paraphrase collocation').split(' '))
 assert.equal(assemble(['reason'])[3].term,'early')
 assert.throws(()=>assemble(['change','reason','different']))
})
test('private, resumable, scoped and idempotent',async()=>{
 const {quick,mode,form}=await import('../backend/src/quick.js')
 const db=fixture(),call=p=>quick(db,{...base,...p})
 const base={attempt:crypto.randomUUID(),ownerHash:'f'.repeat(64),mode,form}
 const start=await call({op:'start'})
 assert.deepEqual(start,await call({op:'start'}))
 assert.doesNotMatch(JSON.stringify(start),/correct|report|sourceId|stats/)
 base.assessmentId=start.assessmentId
 await assert.rejects(call({op:'resume',ownerHash:'a'.repeat(64)}))
 const answer={op:'answer',index:0,option:2,requestId:crypto.randomUUID()}
 const [a,b]=await Promise.all([call(answer),call(answer)])
 assert.deepEqual(a,b)
 await assert.rejects(call({...answer,option:3}))
 await call({...answer,index:1,option:null,requestId:crypto.randomUUID()})
 assert.deepEqual(await call(answer),a)
 await call({op:'finish',index:2})
 const report=await call({op:'result'})
 assert.deepEqual(report.stats.high,{planned:4,correct:1,answered:1})
 await assert.rejects(call({...answer,index:2,requestId:crypto.randomUUID()}))
})
test('disabled by default and no student access',async()=>{
 const {handle}=await import('../backend/src/index.js')
 for(const env of [{},{QUICK_ENABLED:'1',QUICK_SECRET:'test'}]){
  const r=await handle(new Request('https://local/internal/diagnostic',{method:'POST'}),{...env,DB:fixture()})
  assert.equal(r.status,403)
 }
})
