(function(root){
'use strict';
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);return node};
function renderReadiness(report){
 const box=el('div');box.className='assessment-report assessment-readiness';
 const r=report.readiness,f=report.familyProfile;
 box.append(el('h2','Vocabulary Assessment Report'));
 const hero=el('div');hero.className='assessment-verdict';hero.dataset.status=r.status;
 hero.append(el('p','雅思词汇够不够用？'),el('h3',r.label),el('p',r.explanation),el('p',r.confidence+'。'+r.scope));box.append(hero);
 box.append(el('p',`已答 ${report.questionCount} 题：快速识别 ${report.recognitionCount} 题，应用与词族 ${report.extensionCount} 题 · ${Math.floor(report.durationSeconds/60)} 分 ${report.durationSeconds%60} 秒（含暂停）。`));
 box.append(el('h3','短板在哪'));
 const labels={supported:'本次表现较好',developing:'需要巩固',priority:'优先补强',insufficient:'未测足，暂不判断'};
 const cards=el('div');cards.className='assessment-skill-grid';
 report.application.forEach(d=>{const card=el('div');card.className='assessment-skill';card.append(el('h4',d.label),el('p',`${d.correct} / ${d.n} 答对 · ${labels[d.status]}`),el('p',`计划 ${d.planned} 题，不认识 ${d.unknown} 题`));cards.append(card)});box.append(cards);
 box.append(el('h3','受测词族识别量'));
 box.append(el('p',`计划 ${f.planned} 组，已完成 ${f.completed} 组；基础词与派生词都答对 ${f.bothRecognized} 组，部分识别 ${f.partial} 组，两词均未答对 ${f.notDemonstrated} 组，未测完 ${f.incomplete} 组。`));
 const familyList=el('ul'),part={correct:'答对',wrong:'选错',unknown:'不认识',not_tested:'未测试'};
 f.families.forEach(row=>familyList.append(el('li',`${row.members[0]} → ${row.members[1]}：基础词${part[row.base]}，派生词${part[row.derived]}`)));box.append(familyList,el('p',f.limitation));
 box.append(el('h3','优先补什么'));
 const priorities=el('ol');r.priorities.forEach(p=>priorities.append(el('li',p.area+'：'+p.action)));box.append(priorities);
 if(report.extensionStopReason==='consecutive_misses')box.append(el('p','应用与词族部分连续 3 题选错或不认识，已提前结束；未完成的题目不计为不会。'));
 box.append(el('p','还没有测：'+r.untested.join('、')+'。本报告不预测雅思分数。'));
 const detail=el('details');detail.append(el('summary','查看分层识别证据与范围说明'));
 const evidence=renderEvidence(report);evidence.className='assessment-evidence-detail';detail.append(evidence);box.append(detail);
 return box;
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
root.WordAssessmentReport={render};
})(window);
