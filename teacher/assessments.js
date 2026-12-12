(function(root){
'use strict';
const student=document.getElementById('dashStudent'),panel=document.createElement('section');
panel.className='panel assessment-panel';panel.id='teacherAssessments';
const title=document.createElement('h2');title.textContent='Vocabulary Assessment · 独立测评记录';
const note=document.createElement('p');note.textContent='按学生查看，不随作业筛选改变；不计入抽背统计。结果由服务器计算，仅限本题库，未校准。';
const content=document.createElement('div'),status=document.createElement('p');status.setAttribute('role','status');
const more=document.createElement('button');more.textContent='加载更早测评';more.hidden=true;
panel.append(title,note,content,status,more);document.querySelector('main').append(panel);
let epoch=0,cursor=null;
async function load(reset){
 const run=++epoch,id=student.value;if(reset){cursor=null;content.replaceChildren();more.hidden=true}
 if(!id){status.textContent='请选择学生。';return}
 more.disabled=true;status.textContent='正在读取测评记录…';
 try{
  const params=new URLSearchParams({studentId:id});if(cursor!==null)params.set('before',cursor);
  const base=root.WordCheckStudentConfig?.apiBase?.replace(/\/$/,'')||'';
  const response=await fetch(base+'/api/teacher/assessments?'+params,{credentials:'include'}),data=await response.json();
  if(run!==epoch)return;if(!response.ok)throw Error(data.error||'读取失败');
  const config=data.notificationConfiguration;
  note.textContent='独立测评，不计入抽背统计。'+(!config?.enabled?'完成邮件：Disabled · 未启用。':!config.configured?'完成邮件：Not Configured · 配置未完整。':'完成邮件已配置；每条记录的通知状态独立显示。');
  data.assessments.forEach(row=>{
   const details=document.createElement('details'),summary=document.createElement('summary');
   const when=new Date(row.completedAt||row.startedAt).toLocaleString('zh-CN');
   summary.textContent=row.report?'已完成 · '+when:'未完成 · 开始于 '+when+' · 已答 '+row.answered+' 题';details.append(summary);
   const delivery=document.createElement('p');delivery.className='assessment-notification-status';
   delivery.textContent='教师通知：'+({pending:'Pending · 等待发送',sent:'Sent · 邮件服务已接受',retry_pending:'Retry Pending · 失败后等待重试',needs_review:'Failed · 幂等窗口已过，需人工核查',disabled:'Disabled · 未启用',not_configured:'Not Configured · 配置未完整',historical:'历史记录 · 不自动补发',not_due:'测评尚未完成，未创建通知'}[row.notification?.status]||'状态暂不可用');
   if(row.notification?.emailSentAt)delivery.textContent+=' · 邮件服务接收时间 '+new Date(row.notification.emailSentAt).toLocaleString('zh-CN');
   details.append(delivery);
   if(row.report){
    details.append(root.WordAssessmentReport.renderTeacherReport(row.report));
    const review=document.createElement('details'),label=document.createElement('summary'),body=document.createElement('div');
    label.textContent='教师复核：实际题目、学生选择与判定规则';review.className='assessment-teacher-review';review.append(label,body);
    let loaded=false,loading=false;
    review.addEventListener('toggle',async()=>{
     if(!review.open||loaded||loading)return;loading=true;body.textContent='正在读取已完成测试的答题明细…';
     try{
      const response=await fetch(base+'/api/teacher/assessments/'+row.id+'?studentId='+encodeURIComponent(id),{credentials:'include'}),data=await response.json();
      if(!response.ok)throw Error(data.error||'读取失败');
      body.replaceChildren(root.WordAssessmentReport.renderReview(data.review));loaded=true;
     }catch(error){body.textContent=error.message+'；收起后重新展开可重试。'}finally{loading=false}
    });details.append(review);
   }content.append(details);
  });cursor=data.nextCursor;more.hidden=cursor===null;status.textContent=content.children.length?'测评记录已加载。':'暂无测评记录。';
 }catch(error){if(run===epoch)status.textContent='测评记录读取失败：'+error.message+'。可点击页面刷新按钮重试。'}finally{if(run===epoch)more.disabled=false}
}
student.addEventListener('change',()=>load(true));document.getElementById('dashRefresh').addEventListener('click',()=>load(true));more.onclick=()=>load(false);load(true);
})(window);
