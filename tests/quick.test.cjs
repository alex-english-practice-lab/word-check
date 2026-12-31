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
 const {quick,mode,form,assemble}=await import('../backend/src/quick.js')
 const db=fixture(),call=p=>quick(db,{...base,...p})
 const base={attempt:crypto.randomUUID(),ownerHash:'f'.repeat(64),mode,form}
 const start=await call({op:'start'})
 assert.deepEqual(start,await call({op:'start'}))
 assert.doesNotMatch(JSON.stringify(start),/correct|report|sourceId|stats/)
 base.assessmentId=start.assessmentId
 await assert.rejects(call({op:'resume',ownerHash:'a'.repeat(64)}))
 const first=assemble()[0]
 const answer={op:'answer',index:0,option:start.question.choices.indexOf(first.choices[first.correct]),requestId:crypto.randomUUID()}
 const [a,b]=await Promise.all([call(answer),call(answer)])
 assert.deepEqual(a,b)
 await assert.rejects(call({...answer,option:(answer.option+1)%4}))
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

test('G01 all 24 display orders for 16 primary and 10 reserve questions',async()=>{
 const {assemble,permute}=await import('../backend/src/quick.js')
 const pool=assemble([],true)
 assert.equal(pool.length,26)
 for(const question of pool){
  const seen=new Set()
  for(let a=0;a<4;a++)for(let b=0;b<3;b++)for(let c=0;c<2;c++){
   const draws=[a/4,b/3,c/2],q=permute(question,()=>draws.shift())
   seen.add(q.order.join())
   assert.equal(q.choices[q.correct],question.choices[question.correct])
  }
  assert.equal(seen.size,24)
 }
})
test('G02 concurrent start freezes new and standard sessions through flag changes',async()=>{
 const {quick,mode,form}=await import('../backend/src/quick.js')
 const db=fixture()
 for(const flag of [true,false]){
  const args={mode,form,attempt:crypto.randomUUID(),ownerHash:'b'.repeat(64),op:'start'}
  const [a,b]=await Promise.all([quick(db,args,flag),quick(db,args,flag)])
  assert.deepEqual(a,b)
  assert.deepEqual(a,await quick(db,{...args,op:'resume',assessmentId:a.assessmentId},!flag))
  assert.doesNotMatch(JSON.stringify(a),/order|correct|strategy|sourceId/)
 }
})

test('G03 isolated questionnaire contract, enabled service and no student tables',async()=>{
 const {handle}=await import('../backend/src/index.js'),{mode,form}=await import('../backend/src/quick.js')
 const db=fixture(),args={attempt:crypto.randomUUID(),mode,form,op:'start',ownerHash:'a'.repeat(64)}
 const request=()=>new Request('https://local/internal/diagnostic',{method:'POST',headers:{Authorization:'Bearer fixture','Content-Type':'application/json'},body:JSON.stringify(args)})
 const env={DB:db,QUICK_SECRET:'fixture'}
 assert.equal((await handle(request(),env)).status,403)
 const response=await handle(request(),{...env,QUICK_ENABLED:'1'})
 assert.equal(response.status,200)
 const state=await response.json()
 assert.equal(state.question.choices.length,4)
 assert.doesNotMatch(JSON.stringify(state),/order|correct|strategy|stats|report|sourceId/)
})
