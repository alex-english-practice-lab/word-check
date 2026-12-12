(function(root){
'use strict';
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);return node};
const outcomes={promoted:'达到晋级条件：连续答对 4 题',consecutive_misses:'连续 3 题选错或不认识，停止识别',mixed_evidence:'达到每层 10 题上限，证据混合',insufficient_items:'配额内题目不足，停止识别',not_tested:'未测试，无证据'};
const verdicts={enough:'本次样本未显示明显的词汇应用障碍',borderline:'本次样本显示部分词汇应用薄弱点',needs_support:'本次样本显示较多词汇识别或应用困难',inconclusive:'当前证据不足，暂不判断'};
function recognitionProfile(report){
 const bands=report.bands,leading=[];
 for(const b of bands){if(b.outcome!=='promoted'||b.n<4)break;leading.push(b)}
 const observed=leading.length?leading.map(b=>b.label).join('、')+'达到本次晋级条件。':'尚未形成从高频层开始的连续晋级证据。';
 // A descriptive observed span, never a mastery boundary or statistical interval.
 const valid=leading.length>=2&&bands.every((b,i)=>b.n>=4&&b.outcome!=='insufficient_items'&&(i<leading.length||b.outcome==='mixed_evidence'));
 return {observed,range:valid?'本次连续晋级的观察范围：'+leading[0].label+' 至 '+leading.at(-1).label+'；不代表总体掌握范围，稳定识别边界仍待复核。':'当前证据不足，无法界定可靠的掌握层级区间。',rangeSupported:valid};
}
function reportView(report){
 const app=report.application,f=report.familyProfile,recognition=recognitionProfile(report);
 const applicationAnswered=app.reduce((n,d)=>n+d.n,0),familyAnswered=f.families.reduce((n,f)=>n+Number(f.base!=='not_tested')+Number(f.derived!=='not_tested'),0);
 const observed=`快速识别 ${report.bands.reduce((n,b)=>n+b.correct,0)}/${report.recognitionCount} 答对；`+app.map(d=>`${d.label} ${d.correct}/${d.n}（计划 ${d.planned} 题）`).join('；')+`；词族完成 ${f.completed}/${f.planned} 组，其中两词均答对 ${f.bothRecognized} 组。`;
 const gaps=app.filter(d=>d.n>d.correct),missing=app.filter(d=>d.n<d.planned);
 const high=report.bands[0],priorities=[];
 if(high.n>=3&&high.correct/high.n<=1/3)priorities.push({area:'基础词义复核',action:`高频层 ${high.correct}/${high.n} 答对，选错 ${high.wrong} 题、不认识 ${high.unknown} 题。先用另一组常见词短句核查核心义项，再加入同义改写。`});
 const actions={context:'结合原句核查目标义项，再比较同一词的其他义项。',paraphrase:'练习题干与原文的语义对应，检查程度、范围、因果关系是否改变。',collocation:'用完整短句辨认并练习常见搭配，再换一组题核查是否为稳定弱项。'};
 for(const d of [...gaps].sort((a,b)=>(b.n-b.correct)-(a.n-a.correct)))priorities.push({area:d.label,action:`本次 ${d.n} 题中，选错 ${d.n-d.correct-d.unknown} 题、不认识 ${d.unknown} 题。${actions[d.id]}一次错误不能直接确定原因。`});
 const pairGaps=f.families.filter(x=>x.complete&&x.status!=='both_recognized');
 if(pairGaps.length)priorities.push({area:'词族配对复核',action:`${pairGaps.map(x=>x.members.join(' → ')).join('；')}未全部答对。分别核查两词的词义和词性，再用新短句确认；不要直接归因为派生规则不熟。`});
 if(missing.length)priorities.push({area:'补足应用证据',action:`${missing.map(d=>d.label).join('、')}尚未测足，先补测；未测题不代表不会。`});
 if(f.incomplete)priorities.push({area:'补足词族证据',action:`${f.incomplete} 组配对尚未完成，先补测另一成员，不能据此认定整个词族薄弱。`});
 if(!priorities.length)priorities.push({area:'真实阅读迁移',action:'进入一篇真实 IELTS Academic Reading Passage，记录影响理解与信息定位的关键词、搭配和同义改写，并检查阅读速度。'});
 let judgment=gaps.length?`${gaps.map(d=>d.label).join('、')}出现未答对的题目，建议进一步核查；有限抽题不能确定这些维度的总体能力。`:'已完成的应用题未出现错误；这只描述本次样本，不能证明稳定掌握或整篇阅读准备充分。';
 if(missing.length||f.incomplete)judgment+=' 应用或词族证据未完成，需补测。';
 if(pairGaps.length)judgment+=` ${pairGaps.length} 组已完成词族配对未全部答对，需结合具体成员复核。`;
 if(report.readiness.status==='inconclusive')judgment=report.readiness.explanation;
 return {label:verdicts[report.readiness.status]||verdicts.inconclusive,observed,judgment,recognition,priorities:priorities.slice(0,3),applicationAnswered,familyAnswered,
  next:gaps.length?`通过真实 IELTS Academic Reading Passage 核查${gaps.map(d=>d.label).join('、')}是否影响理解与信息定位。`:'通过真实 IELTS Academic Reading Passage 核查关键词理解、搭配、同义替换、定位和阅读速度。'};
}
function renderReadiness(report){
 const box=el('div');box.className='assessment-report assessment-readiness';const v=reportView(report),f=report.familyProfile;
 box.append(el('h2','Vocabulary Assessment Report'));
 const section=(key,title)=>{const node=el('section');node.className='assessment-report-section';node.dataset.section=key;node.append(el('h3',title));box.append(node);return node};
 const ready=section('readiness','1 · IELTS 阅读词汇准备度 · 初步评估');
 ready.append(el('p','本次所测书面词汇识别与应用 · Preliminary Diagnostic Evidence'));
 const observed=el('div');observed.className='assessment-observation';observed.append(el('h4','实际观察'),el('p',v.observed));ready.append(observed);
 const hero=el('div');hero.className='assessment-verdict';hero.dataset.status=report.readiness.status;hero.append(el('h4','初步判断'),el('p',v.label),el('p',v.judgment));ready.append(hero);
 ready.append(el('p','核心限制：每个应用维度仅计划两题，词族仅测选中的配对；不能确定总体能力，也不等于完整 IELTS Reading 准备度。不预测雅思分数。'),el('h4','下一步验证'),el('p',v.next));
 ready.append(el('p','已答 '+report.questionCount+' 题：快速识别 '+report.recognitionCount+' 题 + 应用 '+v.applicationAnswered+' 题 + 词族 '+v.familyAnswered+' 题；'+Math.floor(report.durationSeconds/60)+' 分 '+report.durationSeconds%60+' 秒（含暂停）。'));
 const recognition=section('recognition','2 · Vocabulary Recognition Profile · 分层识别');
 recognition.append(el('p',v.recognition.observed),el('p',v.recognition.range),el('p','Zipf 是语料词形频率，不是题目难度或 K1–K10 词族层级。观察正确率仅描述本次已答题目，不能当作总体掌握率。'));
 const path=el('ol');path.className='assessment-path';report.bands.forEach(b=>path.append(el('li',b.label+' → '+(outcomes[b.outcome]||'待复核'))));recognition.append(path);
 const posNames={noun:'主题名词',verb:'动词',adjective:'形容词','abstract-noun':'抽象名词'};
 const hint=el('p','表格可左右滑动，查看结果、停止原因与词性覆盖。');hint.className='assessment-scroll-hint';recognition.append(hint);
 const wrap=el('div');wrap.className='table-scroll';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','分层识别证据表，可左右滚动');
 const table=el('table'),head=el('thead'),tr=el('tr');['词频层级','已答','答对','选错','不认识','观察正确率（非掌握率）','结果与原因','已测词性'].forEach(x=>tr.append(el('th',x)));head.append(tr);table.append(head);
 const body=el('tbody');report.bands.forEach(b=>{const row=el('tr');[b.label,b.n,b.correct,b.wrong,b.unknown,b.n?b.correct+'/'+b.n+' · '+Math.round(b.correct/b.n*100)+'%':'未测试，无正确率',outcomes[b.outcome]||'待复核',b.partsOfSpeech.map(p=>posNames[p]||p).join('、')||'未测试'].forEach(x=>row.append(el('td',x)));body.append(row)});table.append(body);wrap.append(table);recognition.append(wrap);
 recognition.append(el('p','连续四题答对仅表示达到本次晋级条件，不代表这一层词汇全部掌握。后续未测层不计零分，也不补推分数。'));
 const pool=report.recognitionPoolSize;
 recognition.append(el('p',(pool?'识别题库覆盖 '+pool+' 个词形的部分义项；':'此历史快照未单独记录原始题库总规模；')+'本次排除配对词后的候选池为 '+report.poolSize+' 个词项，实际可抽范围还受主题配额约束。题库规模不是认识的单词数。'));
 const application=section('application','3 · Vocabulary Application · 书面应用');
 const cards=el('div');cards.className='assessment-skill-grid';report.application.forEach(d=>{
  const card=el('div');card.className='assessment-skill';
  const description=d.n<d.planned?'另 '+(d.planned-d.n)+' 题未测；证据不足':d.correct===d.n?'本次两题均答对':d.correct===0?'本次两题未答对，建议优先复核':'出现一次未答对，建议进一步核查';
  card.append(el('h4',d.label),el('p',d.correct+'/'+d.n+' 答对 · '+description),el('p','计划 '+d.planned+' 题；选错 '+(d.n-d.correct-d.unknown)+' 题；不认识 '+d.unknown+' 题；'+(d.n===d.planned?'抽样已完成':'抽样未完成')));cards.append(card);
 });application.append(cards,el('h4','词族配对表现'));
 application.append(el('p','计划 '+f.planned+' 组，已完成 '+f.completed+' 组；两词均答对 '+f.bothRecognized+' 组，仅其中一词答对 '+f.partial+' 组，两词均未答对 '+f.notDemonstrated+' 组，未完成配对 '+f.incomplete+' 组。'));
 const familyList=el('ul'),part={correct:'答对',wrong:'选错',unknown:'不认识',not_tested:'未测试'};f.families.forEach(row=>familyList.append(el('li',row.members[0]+' → '+row.members[1]+'：基础词'+part[row.base]+'，派生词'+part[row.derived])));application.append(familyList,el('p',f.limitation));
 if(report.extensionStopReason==='consecutive_misses')application.append(el('p','应用与词族部分连续 3 题选错或不认识，已提前结束；未完成题目不计为不会。'));else application.append(el('p','应用与词族部分已完成计划题目。'));
 const teaching=section('priorities','4 · Teaching Priorities · 优先练习');const list=el('ol');v.priorities.forEach(p=>list.append(el('li',p.area+'：'+p.action)));teaching.append(list);
 const scope=el('details');scope.dataset.section='scope';scope.append(el('summary','5 · Scope & Limitations · 范围与限制'));
 scope.append(el('p','未完整测量：整篇文章理解、阅读速度、长篇信息定位、听觉词汇识别、口语写作的主动提取，以及全部英语词汇和词族。'),el('p','试测题尚未经充分独立审题、学生校准或正式测量学验证。阈值是启发式教学规则，不是经校准的考试标准；词族两成员不是独立词族样本。'));
 report.limitations.forEach(t=>scope.append(el('p',t)));scope.append(el('p','算法：'+report.algorithm+'；题库：'+report.version+'；规则：'+(report.ruleVersion||'adaptive-readiness-v3 原始规则（历史快照）')+'；报告展示：v4。'));box.append(scope);return box;
}
function renderEvidence(report){
 const box=el('div');box.className='assessment-report';
 box.append(el('h2','Vocabulary Assessment Report'),el('h3','分层识别证据 · 不估算词汇量'));
 box.append(el('p',`已答 ${report.questionCount} 题 · ${Math.floor(report.durationSeconds/60)} 分 ${report.durationSeconds%60} 秒（含暂停）。题库共 ${report.poolSize} 个受测词项，这个数量是覆盖范围，不是掌握量。`));
 box.append(el('p','晋级仅表示连续答对 4 题，不代表该层 100% 掌握。自适应抽题的观察正确率不能外推为掌握词数，也不是英语总词汇量。'));
 const outcomes={promoted:'达到晋级规则（非掌握证明）',consecutive_misses:'连续失误，建议复核',mixed_evidence:'证据混合，达到本层题量上限',insufficient_items:'配额内题目不足',not_tested:'未测试，无证据'};
 const posNames={noun:'主题名词',verb:'动词',adjective:'形容词','abstract-noun':'抽象名词'};
 const hint=el('p','表格可左右滑动，查看各层证据与已测词性。');hint.className='assessment-scroll-hint';box.append(hint);
 const wrap=el('div');wrap.className='table-scroll';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','分层证据表，可左右滚动');const table=el('table'),head=el('thead'),tr=el('tr');
 ['词频层级','题库词项数','答对 / 已答','选错 / 不认识','观察正确率（非掌握率）','证据与停止原因','已测词性'].forEach(t=>tr.append(el('th',t)));head.append(tr);table.append(head);
 const body=el('tbody');report.bands.forEach(b=>{const row=el('tr');
  [b.label,b.poolSize,`${b.correct} / ${b.n}`,`${b.wrong} / ${b.unknown}`,b.observedRate===null?'未测试':Math.round(b.observedRate*100)+'%',outcomes[b.outcome]||'证据待复核',b.partsOfSpeech.map(p=>posNames[p]||p).join('、')||'未测试'].forEach(t=>row.append(el('td',t)));body.append(row)});
 table.append(body);wrap.append(table);box.append(wrap);
 report.findings.forEach(t=>box.append(el('p',t)));
 const details=el('details');details.append(el('summary','测试范围、计数单位与限制'));
 report.limitations.forEach(t=>details.append(el('p',t)));details.append(el('p',`计数单位：${report.unit}；题库版本：${report.version}；算法：${report.algorithm}`));box.append(details);
 return box;
}
function render(report){
 if(report.readiness)return renderReadiness(report);
 if(report.evidenceOnly)return renderEvidence(report);
 const box=el('div');box.className='assessment-report';
 box.append(el('h2','Vocabulary Assessment Report'),el('p','旧版固定抽样报告 · 未校准 · 不可与新版自适应证据比较'));
 box.append(el('h3',`约 ${report.estimatedRecognized} / ${report.poolSize} 个题库词项`));
 box.append(el('p',`这是本题库内的粗略识别估计，不是英语总词汇量，也不是词族数。测试上限为本题库的 ${report.poolSize} 个词项。`));
 box.append(el('p',`四选一猜测修正参考：约 ${report.guessAdjusted} 个。按完全随机猜测假设扣除错选影响；“不认识”计零分，不额外扣分。此修正未校准。`));
 box.append(el('p',`抽样波动参考范围：${report.samplingRange[0]}–${report.samplingRange[1]} 个。它不是英语词汇量的正式置信区间，不涵盖题库偏差、重复练习及题目质量误差。`));
 box.append(el('p',`已答 ${report.questionCount} 题 · ${Math.floor(report.durationSeconds/60)} 分 ${report.durationSeconds%60} 秒（含暂停） · 估计仅使用首轮 ${report.initialCount} 题，追加题仅用于分层诊断。`));
 if(report.ceiling)box.append(el('p','已接近本题库测量上限，需要更广的词库继续评估；不能据此推算英语总词汇量。'));
 const wrap=el('div');wrap.className='table-scroll';const table=el('table'),head=el('thead'),tr=el('tr');
 ['词频层级','覆盖词项','首轮答对 / 题数','全部答对 / 题数','不认识','正确率'].forEach(t=>tr.append(el('th',t)));head.append(tr);table.append(head);
 const body=el('tbody');report.bands.forEach(b=>{const row=el('tr');[b.label,b.poolSize,`${b.initial.correct} / ${b.initial.n}`,`${b.correct} / ${b.n}`,b.unknown,b.rate===null?'未测试':Math.round(b.rate*100)+'%'].forEach(t=>row.append(el('td',t)));body.append(row)});table.append(body);wrap.append(table);box.append(wrap);
 report.findings.forEach(t=>box.append(el('p',t)));
 const details=el('details');details.append(el('summary','测试范围、计数单位与限制'));
 report.limitations.forEach(t=>details.append(el('p',t)));details.append(el('p',`题库版本：${report.version}；算法：${report.algorithm}`));box.append(details);
 return box;
}
function renderReview(review){
 const box=el('div');box.append(el('p','仅复核已提交题目；错误原因需结合学生解释核查。未完成题不展示答案。'));
 const items=el('ol');review.items.forEach(item=>{const row=el('li');row.append(el('h4',item.word||item.context),el('p',item.prompt));if(item.context&&item.word)row.append(el('p',item.context));row.append(el('p','选项：'+item.options.join(' / ')),el('p','学生选择：'+(item.selected??'不认识 / 不确定')+'；正确答案：'+item.correctAnswer+'；结果：'+({correct:'答对',wrong:'选错',unknown:'不认识'}[item.result])));row.append(el('small','题目：'+item.sourceId+' · 内容版本：'+(item.contentVersion||review.version)+' · 修订：'+(item.revision||1)));items.append(row)});box.append(items);
 const rules=el('details');rules.append(el('summary','冻结规则及版本（未经校准）'),el('p','算法：'+review.algorithm+'；题库：'+review.version+'；规则：'+review.ruleVersion),el('pre',JSON.stringify(review.rules,null,2)));box.append(rules);return box;
}
function renderStudentSummary(summary){
 const box=el('div');box.className='assessment-student-summary';
 if(!['student-summary-v1','student-summary-v2'].includes(summary?.view)||!summary.completedAt){box.append(el('p','正在确认保存结果，请恢复服务器进度。'));return box}
 box.append(el('h1','你的词汇测评结果'),el('h2','测评完成！'));
 const stats=el('dl');stats.className='assessment-summary-stats';
 for(const [label,value] of [['完成题数',summary.total],['词汇识别',summary.recognition.correct+'/'+summary.recognition.answered],['词汇应用',summary.application?summary.application.correct+'/'+summary.application.answered:'未测试']]){const item=el('div');item.append(el('dt',label),el('dd',value));stats.append(item)}
 const f=summary.families;
 const paired=f?(f.completed?`${f.bothRecognized}/${f.completed} 组两词均答对`:'尚无完整配对')+
   (f.completed<f.planned?`（已完成 ${f.completed}/${f.planned} 组）`:''):summary.view==='student-summary-v2'?'本版本未测试':'本记录无配对统计';
 const family=el('p','词族配对：'+paired);family.className='assessment-family-score';box.append(stats,family);return box;
}
root.WordAssessmentReport={render,renderTeacherReport:render,renderStudentSummary,reportView,recognitionProfile,renderReview};
if(typeof module!=='undefined')module.exports=root.WordAssessmentReport;
})(typeof window!=='undefined'?window:globalThis);
