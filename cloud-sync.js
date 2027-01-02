/* PR15-B: scoped local records are the retry queue; server facts are per Student UUID. */
(function(root){
'use strict';
if(document.body.dataset.teacher==='true')return;
const identity=()=>root.WordStudentIdentity,storage=()=>identity()?.storage;
const PREFIX='word-check.learn.v1.',DAILY=root.WordCheckPracticeCore;
let owner, retryTimer, delay=2000;
const encoder=new TextEncoder(), route='/api/student/records', states=new Map();
const size=text=>encoder.encode(text).length;
const guard=()=>{if(!owner||identity()?.mode!=='named'||identity().current?.id!==owner||!identity().token)throw Object.assign(Error('请重新验证身份'),{status:401})};
function download(record){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));
 a.download='word-check-record.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function localResult(node,attempt,saved){
 const student=identity()?.current?.id;
 node.dataset.attempt=attempt.id;
 if(saved)return;
 node.textContent='尚未保存，请先导出本轮，恢复存储后重试。';
 for(const [label,action] of [['导出本轮',()=>download(attempt)],['重试保存',()=>{
  if(student!==identity()?.current?.id)return;
  if(DAILY.saveAttempt(storage()||root.localStorage,attempt)){node.textContent='本轮已保存到本机。';queue()}
 }]]){
  const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=action;node.append(button);
 }
}
let chain=Promise.resolve(),scheduled=null,lastError='',synced=false,panels=[];
function attach(){panels=['learnCards','learnSetup','learnSummary','results','v3Results'].map(id=>document.getElementById(id)).filter(Boolean);for(const panel of panels){if(panel.querySelector('[data-cloud-status]'))continue;const note=document.createElement('p'),retry=document.createElement('button');note.className='small';note.setAttribute('role','status');note.dataset.cloudStatus='';retry.type='button';retry.className='text-button';retry.textContent='重试提交';retry.hidden=true;retry.onclick=()=>queue();panel.append(note,retry);if(identity()?.mode==='named'){
 const reset=document.createElement('button');reset.type='button';reset.className='text-button';reset.textContent='重新同步';
 reset.onclick=()=>{storage().removeItem('sync.cursor');queue()};panel.append(reset)
}}}
attach();document.addEventListener('DOMContentLoaded',attach);
function paint(message='',failed=false){for(const panel of panels){const note=panel.querySelector('[data-cloud-status]'),retry=note?.nextElementSibling;if(note)note.textContent=message;if(retry)retry.hidden=!failed}}
async function request(method,path,payload){const ctrl=identity();if(ctrl?.mode!=='named'||!ctrl.token)throw Error('学生身份尚未验证，记录仍在本机。');
 guard();const response=await root.fetch(ctrl.apiBase+path,{method,signal:root.AbortSignal?.timeout?.(25000),headers:{Authorization:'Bearer '+ctrl.token,...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
 let data;try{data=await response.json()}catch{if(response.ok)throw Error('服务端响应无效');data={}} guard();
 if(!response.ok){const error=Error(data.error||'提交失败 (HTTP '+response.status+')');error.status=response.status;throw error}return data;
}
function readLocal(pending=null){
 const s=storage(),records=[];
 const keys=pending?[...pending].filter(k=>!k.startsWith('daily:')).map(k=>PREFIX+k.replace(':','.')):s.keys?.()||Array.from({length:s.length},(_,i)=>s.key(i));
 for(const key of keys){if(!key?.startsWith(PREFIX+'session.')&&!key?.startsWith(PREFIX+'check.'))continue;
  try{const b=JSON.parse(s.getItem(key)),kind=key.startsWith(PREFIX+'session.')?'session':'check';
   if(kind==='session'){root.WordLearnCore.validateSession(b.session,b.pack);if(b.session.profileId!==identity().current.id)continue;records.push({kind,id:b.session.id,payload:b,assignmentId:b.assignmentId||null})}
   else{root.WordPracticeRecords.validateAttempt(b.attempt);if(b.attempt.status==='in_progress'||b.attempt.identity.userId!==identity().current.id)continue;b.answers.forEach(a=>root.WordPracticeRecords.validateAnswer(a,b.attempt));records.push({kind,id:b.attempt.id,payload:b,assignmentId:b.assignmentId||null})}
  }catch{}
 }
 const daily=pending&&![...pending].some(k=>k.startsWith('daily:'))?{store:{attempts:[]}}:DAILY.readStoreDetailed(s);if(daily.warning)throw Error(daily.warning);
 for(const attempt of daily.store.attempts)if(!pending||pending.has('daily:'+attempt.id))records.push({kind:'daily',id:attempt.id,payload:attempt,assignmentId:attempt.assignmentId||null});
 const byId=new Map(records.filter(r=>r.kind==='daily').map(r=>[r.id,r])),seen=new Set(),ordered=[];
 function visit(r){
  if(!r||seen.has(r))return;
  seen.add(r);
  if(r.kind==='daily')visit(byId.get(r.payload.parent_attempt_id));
  ordered.push(r);
 }
 records.forEach(visit);
 return ordered;
}
const cursorKey='sync.cursor';
async function remoteRecords(start){
 let after=start,high=null,result=[];
 for(;;){
  const path=route+'?after='+after+'&changes=1'+(high===null?'':'&high='+high);
  const data=await request('GET',path),rows=data.records;
  if(!Array.isArray(rows))throw Error('云端记录列表无效');
  if(data.high===undefined&&start){storage().removeItem(cursorKey);return remoteRecords(0)}
  high=data.high??null;
  result.push(...rows);
  if(data.nextCursor===null)return {rows:result,high};
  if(!Number.isSafeInteger(data.nextCursor)||data.nextCursor<=after)throw Error('云端分页位置无效');
  after=data.nextCursor;
 }
}
let recoveryData,progressEpoch=0;
const inScope=(r,job,task)=>r.assignmentId===job&&(r.payload?.taskId||null)===(task||null);
async function checkProgress(student,job,task=null){
 const epoch=++progressEpoch;recoveryData=null;
 const ctrl=identity();
 if(!student||!job||ctrl.current?.id!==student||ctrl.assignmentId!==job||(ctrl.taskId||null)!==task||!ctrl.token)throw Error('请重新验证学生身份');
 owner=student;
 let data;
 try{data=await request('GET',route+'?job='+encodeURIComponent(job)+(task?'&task='+encodeURIComponent(task):''))}
 catch(e){
  if(e.status===401||e.status===403)throw Error('请重新验证身份');
  if(e.status===410)throw e;
  throw Error('网络或服务暂时不可用，无法核验本次进度，请重新读取');
 }
 if(epoch!==progressEpoch||identity()!==ctrl||ctrl.current?.id!==student||(ctrl.taskId||null)!==task||!Array.isArray(data.records)||ctrl.assignmentId!==job)throw Error('无法确认本次作业，请重新打开');
 const rows=data.records.filter(r=>inScope(r,job,task)&&r.kind==='session');
 if(rows.some(r=>r.payload?.session?.profileId!==student||r.payload.assignmentId&&r.payload.assignmentId!==job))throw Error('作业进度身份不匹配，请重新验证');
 const local=readLocal(storage().keys?new Set(storage().keys().filter(k=>k.startsWith(PREFIX+'session.')).map(k=>'session:'+k.slice((PREFIX+'session.').length))):null).filter(r=>r.kind==='session'&&inScope(r,job,task));
 recoveryData={student,job,task,local,rows};
 for(const r of local){
  const status=JSON.parse(storage().getItem('wordcheck.sync.'+student+'.session:'+r.id)||'null');
  if(status?.state==='blocked')throw Error(status.error+'，请先导出并重新核对');
  if(r.payload.session.status==='in_progress'&&rows.some(v=>v.id!==r.id&&v.payload.session.status==='in_progress'))throw Error('本次作业在不同设备有多份进度，请导出核对');
 }
 hydrate(rows);
 recoveryData=null;
}
function recovery(panel){
 const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;panel.append(b)};
 button('重新读取',()=>root.location.reload());
 if(recoveryData&&recoveryData.student===identity()?.current?.id&&recoveryData.job===identity().assignmentId&&recoveryData.task===(identity().taskId||null))button('导出两份进度',()=>download(recoveryData));
}
function hydrate(rows){const s=storage();for(const row of rows){
  if(row.kind==='session'){
   const key=PREFIX+'session.'+row.id,raw=s.getItem(key);let local=null;try{local=JSON.parse(raw)}catch{}
   root.WordLearnCore.validateSession(row.payload.session,row.payload.pack);
   if(row.payload.session.profileId!==identity().current.id)continue;
   const hashKey='sync.base.'+row.id,base=s.getItem(hashKey),pending=s.getItem('pending.session:'+row.id);
   if(local&&JSON.stringify(canonical(local))!==JSON.stringify(canonical(row.payload))){
    if((local.taskId||null)!==(row.payload.taskId||null)||(local.assignmentId||null)!==(row.assignmentId||null))throw Error('进度归属冲突');
    if(pending&&base&&base!==row.hash||local.session.updatedAt===row.payload.session.updatedAt)throw Error('本次学习进度有冲突，请导出核对');
    if(local.session.updatedAt>row.payload.session.updatedAt){
     if(row.hash)s.setItem(hashKey,row.hash);
     continue;
    }
    if(pending)throw Error('其他设备已更新，本机进度仍未提交，请导出核对');
   }
   if(!local||row.payload.session.updatedAt>local.session?.updatedAt){s.setItem(key,JSON.stringify(row.payload));if(!s.getItem(PREFIX+'active')&&row.payload.session.status==='in_progress')s.setItem(PREFIX+'active',JSON.stringify(row.id))}
   if(row.hash)s.setItem(hashKey,row.hash);
  }else if(row.kind==='check'){
   const key=PREFIX+'check.'+row.id;if(s.getItem(key)!==null)continue;
   root.WordPracticeRecords.validateAttempt(row.payload.attempt);if(row.payload.attempt.identity.userId!==identity().current.id)continue;
   row.payload.answers.forEach(a=>root.WordPracticeRecords.validateAnswer(a,row.payload.attempt));s.setItem(key,JSON.stringify(row.payload));
  }else if(row.kind==='daily'){
   const local=DAILY.readStoreDetailed(s);if(local.warning)throw Error(local.warning);
   const prior=local.store.attempts.find(a=>a.id===row.id);
   if(prior){if(JSON.stringify(canonical(prior))!==JSON.stringify(canonical(row.payload)))throw Error('相同选择题编号有不同记录；请先导出本机备份');continue}
   if(!DAILY.saveAttempt(s,row.payload,true))throw Error('选择题历史无法合并；请先导出本机备份');
  }
 }}
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));return value}
async function checksum(raw){
 return Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',encoder.encode(raw))),n=>n.toString(16).padStart(2,'0')).join('');
}
async function upload(record){
 const raw=JSON.stringify(record);
 if(JSON.stringify(record.payload).length<=175000&&raw.length<=190000&&size(raw)<=190000){
  try{return await request('POST',route,record)}catch(e){if(e.status!==413)throw e}
 }
 if(record.kind!=='daily')throw Object.assign(Error('该记录超限，请导出'),{status:413});
 paint('正在分批上传，完成前请保留本机记录。');
 const chunks=[];let start=0;
 while(start<raw.length){
  let end=Math.min(start+115000,raw.length);
  while(size(JSON.stringify(raw.slice(start,end)))>125000)end=start+Math.floor((end-start)*0.8);
  if(end<raw.length&&/[\uD800-\uDBFF]/.test(raw[end-1]))end--;
  chunks.push(raw.slice(start,end));start=end;
 }
 const meta={id:record.id,total:chunks.length,checksum:await checksum(raw)};
 const send=async fields=>{
  try{return await request('POST',route+'/parts',{...meta,...fields})}
  catch(e){if(e.status===404)throw Error('服务端尚未支持分批上传');throw e}
 };
 const {parts}=await send({op:'status'});
 if(!Array.isArray(parts))throw Error('服务端尚未支持分批上传');
 for(const [part,data] of chunks.entries())if(!parts.includes(part))await send({op:'part',part,data});
 return send({op:'finish'});
}
function candidates(attempt,history){
 const ids=attempt.planned_question_ids;
 if(!attempt.assignmentId||attempt.parent_attempt_id||!Array.isArray(ids)||!ids.length||!attempt.answers?.length)return [];
 return history.filter(a=>{
  if(a.id===attempt.id||a.completed_at>attempt.started_at||a.assignmentId!==attempt.assignmentId||
    a.release_id!==attempt.release_id||a.question_type!==attempt.question_type||a.library_id!==attempt.library_id||a.source!==attempt.source)return false;
  const wrong=new Map(a.answers.filter(x=>!x.correct||x.skipped).map(x=>[x.question_id,x]));
  return wrong.size===ids.length&&new Set(ids).size===ids.length&&ids.every(id=>wrong.has(id))&&attempt.answers.every((x,i)=>{
   const y=wrong.get(x.question_id);
   return x.question_id===ids[i]&&y&&x.question_version===y.question_version&&x.sense_id===y.sense_id&&x.word_id===y.word_id;
  });
 });
}
function repair(box,record){
 const a=record.payload,store=storage(),student=owner,flag='sync.relinked.'+record.id;
 if(record.kind!=='daily'||!a.assignmentId||a.parent_attempt_id||!Array.isArray(a.answers)||!a.answers.length)return;
 const inspect=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('p');
 summary.textContent='查看原记录与重新关联';body.textContent=a.completed_at+' · '+a.answers.map(x=>x.prompt).join('、');
 inspect.append(summary,body);box.append(inspect);
 const button=document.createElement('button');button.type='button';button.textContent='核对来源';inspect.append(button);
 button.onclick=async()=>{
  try{
   guard();if(owner!==student)throw Error('请重新验证身份');
   const all=await remoteRecords(0);
   const matches=candidates(a,all.rows.filter(r=>r.kind==='daily'&&r.assignmentId===a.assignmentId).map(r=>r.payload));
   if(matches.length!==1)throw Error('找到 '+matches.length+' 个可能来源，无法唯一确认，请导出核对。');
   const parent=matches[0];
   if(!root.confirm('确认关联到 '+parent.completed_at+' 的错题？将另存纠错副本并保留本机原件。'))return;
   const copy={...a,id:store.getItem(flag)||root.crypto.randomUUID(),attempt_type:'retry_wrong',parent_attempt_id:parent.id,root_attempt_id:parent.root_attempt_id||parent.id};
   store.setItem(flag,copy.id);
   await upload({...record,id:copy.id,payload:copy});
   store.setItem(flag+'.done','1');button.textContent='已关联';button.disabled=true;queue();
  }catch(e){body.textContent=e.message}
 };
}
function showIssues(issues){
 for(const panel of panels){
  panel.querySelector('[data-issues]')?.remove();
  if(!issues.length)continue;
  const box=document.createElement('details'),title=document.createElement('summary');
  box.dataset.issues='';title.textContent='查看原因与导出记录';box.append(title);
  for(const {record,error} of issues){
   const b=document.createElement('button');b.type='button';b.textContent=record.id+' · '+error+' · 导出';
   b.onclick=()=>download(record);box.append(b);repair(box,record);
  }
  panel.append(box);
 }
}
async function perform(){
 const ctrl=identity();if(ctrl?.mode!=='named')return {status:'guest'};
 if(ctrl.ready)await ctrl.ready;if(root.WordAssignedReady)await root.WordAssignedReady;
 owner=ctrl.current?.id;guard();
 const disk=storage(),raw=disk.getItem?.(cursorKey)??null,initial=raw===null||raw==='0';
 let data;
 try{data=await remoteRecords(Number(raw))}catch(e){if(e.status===416)disk.removeItem(cursorKey);throw e}
 const {rows,high}=data;guard();
 const delta=high!==null&&disk.keys;
 const dirty=delta?new Map(disk.keys().filter(k=>k.startsWith('pending.')).map(k=>[k.slice(8),disk.getItem(k)])):null;
 const changed=delta&&!initial?new Set(dirty.keys()):null;
 if(delta&&initial&&disk.getItem(cursorKey)===null)disk.setItem(cursorKey,'0');

 const issues=[];let pending=0,ok=0,unread=false;
 const current=[];
 for(const row of rows)try{hydrate([row])}catch(e){unread=true;issues.push({record:row,error:e.message})}
 const remoteById=new Map(rows.map(row=>[row.kind+':'+row.id,row]));
 const localRows=readLocal(changed);
 for(const record of localRows){
  guard();
  const key=record.kind+':'+record.id,remote=remoteById.get(key),store=storage();
  if(record.kind==='daily'&&store.getItem?.('sync.relinked.'+record.id+'.done'))continue;
  const statusKey='wordcheck.sync.'+owner+'.'+key;
  const version=root.crypto?.subtle?await checksum(JSON.stringify(canonical(record))):record.payload.session?.updatedAt||record.id;
  let prior=states.get(statusKey);
  try{prior=JSON.parse(store.getItem(statusKey))||prior}catch{}
  let result={version,state:'synced'};
  const same=remote&&JSON.stringify(canonical(record.payload))===JSON.stringify(canonical(remote.payload))&&
    (record.assignmentId===remote.assignmentId||(record.assignmentId===null&&record.payload.assignmentId===undefined));
  if(!same){
   guard();
   if(prior?.version===version&&prior.state==='blocked')result=prior;
   else if(record.payload.parent_attempt_id&&states.get('wordcheck.sync.'+owner+'.daily:'+record.payload.parent_attempt_id)?.state==='blocked')result={version,state:'blocked',error:'上一轮未被接收，请核对原记录'};
   else if(issues.some(i=>i.record.id===record.id&&i.record.kind===record.kind))result={version,state:'blocked',error:'请导出核对冲突'};
   else try{
    const session=record.kind==='session',previous=session&&store.getItem('sync.base.'+record.id);
    await upload(session&&delta?{...record,baseHash:previous||null}:record);
    if(session&&delta)store.setItem('sync.base.'+record.id,await checksum(JSON.stringify(canonical(record.payload))));
   }catch(e){
    if([401,403].includes(e.status))throw Error('请重新验证身份');
    const retry=!e.status||[408,424,429].includes(e.status)||e.status>=500;
    result={version,state:retry?'pending':'blocked',error:e.status===410?'作业已过期或撤销，请联系老师':e.message};
   }
  }
  guard();
  if(result.state==='synced'){
   states.delete(statusKey);if(prior)store.removeItem?.(statusKey);
  }else{
   states.set(statusKey,result);try{store.setItem(statusKey,JSON.stringify(result))}catch{}
  }
  if(delta){
   const marker='pending.'+key;
   if(result.state==='synced'&&dirty.has(key)&&dirty.get(key)===disk.getItem(marker))disk.removeItem(marker);
   else if(result.state!=='synced'&&!disk.getItem(marker))disk.setItem(marker,'retry');
  }
  if(ctrl.assignmentId&&inScope(record,ctrl.assignmentId,ctrl.taskId))current.push(result.state);
  if(result.state==='synced')ok++;
  else if(result.state==='pending')pending++;
  else issues.push({record,error:result.error});
  for(const node of document.querySelectorAll('[data-attempt]'))if(record.kind==='daily'&&node.dataset.attempt===record.id)
   node.textContent=result.state==='synced'?'本轮已同步。':'本轮已保存到本机，'+(result.state==='pending'?'待同步':result.error);
 }
 if(delta&&!unread&&disk.getItem(cursorKey)===(raw??'0')&&Number(raw)<=high)disk.setItem(cursorKey,String(high));
 else if(delta&&unread&&initial)disk.removeItem(cursorKey);
 synced=!pending&&!issues.length;
 if(synced)try{disk.setItem('sync.time',new Date().toISOString())}catch{}
 lastError=synced?'':(pending?'尚未提交全部记录。':'')+'已同步 '+ok+' 条，待重试 '+pending+' 条，需处理 '+issues.length+' 条。'+(!pending?'其他记录已同步。':'');
 const note=!current.length&&ctrl.assignmentId?'本次作业无待上传记录。':!current.length?'':current.includes('blocked')?'本次作业需处理。':current.includes('pending')?'本次进度已保存在本机，尚未提交。':'本次进度已保存。';
 paint(ctrl.assignmentId?note:(lastError||'已同步到学生云端记录。'+new Date().toLocaleString()),ctrl.assignmentId?current.includes('pending'):!!pending);showIssues(ctrl.assignmentId?issues.filter(i=>inScope(i.record,ctrl.assignmentId,ctrl.taskId)):issues);
 if(pending)retryLater();else delay=2000;
 return {status:pending?'pending':synced?'synced':'blocked',readable:!issues.some(i=>i.record.kind==='session'&&inScope(i.record,ctrl.assignmentId,ctrl.taskId)),error:lastError};
}
function retryLater(){
 if(retryTimer)return;
 retryTimer=root.setTimeout(()=>{retryTimer=null;queue()},delay);delay=Math.min(120000,delay*2);
}
function queue(){if(scheduled)return scheduled;if(identity()?.mode==='named')paint('正在提交云端记录…');
 scheduled=new Promise(resolve=>root.setTimeout(resolve,250)).then(()=>{scheduled=null;chain=chain.catch(()=>{}).then(perform).catch(error=>{if(![401,403].includes(error.status)&&!error.message.includes('身份'))retryLater();lastError=error.message;synced=false;paint('尚未提交到云端：'+lastError+'。本机记录保留，联网后可重试。',true);return {status:'pending',error:lastError}});return chain});return scheduled}
const ready=new Promise(resolve=>root.setTimeout(resolve,0)).then(()=>queue());
root.addEventListener('online',()=>queue());
root.WordCloudSync={ready,queue,candidates,checkProgress,recovery,localResult,get lastError(){return lastError},get synced(){return synced}};
})(window);

