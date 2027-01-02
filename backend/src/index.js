import {quick} from "./quick.js";
import {correction} from './corrections.js';
import {calendar,previewSchedule} from './tasks.js';
import {auditAnswers} from './daily.js';
import {overview,detail} from './overview.js';
import {receive,cleanParts} from './record-parts.js';
import {InputError,selectStudent,createStudent,listStudents,updateStudent} from './identity.js';
import {issueSession,requireStudent,revokeStudent,requireTeacher,diagnoseTeacher} from './auth.js';
import {changesSince,jobProgress,createAssignment,openAssignment,putRecord,listRecords,listTeacherRecords,listTeacherAssignments,updateAssignment} from './records.js';
import {emailReportConfiguration,queueEmailReport,deliverEmailReport,processPendingEmailReports} from './email-report.js';
import {assessmentMetadata,startAssessment,getAssessment,getAssessmentReview,submitAssessmentAnswer,listTeacherAssessments,listStudentAssessments} from './assessment.js';
import {deliverAssessmentNotification,processAssessmentNotifications} from './assessment-notification.js';
import {listDrafts,discardDraft,copyDraft,initializeDaily,currentDaily,publicRelease,teacherDaily,createDailyDraft,getDailyDraft,saveDailyDraft,previewDailyDraft,publishDaily,listDailyReleases,exportDailyRelease,restoreDaily,mergeDaily,previewPaste} from './daily.js';
function json(value,status=200,headers={}){return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}})}
async function body(request,max=4096){
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))throw new InputError('请提交 JSON');
 if(Number(request.headers.get('Content-Length')||0)>max)throw new InputError('请求过大',413);
 const raw=await request.text();if(raw.length>max||new TextEncoder().encode(raw).length>max)throw new InputError('请求过大',413);
 try{return JSON.parse(raw)}catch{throw new InputError('JSON 格式无效')}
}
export async function handle(request,env,{fetcher=fetch,waitUntil=null}={}){
 const origin=request.headers.get('Origin'),allowed=env.FRONTEND_ORIGIN,self=new URL(request.url).origin;
 if(origin&&origin!==allowed&&origin!==self)return json({error:'Origin 未授权'},403);
 const cors=origin===allowed?{'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, PATCH, OPTIONS','Vary':'Origin'}:{};
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 try{
  if(!env.DB)throw new InputError('数据库尚未配置',503);
  const path=new URL(request.url).pathname;
  if(path==="/internal/diagnostic"){
   if(request.method!=="POST"||origin||env.QUICK_ENABLED!=="1"||!env.QUICK_SECRET||request.headers.get("Authorization")!=="Bearer "+env.QUICK_SECRET)return json({error:"Unavailable"},403);
   return json(await quick(env.DB,await body(request,16384),env.QUICK_SHUFFLE!=='off'));
  }
  // A same-origin teacher dashboard avoids third-party Access cookies. The
  // Worker checks the same signed Access assertion as the teacher API before
  // serving its HTML, script and stylesheet, even if an Access path is missed.
  if(['/schedule-ui.js','/teacher','/teacher/','/teacher/dashboard','/teacher/dashboard.html','/teacher/dashboard.js','/teacher/dashboard.css','/teacher/assessments.js','/teacher/daily','/teacher/daily.html','/teacher/daily.js','/teacher/import.js','/teacher/setup','/teacher/setup.html'].includes(path)||path.startsWith('/teacher/setup-assets/')){
   await requireTeacher(request,env,fetcher);
   if(!env.ASSETS)throw new InputError('教师页面尚未配置',503);
   if(['/teacher','/teacher/'].includes(path))return Response.redirect(new URL('/teacher/dashboard',request.url),302);
   return env.ASSETS.fetch(request);
  }
  if(['/style.css','/student-config.js','/assessment-report.js','/assessment.css'].includes(path)){
   if(!env.ASSETS)throw new InputError('教师页面尚未配置',503);
   return env.ASSETS.fetch(request);
  }
  if(path==='/api/health'&&request.method==='GET'){
   // A bound but unavailable D1 database must not pass the deployment health check.
   const database=await env.DB.prepare('SELECT 1 AS ok').first();
   if(database?.ok!==1)throw new InputError('数据库暂不可用',503);
   return json({ok:true},200,cors);
  }
  if(path==='/api/daily/current'&&request.method==='GET')return json(env.DAILY_READ_ENABLED==='false'?{enabled:false}:await currentDaily(env.DB),200,cors);
  const publicDailyMatch=/^\/api\/daily\/releases\/([0-9a-f-]{36})$/i.exec(path);
  if(publicDailyMatch&&request.method==='GET')return json(await publicRelease(env.DB,publicDailyMatch[1]),200,cors);
  if(path==='/api/student/select'&&request.method==='POST'){
   if(!env.SELECT_LIMITER?.limit)throw new InputError('身份查询暂不可用',503);
   const ip=request.headers.get('CF-Connecting-IP')||'unknown';if(!(await env.SELECT_LIMITER.limit({key:ip})).success)throw new InputError('尝试次数过多，请稍后重试',429);
   const student=await selectStudent(env.DB,(await body(request)).alias),session=await issueSession(env.DB,student.id);
   return json({student,...session},200,cors);
  }
  if(path==='/api/student/profile'&&request.method==='GET'){const s=await requireStudent(request,env.DB);return json({student:{id:s.id,displayName:s.displayName}},200,cors)}
  if(path==='/api/student/logout'&&request.method==='POST'){await revokeStudent(request,env.DB);return json({ok:true},200,cors)}
  if(path==='/api/assessment/config'&&request.method==='GET')return json(assessmentMetadata(),200,cors);
  if(path==='/api/student/assessments'){
   const s=await requireStudent(request,env.DB);
   if(request.method==='GET')return json(await listStudentAssessments(env.DB,s.id,new URL(request.url).searchParams.get('before')),200,cors);
   if(request.method==='POST')return json(await startAssessment(env.DB,s.id,await body(request)),201,cors);
  }
  const assessmentMatch=/^\/api\/student\/assessments\/([0-9a-f-]{36})(\/answers)?$/i.exec(path);
  if(assessmentMatch){
   const s=await requireStudent(request,env.DB);
   if(!assessmentMatch[2]&&request.method==='GET')return json(await getAssessment(env.DB,s.id,assessmentMatch[1]),200,cors);
   if(assessmentMatch[2]&&request.method==='POST')return json(await submitAssessmentAnswer(env.DB,s.id,assessmentMatch[1],await body(request),{onCompleted:async id=>{
    const task=deliverAssessmentNotification(env,id,{fetcher}).catch(()=>console.error('Assessment notification task unavailable',id));
    if(waitUntil)waitUntil(task);else await task;
   }}),200,cors);
  }
  if(path==='/api/assignment/open'&&request.method==='POST'){
   if(!env.SELECT_LIMITER?.limit)throw new InputError('作业链接暂不可用',503);
   const ip=request.headers.get('CF-Connecting-IP')||'unknown';if(!(await env.SELECT_LIMITER.limit({key:ip})).success)throw new InputError('尝试次数过多，请稍后重试',429);
   return json(await openAssignment(env.DB,(await body(request)).token,env.HOMEWORK==='on'),200,cors);
  }
  if(path==='/api/student/records'&&request.method==='GET'){
   const s=await requireStudent(request,env.DB),raw=new URL(request.url).searchParams.get('after')||'0';
   if(!/^\d+$/.test(raw))throw new InputError('分页位置无效');
   const q=new URL(request.url).searchParams;
   if(q.has('job'))return json(await jobProgress(env.DB,s.id,q.get('job'),q.get('task')||null),200,cors);
   if(q.has('changes')&&env.RECORD_DELTAS!=='off'){
    return json(await changesSince(env.DB,s.id,Number(raw),q.has('high')?Number(q.get('high')):null),200,cors);
   }
   return json(await listRecords(env.DB,s.id,Number(raw)),200,cors);
  }
  if(['/api/student/records','/api/student/records/parts'].includes(path)&&request.method==='POST'){
   const s=await requireStudent(request,env.DB),raw=await body(request,200000),chunked=path.endsWith('/parts');
   const result=chunked?await receive(env.DB,s.id,raw):{input:raw};
   if(!result.input&&chunked)return json(result,200,cors);
   const input=result.input;
   if(env.RETRY_WRONG==='off'&&input?.payload?.attempt_type==='retry_wrong')throw new InputError('纠错提交暂停，稍后重试',503);
   const saved=await putRecord(env.DB,s.id,input,chunked?result:false,env.HOMEWORK==='on');
   const emailReport=saved.saved||chunked?await queueEmailReport(env.DB,s.id,input,env):{status:'duplicate'};
   if(emailReport.status==='queued'){
    const task=deliverEmailReport(env,{studentId:s.id,kind:input.kind,recordId:input.id},{fetcher});
    if(waitUntil)waitUntil(task);else await task;
   }
   return json({...saved,emailReport},200,cors);
  }
  if(path.startsWith('/api/teacher/')){
   if(path==='/api/teacher/auth-diagnostic'&&request.method==='GET')return json(await diagnoseTeacher(request,env,fetcher),200,cors);
   const teacher=await requireTeacher(request,env,fetcher);
   if(path==='/api/teacher/corrections'&&request.method==='POST'&&env.HOMEWORK==='on')return json(await correction(env.DB,teacher.email,await body(request,64000)),200,cors);
   if(path==='/api/teacher/calendar'&&request.method==='GET')return json(calendar(),200,cors);
   if(path==='/api/teacher/schedule-preview'&&request.method==='POST')return json(await previewSchedule(env.DB,await body(request)),200,cors);
   if(path.startsWith('/api/teacher/daily/')&&request.method!=='GET'&&env.DAILY_WRITE_ENABLED==='false')throw new InputError('词库发布暂时停用',503);
   if(path==='/api/teacher/daily'&&request.method==='GET')return json(await teacherDaily(env.DB),200,cors);
   if(path==='/api/teacher/daily/initialize'&&request.method==='POST')return json(await initializeDaily(env.DB,teacher.email),200,cors);
   if(path==='/api/teacher/daily/drafts'&&request.method==='GET')return json(await listDrafts(env.DB,teacher.email),200,cors);
   if(path==='/api/teacher/daily/drafts'&&request.method==='POST')return json(await createDailyDraft(env.DB,teacher.email),201,cors);
   if(path==='/api/teacher/daily/paste'&&request.method==='POST'){
    const input=await body(request,40000),view=await teacherDaily(env.DB);
    if(!view.enabled)throw new InputError('请先初始化词库',409);
    return json({rows:previewPaste(input.text,input.category,[...view.words,...view.archived])},200,cors);
   }
   if(path==='/api/teacher/daily/audit'&&request.method==='GET')return json(await auditAnswers(env.DB,new URL(request.url).searchParams.get('id')),200,cors);
   if(path==='/api/teacher/daily/releases'&&request.method==='GET')return json({releases:await listDailyReleases(env.DB)},200,cors);
   const dailyExport=/^\/api\/teacher\/daily\/releases\/([0-9a-f-]{36})$/i.exec(path);
   if(dailyExport&&request.method==='GET')return json(await exportDailyRelease(env.DB,dailyExport[1]),200,cors);
   const dailyRestore=/^\/api\/teacher\/daily\/releases\/([0-9a-f-]{36})\/restore$/i.exec(path);
   if(dailyRestore&&request.method==='POST')return json(await restoreDaily(env.DB,dailyRestore[1],teacher.email,await body(request)),200,cors);
   const dailyDraft=/^\/api\/teacher\/daily\/drafts\/([0-9a-f-]{36})(?:\/(preview|publish|merge|copy|discard))?$/i.exec(path);
   if(dailyDraft){
    if(dailyDraft[2]==='copy'&&env.DRAFT_COPY==='off')throw new InputError('另存暂停，请先导出',503);
    if(dailyDraft[2]==='copy'&&request.method==='POST')return json(await copyDraft(env.DB,dailyDraft[1],teacher.email,await body(request,950000)),200,cors);
    if(dailyDraft[2]==='discard'&&request.method==='POST')return json(await discardDraft(env.DB,dailyDraft[1],teacher.email,await body(request)),200,cors);
    if(!dailyDraft[2]&&request.method==='GET')return json(await getDailyDraft(env.DB,dailyDraft[1],teacher.email),200,cors);
    if(!dailyDraft[2]&&request.method==='PATCH')return json(await saveDailyDraft(env.DB,dailyDraft[1],teacher.email,await body(request,950000)),200,cors);
    if(dailyDraft[2]==='merge'&&request.method==='POST')return json(await mergeDaily(env.DB,dailyDraft[1],teacher.email,await body(request,950000)),200,cors);
    if(dailyDraft[2]==='preview'&&request.method==='POST')return json(await previewDailyDraft(env.DB,dailyDraft[1],teacher.email),200,cors);
    if(dailyDraft[2]==='publish'&&request.method==='POST')return json(await publishDaily(env.DB,dailyDraft[1],teacher.email,await body(request)),200,cors);
   }
   const reviewMatch=/^\/api\/teacher\/assessments\/([0-9a-f-]{36})$/i.exec(path);
   if(reviewMatch&&request.method==='GET')return json(await getAssessmentReview(env.DB,new URL(request.url).searchParams.get('studentId'),reviewMatch[1]),200,cors);
   if(path==='/api/teacher/assessments'&&request.method==='GET'){
    const query=new URL(request.url).searchParams;
    return json(await listTeacherAssessments(env.DB,query.get('studentId'),query.get('before'),env),200,cors);
   }
   if(path==='/api/teacher/email-report-status'&&request.method==='GET')return json(emailReportConfiguration(env),200,cors);
   if(path==='/api/teacher/overview/detail'&&request.method==='GET')return json(await detail(env.DB,new URL(request.url).searchParams),200,cors);
   if(path==='/api/teacher/overview'&&request.method==='GET'&&env.TEACHER_OVERVIEW!=='off')return json(await overview(env.DB,new URL(request.url).searchParams,env),200,cors);
   if(path==='/api/teacher/records'&&request.method==='GET'){
    const query=new URL(request.url).searchParams;
    const raw=query.get('before');if(raw!==null&&!/^[1-9]\d*$/.test(raw))throw new InputError('分页位置无效');
    return json(await listTeacherRecords(env.DB,{studentId:query.get('studentId'),assignmentId:query.get('assignmentId')||null,before:raw===null?undefined:Number(raw)}),200,cors);
   }
   if(path==='/api/teacher/assignments'&&request.method==='GET')return json({assignments:await listTeacherAssignments(env.DB,new URL(request.url).searchParams.get('studentId'))},200,cors);
   if(path==='/api/teacher/assignments'&&request.method==='POST')return json(await createAssignment(env.DB,await body(request,180000),env.HOMEWORK==='on'),201,cors);
   const assignmentMatch=/^\/api\/teacher\/assignments\/([0-9a-f-]{36})$/i.exec(path);
   if(assignmentMatch&&request.method==='PATCH')return json({assignment:await updateAssignment(env.DB,assignmentMatch[1],await body(request),env.HOMEWORK==='on')},200,cors);
   if(path==='/api/teacher/students'&&request.method==='GET')return json({students:await listStudents(env.DB)},200,cors);
   if(path==='/api/teacher/students'&&request.method==='POST')return json({student:await createStudent(env.DB,await body(request))},201,cors);
   const match=/^\/api\/teacher\/students\/([0-9a-f-]{36})$/i.exec(path);
   if(match&&request.method==='PATCH')return json({student:await updateStudent(env.DB,match[1],await body(request))},200,cors);
  }
  return json({error:'Not found'},404,cors);
 }catch(error){return json({...(error.status===409?calendar():{}),error:error instanceof InputError?error.message:'服务暂不可用'},error instanceof InputError?error.status:500,cors)}
}
export default {
 fetch(request,env,ctx){return handle(request,env,{waitUntil:promise=>ctx.waitUntil(promise)})},
 scheduled(controller,env,ctx){ctx.waitUntil(Promise.allSettled([...(env.QUICK_ENABLED==='1'?[env.DB.prepare('DELETE FROM diagnostic_quick WHERE expires < ?').bind(Date.now()).run()]:[]),cleanParts(env.DB),processPendingEmailReports(env),processAssessmentNotifications(env)]).then(results=>{results.forEach((result,index)=>{if(result.status==='rejected')console.error('Email queue processor failed',index)})}))}
};

