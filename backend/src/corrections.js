import {InputError} from './identity.js';
import {day} from './tasks.js';
import {rebuild} from './overview.js';
const fail=(message,status=409)=>{throw new InputError(message,status)};
export async function correction(db,actor,input){
 const {student,kind,id,action,target,revision,requestId}=input;
 if(![student,id].every(s=>typeof s==='string'&&s.length))fail('缺少学生或记录',400);
 const save=action==='save',reason=String(input.reason||'').trim();
 if(save){
  if(!reason||reason.length>500||!Number.isInteger(revision)||typeof requestId!=='string'||!/^[a-f0-9-]{36}$/.test(requestId))fail('请核对修订并填写更正原因',400);
  const prior=await db.prepare('SELECT * FROM task_corrections WHERE event_id=?').bind(requestId).first();
  if(prior){
   if(prior.actor!==actor||prior.student_id!==student||prior.record_id!==id||prior.kind!==kind||prior.revision!==revision+1||prior.reason!==reason||prior.after_id!==target)fail('重复请求内容不同');
   return {saved:true,duplicate:true};
  }
 }
 await rebuild(db);
 if(await db.prepare('SELECT 1 FROM report_pending LIMIT 1').bind().first())fail('正在回填，请稍后核对');
 const root=await db.prepare('SELECT * FROM report_facts WHERE student_id=? AND kind=? AND record_id=? AND root IS NULL').bind(student,kind,id).first();
 if(!root?.assignment_id)fail('仅可更正指定作业的正式轮',400);
 const job=root.assignment_id,part=JSON.parse(root.data),type=kind==='daily'?part.payload.question_type:kind;
 if(kind==='session'&&!part.parts[0].item.complete)fail('学习仍在进行，暂不能调整日期');
 const history=(await db.prepare('SELECT * FROM task_corrections WHERE student_id=? AND kind=? AND record_id=? ORDER BY revision DESC').bind(student,kind,id).all()).results;
 const last=history[0],version=last?.revision||0;
 const tasks=(await db.prepare(`SELECT task_id,task_day,deadline FROM homework WHERE student_id=? AND assignment_id=?
  AND type=? AND task_day<=? AND cancelled=0 ORDER BY task_day DESC`).bind(student,job,type,day(Date.now())).all()).results;
 const chain=[id];
 if(kind==='daily')for(const r of (await db.prepare("SELECT record_id FROM report_facts WHERE student_id=? AND assignment_id=? AND kind='daily' AND root=? ORDER BY rid").bind(student,job,id).all()).results)chain.push(r.record_id);
 const info={history,tasks,chain,revision:version,current:root.task_id};
 if(action==='list')return info;
 if(!['preview','save'].includes(action)||revision!==version)fail('更正已变化，请刷新');
 if(input.undo&&(!last||last.before_id!==target))fail('请重新核对撤销目标');
 if(target===root.task_id||!(input.undo&&target===null)&&!tasks.some(t=>t.task_id===target))fail('请选择同一学生、同一作业的其他有效日期',400);
 const records=(await db.prepare('SELECT * FROM report_facts WHERE student_id=? AND assignment_id=? AND kind=? AND root IS NULL ORDER BY COALESCE(received,updated_at),rid').bind(student,job,kind).all()).results;
 function count(after){
  let complete=0,onTime=0;
  for(const t of tasks){
   const r=records.find(x=>(after&&x.rid===root.rid?target:x.task_id)===t.task_id&&JSON.parse(x.data).parts[0].item.complete);
   if(r){complete++;if((r.received||r.updated_at)<=t.deadline)onTime++}
  }
  return {total:tasks.length,complete,onTime};
 }
 const before=count(false),after=count(true);
 const token=JSON.stringify([version,root.task_id,target,chain,before,after,!!input.undo]);
 if(!save)return {...info,before,after,token};
 if(input.token!==token)fail('影响已变化，请重新预览');
 try{
  await db.prepare('INSERT INTO task_corrections VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .bind(requestId,actor,new Date().toISOString(),student,job,kind,id,version+1,root.task_id,target,reason,JSON.stringify(chain),input.undo?last.event_id:null).run();
 }catch{fail('更正冲突，未写入，请刷新')}
 return {saved:true,revision:version+1};
}
