import {InputError} from './identity.js';
import Links from '../../preset-links.js';
import recognition from '../../data/recognition_v3_pilot.json' with {type:'json'};
import synonym from '../../data/synonyms_v3_questions.json' with {type:'json'};
export const zone='America/Vancouver';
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
export function calendar(now=Date.now()){
 const serverNow=new Date(now).toISOString(),teachingDate=day(now);
 return {serverNow,zone,teachingDate,nextDayStartUtc:new Date(Date.parse(deadline(teachingDate,'23:59'))+1).toISOString()};
}
export function dates(config,expires,now=Date.now()){
 if(config.teachingDate&&config.teachingDate!==day(now))throw new InputError('教学日已变为 '+day(now)+'，请核对日期并重新确认',409);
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

export async function scopeFor(db,hash){
 let labels=[],version=null,kind='unknown';
 if(hash.startsWith('#daily-learn=')){
  const p=JSON.parse(hash.slice('#daily-learn='.length));
  labels=[p.topic,p.sub];version=p.releaseId;kind='fixed';
 }else{
  const p=await Links.readHash(hash).catch(()=>null);
  if(p?.v===8||p?.v===5){
   version=p.releaseId||p.lv;kind=p.a;
   if(p.a==='random')labels=[p.g||'全库随机'];
   else if(p.v===8){
    const found=(await db.prepare("SELECT json_extract(payload_json,'$.category') AS category FROM daily_items WHERE release_id=? AND kind='question' AND id IN (SELECT value FROM json_each(?))").bind(version,JSON.stringify(p.q)).all()).results;
    labels=found.map(r=>r.category);
    if(found.length!==p.q.length)labels.push('分类未知');
   }else labels=p.q.map(i=>(p.m==='recognition'?recognition:synonym).questions[i]?.category);
  }
 }
 labels=[...new Set(labels.filter(x=>typeof x==='string'&&x))];
 if(!labels.length)labels=['分类未知'];
 return {version,kind,topics:labels.map(label=>({label,id:JSON.stringify([version,label])}))};
}
export async function backfillScopes(db){
 const missing=(await db.prepare("SELECT s.version,a.preset_hash FROM schedules s JOIN assignments a ON s.assignment_id=a.id WHERE json_extract(s.config,'$.scope') IS NULL ORDER BY s.rowid LIMIT 10").all()).results;
 for(const row of missing){
  const scope=await scopeFor(db,row.preset_hash);
  await db.prepare("UPDATE schedules SET config=json_set(config,'$.scope',json(?)) WHERE version=? AND json_extract(config,'$.scope') IS NULL").bind(JSON.stringify(scope),row.version).run();
 }
 return missing.length;
}
async function jobType(hash){
 if(hash.startsWith('#daily-learn='))return 'session';
 const p=await Links.readHash(hash).catch(()=>null);
 if(!p)throw new InputError('无法确认旧链接题型，保留为练习');
 return p.m==='recognition'?'recognition_single':p.m==='synonym'?'synonym_multi':p.v===7?'session':'check';
}
async function plan(db,job,config,now,initial=false){
 const today=day(now),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
 if(!config||job.revoked_at||!job.expires_at||job.expires_at<=new Date(now).toISOString())throw new InputError('链接无效或到期');
 const last=!initial&&job.id?await db.prepare('SELECT version,config FROM schedules WHERE assignment_id=? ORDER BY rowid DESC LIMIT 1').bind(job.id).first():null;
 if(config.previous!==undefined&&config.previous!==(last?.version||null))throw new InputError('排期已更新，请刷新',409);
 const previous=last&&JSON.parse(last.config);
 const mode=config.mode;
 if(mode==='pause'||mode==='resume'){
  if(config.teachingDate&&config.teachingDate!==today)throw new InputError('教学日已变为 '+today+'，请重新确认',409);
  const original=previous?.paused||previous;
  if(!original||original.mode==='practice')throw new InputError('没有可暂停或恢复的排期');
  config=mode==='pause'?{mode:'practice',paused:original}:{...original,start:original.start>tomorrow?original.start:tomorrow,teachingDate:today};
  if(mode==='resume'&&(!previous.paused||config.end<tomorrow))throw new InputError('请检查当前排期及结束日');
 }else{
  const {mode,start,end,time,weekdays,teachingDate}=config;
  config={mode,start,end,time,weekdays,teachingDate};
 }
 const proposed=dates(config,job.expires_at,now);
 const editPaused=previous?.paused&&['weekly','daily','once'].includes(mode);
 if(editPaused)config={mode:'practice',paused:config};
 const items=editPaused?[]:proposed;
 if(last&&items.some(x=>x.date<=today))throw new InputError('修改已有排期请从明天开始');
 return {items,config,previous:last?.version||null,paused:!!config.paused};
}
export async function previewSchedule(db,input,now=Date.now()){
 const job=input.job?await db.prepare('SELECT * FROM assignments WHERE id=?').bind(input.job).first():{expires_at:new Date(now+input.days*86400000).toISOString()};
 if(!job)throw new InputError('作业不存在',404);
 const {items,previous,paused}=await plan(db,job,input.config,now);
 const ctx=calendar(now);
 const affected=job.id?(await db.prepare('SELECT COUNT(*) AS n FROM homework WHERE assignment_id=? AND task_day>? AND cancelled=0').bind(job.id,ctx.teachingDate).first()).n:0;
 return {...ctx,previous,paused,affected,count:items.length,soon:items.filter(t=>Date.parse(t.date)<Date.parse(ctx.teachingDate)+7*86400000).map(t=>t.date)};
}
export async function schedule(db,job,config,initial=[]){
 if(!config||job.revoked_at)throw new InputError('不能修改排期');
 const version=crypto.randomUUID(),now=new Date(),today=day(now);
 const prepared=await plan(db,job,config,+now,!!initial.length);
 config={...prepared.config,scope:await scopeFor(db,job.preset_hash)};
 const list=prepared.items,type=list.length?await jobType(job.preset_hash):'';
 await db.batch([...initial,
  db.prepare('INSERT INTO schedules VALUES(?,?,CASE WHEN (SELECT version FROM schedules WHERE assignment_id=? ORDER BY rowid DESC LIMIT 1) IS ? THEN ? ELSE NULL END,?)')
    .bind(version,job.id,job.id,prepared.previous,JSON.stringify(config),now.toISOString()),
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
 .bind(job.id,job.student_id,day(Date.now())).all()).results.map(t=>({...t,localTime:clock.format(new Date(t.deadline)),late:Date.parse(t.deadline)<Date.now()}));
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
