import {calendar,available,binding,schedule} from './tasks.js';
import {expandRecord} from './record-parts.js';
import Study from '../../daily-study.js';
import {currentDaily,publicRelease} from './daily.js';
import {topicIndex} from './daily-topics.js';

const marker='#daily-learn=';
async function fixedStudy(db,spec){
 const current=await currentDaily(db);
 if(!current.enabled||spec.releaseId!==current.releaseId)throw new InputError('请重新加载当前发布版');
 const release=await publicRelease(db,current.releaseId);
 const entries=release.master.entries;
 try{
  const p=Study.validatePack(Study.packFor(spec,'preview'));
  const eligible=new Set(Study.selection(entries,topicIndex(entries).groups,p.topic,p.sub).map(w=>w.id));
  if(p.name.length>80||p.digest!==release.digest||!p.wordIds.every(id=>eligible.has(id)))throw Error();
  const {releaseId,digest,name,topic,sub,wordIds}=spec;
  return marker+JSON.stringify({releaseId,digest,name,topic,sub,wordIds});
 }catch{throw new InputError('认词作业范围或词条无效')}
}
function checkStudy(payload,assignmentId,hash){
 const {pack,session}=payload;
 try{
  Study.validate(session,pack);
  if(assignmentId){
   const fixed=Study.packFor(JSON.parse(hash.slice(marker.length)),assignmentId);
   if(payload.assignmentId!==assignmentId||JSON.stringify(canonical(pack))!==JSON.stringify(canonical(fixed)))throw Error();
  }else if(pack.source.type!=='user'||payload.assignmentId)throw Error();
 }catch{throw new InputError('认词作业版本、固定词单或进度不匹配')}
}
import {InputError} from './identity.js';
import {digest,issueSession} from './auth.js';

