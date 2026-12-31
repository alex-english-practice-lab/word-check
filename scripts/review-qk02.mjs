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
