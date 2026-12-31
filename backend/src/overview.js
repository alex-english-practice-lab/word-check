import Study from '../../daily-study.js';
import {InputError} from './identity.js';
import {expandRecord} from './record-parts.js';
const local=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',year:'numeric',month:'2-digit',day:'2-digit'});
export const day=stamp=>local.format(new Date(stamp));
const valid=t=>typeof t==='string'&&Number.isFinite(Date.parse(t));
const qid=a=>a.question_id??a.questionId;
const skipped=a=>a.skipped||a.response?.skipped;
const right=a=>!skipped(a)&&!!(a.result?.isCorrect??a.correct);
const topicOf=(p,id)=>p.topics?.[id]||'未分类';
const dateOf=row=>row.task_day||day([row.payload.started_at,row.payload.attempt?.startedAt,row.payload.session?.startedAt,row.updated_at].find(valid));
function project(row,topic){
 const p=row.payload,plan=p.planned_question_ids||p.attempt?.questions?.map(q=>q.id)||p.pack?.wordIds;
 const match=id=>!topic||topicOf(p,id)===topic;
 const planned=plan?.filter(match).length??null;
 const ids=plan?.every(Boolean)?new Set(plan):null;
 const answers=[...new Map((p.answers||[]).filter(a=>match(qid(a))&&(!ids||ids.has(qid(a)))).map(a=>[qid(a),a])).values()];
 if(topic&&!planned&&!answers.length)return;
 const item={id:row.record_id,time:row.updated_at,received:row.received,planned,answered:answers.length,
  correct:answers.filter(right).length,skipped:answers.filter(skipped).length,unanswered:planned==null?null:Math.max(0,planned-answers.length),
  complete:row.kind==='daily'?p.finished===true:(p.session||p.attempt)?.status==='completed'};
 if(row.kind==='session'){
  const s=p.session||{},reviews=[...new Map((s.reviews||[]).map(r=>[r.wordId,r])).values()];
  item.seen=s.seenIds?.length||0;item.know=reviews.filter(x=>x.rating==='know').length;item.again=reviews.filter(x=>x.rating==='again').length;
  if(Study.is(p.pack)){
   const {viewed,know,again}=Study.stats(s,p.pack);
   Object.assign(item,{seen:viewed,know,again});
  }
 }else if(row.kind==='check'){
  item.spelling={};for(const a of answers){const k=skipped(a)?'skipped':a.result?.outcome||'wrong';item.spelling[k]=(item.spelling[k]||0)+1}
 }
 return {item,answers,topics:[...new Set((plan||answers.map(qid)).filter(match).map(id=>topicOf(p,id)))]};
}
export function summarize(records,from,to,topic='',filters={},tasks=[]){
 const groups=new Map(),roots=new Map(),mistakes=new Map(),rows=[];
 const key=(r,date,type)=>JSON.stringify([r.student_id,r.assignment_id||r.record_id,date,type,r.task_id||null]);
 function group(row,date,type){
  const k=key(row,date,type);
  if(!groups.has(k))groups.set(k,{student:row.display_name,studentId:row.student_id,assignment:row.assignment_id,date,type,tries:[],roots:[],topics:new Set(),records:[]});
  return groups.get(k);
 }
 for(const t of tasks)if(!topic)group(t,t.task_day,t.type).task=t;
 for(const row of records){
  const p=row.payload;
  if(!valid(row.updated_at)||p.attempt_type==='retry_wrong')continue;
  const date=dateOf(row),type=row.kind==='daily'?p.question_type||'daily':row.kind;
  if(date<from||date>to||filters.type&&filters.type!==type)continue;
  const part=row.parts?row.parts.find(o=>o.topic===topic):project(row,topic);
  if(!part)continue;
  const {item,answers,topics}=part,g=group(row,date,type);
  if(row.task_id)g.task=tasks.find(t=>t.task_id===row.task_id&&t.type===type);
  g.tries.push(item);g.records.push({id:item.id,kind:row.kind});
  topics.forEach(t=>g.topics.add(t));
  const misses=new Map();
  for(const a of answers){
   if(right(a))continue;
   const id=qid(a),k=JSON.stringify([row.student_id,type,p.release_id,id,a.question_version,a.sense_id]);
   misses.set(id,{k,word:a.prompt||id,topic:topicOf(p,id),skip:!!skipped(a),time:item.time,result:null});
  }
  if(row.kind==='daily')roots.set(row.student_id+':'+item.id,{g,misses});
  g.roots.push(misses);
 }
 for(const row of records){
  const p=row.payload;
  if(p.attempt_type!=='retry_wrong'||day(row.received||row.updated_at)>to||Date.parse(row.received||row.updated_at)>Date.now())continue;
  const root=roots.get(row.student_id+':'+p.root_attempt_id);
  if(!root||root.g.assignment!==row.assignment_id)continue;
  let related=false;
  for(const a of p.answers)if(root.misses.has(qid(a))){root.misses.get(qid(a)).result=right(a);related=true}
  if(related)root.g.records.push({id:row.record_id,kind:row.kind});
 }
 for(const g of groups.values()){
  const complete=g.tries.filter(t=>t.complete),first=g.tries[0],latest=g.tries.at(-1),full=complete[0];
  const results=g.roots.flatMap(r=>Array.from(r.values()));
  const missed=results.length,corrected=results.filter(x=>x.result).length;
  const status=full?'已完成':!first?'暂无提交':g.type==='session'?'进行中':'提前结束';
  const deadline=g.task?.deadline,late=deadline&&(full?Date.parse(full.received||full.time)>Date.parse(deadline):Date.now()>Date.parse(deadline));
  const due=late?(full?'已补交':'逾期未完成'):deadline&&full?'按时完成':'';
  const {type,student,studentId,date,assignment}=g;
  if(filters.type&&type!==filters.type||filters.status&&(filters.status==='待纠错'?missed===corrected:![status,due].includes(filters.status)))continue;
  rows.push({student,studentId,date,assignment,type,topics:[...g.topics],first,firstComplete:full,latestComplete:complete.at(-1),attempts:g.tries.length,last:latest?.time,
   status,missed,covered:results.filter(x=>x.result!==null).length,corrected,records:g.records,deadline,due,taskId:g.task?.task_id});
  for(const m of results)if(!m.skip){
   if(!mistakes.has(m.k))mistakes.set(m.k,{student,studentId,type,word:m.word,topic:m.topic,count:0,pending:0,identity:m.k});
   const x=mistakes.get(m.k);x.count++;x.last=m.time;if(!m.result)x.pending++;
  }
 }
 const words=[...mistakes.values()].sort((a,b)=>b.count-a.count);
 return {rows:rows.reverse(),repeated:words.filter(x=>x.count>1),words};
}
async function raw(db,row){
 await expandRecord(db,row.student_id,row);
 row.payload=JSON.parse(row.payload_json);delete row.payload_json;
 return row;
}
export async function detail(db,q){
 const student=q.get('student'),kind=q.get('kind'),id=q.get('id'),topic=q.get('topic');
 const row=await db.prepare('SELECT * FROM student_records WHERE student_id=? AND kind=? AND record_id=?').bind(student,kind,id).first();
 if(!row)throw new InputError('记录不存在',404);
 const {payload}=await raw(db,row);
 if(topic&&payload.answers)payload.answers=payload.answers.filter(a=>topicOf(payload,qid(a))===topic);
 return {payload,id,kind,updatedAt:row.updated_at,assignmentId:row.assignment_id};
}
export async function overview(db,q){
 const from=q.get('from')||day(Date.now()),to=q.get('to')||from,student=q.get('student')||null,assignment=q.get('assignment')||null;
 if(![from,to].every(s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&valid(s))||to<from||Date.parse(to)-Date.parse(from)>90*86400000)throw new InputError('请选择最多 91 天');
 const records=[];let cursor=0;
 for(;;){
  const rows=(await db.prepare('SELECT r.rowid AS cursor,r.*,s.display_name FROM student_records r JOIN students s ON s.id=r.student_id WHERE r.rowid>? AND (? IS NULL OR r.student_id=?) AND (? IS NULL OR r.assignment_id=?) ORDER BY r.rowid LIMIT 50').bind(cursor,student,student,assignment,assignment).all()).results;
  for(const row of rows){records.push(await raw(db,row));cursor=row.cursor}
  if(rows.length<50)break;
 }
 records.sort((a,b)=>a.updated_at.localeCompare(b.updated_at)||a.cursor-b.cursor);
 const summary=summarize(records,from,to,q.get('topic')||'',Object.fromEntries(q));
 const scored=summary.rows.filter(r=>r.type==='recognition_single'&&r.firstComplete?.planned);
 const correct=scored.reduce((n,r)=>n+r.firstComplete.correct,0),planned=scored.reduce((n,r)=>n+r.firstComplete.planned,0);
 return {from,to,updatedAt:new Date().toISOString(),correct,planned,...summary};
}
