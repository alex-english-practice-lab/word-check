import source from '../../data/recognition_v3_pilot.json' with {type:'json'};
import frequencies from '../../data/assessment-frequency.v1.json' with {type:'json'};
import independent from '../data/assessment-independent.v1.json' with {type:'json'};
import independentFrequencies from '../data/assessment-independent-frequency.v1.json' with {type:'json'};
import {InputError} from './identity.js';
import {makeBank,addIndependentBank,metadata,begin,answer,publicSession,answerCount,RECOGNITION_VERSION} from './assessment-core.js';
import {studentSummary} from './assessment-summary.js';
import {assessmentNotificationStates} from './assessment-notification.js';
import {emailReportConfiguration} from './email-report.js';

let bank;
const getBank=()=>bank||(bank=addIndependentBank(makeBank(source,frequencies),independent,independentFrequencies));
const version=frequencies.version+'+'+RECOGNITION_VERSION+'+'+independent.version+'+'+independentFrequencies.version;
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export const assessmentMetadata=()=>metadata(getBank(),version);
async function rowFor(db,studentId,id){
  if(!uuid(id))throw new InputError('测试编号无效');
  const row=await db.prepare('SELECT * FROM vocabulary_assessments WHERE id=? AND student_id=?').bind(id,studentId).first();
  if(!row)throw new InputError('测试不存在',404);
  return row;
}
const studentView=session=>({...session,report:studentSummary(session.report,session.completedAt)});
const view=row=>({...studentView(publicSession(row.id,JSON.parse(row.state_json))),expiresAt:row.expires_at});
export async function startAssessment(db,studentId,input){
  if(!uuid(input?.id))throw new InputError('测试编号无效');
  const existing=await db.prepare('SELECT * FROM vocabulary_assessments WHERE id=?').bind(input.id).first();
  if(existing){if(existing.student_id!==studentId)throw new InputError('测试编号已占用',409);return view(existing)}
  const at=new Date(),now=at.toISOString();
  const recent=await db.prepare('SELECT COUNT(*) AS n FROM vocabulary_assessments WHERE student_id=? AND started_at>?').bind(studentId,new Date(at.getTime()-86400000).toISOString()).first();
  if(recent.n>=10)throw new InputError('今天已建立 10 次测试，请明天再试',429);
  const state=begin(getBank(),version,{now}),expires=new Date(at.getTime()+86400000).toISOString();
  // Retrying the same start ID cannot create another attempt, even across tabs.
  await db.prepare('INSERT OR IGNORE INTO vocabulary_assessments(id,student_id,state_json,started_at,expires_at) VALUES(?,?,?,?,?)').bind(input.id,studentId,JSON.stringify(state),now,expires).run();
  return view(await rowFor(db,studentId,input.id));
}
export async function getAssessment(db,studentId,id){return view(await rowFor(db,studentId,id))}
// Called only behind requireTeacher. No review payload on student routes/history.
export async function getAssessmentReview(db,studentId,id){
  if(!uuid(studentId))throw new InputError('学生编号无效');
  const row=await rowFor(db,studentId,id),state=JSON.parse(row.state_json);
  if(!state.report)throw new InputError('测试完成后才能查看答题明细',409);
  const stages=state.recognition?[['recognition',state.recognition],['extension',state.extension]]:[['recognition',state]];
  const items=stages.flatMap(([stage,s])=>s.answers.map(a=>{
    const q=s.queue.find(q=>q.id===a.questionId);
    return {stage,sourceId:q.sourceId,contentVersion:q.contentVersion||state.version,revision:q.revision||1,word:q.word||'',prompt:q.prompt||'选择最符合的中文释义',context:q.context||'',
      band:q.band||null,dimension:q.dimension||null,options:q.options.map(o=>o.text),
      selected:a.optionId===null?null:q.options.find(o=>o.id===a.optionId)?.text,
      correctAnswer:q.options.find(o=>o.correct)?.text,result:a.optionId===null?'unknown':a.correct?'correct':'wrong'};
  }));
  return {id:row.id,report:state.report,review:{items,algorithm:state.algorithm,version:state.version,
    ruleVersion:state.extension?.reportPolicyVersion||state.algorithm+'-original',
    rules:{recognition:state.recognition?.policy||state.policy||null,extension:state.extension?.policy||null,readiness:state.extension?.reportPolicy||null}}};
}
export async function submitAssessmentAnswer(db,studentId,id,input,{onCompleted}={}){
  if(!input||typeof input.questionId!=='string'||!(input.optionId===null||typeof input.optionId==='string'))throw new InputError('答案格式无效');
  // D1 conditional update serializes same-session submissions. A retry with the
  // same question and option is idempotent; conflicting answers cannot overwrite.
  for(let retry=0;retry<3;retry++){
    const row=await rowFor(db,studentId,id),state=JSON.parse(row.state_json);
    if(!state.report&&row.expires_at<=new Date().toISOString())throw new InputError('测试已过期，请重新开始',410);
    let next;try{next=answer(state,input)}catch(error){throw new InputError(error.message,409)}
    if(next===state)return view(row);
    const result=await db.prepare('UPDATE vocabulary_assessments SET state_json=?,revision=revision+1,completed_at=? WHERE id=? AND student_id=? AND revision=?')
      .bind(JSON.stringify(next),next.completedAt,id,studentId,row.revision).run();
    // D1 may include the outbox trigger's insert in meta.changes. The guarded
    // primary-key UPDATE can affect at most one assessment; any positive count wins.
    if((result.meta?.changes??result.changes)>0){
      if(!state.report&&next.report&&onCompleted){try{await onCompleted(id)}catch{console.error('Assessment notification scheduling failed',id)}}
      return {...studentView(publicSession(id,next)),expiresAt:row.expires_at};
    }
  }
  throw new InputError('测试在另一页面更新，请恢复后继续',409);
}
export async function listAssessments(db,studentId,before=null){
  if(!uuid(studentId))throw new InputError('学生编号无效');
  if(before!==null&&(!Number.isSafeInteger(Number(before))||Number(before)<1))throw new InputError('分页位置无效');
  const rows=await db.prepare('SELECT rowid AS cursor,id,started_at,expires_at,completed_at,state_json FROM vocabulary_assessments WHERE student_id=? AND rowid<? ORDER BY rowid DESC LIMIT 21')
    .bind(studentId,before===null?Number.MAX_SAFE_INTEGER:Number(before)).all();
  const page=rows.results.slice(0,20);
  return {assessments:page.map(row=>{const state=JSON.parse(row.state_json);return {id:row.id,startedAt:row.started_at,expiresAt:row.expires_at,completedAt:row.completed_at,answered:answerCount(state),report:state.report}}),
    nextCursor:rows.results.length>20?page.at(-1).cursor:null};
}
export async function listStudentAssessments(db,studentId,before=null){
 const page=await listAssessments(db,studentId,before);
 return {...page,assessments:page.assessments.map(row=>({...row,report:studentSummary(row.report,row.completedAt)}))};
}
export async function listTeacherAssessments(db,studentId,before,env){
 const page=await listAssessments(db,studentId,before),states=await assessmentNotificationStates(db,studentId,env,page.assessments.map(r=>r.id)),config=emailReportConfiguration(env);
 return {...page,notificationConfiguration:{enabled:config.enabled,configured:config.configured},assessments:page.assessments.map(row=>({...row,notification:states.get(row.id)||{status:row.report?'historical':'not_due'}}))};
}
