import words from '../data/assessment-independent.v1.json' with {type:'json'}
import freq from '../data/assessment-independent-frequency.v1.json' with {type:'json'}
import usage from '../data/assessment-readiness.v1.json' with {type:'json'}
import {InputError} from './identity.js'

// Ordered primary items, then reserves. IDs are scoped to QK02 revision 1.
const groups=[
 ['foundation',2,[
 ['reduce','削减|估算|分摊|核实','预测数额|分配负担|确认数额'],
 ['compare','比较|合并|调整|批准','合成一项|改变内容|作出许可'],
 ['protect','保护|复制|核实|查阅','制作副本|检查真伪|读取内容'],
 ['refuse','拒绝|接受|考虑|撤回','反义|尚未决定|由提出方取消']]],
 ['academic',4,[
 ['evidence','证据|结论|假设|建议','推导结果|待检验观点|行动主张'],
 ['benefit','益处|动机|成本|风险','行动起因|投入代价|潜在损害'],
 ['depend','取决于|有助于|有别于|适用于','促进关系|比较关系|适用范围'],
 ['uncertainty','不确定性|不公平性|不稳定性|不合理性','公平判断|波动性质|合理性判断'],
 ['risk','风险|成本|收益|动机','付出代价|获得回报|行为原因'],
 ['prejudice','偏见|分歧|惯例|倾向','观点差异|通常做法|中性取向']]],
 ['advanced',4,[
 ['infer','推断|核实|摘录|反驳','验证事实|直接复制|否定论点'],
 ['allocate','分配|筹集|冻结|核算','取得资金|限制使用|计算金额'],
 ['implicit','隐含的|片面的|尖锐的|含糊的','覆盖范围|批评力度|表达不清不等于未明说'],
 ['coherent','连贯的|简练的|客观的|新颖的','长度|立场|原创程度'],
 ['ambiguous','有歧义的|有偏见的|有依据的|有条理的','立场|支持证据|组织结构'],
 ['reluctant','不情愿的|无能力的|没机会的|不被允许的','能力|机会|许可']]],
 ['challenge',2,[
 ['discrepancy','差异|趋势|关联|比例','变化方向|相互联系|比率'],
 ['scrutinize','仔细审查|正式批准|公开辩论|初步起草','决定通过|交换意见|形成初稿'],
 ['reconcile','调和|强调|掩盖|扩大','突出差异|隐藏差异|增大差异'],
 ['obsolete','过时的|损坏的|闲置的|稀缺的','功能故障|使用状态|供应数量']]],
 ['context',2,[
 ['0','影响|碰撞|来源|范围','物理撞击|交通起因|覆盖边界','The survey measured the impact of traffic on air quality by comparing pollution levels before and after a road closure.','impact'],
 ['1','受到限制|得到保障|完全禁止|无需许可','保证进入|仍有例外|无需手续','Access to the laboratory is restricted during maintenance. Only engineers with a permit may enter.','restricted'],
 ['3','可供替代的|必须使用的|临时关闭的|优先推荐的','并非强制|线路可用|没有偏好','Cyclists who prefer to avoid the bridge can use an alternative route through the park.','alternative'],
 ['2','显著的|偶然的|暂时的|隐蔽的','随机性|持续期|可见度','The repair made a significant difference to fuel costs, cutting them by half.','significant']]],
 ['paraphrase',1,[
 ['6','The findings agree with earlier results.|The findings contradict earlier results.|The findings exactly duplicate earlier results.|The findings explain earlier results.','方向相反|过强为完全相同|一致不代表解释','The findings are consistent with those of an earlier study.','consistent'],
 ['7','The policy seeks to lower household energy use.|The policy has lowered household energy use.|The policy seeks to lower industrial energy use.|The policy seeks to raise household energy use.','目标变结果|对象改变|方向相反','The policy aims to cut household energy consumption.','cut']]],
 ['collocation',1,[
 ['9','pose|place|put|set','place 不搭配 a risk to|put 通常接人再接 at risk|set 常搭配 a limit','Poor ventilation can ___ a risk to health.','pose'],
 ['10','take|hold|carry|keep','hold 不表示采取|carry 需加 out|keep 表示维持','To act on the new findings, the city will ___ immediate measures to improve road safety.','take']]]
]
export function pool(){
 return groups.flatMap(([tier,count,rows])=>rows.map(([key,text,why,context,term],i)=>{
  const source=term?usage.applications.find(q=>q.id==='app_'+key):words.questions.find(q=>q.term===key)
  if(!source)throw new InputError('Missing source',503)
  return {tier,count,reserve:i>=count,term:term||key,sourceId:source.id,version:'QK02',revision:1,
   origin:term?usage.version:words.version,sourceRevision:source.revision,zipf:freq.entries.find(q=>q.id===source.id)?.zipf??null,
   context:context||source.context,prompt:term?source.prompt:key+' 在这里是什么意思？',choices:text.split('|'),why:why.split('|')}
 }))
}
function shuffle(ids){
 for(let i=3;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
 return ids
}
export function candidate(excluded=[],order=shuffle){
 const omit=new Set(['large','important','help',...excluded.map(x=>x.toLowerCase())])
 const all=pool(),items=[]
 for(const [tier,count] of groups){
  const rows=all.filter(q=>q.tier===tier)
  const available=rows.filter(q=>!omit.has(q.term)).slice(0,count)
  if(available.length<count)throw new InputError('同层题目不足',503)
  for(const q of available){
   const ids=order(['a','b','c','d'])
   items.push({...q,replaced:q.reserve?rows.filter(x=>!x.reserve&&omit.has(x.term)).map(x=>x.sourceId):[],
    choices:ids.map(x=>q.choices['abcd'.indexOf(x)]),ids,correctId:'a',correct:ids.indexOf('a')})
  }
 }
 return items
}
