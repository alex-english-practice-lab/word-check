(function(root){
'use strict';
if(document.body.dataset.teacher!=='true')return;
const select=document.getElementById('assignmentStudent'),note=document.getElementById('assignmentStudentNotice');
const base=root.WordCheckStudentConfig?.apiBase?.replace(/\/$/,'')||'';
const dashboard=document.querySelector('a[href="teacher/dashboard.html"]');
if(base&&dashboard)dashboard.href=base+'/teacher/dashboard.html';
if(base&&new URL(base).origin!==location.origin){
 // Public Pages still supports ordinary links. Teacher operations require first-party Access.
 const option=new Option('指定学生 · 前往教师后台','teacher-setup');
 select.replaceChildren(new Option('普通链接 · 不指定学生',''),option);
 const link=document.createElement('a');link.href=base+'/teacher/setup';link.textContent='打开教师作业设置';
 note.replaceChildren('要保存到学生名下，请在教师后台设置作业。',link);
 select.addEventListener('change',()=>{if(select.value==='teacher-setup'){select.value='';location.assign(link.href)}});
 return;
}
let loading=null,loaded=false;
const expiryLabel=document.createElement('label');expiryLabel.textContent='指定学生链接有效天数（1–90 天）';
const expiry=document.createElement('input');expiry.type='number';expiry.min='1';expiry.max='90';expiry.step='1';expiry.value='30';expiry.id='assignmentExpiryDays';expiryLabel.append(expiry);note.after(expiryLabel);
const container=document.createElement('div');expiryLabel.after(container);
const schedule=root.scheduleEditor?.(container,()=>Date.now()+Number(expiry.value||30)*86400000);
expiry.addEventListener('input',()=>schedule?.());
function showExpiry(){container.hidden=!select.value;expiryLabel.hidden=!select.value}select.addEventListener('change',showExpiry);showExpiry();
async function roster(){
 if(!base){note.textContent='学生服务尚未配置；可继续生成普通链接。';return}
 if(loaded)return;
 if(loading)return loading;
 loading=(async()=>{
  note.textContent='正在加载学生名单…';
  try{const response=await root.fetch(base+'/api/teacher/students',{credentials:'include',headers:{Accept:'application/json'}});
   if(!response.ok)throw Error('HTTP '+response.status+'；请确认已通过教师 Access 验证');
   const data=await response.json(),previous=select.value;select.replaceChildren(new Option('普通链接 · 不指定学生',''),...(data.students||[]).filter(s=>s.status==='active').map(s=>new Option(`${s.displayName} · ${(s.aliases||[]).join(' / ')}`,s.id)));if([...select.options].some(o=>o.value===previous))select.value=previous;loaded=true;
   note.textContent='指定学生后，固定测试和每日练习均会保存成绩。每日练习可重复使用同一链接，每次重新抽题；链接持有人可使用该学生身份。';
  }catch(error){note.textContent='学生名单加载失败：'+error.message+'。普通链接仍可生成。'}
 })();try{await loading}finally{loading=null}
}
select.addEventListener('focus',roster);roster();
async function wrap(url,dailyStudy){
 if(!select.value)return url;
 if(!base)throw Error('学生服务尚未配置，无法生成指定学生链接。');
 const days=Number(expiry.value);if(!Number.isInteger(days)||days<1||days>90)throw Error('链接有效期需在 1–90 天之间');
 const response=await root.fetch(base+'/api/teacher/assignments',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({studentId:select.value,...(dailyStudy?{dailyStudy}:{presetHash:new URL(url).hash}),expiresInDays:days,schedule:schedule?.().mode==='practice'?undefined:schedule?.()})});
 let data;try{data=await response.json()}catch{throw Error('教师服务没有返回有效结果；请检查 Access 登录与服务地址。')}
 if(!response.ok)throw Error(data.error||'指定学生链接生成失败');
 const result=new URL(url);result.hash='assigned='+data.token;return result.href;
}
root.WordAssignedTeacher={wrap,get assigned(){return !!select.value},roster};
})(window);

