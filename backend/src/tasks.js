import {InputError} from './identity.js';
import Links from '../../preset-links.js';
const zone='America/Vancouver';
const local=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
export const day=stamp=>local.format(new Date(stamp));
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
export function deadline(d,time){
 if(valid(d)&&/^\d\d:\d\d$/.test(time))for(const offset of ['-08:00','-07:00']){
  const t=new Date(d+'T'+time+':59.999'+offset);
  if(Number.isFinite(+t)&&day(t)===d&&clock.format(t)===time)return t.toISOString();
 }
 throw new InputError('该温哥华日期或截止时间无效');
}
export function dates(config,expires,now=Date.now()){
 const {mode,start,end,time,weekdays}=config;
 if(mode==='practice')return [];
 if(!['once','daily','weekly'].includes(mode)||!valid(start)||!valid(end)||end<start||start<day(now)||Date.parse(end)-Date.parse(start)>90*86400000)throw new InputError('请核对排期日期');
 const items=[];
 for(let ms=Date.parse(start);ms<=Date.parse(end);ms+=86400000){
  const d=new Date(ms);
  if(mode==='weekly'&&(!Array.isArray(weekdays)||!weekdays.includes(d.getUTCDay())))continue;
  const date=d.toISOString().slice(0,10),due=deadline(date,time);
  if(due>expires||Date.parse(due)<now)throw new InputError('截止时间已过或超出链接有效期，请调整');
  items.push({date,due,id:crypto.randomUUID()});
  if(mode==='once')break;
 }
 if(!items.length)throw new InputError('所选时间没有应交日期');
 return items;
}
async function jobType(hash){
 if(hash.startsWith('#daily-learn='))return 'session';
 const p=await Links.readHash(hash).catch(()=>null);
 if(!p)throw new InputError('无法确认旧链接题型，保留为练习');
 return p.m==='recognition'?'recognition_single':p.m==='synonym'?'synonym_multi':p.v===7?'session':'check';
}
export async function schedule(db,job,config,initial=[]){
 if(!config||job.revoked_at)throw new InputError('不能修改排期');
 const version=crypto.randomUUID(),now=new Date(),today=day(now);
 const list=dates(config,job.expires_at,+now),type=list.length?await jobType(job.preset_hash):'';
 // The first schedule may include today. Subsequent versions affect future days only.
 if(!initial.length&&await db.prepare('SELECT 1 FROM schedules WHERE assignment_id=? LIMIT 1').bind(job.id).first()){
  if(list.some(x=>x.date<=today))throw new InputError('修改已有排期请从明天开始');
 }
 await db.batch([...initial,
  db.prepare('INSERT INTO schedules VALUES(?,?,?,?)').bind(version,job.id,JSON.stringify(config),now.toISOString()),
  db.prepare('DELETE FROM homework WHERE assignment_id=? AND task_day>? AND NOT EXISTS(SELECT 1 FROM student_records r WHERE r.task_id=homework.task_id)').bind(job.id,today),
  db.prepare(`INSERT INTO homework(task_id,version,student_id,assignment_id,task_day,deadline,type)
   SELECT json_extract(value,'$.id'),?,?,?,json_extract(value,'$.date'),json_extract(value,'$.due'),? FROM json_each(?)`)
   .bind(version,job.student_id,job.id,type,JSON.stringify(list))
 ]);
 return {version,count:list.length};
}
export async function available(db,job){
 return (await db.prepare(`SELECT h.task_id AS id,h.task_day AS date,h.deadline FROM homework h
 WHERE h.assignment_id=? AND h.student_id=? AND h.task_day<=? AND cancelled=0 ORDER BY task_day DESC`)
 .bind(job.id,job.student_id,day(Date.now())).all()).results;
}
export async function binding(db,student,job,kind,p){
 if(!job)return null;
 if(p.attempt_type==='retry_wrong'){
  const root=await db.prepare("SELECT task_id FROM student_records WHERE student_id=? AND assignment_id=? AND kind='daily' AND record_id=?").bind(student,job,p.root_attempt_id).first();
  return root?.task_id||null;
 }
 if(!p.taskId)return null;
 if(typeof p.taskId!=='string')throw new InputError('任务编号无效');
 const t=await db.prepare('SELECT type FROM homework WHERE task_id=? AND student_id=? AND assignment_id=? AND cancelled=0 AND task_day<=?').bind(p.taskId,student,job,day(Date.now())).first();
 if(!t||t.type!==(kind==='daily'?p.question_type:kind)&&!(t.type==='session'&&kind==='check'))throw new InputError('作业日期或类型不匹配',403);
 return p.taskId;
}