const token=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const iso=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
const id=value=>typeof value==='string'&&value.length>0&&value.length<=180&&/^[\w:./@-]+$/.test(value);
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));return value}
function preset(value){if(typeof value!=='string'||value.length>16000||!/^#preset=[A-Za-z0-9._~-]+$/.test(value))throw new InputError('练习链接格式无效');return value}

import Links from '../../preset-links.js';
import Practice from '../../practice-core.js';

// Legacy assignments are opaque, including pre-codec tokens.
async function releasePlan(db,hash,creating=false){
 if(!hash.startsWith('#preset='))return;
 let version;
 try{
  const raw=hash.slice(8).split('.')[0].replace(/-/g,'+').replace(/_/g,'/');
  version=JSON.parse(atob(raw)).v;
 }catch{return}
 if(version!==8)return;
 try{
  const p=await Links.readHash(hash);
  if(creating&&(await currentDaily(db)).releaseId!==p.releaseId)throw Error();
  const pool=Links.releasedPool(p,await publicRelease(db,p.releaseId));
  return {p,questions:new Map(pool.map(q=>[q.id,q]))};
 }catch{throw new InputError('发布版或选题范围无效，请重新核对')}
}
function verifyPlan({p,questions},kind,assignmentId,data){
 const ids=data.planned_question_ids,answers=data.answers;
 try{
  if(kind!=='daily'||data.assignmentId!==assignmentId||data.release_id!==p.releaseId||
     data.question_type!==Practice.TYPES.recognition||data.library_id!=='daily-common-v3'||data.source!=='assignment'||
     !Array.isArray(ids)||new Set(ids).size!==ids.length||!ids.every(id=>questions.has(id))||
     (p.q?JSON.stringify(ids)!==JSON.stringify(p.q):ids.length!==p.n)||
     !Array.isArray(answers)||!answers.length||answers.length>ids.length||data.finished!==(answers.length===ids.length))throw Error();
  answers.forEach((a,i)=>{
   const q=questions.get(ids[i]),options=a.displayed_options.map(o=>q.options.find(v=>v.id===o.id));
   if(new Set(options).size!==q.options.length||options.length!==q.options.length||!iso(a.completed_at))throw Error();
   const grade=Practice.grade(q,a.selected_option_ids);
   const expected={...Practice.snapshot(q,options,grade,a.completed_at),skipped:!grade.selected_option_ids.length};
   if(JSON.stringify(canonical(expected))!==JSON.stringify(canonical(a)))throw Error();
  });
 }catch{throw new InputError('作业计划、答案快照或选项不匹配')}
}

export async function createAssignment(db,body,enabled=false){
 if(!id(body?.studentId)||!/^[0-9a-f-]{36}$/i.test(body.studentId))throw new InputError('请选择有效的学生');
 const hash=body.dailyStudy?await fixedStudy(db,body.dailyStudy):preset(body.presetHash),days=body.expiresInDays??30;
 await releasePlan(db,hash,true);
 if(!Number.isInteger(days)||days<1||days>90)throw new InputError('链接有效期需在 1–90 天之间');
 const student=await db.prepare('SELECT id FROM students WHERE id=? AND status=?').bind(body.studentId,'active').first();
 if(!student)throw new InputError('学生不存在或已停用',404);
 const value=token(),assignmentId=crypto.randomUUID(),now=new Date();
 const insert=db.prepare('INSERT INTO assignments(id,token_hash,student_id,preset_hash,created_at,expires_at) VALUES(?,?,?,?,?,?)').bind(assignmentId,await digest(value),student.id,hash,now.toISOString(),new Date(now.getTime()+days*86400000).toISOString());
 if(body.schedule){
  if(!enabled)throw new InputError('排期功能尚未开启');
  await schedule(db,{id:assignmentId,student_id:student.id,preset_hash:hash,expires_at:new Date(+now+days*86400000).toISOString()},body.schedule,[insert]);
 }else await insert.run();
 return {id:assignmentId,token:value,expiresAt:new Date(now.getTime()+days*86400000).toISOString()};
}
export async function openAssignment(db,value,enabled=false){
 if(typeof value!=='string'||! /^[A-Za-z0-9_-]{40,64}$/.test(value))throw new InputError('作业链接无效',404);
 const row=await db.prepare('SELECT a.id,a.student_id,a.preset_hash,a.expires_at,s.display_name FROM assignments a JOIN students s ON s.id=a.student_id WHERE a.token_hash=? AND a.expires_at>? AND a.revoked_at IS NULL AND s.status=?').bind(await digest(value),new Date().toISOString(),'active').first();
 if(!row)throw new InputError('作业链接已过期或不可用',404);
 const alias=await db.prepare('SELECT normalized_alias FROM student_aliases WHERE student_id=? AND active=1 ORDER BY normalized_alias LIMIT 1').bind(row.student_id).first();
 if(!alias)throw new InputError('该学生没有有效的 Student ID',404);
 const session=await issueSession(db,row.student_id);
 return {...(enabled?{...calendar(),tasks:await available(db,row)}:{}),assignmentId:row.id,presetHash:row.preset_hash,student:{id:row.student_id,displayName:row.display_name},alias:alias.normalized_alias,...session};
}

import legacyRecognition from '../../data/recognition_v3_pilot.json' with {type:'json'};
import legacySynonym from '../../data/synonyms_v3_questions.json' with {type:'json'};

async function verifyRetry(db,student,job,d,plan){
 const fail=()=>{throw new InputError('纠错来源、题目或答案不匹配')};
 const load=async key=>{
  if(!id(key)||key===d.id)fail();
  const row=await db.prepare("SELECT record_id,payload_json,assignment_id FROM student_records WHERE student_id=? AND kind='daily' AND record_id=?").bind(student,key).first();
  if(!row)throw new InputError('上一轮尚未同步，稍后重试',424);
  if(row.assignment_id!==job)fail();
  await expandRecord(db,student,row);
  const a=JSON.parse(row.payload_json);
  if(a.id!==key||['source','release_id','question_type','library_id'].some(k=>(d[k]??null)!==(a[k]??null)))fail();
  return a;
 };
 if((d.assignmentId??null)!==job)fail();
 const parent=await load(d.parent_attempt_id),root=parent.id===d.root_attempt_id?parent:await load(d.root_attempt_id);
 if(root.attempt_type==='retry_wrong'||(parent.attempt_type==='retry_wrong'?parent.root_attempt_id:parent.id)!==root.id)fail();
 const ids=d.planned_question_ids,missed=new Set(parent.answers.filter(a=>a.correct===false||a.skipped).map(a=>a.question_id));
 if(!Array.isArray(ids)||ids.length!==missed.size||new Set(ids).size!==ids.length||ids.some(x=>!missed.has(x)))fail();
 if(plan)return verifyPlan({...plan,p:{...plan.p,q:ids}},'daily',job,d);
 const bank=d.release_id?(await publicRelease(db,d.release_id)).recognition:d.question_type===Practice.TYPES.recognition?legacyRecognition:legacySynonym;
 const questions=new Map(bank.questions.map(q=>[q.id,q]));
 if(!Array.isArray(d.answers)||!d.answers.length||d.answers.length>ids.length||d.finished!==(ids.length===d.answers.length))fail();
 try{
  for(const a of parent.answers){
   const q=questions.get(a.question_id);
   if(!q||q.question_type!==d.question_type||a.question_version!==(q.question_version||1)||
      Practice.grade(q,a.selected_option_ids).correct!==a.correct||!!a.skipped!==!a.selected_option_ids.length)fail();
  }
  for(const [i,a] of d.answers.entries()){
   const q=questions.get(ids[i]),options=a.displayed_options.map(o=>q.options.find(v=>v.id===o.id));
   if(options.length!==q.options.length||new Set(options).size!==options.length||!iso(a.completed_at))fail();
   const grade=Practice.grade(q,a.selected_option_ids);
   const expected={...Practice.snapshot(q,options,grade,a.completed_at),skipped:!grade.selected_option_ids.length};
   if(JSON.stringify(canonical(a))!==JSON.stringify(canonical(expected)))fail();
  }
 }catch{fail()}
}

export async function putRecord(db,studentId,input,chunked=false,enabled=false){
 const kind=input?.kind,payload=input?.payload,recordId=input?.id,assignmentId=input?.assignmentId??null;
 if(!['session','check','daily'].includes(kind)||!id(recordId)||!payload||typeof payload!=='object'||Array.isArray(payload))throw new InputError('学习记录格式无效');
 let hashSpec='';
 if(assignmentId!==null){
  if(!id(assignmentId))throw new InputError('作业编号无效');
  const assigned=await db.prepare('SELECT id,expires_at,revoked_at,preset_hash FROM assignments WHERE id=? AND student_id=?').bind(assignmentId,studentId).first();
  if(!assigned)throw new InputError('作业与当前学生不匹配',403);
  hashSpec=assigned.preset_hash||'';
  if(assigned.revoked_at||assigned.expires_at<=new Date().toISOString())throw new InputError('作业已撤销或到期，未接收本次提交；请联系老师',410);
 }
 const plan=await releasePlan(db,hashSpec);
 if(payload.attempt_type==='retry_wrong'){
  if(kind!=='daily')throw new InputError('纠错类型无效');
  await verifyRetry(db,studentId,assignmentId,payload,plan);
 }else{
  if(payload.parent_attempt_id||payload.root_attempt_id)throw new InputError('纠错标记缺失');
  if(plan)verifyPlan(plan,kind,assignmentId,payload);
 }
 if(hashSpec.startsWith(marker)||Study.is(payload.pack)){
  if(kind!=='session'||(assignmentId&&!hashSpec.startsWith(marker)))throw new InputError('作业类型不匹配');
  checkStudy(payload,assignmentId,hashSpec);
 }
 const expected=kind==='session'?payload.session?.id:kind==='check'?payload.attempt?.id:payload.id;
 const timestamp=kind==='session'?payload.session?.updatedAt:kind==='check'?payload.attempt?.completedAt:payload.completed_at;
 if(expected!==recordId||!iso(timestamp))throw new InputError('学习记录编号或时间无效');
 if(kind==='session'&&payload.session?.profileId!==studentId||kind==='check'&&payload.attempt?.identity?.userId!==studentId)throw new InputError('学习记录与当前学生不匹配',403);
 if(kind==='check'&&(!['completed','abandoned'].includes(payload.attempt.status)||!Array.isArray(payload.answers)))throw new InputError('只能提交已结束的检查记录');
 if(kind==='daily'&&!Array.isArray(payload.answers))throw new InputError('选择题记录缺少答案');
 const json=JSON.stringify(canonical(payload));if(!chunked&&json.length>180000)throw new InputError('学习记录过大',413);
 const hash=await digest(json);
 const taskId=enabled?await binding(db,studentId,assignmentId,kind,payload):null;
 const prior=await db.prepare('SELECT payload_hash,updated_at,assignment_id'+(enabled?',task_id':'')+' FROM student_records WHERE student_id=? AND kind=? AND record_id=?').bind(studentId,kind,recordId).first();
 if(prior){
  if(prior.payload_hash===hash&&prior.assignment_id===assignmentId)return {saved:false,duplicate:true};
  if(enabled&&prior.task_id!==taskId)throw new InputError('不能更换任务日期',409);
  if(('baseHash' in input&&input.baseHash!==prior.payload_hash)||kind!=='session'||prior.assignment_id!==assignmentId||timestamp<=prior.updated_at)throw new InputError('同一记录编号的内容冲突',409);
  const updated=await db.prepare('UPDATE student_records SET payload_json=?,payload_hash=?,updated_at=? WHERE student_id=? AND kind=? AND record_id=? AND updated_at<? AND payload_hash=?').bind(json,hash,timestamp,studentId,kind,recordId,timestamp,prior.payload_hash).run();
  if((updated?.meta?.changes??updated?.changes)===0)throw new InputError('进度已被其他设备更新，请重新同步',409);
  return {saved:true,duplicate:false};
 }
 try{
  const insert='INSERT INTO student_records(student_id,kind,record_id,payload_json,payload_hash,updated_at,assignment_id'+(taskId?',task_id':'')+') ';
  const args=[studentId,kind,recordId,chunked?'null':json,hash,timestamp,assignmentId];
  if(taskId)args.push(taskId);
  const marks=args.map(()=>'?').join(',');
  if(chunked){
   const written=await db.prepare(insert+"SELECT "+marks+" WHERE (SELECT COUNT(*) FROM record_parts WHERE student_id=? AND record_id=? AND checksum=? AND total=?)=?")
    .bind(...args,studentId,recordId,chunked.checksum,chunked.total,chunked.total).run();
   if(!(written.meta?.changes??written.changes))throw new InputError('请补传缺失批次',503);
  }else await db.prepare(insert+'VALUES('+marks+')').bind(...args).run();
 }
 catch(error){if(error instanceof InputError)throw error;const concurrent=await db.prepare('SELECT payload_hash,assignment_id FROM student_records WHERE student_id=? AND kind=? AND record_id=?').bind(studentId,kind,recordId).first();if(concurrent?.payload_hash===hash&&concurrent.assignment_id===assignmentId)return {saved:false,duplicate:true};throw new InputError('同一记录编号的内容冲突',409)}
 return {saved:true,duplicate:false};
}
async function pageRows(db,student,rows,limit){
 const page=[];let bytes=0;
 for(const row of rows.slice(0,limit)){
  if(page.length&&(row.payload_json==='null'||bytes+row.payload_json.length*3>1500000))break;
  await expandRecord(db,student,row);
  page.push(row);bytes+=row.payload_json.length*3;
  if(bytes>1500000)break;
 }
 return page;
}
const envelope=row=>({kind:row.kind,id:row.record_id,payload:JSON.parse(row.payload_json),assignmentId:row.assignment_id,updatedAt:row.updated_at,hash:row.payload_hash});
export async function jobProgress(db,student,job,task=null){
 const a=await db.prepare('SELECT expires_at,revoked_at FROM assignments WHERE student_id=? AND id=?').bind(student,job).first();
 if(!a)throw new InputError('作业与当前学生不匹配',403);
 if(a.revoked_at||a.expires_at<=new Date().toISOString())throw new InputError('作业已撤销或过期，请联系老师',410);
 if(task)await binding(db,student,job,'session',{taskId:task});
 const rows=(await db.prepare("SELECT * FROM student_records WHERE student_id=? AND assignment_id=? AND kind='session' AND json_extract(payload_json,'$.taskId') IS ? ORDER BY updated_at DESC").bind(student,job,task).all()).results;
 return {records:rows.filter(r=>(r.task_id||null)===task).map(envelope)};
}
export async function changesSince(db,student,after,upper=null){
 const max=(await db.prepare('SELECT COALESCE(MAX(seq),0) AS n FROM record_changes WHERE student_id=?').bind(student).first()).n;
 const high=upper??max;
 if(!Number.isSafeInteger(high)||!Number.isSafeInteger(after)||after<0||high>max||after>high)throw new InputError('游标失效，请重新同步',416);
 const rows=(await db.prepare('SELECT c.seq AS cursor,r.kind,r.record_id,r.payload_hash,r.payload_json,r.updated_at,r.assignment_id FROM record_changes c JOIN student_records r USING(student_id,kind,record_id) WHERE c.student_id=? AND c.seq>? AND c.seq<=? ORDER BY c.seq LIMIT 101').bind(student,after,high).all()).results;
 const page=await pageRows(db,student,rows,100);
 return {records:page.map(envelope),high,nextCursor:page.length<rows.length?page.at(-1).cursor:null};
}
export async function listRecords(db,studentId,after=0){
 if(!Number.isSafeInteger(after)||after<0)throw new InputError('分页位置无效');
 const rows=(await db.prepare('SELECT rowid AS cursor,kind,record_id,payload_json,updated_at,assignment_id FROM student_records WHERE student_id=? AND rowid>? ORDER BY rowid LIMIT 101').bind(studentId,after).all()).results;
 const page=await pageRows(db,studentId,rows,100);return {records:page.map(row=>({kind:row.kind,id:row.record_id,payload:JSON.parse(row.payload_json),assignmentId:row.assignment_id,updatedAt:row.updated_at})),nextCursor:rows.length>page.length?page[page.length-1].cursor:null};
}

// Teacher reads are deliberately separate from student bearer-token reads. A cursor
// moves backwards through immutable rowids, so checkpoint updates do not reshuffle pages.
export async function listTeacherRecords(db,{studentId,assignmentId=null,before=Number.MAX_SAFE_INTEGER}){
 if(typeof studentId!=='string'||!/^[0-9a-f-]{36}$/i.test(studentId))throw new InputError('请选择有效的学生');
 if(assignmentId!==null&&(typeof assignmentId!=='string'||!/^[0-9a-f-]{36}$/i.test(assignmentId)))throw new InputError('作业编号无效');
 if(!Number.isSafeInteger(before)||before<1)throw new InputError('分页位置无效');
 const student=await db.prepare('SELECT id,display_name,status FROM students WHERE id=?').bind(studentId).first();
 if(!student)throw new InputError('找不到该学生',404);
 if(assignmentId){const assigned=await db.prepare('SELECT id FROM assignments WHERE id=? AND student_id=?').bind(assignmentId,studentId).first();if(!assigned)throw new InputError('作业与学生不匹配',404)}
 const sql='SELECT rowid AS cursor,kind,record_id,payload_json,updated_at,assignment_id FROM student_records WHERE student_id=? AND rowid<?'+(assignmentId?' AND assignment_id=?':'')+' ORDER BY rowid DESC LIMIT 26';
 const args=assignmentId?[studentId,before,assignmentId]:[studentId,before];
 const rows=(await db.prepare(sql).bind(...args).all()).results,page=await pageRows(db,studentId,rows,25);
 const records=page.map(row=>({kind:row.kind,id:row.record_id,payload:JSON.parse(row.payload_json),assignmentId:row.assignment_id,updatedAt:row.updated_at}));
 const releases=new Map();
 for(const record of records){
  const {pack,session}=record.payload;
  if(record.kind!=='session'||!Study.is(pack))continue;
  const version=pack.libraryVersion;
  if(!releases.has(version))releases.set(version,await publicRelease(db,version).catch(()=>null));
  const release=releases.get(version);
  record.study=release?.digest===pack.digest?Study.report(session,pack,release.master.entries):{summary:'原版本暂不可用，请稍后重试',pending:[]};
 }
 return {student:{id:student.id,displayName:student.display_name,status:student.status},records,nextCursor:rows.length>page.length?page[page.length-1].cursor:null};
}
export async function listTeacherAssignments(db,studentId){
 if(typeof studentId!=='string'||!/^[0-9a-f-]{36}$/i.test(studentId))throw new InputError('请选择有效的学生');
 const student=await db.prepare('SELECT id FROM students WHERE id=?').bind(studentId).first();if(!student)throw new InputError('找不到该学生',404);
 const rows=(await db.prepare('SELECT id,created_at,expires_at,revoked_at FROM assignments WHERE student_id=? ORDER BY created_at DESC,id DESC LIMIT 200').bind(studentId).all()).results;
 return rows.map(row=>({id:row.id,createdAt:row.created_at,expiresAt:row.expires_at,revokedAt:row.revoked_at,status:row.revoked_at?'revoked':row.expires_at<=new Date().toISOString()?'expired':'active'}));
}

export async function updateAssignment(db,assignmentId,input,enabled=false){
 if(typeof assignmentId!=='string'||!/^[0-9a-f-]{36}$/i.test(assignmentId))throw new InputError('作业编号无效');
 if(!input||typeof input!=='object'||Array.isArray(input))throw new InputError('作业设置无效');
 const row=await db.prepare('SELECT id,revoked_at FROM assignments WHERE id=?').bind(assignmentId).first();
 if(!row)throw new InputError('找不到该作业',404);
 const now=new Date();
 if(input.schedule&&enabled)return schedule(db,await db.prepare('SELECT * FROM assignments WHERE id=?').bind(assignmentId).first(),input.schedule);
 if(input.revoke===true&&Object.keys(input).length===1){
  await db.prepare('UPDATE assignments SET revoked_at=COALESCE(revoked_at,?) WHERE id=?').bind(now.toISOString(),assignmentId).run();
 }else if(Object.keys(input).length===1&&iso(input.expiresAt)){
  if(row.revoked_at)throw new InputError('已撤销的作业不能恢复，请生成新链接',409);
  const end=Date.parse(input.expiresAt);
  if(enabled&&await db.prepare('SELECT 1 FROM homework WHERE assignment_id=? AND cancelled=0 AND deadline>? LIMIT 1').bind(assignmentId,input.expiresAt).first())throw new InputError('请先调整超出有效期的排期');
  if(end<=now.getTime()||end>now.getTime()+90*86400000)throw new InputError('到期时间须晚于现在且不超过 90 天');
  await db.prepare('UPDATE assignments SET expires_at=? WHERE id=? AND revoked_at IS NULL').bind(input.expiresAt,assignmentId).run();
 }else throw new InputError('请选择撤销或有效的到期时间');
 const updated=await db.prepare('SELECT expires_at,revoked_at FROM assignments WHERE id=?').bind(assignmentId).first();
 return {id:assignmentId,expiresAt:updated.expires_at,revokedAt:updated.revoked_at};
}

