const assert=require('node:assert/strict');
module.exports=async function staleProgress(page,db,studentId){
 const {createAssignment}=await import('../backend/src/records.js');
 const expired=await createAssignment(db,{studentId,presetHash:'#preset=old'});
 await db.prepare("UPDATE assignments SET expires_at='2000-01-01' WHERE id=?").bind(expired.id).run();
 const current=await page.evaluate(async job=>{
  await WordCloudSync.queue();
  const previous=structuredClone(WordCheckLearning.activeSession);
  previous.assignmentId=job;previous.session.id=crypto.randomUUID();
  const store=WordStudentIdentity.storage;
  store.setItem('word-check.learn.v1.session.'+previous.session.id,JSON.stringify(previous));
  store.setItem('pending.session:'+previous.session.id,'test');
  store.setItem('word-check.learn.v1.active',JSON.stringify(previous.session.id));
  return WordStudentIdentity.assignmentId;
 },expired.id);
 await page.reload();await page.waitForSelector('#flashcard');
 assert.equal(await page.evaluate(()=>WordCheckLearning.activeSession.assignmentId),current);
 const sync=await page.evaluate(()=>WordCloudSync.queue());
 assert.equal(sync.status,'blocked',JSON.stringify(sync));
 assert.equal(sync.readable,true);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM student_records WHERE assignment_id=?").bind(expired.id).first()).n,0);
};
