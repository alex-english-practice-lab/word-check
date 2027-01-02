import {candidate} from './qk02.js'
import words from '../data/assessment-independent.v1.json' with {type:'json'}
import freq from '../data/assessment-independent-frequency.v1.json' with {type:'json'}
import usage from '../data/assessment-readiness.v1.json' with {type:'json'}
import {addIndependentBank} from './assessment-adaptive-v2.js'
import {assessmentFacts} from './assessment-summary.js'
import {InputError} from './identity.js'

const bank=addIndependentBank([],words,freq)
const groups=[
 ['high',4,'change different reason keep early possible'],
 ['mid',4,'protect familiar purpose reduce compare effort'],
 ['low',4,'infer ambiguous scarcity persist reluctant coherent'],
 ['context',2,'0 3 1 2'],['paraphrase',1,'6 4'],['collocation',1,'9 8']
]
export const mode='diagnostic_quick_v1'
export const form='QK01'
export function assemble(excluded=[],review=false){
 const omit=new Set(['large','important','help',...excluded.map(x=>x.toLowerCase())])
 const out=[]
 for(const [tier,count,list] of groups){
  let used=0
  for(const key of list.split(' ')){
   const w=bank.find(q=>q.word===key&&q.band===tier)
   const u=usage.applications.find(q=>q.id==='app_'+key&&q.dimension===tier)
   if(!w&&!u)throw new InputError('题组不可用',503)
   const term=w?.word||u.word||({6:'consistent',4:'rent',9:'pose',8:'conduct'})[key]
   if(omit.has(term))continue
   omit.add(term)
   const choices=w?w.options.map(o=>o.text):u.choices
   const correct=[2,0,3,1,1,3,0,2,3,2,1,0,1,0,2,3][out.length%16]
   const order=[1,2,3];order.splice(correct,0,0)
   out.push({tier,sourceId:w?.id||u.id,version:w?.contentVersion||usage.version,revision:w?.revision||u.revision,
    term,context:(w||u).context,prompt:w?term+' 在这里是什么意思？':u.prompt,choices:order.map(i=>choices[i]),correct,reserve:list.split(" ").indexOf(key)>=count})
   if(++used===count&&!review)break
  }
  if(used<count)throw new InputError('同层题目不足',503)
 }
 return out
}
const requireValue=(ok,status=400)=>{if(!ok)throw new InputError('请确认诊断会话与进度',status)}
const uuid=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x)
function project(id,s){
 const index=s.answers.length,q=s.items[index]
 return {assessmentId:id,progress:index,total:s.items.length,answered:s.answers.filter(x=>x.option!==null).length,
  done:!!s.end,question:!s.end&&q?{index,prompt:q.prompt,context:q.context,choices:q.choices}:null}
}
export function result(id,s){
 requireValue(s.end,409)
 const stats={}
 s.items.forEach((q,i)=>{
  const bucket=stats[q.tier]??={planned:0,correct:0,answered:0}
  bucket.planned++
  if(s.answers[i]?.option!=null){
   bucket.answered++
   if(q.ids?q.ids[s.answers[i].option]===q.correctId:s.answers[i].option===q.correct)bucket.correct++
  }
 })
 const progress=s.answers.length,planned=s.items.length
 const sum=k=>Object.values(stats).reduce((n,b)=>n+b[k],0)
 const answered=sum('answered'),correct=sum('correct')
 return {mode,strategy:s.strategy||"standard",form:s.form||form,planned,answered,correct,skipped:progress-answered,unseen:planned-progress,
  coverage:!answered?'none':answered===planned?'full':'partial',flow:progress===planned?'natural':'early',
  exposure:'unknown',training:'unknown',assessmentId:id,completedAt:s.end,stats,history:s.history,progress:s.answers.length,
  items:s.items.map(({sourceId,version,revision,tier,replaced,ids,correctId,order,reserve,correct},i)=>({sourceId,version,revision,tier,replaced,ids,order,reserve,correct,displayed:s.answers[i]?.option,
    selection:ids&&s.answers[i]?.option!=null?ids[s.answers[i].option]:null,correctId}))}
}
export function permute(q,random=Math.random){
 const order=q.choices.map((_,i)=>i)
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1))
  ;[order[i],order[j]]=[order[j],order[i]]
 }
 return {...q,order,correct:order.indexOf(q.correct),choices:order.map(i=>q.choices[i])}
}
export async function quick(db,p,shuffle=true,allowNew=true){

 const {op,attempt,ownerHash,assessmentId}=p
 if(op==='students')return {students:(await db.prepare("SELECT id,display_name AS name FROM students WHERE status='active' ORDER BY display_name").all()).results}
 if(op==='history'){
  requireValue(uuid(p.studentId))
  const rows=await db.prepare("SELECT id,completed_at,state_json FROM vocabulary_assessments WHERE student_id=? AND completed_at IS NOT NULL ORDER BY completed_at DESC LIMIT 30").bind(p.studentId).all()
  return {history:rows.results.flatMap(r=>{
   const state=JSON.parse(r.state_json)
   if(!state.report||state.algorithm!=='adaptive-readiness-v3'||!state.version)return []
   return [{assessmentId:r.id,mode:state.algorithm,version:state.version,...assessmentFacts(state.report,r.completed_at)}]
  })}
 }
 requireValue(uuid(attempt)&&typeof ownerHash==='string'&&/^[a-f0-9]{64}$/.test(ownerHash))
 const lookup=()=>db.prepare('SELECT * FROM diagnostic_quick WHERE attempt=?').bind(attempt).first()
 let row=await lookup()
 if(!row&&op==='start'){
  requireValue(p.mode===mode&&(p.form===form||p.form==="QK02"))
  requireValue(allowNew,403)
  const second=p.form==="QK02"
  const selected=second?candidate(p.excluded||[]):assemble(p.excluded||[])
  const items=second||!shuffle?selected:selected.map(q=>permute(q))
  const state={form:p.form,strategy:second||shuffle?'fy-v1':'standard',items,history:p.excluded?.length?'已排除指定词':'训练史未知',answers:[],end:null}
  await db.prepare('INSERT OR IGNORE INTO diagnostic_quick(id,attempt,owner_hash,state,expires) VALUES(?,?,?,?,?)')
   .bind(crypto.randomUUID(),attempt,ownerHash,JSON.stringify(state),Date.now()+30*86400000).run()
  row=await lookup()
 }
 if(!row&&op!=='start')throw new InputError('ATTEMPT_UNAVAILABLE',410)
 requireValue(row&&row.owner_hash===ownerHash&&(op==='start'||row.id===assessmentId),403)
 if(row.expires<=Date.now())throw new InputError('ATTEMPT_UNAVAILABLE',410)
 const s=JSON.parse(row.state),id=row.id
 if(op==='prepare')throw new InputError('无效操作')
 if(op==='start'||op==='resume')return project(id,s)
 if(op==='result')return result(id,s)
 if(op==='finish'&&s.end)return project(id,s)
 if(op==='answer'){
  requireValue(uuid(p.requestId)&&(p.option===null||Number.isInteger(p.option)&&p.option>=0&&p.option<4))
  const index=s.answers.findIndex(x=>x.requestId===p.requestId)
  if(index>=0){
   requireValue(index===p.index&&s.answers[index].option===p.option,409)
   return project(id,{...s,answers:s.answers.slice(0,index+1),end:index===15?s.end:null})
  }
  requireValue(!s.end&&s.answers.length===p.index,409)
  s.answers.push({requestId:p.requestId,option:p.option})
 }else{
  requireValue(op==='finish'&&Number.isInteger(p.index)&&p.index>=0&&p.index<=s.answers.length,409)
  requireValue(p.index===s.answers.length,409)
 }
 if(op==='finish'||s.answers.length===16)s.end=new Date().toISOString()
 const updated=await db.prepare('UPDATE diagnostic_quick SET state=?,revision=revision+1 WHERE id=? AND revision=?')
  .bind(JSON.stringify(s),id,row.revision).run()
 if(!updated.meta.changes){requireValue(!p.retried,409);return quick(db,{...p,retried:true},shuffle,allowNew)}
 return project(id,s)
}
