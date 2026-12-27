const {test}=require('node:test');
const assert=require('node:assert/strict');
const study=require('../daily-study.js');
const progress=require('../vocabulary-progress.js');
const packFor=(ids,version='v1')=>study.packFor({name:'Daily',releaseId:version,digest:'digest',topic:'',sub:'',wordIds:ids});
test('Topic unions retain original IDs, ALL includes uncategorized words, stale child fails',()=>{
 const words=['a','b','c','d'].map(id=>({id}));
 const groups=[{name:'one',children:[{title:'x',ids:['a','b']},{title:'y',ids:['a','c']}]},{name:'two',children:[{title:'z',ids:['c']}]}];
 assert.deepEqual(study.selection(words,groups),words);
 assert.deepEqual(study.selection(words,groups,'one'),words.slice(0,3));
 assert.deepEqual(study.selection(words,groups,'one','y'),[words[0],words[2]]);
 assert.throws(()=>study.selection(words,groups,'two','x'));
 assert.throws(()=>study.validatePack(packFor(['a','a'])));
});
test('Daily re-review tracks latest self-rating and distinguishes unassessed from a correct Recognition answer',()=>{
 const pack=packFor(['a','b']);
 let session=study.create(pack,'student');
 function act(...actions){for(const action of actions)session=study.transition(session,pack,action)}
 assert.throws(()=>act('next'));
 act('flip','next','flip','next','review');
 assert.throws(()=>act('know'));
 const i=session.queue[0];
 act('flip','again','end-review','review');
 assert.equal(session.queue.length,2);
 act('end-review');
 const stats=study.stats(session,pack);
 assert.equal(stats.unrated,1);
 assert.equal(stats.know,0);assert.equal(stats.again,1);
 const at=new Date().toISOString();
 const daily={attempts:[{id:'quiz',library_id:study.id,answers:[{question_id:'q',question_type:'recognition_single',word_id:pack.wordIds[1-i],correct:true,completed_at:at}]}]};
 const data=progress.derive({profileId:'student',sessions:[{pack,session},{pack,session}],daily});
 assert.equal(data.words.length,2);
 assert.equal(data.summary.checked,1);
 assert.equal(data.events,3+session.ratings.length);
 assert.equal(data.words.find(w=>w.checked).selfRating,undefined);
 assert.ok(data.words.find(w=>w.checked).needsPractice);
});
test('One word Again never auto-loops, later Know supersedes it, no spelling stage',()=>{
 const pack=packFor(['a']);
 let s=study.create(pack,'student');
 for(const action of ['flip','next','review','flip','again','review','flip','know','finish'])s=study.transition(s,pack,action);
 const report=study.report(s,pack,[]);
 assert.deepEqual(report.pending,[]);
 assert.match(report.summary,/自评认识 1 · 不认识 0 · 未评 0/);
 assert.equal(s.status,'completed');
 assert.throws(()=>study.transition(s,pack,'check'));
});
test('A full-sized fixed pack stays within record limits and completes only after every batch',()=>{
 const ids=Array.from({length:1310},(_,i)=>'w_'+String(i).padStart(14,'0'));
 const pack=packFor(ids);
 let session=study.create(pack,'student');
 const visited=[];
 const act=action=>{session=study.transition(session,pack,action)};
 while(session.status!=='completed'){
  visited.push(...session.queue);
  while(session.currentStage==='learn'){act('flip');act('next')}
  act('review');
  while(session.currentStage==='review'){act('flip');act('know')}
  act('finish');
 }
 assert.deepEqual(visited,ids.map((_,i)=>i));
 assert.equal(study.stats(session,pack).know,ids.length);
 assert.ok(Buffer.byteLength(JSON.stringify({pack,session}))<180000);
});
