import {assemble} from '../backend/src/quick.js'
import {pool} from '../backend/src/qk02.js'
const review=[
'淘汰，保持和改变形成简单反义提示','淘汰，错误与成熟等干扰过远','淘汰，时间地点可直接排除','淘汰，撕毁出售偏离语境','淘汰，时刻语境可排除其余项','保留，区分可能性与必然性',
'修改，销毁改为同场景操作','淘汰，保密与讨厌无关','淘汰，费用与路线过易排除','修改，改用成本操作近邻','修改，统一为方案处理动作','保留，运气与努力可辨析来源',
'修改，加入核实和摘录区分信息处理方式','修改，干扰项统一描述文字特征','保留，分配储存均可干扰资源语境','保留，区分中断与持续','修改，分开意愿能力与许可','修改，统一为论证质量形容词',
'修改，补足对比语境并加入物理义','修改，去掉最短和收费两项','修改，说明持证者可入，排除完全禁止','修改，给出减半数据消除统计义歧义',
'修改，增加过强的一致性干扰','淘汰，数量结构与问卷目标相近','修改，去掉 do 等低效干扰','淘汰，资助、发表、评阅均可搭配 research']
console.log('# QK01 逐项复审与 QK02 候选卷\n\n旧卷仅记录后续取舍，保留历史判分。候选卷均待教师确认，难度为教学假设。Zipf 缺失表示应用题无对应频率。\n')
assemble([],true).forEach((q,i)=>console.log('- '+q.sourceId+' '+q.term+' · '+review[i]))
for(const q of pool()){
 console.log('\n## '+q.tier+' · '+(q.reserve?'备用':'正题')+' · '+q.term+'\n\n'+q.origin+' / '+q.sourceId+' r'+q.sourceRevision+' → QK02 r1 · Zipf '+(q.zipf??'未知')+'\n\n'+q.context+' '+q.prompt+'\n')
 q.choices.forEach((x,i)=>console.log('- '+'abcd'[i]+' · '+x+' · '+(i?q.why[i-1]:'目标义项 / 正确 ID a，显示位置随机')))
}

const risks={
 implicit:'辨析含蓄与含糊。批评未明说也可能十分清楚，含糊不构成同义。',
 ambiguous:'有多种理解。未明说并非必要条件，与 implicit 分开判断。',
 consistent:'一致不保证数值完全相同。A 保留与既往研究比较的范围。',
 cut:'aims to 是目的，不能改为已经实现。与 reduce 有概念重叠，备用启用时复查组合。',
 pose:'固定搭配 pose a risk to。put 需要改为 put someone at risk，四项不能补词。',
 take:'take immediate measures 自然。carry 需要 out，hold 与 keep 不表达采取。',
 significant:'与 Q11 的 significantly 同词族。本题只在备用路径出现。不会提示主谓一致答案，建议教师重点复核。',
 compare:'可能提示阅读中比较的概念，不提供两组差异出现的时间。',
 evidence:'阅读证据判断有主题联系，未说明正确的证据或结论。',
 risk:'备用词与 pose a risk 共享词面。若两题同时出现需复核提示程度。',
 alternative:'阅读涉及另一种解决办法，题面为路线选择，无直接答案。',
 reduce:'与改写备用题 cut 的含义相近，注意同卷互相提示。',
 discrepancy:'含有差异概念，不说明阅读中成绩差异的原因。',
 impact:'与因果推理有关，不说明工作坊是否产生影响。'
}
console.log('\n## 教师签核表\n\n自动复核日期 2027-01-02。沿用上方原卷 26 项结论。以下 28 项均为候选，审核人、日期和最终决定由教师填写。答案按稳定 ID 标注，学生端位置随机。\n')
console.log('|题源与版本|分层与用途|目标与唯一答案|干扰项错因|提示风险与复核建议|初审建议|教师决定|审核人|日期|')
console.log('|---|---|---|---|---|---|---|---|---|')
for(const q of pool()){
 const why=q.why.map((reason,i)=>'bcd'[i]+' '+q.choices[i+1]+' · '+reason).join(' / ')
 console.log('|'+[q.sourceId+' r'+q.sourceRevision+' → QK02 r1',q.tier+' '+(q.reserve?'备用':'正题'),q.term+' · a '+q.choices[0],why,risks[q.term]||'未发现直接提示改错或阅读答案。',['risk','cut','significant'].includes(q.term)?'复核替补组合':'保留候选','待确认','—','—'].join('|')+'|')
}
