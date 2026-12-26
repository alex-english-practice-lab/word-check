(function(root){
'use strict';
if(document.body.dataset.teacher==='true')return;
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);return node};
const main=document.querySelector('main'),footer=main.querySelector('footer');
const menu=el('section');menu.id='subMenu';menu.hidden=true;menu.className='panel assessment-panel';
menu.setAttribute('aria-label','更多工具');menu.append(el('h1','更多工具'));
const open=el('button','Vocabulary Assessment · 词汇量测试');open.className='primary';open.onclick=()=>{location.hash='assessment'};menu.append(open);
menu.append(el('p','Quick Assessment · 有限题库试测，未校准'));
const home=el('a','返回 Word Check 首页');home.href='./';menu.append(home);main.insertBefore(menu,footer);
const panel=el('section');panel.id='assessmentPanel';panel.hidden=true;panel.className='panel assessment-panel';panel.setAttribute('aria-label','Vocabulary Assessment');
const back=el('button','返回更多工具');back.className='text-button';back.onclick=()=>{location.hash='sub-menu'};
const heading=el('h1','Vocabulary Assessment'),content=el('div'),message=el('p');message.id='assessmentMessage';message.setAttribute('role','status');
panel.append(back,heading,content,message);main.insertBefore(panel,footer);
let busy=false,current=null,config=null,epoch=0;
const identity=()=>root.WordStudentIdentity;
const storage=()=>identity()?.storage;
const KEY='word-check.assessment.v1.current';
function remember(id){try{storage()?.setItem(KEY,id)}catch{}}
async function api(path,body){
 const who=identity();await who?.ready;
 if(!who?.apiBase)throw Error('学生服务尚未配置。请在已连接现有 Worker 的 Word Check 中使用本模块。');
 const response=await fetch(who.apiBase+path,{method:body===undefined?'GET':'POST',headers:{Accept:'application/json',...(who.token?{Authorization:'Bearer '+who.token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>null);
 if(!response.ok)throw Error(data?.error||'测评服务暂不可用，请稍后重试');return data;
}
async function act(action){
 if(busy)return;busy=true;back.disabled=true;message.textContent='正在保存或读取…';
 const buttons=[...content.querySelectorAll('button')].map(b=>[b,b.disabled]);buttons.forEach(([b])=>b.disabled=true);
 try{await action();message.textContent=''}catch(error){message.textContent=error.message+'；若刚提交过答案，请重试提交或恢复测试。'}
 finally{busy=false;back.disabled=false;buttons.filter(([b])=>b.isConnected).forEach(([b,disabled])=>b.disabled=disabled)}
}
function button(text,action,id){const b=el('button',text);b.type='button';b.className='secondary';if(id)b.id=id;b.onclick=()=>act(action);return b}
function renderQuestion(q,progress){
 const kind=q.displayKind||'context',sentence=kind!=='context'||!q.word;
 const label=el('p','VOCABULARY ASSESSMENT · '+({context:'语境词义',paraphrase:'同义替换',collocation:'常见搭配'}[kind]||'词汇识别'));
 label.className='assessment-question-label';
 const word=el('h2',q.focus||q.word||q.context);word.id='assessmentWord';word.tabIndex=-1;
 if(sentence)word.className='assessment-sentence';
 const prompt=el('p',q.prompt||'选择最符合的中文释义；不确定请选择“不认识 / 不确定”。');prompt.id='assessmentPrompt';
 content.append(label,progress,word,prompt);
 if(q.context&&q.context!==word.textContent){const context=el('div',q.context);context.className='assessment-context';content.append(context)}
 return word;
}
function renderSession(value){
 current=value;remember(value.id);content.replaceChildren();
 panel.classList.toggle('assessment-summary-mode',value.status==='completed'&&Boolean(value.completedAt&&value.report));
 if(value.status==='completed'&&value.completedAt&&value.report){content.append(root.WordAssessmentReport.renderStudentSummary(value.report),button('查看测试历史',intro,'assessmentHistory'));return}
 const progress=el('p',value.stage==='application'?`已提交 ${value.answered} 题 · 应用与词族确认 ${value.extensionAnswered+1} / ${value.extensionMax}`:value.stage==='adaptive'?`已提交 ${value.answered} 题 · 实时自适应 · 最多 ${value.maxCount} 题`:`已提交 ${value.answered} 题 · 旧版首轮 ${value.initialCount} 题 · 最多 ${value.maxCount} 题${value.stage==='followup'?' · 追加测试':''}`);progress.id='assessmentProgress';
 const word=renderQuestion(value.question,progress);
 const group=el('div');group.className='p-options';group.setAttribute('role','group');group.setAttribute('aria-label',value.stage==='application'?'词汇应用选项':'中文释义选项');
 const draftKey=KEY+'.draft.'+value.id;
 let selected;try{const draft=JSON.parse(storage()?.getItem(draftKey)||'null');if(draft?.questionId===value.question.id&&(draft.optionId===null||value.question.options.some(o=>o.id===draft.optionId)))selected=draft.optionId}catch{}
 const choices=[...value.question.options,{id:null,text:'不认识 / 不确定'}];
 const submit=button('提交并继续',async()=>{
   if(selected===undefined)return;
   const result=await api('/api/student/assessments/'+value.id+'/answers',{questionId:value.question.id,optionId:selected});
   try{storage()?.removeItem(draftKey)}catch{}renderSession(result);
 },'assessmentSubmit');submit.className='primary';submit.disabled=selected===undefined;
 choices.forEach((o,i)=>{const b=el('button',o.text);b.type='button';b.className='p-option'+(o.id===null?' assessment-unknown':'');b.setAttribute('aria-pressed',String(selected===o.id));b.dataset.choice=String(i);
   b.onclick=()=>{if(busy)return;selected=o.id;try{storage()?.setItem(draftKey,JSON.stringify({questionId:value.question.id,optionId:selected}))}catch{}group.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));submit.disabled=false};group.append(b)});
 content.append(group,submit,button('恢复服务器进度',async()=>renderSession(await api('/api/student/assessments/'+value.id)),'assessmentResume'));
 content.append(el('p','每题提交后自动保存，可稍后从这里继续。未完成测试 24 小时后过期；未完成记录不生成估计。'));
 word.focus();
}
async function intro(){
 panel.classList.remove('assessment-summary-mode');
 const run=++epoch;current=null;content.replaceChildren(el('p','正在读取测试范围…'));
 const who=identity();await who?.ready;
 config=await api('/api/assessment/config');if(run!==epoch)return;
 content.replaceChildren(el('h2','Quick Assessment · 有限题库试测'));
 content.append(el('p',`先按词频快速识别：同层连续答对 4 题晋级，连续 3 次失误结束该阶段。再用最多 12 道短题确认雅思风格词汇应用和 3 组词族；追加阶段连续 3 次失误也会提前结束。全程最多 ${config.maxCount} 题，不限时。`));
 content.append(el('p','完成后显示本次实际成绩，老师可在教师报告中查看详细证据。不预测雅思分数；词族只统计受测基础词与派生词配对，不代表整个词族掌握或总词族量。'));
 content.append(el('p',`范围：${config.poolSize} 个有限题库词项，包含独立编写的试测题；按真实词形频率分层，仅提供答题证据，不是完整英语词汇量测试。动物题每层最多 1 题、整场最多 2 题。`));
 const scope=el('details');scope.append(el('summary','题目来源、计数单位与测试限制'));config.limitations.forEach(t=>scope.append(el('p',t)));content.append(scope);
 const credit=el('a','词频来源与许可：wordfreq · Robyn Speer · CC BY-SA 4.0');credit.href='docs/ASSESSMENT-DATA.md';content.append(credit);
 if(!who.token){content.append(el('p','请使用已有 Student ID 进入，测评结果将保存在该学生档案中。Guest 暂不支持本测评。'));
   const login=el('button','输入 Student ID');login.onclick=()=>document.getElementById('identitySwitch')?.click();content.append(login);return}
 content.append(el('p','当前学生：'+who.current.displayName));
 let pendingId=null;
 content.append(button('开始 Quick Assessment',async()=>{
   pendingId=pendingId||crypto.randomUUID();remember(pendingId);
   renderSession(await api('/api/student/assessments',{id:pendingId}));
 },'assessmentStart'));
 const history=el('div');history.id='assessmentHistoryList';history.append(el('h3','我的测评记录'));content.append(history);
 let cursor=null;
 const more=button('加载更早测评',()=>loadHistory(false),'assessmentMore');
 async function loadHistory(first){
   const data=await api('/api/student/assessments'+(first?'':'?before='+cursor));if(run!==epoch)return;
   if(first&&!data.assessments.length)history.append(el('p','暂无测评记录。'));
   data.assessments.forEach(row=>{
     const expired=!row.report&&Date.parse(row.expiresAt)<=Date.now();
     const item=el('p',new Date(row.startedAt).toLocaleString('zh-CN')+' · '+(row.report?'已完成':expired?'已过期':'已答 '+row.answered+' 题'));
     if(!expired)item.append(button(row.report?'查看报告':'继续测试',async()=>renderSession(await api('/api/student/assessments/'+row.id))));history.append(item);
   });cursor=data.nextCursor;more.hidden=cursor===null;history.append(more);
 }
 await loadHistory(true);
}
function route(){
 if(!['#sub-menu','#assessment'].includes(location.hash))return;
 if(root.WordCheckHome.active||root.WordCheckLearning?.isAssignment||['learnCards','learnSummary'].some(id=>document.getElementById(id)?.hidden===false))return;
 root.WordCheckHome.show(location.hash==='#sub-menu'?'subMenu':'assessmentPanel');
 if(location.hash==='#assessment')act(intro);
}
const recover=button('重新读取测评',async()=>current?renderSession(await api('/api/student/assessments/'+current.id)):intro(),'assessmentRecover');
panel.append(recover);
root.addEventListener('hashchange',route);route();
})(window);
