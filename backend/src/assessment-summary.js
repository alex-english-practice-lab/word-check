// Read-only projections of the saved final report. Never run or change scoring.
export const STUDENT_LIMITATION='这是一次简短的词汇摸底，不能单独预测雅思成绩。老师会结合阅读表现安排后续练习。';
export function assessmentFacts(report,completedAt){
 const bands=report.bands||[],application=report.application||null;
 return {completedAt,total:report.questionCount,
  recognition:{correct:bands.reduce((n,b)=>n+b.correct,0),answered:bands.reduce((n,b)=>n+b.n,0)},
  application:application?{correct:application.reduce((n,d)=>n+d.correct,0),answered:application.reduce((n,d)=>n+d.n,0)}:null,
  families:report.familyProfile?{bothRecognized:report.familyProfile.bothRecognized,completed:report.familyProfile.completed,planned:report.familyProfile.planned}:null};
}
export function studentSummary(report,completedAt){
 if(!report||!completedAt)return null;
 const facts=assessmentFacts(report,completedAt),app=report.application||[];
 const early=report.stopReason&&report.stopReason!=='bank_ceiling'||report.extensionStopReason&&report.extensionStopReason!=='completed';
 const good=app.filter(d=>d.n===d.planned&&d.n>0&&d.correct===d.n).slice(0,2),gaps=app.filter(d=>d.n>d.correct).sort((a,b)=>(b.n-b.correct)-(a.n-a.correct));
 let positive=`你已经完成 ${facts.total} 道题，为接下来的练习留下了记录。`;
 if(early)positive+=' 本次先收集到一些初步信息，老师会结合后续练习进一步了解你的表现。';
 else if(good.length)positive=`这次${good.map(d=>d.label).join('和')}${good.length>1?'各有':'有'}两道题，你都答对了。`;
 else if(facts.recognition.correct)positive=`本次词汇识别有 ${facts.recognition.correct} 题答对，接下来可以从尚不熟悉的词义和用法继续练习。`;
 const actions={context:'选几个本次不熟悉的词，结合短句辨认意思，再换一句话检查是否理解。',paraphrase:'练习把题干和原文中意思接近的表达配成一组，检查程度和范围有没有变化。',collocation:'把常见搭配放进完整短句练习，再用一组新题确认是否理解。'};
 let nextStep='通过一篇雅思阅读文章，记录影响理解和定位的关键词及同义表达，再和老师一起复核。';
 if(report.readiness?.priorities?.[0]?.area==='基础词义')nextStep='先选几个常见词，在短句中辨认核心意思，再请老师用另一组句子帮你确认。';
 else if(gaps.length){
  const d=gaps[0];
  const observation=d.n<d.planned?'':d.correct===0?`本次两道${d.label}题都还没答对。`:`本次有一道${d.label}题没答对。`;
  nextStep=observation+(actions[d.id]||nextStep);
 }
 else if(app.some(d=>d.n<d.planned))nextStep='先补做一组简短的语境、替换和搭配题，再和老师确认接下来练习什么。';
 else if(report.familyProfile?.incomplete)nextStep='再用几组基础词和派生词短句补测，确认不同形式的意思。';
 else if(report.familyProfile?.partial||report.familyProfile?.notDemonstrated)nextStep='把本次未全部答对的基础词和派生词成组练习，分别用短句确认词义。';
 else if(early)nextStep='请老师用另一组短句和阅读任务复核本次表现，再安排下一阶段练习。';
 const familyAnswered=report.familyProfile?.families.reduce((n,f)=>n+Number(f.base!=='not_tested')+Number(f.derived!=='not_tested'),0)||0;
 return {view:'student-summary-v1',completedAt,total:facts.total,recognition:facts.recognition,application:facts.application,
  positive,nextStep,observationNote:(familyAnswered?`总题数含 ${familyAnswered} 道词族题。`:'')+'答对数只描述本次作答，不代表全部词汇掌握程度。',limitation:STUDENT_LIMITATION};
}
