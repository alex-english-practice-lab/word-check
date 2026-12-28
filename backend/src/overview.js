import Study from '../../daily-study.js';
import {InputError} from './identity.js';
import {expandRecord} from './record-parts.js';
const local=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',year:'numeric',month:'2-digit',day:'2-digit'});
export const day=stamp=>local.format(new Date(stamp));
const valid=t=>typeof t==='string'&&Number.isFinite(Date.parse(t));
const wrong=a=>!a.correct||a.skipped;
export function summarize(records,from,to,topic=''){
 const groups=new Map(),roots=new Map(),mistakes=new Map();
 for(const row of records){
  const p=row.payload;
  if(!valid(row.updated_at))continue;
  if(row.kind==='daily'&&p.attempt_type==='retry_wrong')continue;
  const date=day([p.started_at,p.attempt?.startedAt,p.session?.startedAt,row.updated_at].find(valid));
  if(date<from||date>to)continue;
  const type=row.kind==='daily'?p.question_type||'daily':row.kind;
  const key=JSON.stringify([row.student_id,row.assignment_id||row.record_id,date,type]);
  const answers=Array.isArray(p.answers)?p.answers:[];
  const selected=answers.filter(a=>!topic||(p.topics?.[a.question_id]||'未分类')===topic);
  if(topic&&!selected.length)continue;
  const item={id:row.record_id,time:row.updated_at,planned:p.planned_question_ids?.length||p.attempt?.questions?.length||p.pack?.wordIds?.length||answers.length,
   answered:answers.length,correct:selected.filter(a=>row.kind==='check'?a.result?.isCorrect:a.correct).length,
   skipped:answers.filter(a=>a.skipped||a.response?.skipped).length,
   complete:row.kind==='daily'?p.finished===true:(p.session||p.attempt)?.status==='completed'};
  if(topic)item.planned=p.planned_question_ids?.filter(id=>(p.topics?.[id]||'未分类')===topic).length??selected.length;
  if(!groups.has(key))groups.set(key,{student:row.display_name,studentId:row.student_id,assignment:row.assignment_id,date,type,tries:[],roots:[],topics:new Set()});
  const group=groups.get(key);
  group.tries.push(item);
  if(row.kind==='session'){
   const s=p.session||{},reviews=[...new Map((s.reviews||[]).map(r=>[r.wordId,r])).values()];
   item.seen=s.seenIds?.length||0;item.know=reviews.filter(x=>x.rating==='know').length;item.again=reviews.filter(x=>x.rating==='again').length;
   if(Study.is(p.pack)){
    const {viewed,know,again}=Study.stats(s,p.pack);
    Object.assign(item,{seen:viewed,know,again});
   }
  }else if(row.kind==='check'){
   item.spelling={};for(const a of selected){const k=a.result?.outcome||'wrong';item.spelling[k]=(item.spelling[k]||0)+1}
  }else{
   const misses=new Map();
   for(const a of selected){
    group.topics.add(p.topics?.[a.question_id]||'未分类');
    if(!wrong(a))continue;
    misses.set(a.question_id,null);
    const k=JSON.stringify([row.student_id,p.release_id,a.question_id,a.question_version,a.sense_id]);
    if(!mistakes.has(k))mistakes.set(k,{student:row.display_name,word:a.prompt,ids:new Set()});
    mistakes.get(k).ids.add(row.record_id);
   }
   roots.set(row.student_id+':'+item.id,misses);group.roots.push(misses);
  }
 }
 for(const row of records){
  const p=row.payload;
  if(p.attempt_type!=='retry_wrong')continue;
  const root=roots.get(row.student_id+':'+p.root_attempt_id);
  if(root)for(const a of p.answers)if(root.has(a.question_id))root.set(a.question_id,!wrong(a));
 }
 const rows=Array.from(groups.values(),g=>{
  const complete=g.tries.filter(t=>t.complete),first=g.tries[0],latest=g.tries.at(-1);
  const results=g.roots.flatMap(r=>Array.from(r.values()));
  return {student:g.student,studentId:g.studentId,date:g.date,assignment:g.assignment,type:g.type,topics:[...g.topics],first,
   firstComplete:complete[0],latestComplete:complete.at(-1),attempts:g.tries.length,last:latest.time,
   status:complete.length?'已完成':g.type==='session'?'进行中':'提前结束',
   missed:results.length,covered:results.filter(x=>x!==null).length,corrected:results.filter(Boolean).length};
 });
 return {rows:rows.reverse(),repeated:[...mistakes.values()].filter(x=>x.ids.size>1).map(x=>({student:x.student,word:x.word,count:x.ids.size}))};
}
export async function overview(db,q){
 const from=q.get('from')||day(Date.now()),to=q.get('to')||from,student=q.get('student'),assignment=q.get('assignment');
 if(![from,to].every(s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&valid(s))||to<from||Date.parse(to)-Date.parse(from)>90*86400000)throw new InputError('请选择最多 91 天');
 const lower=new Date(Date.parse(from)+7*3600000).toISOString();
 const records=[];let cursor=0;
 for(;;){
  const rows=(await db.prepare('SELECT r.rowid AS cursor,r.*,s.display_name FROM student_records r JOIN students s ON s.id=r.student_id WHERE r.rowid>? AND r.updated_at>=? AND (? IS NULL OR r.student_id=?) AND (? IS NULL OR r.assignment_id=?) ORDER BY r.rowid LIMIT 50').bind(cursor,lower,student,student,assignment,assignment).all()).results;
  for(const row of rows){
   await expandRecord(db,row.student_id,row);row.payload=JSON.parse(row.payload_json);delete row.payload_json;
   const p=row.payload;
   // The browser gets summaries only. Release option text before reading the next page.
   if(Array.isArray(p.answers))p.answers=p.answers.map(a=>({question_id:a.question_id,prompt:a.prompt,question_version:a.question_version,sense_id:a.sense_id,correct:a.correct,skipped:a.skipped,result:a.result,response:{skipped:a.response?.skipped}}));
   if(p.attempt?.questions)p.attempt.questions={length:p.attempt.questions.length};
   records.push(row);cursor=row.cursor;
  }
  if(rows.length<50)break;
 }
 records.sort((a,b)=>a.updated_at.localeCompare(b.updated_at)||a.cursor-b.cursor);
 const summary=summarize(records,from,to,q.get('topic'));
 const type=q.get('type'),status=q.get('status');
 summary.rows=summary.rows.filter(r=>(!type||r.type===type)&&(!status||(status==='待纠错'?r.missed>r.corrected:r.status===status)));
 const scored=summary.rows.filter(r=>r.type==='recognition_single'&&r.firstComplete);
 const correct=scored.reduce((n,r)=>n+r.firstComplete.correct,0),planned=scored.reduce((n,r)=>n+r.firstComplete.planned,0);
 return {from,to,updatedAt:new Date().toISOString(),correct,planned,...summary};
}
