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
function attach(){panels=['learnSetup','learnSummary','results','v3Results'].map(id=>document.getElementById(id)).filter(Boolean);for(const panel of panels){if(panel.querySelector('[data-cloud-status]'))continue;const note=document.createElement('p'),retry=document.createElement('button');note.className='small';note.setAttribute('role','status');note.dataset.cloudStatus='';retry.type='button';retry.className='text-button';retry.textContent='重试提交';retry.hidden=true;retry.onclick=()=>queue();panel.append(note,retry)}}
attach();document.addEventListener('DOMContentLoaded',attach);
function paint(message='',failed=false){for(const panel of panels){const note=panel.querySelector('[data-cloud-status]'),retry=note?.nextElementSibling;if(note)note.textContent=message;if(retry)retry.hidden=!failed}}
async function request(method,path,payload){const ctrl=identity();if(ctrl?.mode!=='named'||!ctrl.token)throw Error('学生身份尚未验证，记录仍在本机。');
 guard();const response=await root.fetch(ctrl.apiBase+path,{method,signal:root.AbortSignal?.timeout?.(25000),headers:{Authorization:'Bearer '+ctrl.token,...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
 let data;try{data=await response.json()}catch{if(response.ok)throw Error('服务端响应无效');data={}} guard();
 if(!response.ok){const error=Error(data.error||'提交失败 (HTTP '+response.status+')');error.status=response.status;throw error}return data;
}
function readLocal(){
 const s=storage(),records=[];
 for(let i=0;i<s.length;i++){const key=s.key(i);if(!key?.startsWith(PREFIX+'session.')&&!key?.startsWith(PREFIX+'check.'))continue;
  try{const b=JSON.parse(s.getItem(key)),kind=key.startsWith(PREFIX+'session.')?'session':'check';
   if(kind==='session'){root.WordLearnCore.validateSession(b.session,b.pack);if(b.session.profileId!==identity().current.id)continue;records.push({kind,id:b.session.id,payload:b,assignmentId:b.assignmentId||null})}
   else{root.WordPracticeRecords.validateAttempt(b.attempt);if(b.attempt.status==='in_progress'||b.attempt.identity.userId!==identity().current.id)continue;b.answers.forEach(a=>root.WordPracticeRecords.validateAnswer(a,b.attempt));records.push({kind,id:b.attempt.id,payload:b,assignmentId:b.assignmentId||null})}
  }catch{}
 }
 const daily=DAILY.readStoreDetailed(s);if(daily.warning)throw Error(daily.warning);
 for(const attempt of daily.store.attempts)records.push({kind:'daily',id:attempt.id,payload:attempt,assignmentId:attempt.assignmentId||null});
 return records;
}
async function remoteRecords(){let after=0,result=[];for(;;){
 const data=await request('GET','/api/student/records?after='+after),rows=data.records;if(!Array.isArray(rows))throw Error('云端记录列表无效');result.push(...rows);
 if(data.nextCursor===null)return result;if(!Number.isSafeInteger(data.nextCursor)||data.nextCursor<=after)throw Error('云端分页位置无效');after=data.nextCursor;
 }throw Error('云端记录超过当前分页上限，请联系老师');}
function hydrate(rows){const s=storage();for(const row of rows){
  if(row.kind==='session'){
   const key=PREFIX+'session.'+row.id,raw=s.getItem(key);let local=null;try{local=JSON.parse(raw)}catch{}
   root.WordLearnCore.validateSession(row.payload.session,row.payload.pack);
   if(row.payload.session.profileId!==identity().current.id)continue;
   if(!local||row.payload.session.updatedAt>local.session?.updatedAt){s.setItem(key,JSON.stringify(row.payload));if(!s.getItem(PREFIX+'active')&&row.payload.session.status==='in_progress')s.setItem(PREFIX+'active',JSON.stringify(row.id))}
  }else if(row.kind==='check'){
   const key=PREFIX+'check.'+row.id;if(s.getItem(key)!==null)continue;
   root.WordPracticeRecords.validateAttempt(row.payload.attempt);if(row.payload.attempt.identity.userId!==identity().current.id)continue;
   row.payload.answers.forEach(a=>root.WordPracticeRecords.validateAnswer(a,row.payload.attempt));s.setItem(key,JSON.stringify(row.payload));
  }else if(row.kind==='daily'){
   const local=DAILY.readStoreDetailed(s);if(local.warning)throw Error(local.warning);
   const prior=local.store.attempts.find(a=>a.id===row.id);
   if(prior){if(JSON.stringify(canonical(prior))!==JSON.stringify(canonical(row.payload)))throw Error('相同选择题编号有不同记录；请先导出本机备份');continue}
   if(!DAILY.saveAttempt(s,row.payload))throw Error('选择题历史无法合并；请先导出本机备份');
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
function showIssues(issues){
 for(const panel of panels){
  panel.querySelector('[data-issues]')?.remove();
  if(!issues.length)continue;
  const box=document.createElement('details'),title=document.createElement('summary');
  box.dataset.issues='';title.textContent='查看原因与导出记录';box.append(title);
  for(const {record,error} of issues){
   const b=document.createElement('button');b.type='button';b.textContent=record.id+' · '+error+' · 导出';
   b.onclick=()=>download(record);box.append(b);
  }
  panel.append(box);
 }
}
async function perform(){
 const ctrl=identity();if(ctrl?.mode!=='named')return {status:'guest'};
 if(ctrl.ready)await ctrl.ready;if(root.WordAssignedReady)await root.WordAssignedReady;
 owner=ctrl.current?.id;guard();
 const rows=await remoteRecords();guard();

 const issues=[];let pending=0,ok=0;
 for(const row of rows)try{hydrate([row])}catch(e){if(row.kind!=='daily'||!e.message.includes('相同选择题'))issues.push({record:row,error:e.message})}
 const remoteById=new Map(rows.map(row=>[row.kind+':'+row.id,row]));
 for(const record of readLocal()){
  guard();
  const key=record.kind+':'+record.id,remote=remoteById.get(key),store=storage();
  const statusKey='wordcheck.sync.'+owner+'.'+key;
  const version=root.crypto?.subtle?await checksum(JSON.stringify(canonical(record))):record.payload.session?.updatedAt||record.id;
  let prior=states.get(statusKey);
  try{prior=JSON.parse(store.getItem(statusKey))||prior}catch{}
  let result={version,state:'synced'};
  const same=remote&&JSON.stringify(canonical(record.payload))===JSON.stringify(canonical(remote.payload))&&
    (record.assignmentId===remote.assignmentId||(record.assignmentId===null&&record.payload.assignmentId===undefined));
  if(!same){
   if(prior?.version===version&&prior.state==='blocked')result=prior;
   else try{await upload(record)}catch(e){
    if([401,403].includes(e.status))throw Error('请重新验证身份');
    const retry=!e.status||[408,429].includes(e.status)||e.status>=500;
    result={version,state:retry?'pending':'blocked',error:e.status===410?'作业已过期或撤销，请联系老师':e.message};
   }
  }
  guard();states.set(statusKey,result);try{store.setItem(statusKey,JSON.stringify(result))}catch{}
  if(result.state==='synced')ok++;
  else if(result.state==='pending')pending++;
  else issues.push({record,error:result.error});
  for(const node of document.querySelectorAll('[data-attempt]'))if(record.kind==='daily'&&node.dataset.attempt===record.id)
   node.textContent=result.state==='synced'?'本轮已同步。':'本轮已保存到本机，'+(result.state==='pending'?'待同步':result.error);
 }
 synced=!pending&&!issues.length;
 lastError=synced?'':(pending?'尚未提交全部记录。':'')+'已同步 '+ok+' 条，待重试 '+pending+' 条，需处理 '+issues.length+' 条。'+(!pending?'其他记录已同步。':'');
 paint(lastError||'已同步到学生云端记录。',!!pending);showIssues(issues);
 if(pending)retryLater();else delay=2000;
 return {status:pending?'pending':synced?'synced':'blocked',readable:!issues.some(i=>i.record.kind==='session'),error:lastError};
}
function retryLater(){
 if(retryTimer)return;
 retryTimer=root.setTimeout(()=>{retryTimer=null;queue()},delay);delay=Math.min(120000,delay*2);
}
function queue(){if(scheduled)return scheduled;if(identity()?.mode==='named')paint('正在提交云端记录…');
 scheduled=new Promise(resolve=>root.setTimeout(resolve,250)).then(()=>{scheduled=null;chain=chain.catch(()=>{}).then(perform).catch(error=>{if(![401,403].includes(error.status)&&!error.message.includes('身份'))retryLater();lastError=error.message;synced=false;paint('尚未提交到云端：'+lastError+'。本机记录保留，联网后可重试。',true);return {status:'pending',error:lastError}});return chain});return scheduled}
const ready=new Promise(resolve=>root.setTimeout(resolve,0)).then(()=>queue());
root.addEventListener('online',()=>queue());
root.WordCloudSync={ready,queue,localResult,get lastError(){return lastError},get synced(){return synced}};
})(window);

