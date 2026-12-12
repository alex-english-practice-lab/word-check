import {digest} from './auth.js';
import {emailReportConfiguration,sendResendEmail,emailRetryAt,safeEmailError} from './email-report.js';
import {assessmentFacts,studentSummary} from './assessment-summary.js';
const changed=r=>r?.meta?.changes??r?.changes??0;
const clean=x=>String(x??'').replace(/[\r\n\t]+/g,' ').trim();
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function completionTime(value,timeZone){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}
export function buildAssessmentEmail(row){
 const report=JSON.parse(row.report_json),facts=assessmentFacts(report,row.completed_at),summary=studentSummary(report,row.completed_at),name=clean(row.student_name)||'学生';
 const families=facts.families?(facts.families.completed?`${facts.families.bothRecognized}/${facts.families.completed} 组已完成配对两词均答对（计划 ${facts.families.planned} 组）`:`尚无已完成配对（计划 ${facts.families.planned} 组）`):'本版本未测试';
 const application=facts.application?`${facts.application.correct}/${facts.application.answered}`:'本版本未测试';
 const observation=report.application?report.application.map(d=>`${d.label} ${d.correct}/${d.n} 答对（计划 ${d.planned} 题，选错 ${d.n-d.correct-d.unknown}，不认识 ${d.unknown}）`).join('；')+'。未测题不计错，少量题目不能代表稳定掌握。':summary.positive;
 const subject=`[Word Check] Vocabulary Assessment 已完成 · ${name}`;
 const lines=['Vocabulary Assessment — Completion Confirmation',`学生：${name}`,'状态：Completed · 云端已保存',
  `完成时间（温哥华）：${completionTime(row.completed_at,'America/Vancouver')}`,
  `完成时间（北京时间）：${completionTime(row.completed_at,'Asia/Shanghai')}`,'',
  '测评摘要',`总题数：${facts.total}`,`词汇识别：${facts.recognition.correct}/${facts.recognition.answered}`,`词汇应用：${application}`,`词族配对：${families}`,'',
  '初步观察：'+observation,'下一步：'+summary.nextStep,'','详细报告：请在 Word Check Teacher Dashboard 中查看。',`Assessment ID：${row.assessment_id}`,'',
  '本邮件仅用于确认测评完成，不预测雅思成绩。详细记录与统计以云端教师后台为准。'];
 return {subject,text:lines.join('\n'),html:'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><body style="font:16px Arial,sans-serif;color:#20304c;line-height:1.6"><main style="max-width:720px;margin:auto"><h1 style="font-size:22px">Vocabulary Assessment — Completion Confirmation</h1>'+lines.slice(1).map(line=>line?'<p>'+escape(line)+'</p>':'<hr>').join('')+'</main></body></html>'};
}
// The SQL completion trigger writes the outbox atomically with the final answer.
export async function deliverAssessmentNotification(env,assessmentId,{fetcher=fetch,clock=()=>Date.now()}={}){
 const config=emailReportConfiguration(env);if(!config.configured)return {status:config.enabled?'not_configured':'disabled'};
 const time=new Date(clock()).toISOString(),token=crypto.randomUUID(),lease=new Date(clock()+120000).toISOString();
 const claimed=await env.DB.prepare("UPDATE assessment_notification_outbox SET status='sending',attempts=attempts+1,lease_token=?,lease_until=?,updated_at=? WHERE assessment_id=? AND notification_type='completion-v1' AND ((status='pending' AND (attempts=0 OR next_attempt_at<=?)) OR (status='sending' AND lease_until<=?))")
  .bind(token,lease,time,assessmentId,time,time).run();
 if(!changed(claimed)){const row=await env.DB.prepare("SELECT status FROM assessment_notification_outbox WHERE assessment_id=? AND notification_type='completion-v1'").bind(assessmentId).first();return {status:row?.status||'missing'}}
 const row=await env.DB.prepare('SELECT * FROM assessment_notification_outbox WHERE assessment_id=? AND lease_token=?').bind(assessmentId,token).first();
 if(!row)return {status:'lease_lost'};
 // Resend keys expire after 24 hours. Stop automatic retries before that window,
 // rather than risk duplicating an accepted email whose acknowledgement was lost.
 if(row.first_attempt_at&&clock()-Date.parse(row.first_attempt_at)>=23*3600000){
  await env.DB.prepare("UPDATE assessment_notification_outbox SET status='needs_review',lease_token=NULL,lease_until=NULL,last_error='Idempotency window requires manual review',updated_at=? WHERE assessment_id=? AND lease_token=?").bind(time,assessmentId,token).run();return {status:'needs_review'};
 }
 try{
  let payload=row.payload_json?JSON.parse(row.payload_json):{from:config.from,to:[config.to],...buildAssessmentEmail(row)};
  if(!row.payload_json){const frozen=await env.DB.prepare('UPDATE assessment_notification_outbox SET payload_json=?,first_attempt_at=COALESCE(first_attempt_at,?) WHERE assessment_id=? AND lease_token=?').bind(JSON.stringify(payload),time,assessmentId,token).run();if(!changed(frozen))return {status:'lease_lost'}}
  const idempotencyKey='word-check/assessment/'+await digest(assessmentId+'/completion-v1');
  const providerId=await sendResendEmail(env,payload,idempotencyKey,{fetcher}),sent=new Date(clock()).toISOString();
  const saved=await env.DB.prepare("UPDATE assessment_notification_outbox SET status='sent',provider_id=?,email_sent_at=?,updated_at=?,last_error=NULL,lease_token=NULL,lease_until=NULL WHERE assessment_id=? AND lease_token=?").bind(providerId,sent,sent,assessmentId,token).run();
  return changed(saved)?{status:'sent',providerId}:{status:'lease_lost'};
 }catch(error){
  const message=safeEmailError(error,env);
  await env.DB.prepare("UPDATE assessment_notification_outbox SET status='pending',next_attempt_at=?,last_error=?,updated_at=?,lease_token=NULL,lease_until=NULL WHERE assessment_id=? AND lease_token=?").bind(emailRetryAt(row.attempts,clock()),message,new Date(clock()).toISOString(),assessmentId,token).run();
  console.error('Assessment notification delivery failed',assessmentId,message);return {status:'pending'};
 }
}
export async function processAssessmentNotifications(env,{fetcher=fetch,limit=10,clock=()=>Date.now()}={}){
 const config=emailReportConfiguration(env);if(!config.configured)return {processed:0,status:config.enabled?'not_configured':'disabled'};
 const time=new Date(clock()).toISOString(),rows=(await env.DB.prepare("SELECT assessment_id FROM assessment_notification_outbox WHERE (status='pending' AND (attempts=0 OR next_attempt_at<=?)) OR (status='sending' AND lease_until<=?) ORDER BY next_attempt_at LIMIT ?").bind(time,time,limit).all()).results;
 const results=[];for(const row of rows){try{results.push(await deliverAssessmentNotification(env,row.assessment_id,{fetcher,clock}))}catch{console.error('Assessment notification queue unavailable',row.assessment_id)}}
 return {processed:results.length,sent:results.filter(x=>x.status==='sent').length};
}
export async function assessmentNotificationStates(db,studentId,env,ids){
 if(!ids.length)return new Map();
 const config=emailReportConfiguration(env),rows=(await db.prepare('SELECT assessment_id,status,attempts,last_error,notification_queued_at,email_sent_at,provider_id FROM assessment_notification_outbox WHERE student_id=? AND assessment_id IN ('+ids.map(()=>'?').join(',')+')').bind(studentId,...ids).all()).results;
 return new Map(rows.map(row=>[row.assessment_id,{status:row.status==='sent'?'sent':!config.enabled?'disabled':!config.configured?'not_configured':row.status==='needs_review'?'needs_review':row.last_error?'retry_pending':'pending',
  notificationQueuedAt:row.notification_queued_at,emailSentAt:row.email_sent_at,providerId:row.provider_id,attempts:row.attempts}]));
}
