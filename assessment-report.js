(function(root){
'use strict';
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);return node};
function render(report){
 const box=el('div');box.className='assessment-report';
 box.append(el('h2','Vocabulary Assessment Report'),el('p','未校准 · 日常题库范围内的识别估计'));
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
