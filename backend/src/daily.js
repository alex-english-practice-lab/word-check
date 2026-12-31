import {originalRelease,reviewInfo,checkReviewDraft,applyReview,checkHold} from './recognition-review.js';
import {topicIndex,associated,destination} from './daily-topics.js';
import masterBaseline from '../../data/daily_v3_master.json' with {type:'json'};
import recognitionBaseline from '../../data/recognition_v3_pilot.json' with {type:'json'};
import {InputError} from './identity.js';

const LIBRARY='daily-common-v3';
const clean=value=>String(value||'').normalize('NFKC').trim().replace(/\s+/gu,' ');
const key=value=>clean(value).toLocaleLowerCase('en');
const uuid=()=>crypto.randomUUID();
const meta=(value,field)=>Object.fromEntries(Object.entries(value).filter(([k])=>k!==field));
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const canonical=([master,recognition])=>[{...master,entries:[...master.entries].sort(byId)},{...recognition,questions:[...recognition.questions].sort(byId)}];
const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(stable(canonical(value))))))).map(x=>x.toString(16).padStart(2,'0')).join('');
const now=()=>new Date().toISOString();
const fail=(message,status=422)=>{throw new InputError(message,status)};
const bodyObject=value=>value&&typeof value==='object'&&!Array.isArray(value);
const limit=(value,n,label)=>{if(!clean(value)||clean(value).length>n)fail(label+' 必须为 1–'+n+' 字符');return clean(value)};
export function validateRelease(master,recognition){
 if(!Array.isArray(master?.entries)||!Array.isArray(recognition?.questions))fail('词库结构无效');
 const words=new Map(),terms=new Set();
 for(const word of master.entries){
  if(!word?.id||words.has(word.id))fail('词条 ID 缺失或重复');
  if(!word.archived){
   const term=key(word.term_en);if(!term||terms.has(term))fail('词头缺失或重复：'+word.term_en);
   if(!clean(word.meaning_zh)||!Array.isArray(word.sections)||!word.sections.length||!word.sections.every(Boolean))fail('词条缺少释义或分类：'+word.term_en);
   if(!Array.isArray(word.senses)||!word.senses.length||word.senses.some(s=>!s.id||!clean(s.meaning_zh))||new Set(word.senses.map(s=>s.id)).size!==word.senses.length)fail('词条义项无效：'+word.term_en);
   terms.add(term);
  }
  words.set(word.id,word);
 }
 const ids=new Set(),prompts=new Set();
 for(const q of recognition.questions){
  if(!q?.id||ids.has(q.id))fail('题目 ID 缺失或重复');ids.add(q.id);
  if(q.disabled)continue;
  const word=words.get(q.word_id);
  if(!word||word.archived||!word.senses?.some(s=>s.id===q.tested_sense_id))fail('题目引用无效：'+q.id);
  if(q.question_type!=='recognition_single'||!key(q.prompt_en)||prompts.has(key(q.prompt_en))||!Array.isArray(q.options)||q.options.length!==4)fail('题干重复或选项无效：'+q.id);
  prompts.add(key(q.prompt_en));
  const optionIds=q.options.map(o=>o.id),optionText=q.options.map(o=>key(o.text));
  if(optionIds.some(x=>!x)||optionText.some(x=>!x)||new Set(optionIds).size!==4||new Set(optionText).size!==4||!optionIds.includes(q.correct_option_id))fail('题目选项重复或答案无效：'+q.id);
  // Baseline teaching labels can be shorter than their contextual sense notes.
  // Editorial review of new options remains a teacher decision, never inferred here.
 }
 return {words:master.entries.filter(x=>!x.archived).length,questions:recognition.questions.filter(x=>!x.disabled).length};
}
export function previewPaste(text,category,existing){
 if(typeof text!=='string'||text.length>30000)fail('粘贴内容过长');
 const lines=text.split(/\r?\n/);if(lines.length>200)fail('每次最多 200 行');
 const byKey=new Map(existing.map(w=>[key(w.term_en),w])),seen=new Set();
 return lines.flatMap((raw,index)=>{
  if(!raw.trim())return [];
  const cells=raw.includes('\t')?raw.split('\t'):(()=>{const separator=/\s+[–—-]\s+/u.exec(raw);return separator?[raw.slice(0,separator.index),raw.slice(separator.index+separator[0].length)]:[raw]})();if(cells.length>3)return [{line:index+1,raw,status:'invalid',reason:'最多三列'}];
  const term=clean(cells[0]),meaning=clean(cells[1]),section=clean(cells[2]||category),match=byKey.get(key(term));
  let status='new',reason='';
  if(!term||term.length>120||!section||section.length>120){status='invalid';reason='英文或分类缺失/过长'}
  else if(seen.has(key(term))){status='duplicate';reason='本批次重复'}
  else if(match){status=match.archived?'archived':(!meaning||match.senses?.some(s=>key(s.meaning_zh)===key(meaning))?'existing':'conflict');reason=match.archived?'归档项需先恢复':status==='conflict'?'释义不同，需人工处理':''}
  else if(!meaning)reason='中文待补；可暂存草稿，发布前补齐';
  seen.add(key(term));return [{line:index+1,raw,term,meaning,section,existingId:match?.id||null,status,reason}];
 });
}
async function head(db){return db.prepare('SELECT * FROM daily_head WHERE library_id=?').bind(LIBRARY).first()}
async function release(db,id){
 const info=await db.prepare('SELECT * FROM daily_releases WHERE id=?').bind(id).first();if(!info)fail('版本不存在',404);
 const rows=[];for(let offset=0;;offset+=200){const page=(await db.prepare('SELECT kind,payload_json FROM daily_items WHERE release_id=? ORDER BY kind,id LIMIT 200 OFFSET ?').bind(id,offset).all()).results;rows.push(...page);if(page.length<200)break}
 const master={...JSON.parse(info.master_meta),entries:rows.filter(x=>x.kind==='word').map(x=>JSON.parse(x.payload_json))};
 const recognition={...JSON.parse(info.recognition_meta),questions:rows.filter(x=>x.kind==='question').map(x=>JSON.parse(x.payload_json))};
 if(rows.length!==info.word_count+info.question_count||await digest([master,recognition])!==info.digest)fail('版本数据校验失败',503);
 let reviewSource=info.id;
 if(info.state==='published'&&info.restored_from&&reviewInfo(originalRelease,info.digest)){
  const seen=new Set([id]);let parent=info.restored_from;
  while(parent&&!seen.has(parent)){
   seen.add(parent);
   const row=await db.prepare('SELECT id,digest,state,restored_from FROM daily_releases WHERE id=?').bind(parent).first();
   if(!row||row.state!=='published'||row.digest!==info.digest)break;
   if(row.id===originalRelease){reviewSource=row.id;break}
   parent=row.restored_from;
  }
 }
 return {info,master,recognition,reviewSource};
}
async function insertCandidate(db,{master,recognition,parentId=null,restoredFrom=null,draftId=null,actor,note,requestId=null}){
 const counts=validateRelease(master,recognition),id=uuid(),created=now(),hash=await digest([master,recognition]);
 await db.prepare('INSERT INTO daily_releases(id,parent_id,restored_from,draft_id,actor,note,master_meta,recognition_meta,word_count,question_count,active_words,active_questions,digest,created_at,request_id,state) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .bind(id,parentId,restoredFrom,draftId,actor,note,JSON.stringify(meta(master,'entries')),JSON.stringify(meta(recognition,'questions')),master.entries.length,recognition.questions.length,counts.words,counts.questions,hash,created,requestId,'candidate').run();
 const items=[...master.entries.map(w=>['word',w]),...recognition.questions.map(q=>['question',q])];
 for(let i=0;i<items.length;i+=100)await db.batch(items.slice(i,i+100).map(([kind,item])=>db.prepare('INSERT INTO daily_items(release_id,kind,id,payload_json) VALUES(?,?,?,?)').bind(id,kind,item.id,JSON.stringify(item))));
 await release(db,id);
 return {id,counts,hash};
}
export async function initializeDaily(db,actor){
 const current=await head(db);if(current)return {releaseId:current.release_id,alreadyInitialized:true};
 const candidate=await insertCandidate(db,{master:masterBaseline,recognition:recognitionBaseline,actor,note:'V3 初始版本'});
 await db.batch([db.prepare('INSERT OR IGNORE INTO daily_head(library_id,release_id) VALUES(?,?)').bind(LIBRARY,candidate.id),db.prepare("UPDATE daily_releases SET state='published' WHERE id=?").bind(candidate.id)]);
 const actual=await head(db);
 return {releaseId:actual.release_id,alreadyInitialized:actual.release_id!==candidate.id,counts:candidate.counts};
}
export async function currentDaily(db){
 const h=await head(db);if(!h)return {enabled:false};
 const row=await db.prepare("SELECT id,digest,active_words,active_questions,created_at FROM daily_releases WHERE id=? AND state='published'").bind(h.release_id).first();
 if(!row)fail('词库暂不可用',503);
 return {enabled:true,releaseId:row.id,digest:row.digest,words:row.active_words,questions:row.active_questions,publishedAt:row.created_at};
}
export async function publicRelease(db,id){
 const h=await head(db);const row=await db.prepare("SELECT state FROM daily_releases WHERE id=?").bind(id).first();
 if(!h||!row||row.state!=='published')fail('版本不存在',404);
 const value=await release(db,id);
 const master={...value.master,entries:value.master.entries.filter(w=>!w.archived)},recognition={...value.recognition,questions:value.recognition.questions.filter(q=>!q.disabled)};
 return {releaseId:id,sourceDigest:value.info.digest,digest:await digest([master,recognition]),master,recognition};
}
export async function auditAnswers(db,id){
 const version=await release(db,id);
 if(version.info.state!=='published')fail('版本不存在',404);
 const parent=version.info.parent_id?await release(db,version.info.parent_id):null;
 const prior=new Map(parent?.recognition.questions.map(q=>[q.id,q]));
 return {coverage:'仅比较所选发布版与父版本。旧草稿未记录合并来源，变化仅供复核。',changes:version.recognition.questions.filter(q=>prior.has(q.id)&&correctText(q)!==correctText(prior.get(q.id))).map(q=>({id:q.id,label:q.prompt_en,before:describe(prior.get(q.id)),after:describe(q)}))};
}
export async function teacherDaily(db){
 const current=await currentDaily(db);if(!current.enabled)return current;
 const data=await release(db,current.releaseId),words=data.master.entries,questions=data.recognition.questions;
 const covered=new Set(questions.filter(q=>!q.disabled).map(q=>q.word_id));
 return {...current,reviewBatch:reviewInfo(data.reviewSource,data.info.digest),topics:data.master.original_sections,topicIndex:topicIndex(words.filter(w=>!w.archived)),words:words.filter(w=>!w.archived),archived:words.filter(w=>w.archived),questions,withoutQuestion:words.filter(w=>!w.archived&&!covered.has(w.id)).length};
}
export async function createDailyDraft(db,owner){
 const h=await head(db);if(!h)fail('请先初始化 V3 词库',409);
 const id=uuid();await db.prepare('INSERT INTO daily_drafts(id,owner,base_release_id,changes_json,state,updated_at) VALUES(?,?,?, ?,?,?)').bind(id,owner,h.release_id,'[]','open',now()).run();
 return {id,state:'open',baseReleaseId:h.release_id,revision:0,changes:[]};
}
export async function getDailyDraft(db,id,owner){
 const row=await db.prepare('SELECT * FROM daily_drafts WHERE id=? AND owner=?').bind(id,owner).first();
 if(!row)fail('草稿不存在',404);
 return {id:row.id,baseReleaseId:row.base_release_id,revision:row.revision,state:row.discarded_at?'discarded':row.state,changes:JSON.parse(row.changes_json)};
}
function reviewKey(releaseId,q,word){
 const sense=word?.senses?.find(s=>s.id===q.tested_sense_id);
 return JSON.stringify([releaseId,q.id,q.word_id,q.prompt_en,q.tested_sense_id,word?.term_en,sense?.meaning_zh,q.options?.map(o=>[o.id,o.text]),q.correct_option_id]);
}
const newId=kind=>(kind==='word'?'w_':kind==='sense'?'s_':'r_')+uuid().replaceAll('-','').slice(0,14);
function allocate(changes){
 for(const c of changes)if(c.action==='upsert'){
  if(!c.id){
   c.localId??=newId(c.kind);
   if(!/^[wr]_[a-f0-9]{14}$/.test(c.localId)||c.localId[0]!==(c.kind==='word'?'w':'r'))fail('草稿编号无效');
  }
  if(c.kind==='word'){
   if(!c.id&&!c.value.senses&&c.value.meaning_zh)c.value.senses=[{meaning_zh:c.value.meaning_zh}];
   if(Array.isArray(c.value.senses))for(const s of c.value.senses)if(!s.id)s.id=newId('sense');
  }
 }
}
function bindReviews(base,changes,revision){
 allocate(changes);
 const staged=new Map(base.recognition.questions.map(q=>[q.id,q]));
 const words=new Map(base.master.entries.map(w=>[w.id,w]));
 for(const c of changes)if(c.kind==='word'&&c.value)words.set(c.id||c.localId,{...words.get(c.id),...c.value});
 for(const c of changes)if(c.kind==='question'&&c.confirmed&&c.id&&c.action==='upsert'&&!c.keepDisabled){
  const q={...staged.get(c.id),...c.value,id:c.id};
  staged.set(c.id,q);
  const signature=reviewKey(base.info.id,q,words.get(q.word_id));
  if(c.reviewedAgainst&&c.reviewedAgainst!==signature){
   c.keepDisabled=true;c.confirmed=false;delete c.reviewedAgainst;
  }else {c.reviewedAgainst=signature;c.reviewRevision=revision}
 }
}
export async function saveDailyDraft(db,id,owner,input){
 const draft=await getDailyDraft(db,id,owner);if(draft.state!=='open'||input?.revision!==draft.revision)fail('草稿已变更，请刷新',409);
 if(!Array.isArray(input.changes)||input.changes.length>2000||new TextEncoder().encode(JSON.stringify(input.changes)).length>900000)fail('草稿超出限制');
 for(const change of input.changes){if(!bodyObject(change)||!['word','question'].includes(change.kind)||!['upsert','archive','restore','disable','reviewBatch'].includes(change.action)||!bodyObject(change.value)&&change.action==='upsert')fail('草稿操作无效')}
 if((await head(db))?.release_id!==draft.baseReleaseId)fail('草稿基准版本已变化，请重新核对',409);
 // Let teachers progressively remove invalid rows from legacy drafts.
 let cursor=0;
 for(const change of draft.changes)if(cursor<input.changes.length&&JSON.stringify(change)===JSON.stringify(input.changes[cursor]))cursor++;
 if(cursor!==input.changes.length||draft.changes.length<=input.changes.length||input.changes.some(c=>c.reviewedAgainst)){
  const base=await release(db,draft.baseReleaseId);
  if(checkReviewDraft(input.changes,base))applyReview(base);
  draftIndex(base.master.entries,input.changes);
  bindReviews(base,input.changes,draft.revision+1);
 }
 const result=await db.prepare("UPDATE daily_drafts SET changes_json=?,revision=revision+1,updated_at=? WHERE id=? AND owner=? AND revision=? AND state='open' AND base_release_id=(SELECT release_id FROM daily_head WHERE library_id=?)").bind(JSON.stringify(input.changes),now(),id,owner,input.revision,LIBRARY).run();
 if(!result.meta.changes)fail('草稿已变更，请刷新',409);
 return getDailyDraft(db,id,owner);
}
function applyChanges(base,changes){
 if(checkReviewDraft(changes,base))return applyReview(base);
 const {master,recognition}=base;
 const words=new Map(master.entries.map(x=>[x.id,x])),questions=new Map(recognition.questions.map(x=>[x.id,x]));
 for(const change of [...changes].sort((a,b)=>Number(a.kind==='question')-Number(b.kind==='question'))){
  const {kind,action,id,value}=change,items=kind==='word'?words:questions,prior=id?items.get(id):null;
  if(action==='upsert'){
   if(id&&!prior)fail('找不到原条目：'+id);
   if(!id&&value.id)fail('新增条目不能指定 ID');
   const next={...prior,...value,id:id||change.localId||newId(kind)};
   if(!id&&items.has(next.id))fail('草稿编号重复');
   if(kind==='word'){
    next.term_en=limit(next.term_en,120,'英文');next.meaning_zh=limit(next.meaning_zh,300,'中文');
    next.sections=Array.isArray(next.sections)?next.sections.map(x=>limit(x,120,'分类')):[];
    if(!next.sections.length)fail('分类不能为空');
    next.senses=Array.isArray(value.senses)?value.senses.map(s=>({...prior?.senses?.find(old=>old.id===s.id),id:s.id||'s_'+uuid().replaceAll('-','').slice(0,14),meaning_zh:limit(s.meaning_zh,300,'义项')})):(prior?.senses||[{id:'s_'+uuid().replaceAll('-','').slice(0,14),meaning_zh:next.meaning_zh}]);
    next.revision=(prior?.revision||0)+1;next.archived=!!change.keepArchived;
   if(prior)for(const [qid,q] of questions)if(q.word_id===id){
    const oldSense=prior.senses?.find(s=>s.id===q.tested_sense_id),newSense=next.senses.find(s=>s.id===q.tested_sense_id);
    if(next.archived||key(prior.term_en)!==key(next.term_en)||!oldSense||!newSense||key(oldSense.meaning_zh)!==key(newSense.meaning_zh))questions.set(qid,{...q,disabled:true,review_status:'needs_review'});
   }
   }else{
    if(prior&&prior.word_id!==next.word_id)fail('原题不能改绑词条');
    if(change.reviewedAgainst&&change.reviewedAgainst!==reviewKey(base.info.id,next,words.get(next.word_id)))fail('题目或义项已变化，请重新复核');
    if(!change.keepDisabled&&key(next.prompt_en)!==key(words.get(next.word_id)?.term_en))fail('请核对题干与词条');
    next.question_type='recognition_single';next.question_version=(prior?.question_version||0)+1;next.review_status='ready_for_pilot';next.disabled=false;
    if(!Array.isArray(next.options)||next.options.length!==4||new Set(next.options.map(o=>o?.id)).size!==4||new Set(next.options.map(o=>key(o?.text))).size!==4||!next.options.every(o=>o&&typeof o.id==='string'&&clean(o.id)&&typeof o.text==='string'&&clean(o.text))||(!(change.keepDisabled&&!next.correct_option_id)&&!next.options.some(o=>o.id===next.correct_option_id)))fail('题目需要四个选项和正确答案');
    if(!change.keepDisabled&&recognition.questions.some(q=>q.word_id===next.word_id&&q.quality_flags?.includes('source_meaning_revision_required'))){
     checkHold(words.get(next.word_id),next);
     next.quality_flags=(next.quality_flags||[]).filter(flag=>flag!=='source_meaning_revision_required');
    }
    if(change.keepDisabled){
     if(!prior)fail('停用编辑仅支持已有题');
     next.disabled=true;next.review_status='needs_review';next.correct_option_id||=null;next.quality_flags=prior.quality_flags||[];
    }else if(prior&&change.confirmed!==true)fail('请明确复核题干、答案及干扰项');
    if(!words.get(next.word_id)?.senses.some(s=>s.id===next.tested_sense_id))fail('请核对题目义项');
    next.answer_snapshot={prompt_en:next.prompt_en,correct_answer_text:next.options?.find(o=>o.id===next.correct_option_id)?.text??null,option_texts:next.options?.map(o=>o.text)};
   }
   items.set(next.id,next);
  }else{
   if(!prior)fail('找不到原条目：'+id);
   if(kind==='word'){
    words.set(id,{...prior,archived:action==='archive'?true:false,revision:(prior.revision||0)+1});
    if(action==='archive')for(const [qid,q] of questions)if(q.word_id===id)questions.set(qid,{...q,disabled:true,review_status:'needs_review'});
   }else questions.set(id,{...prior,disabled:true,review_status:'needs_review'});
  }
 }
 return [{...master,entries:Array.from(words.values())},{...recognition,questions:Array.from(questions.values())}];
}
export async function previewDailyDraft(db,id,owner,changes=null){
 const draft=await getDailyDraft(db,id,owner),base=await release(db,draft.baseReleaseId);
 if((await head(db))?.release_id!==draft.baseReleaseId)fail('草稿基准版本已变化，请重新核对',409);
 draftIndex(base.master.entries,changes??draft.changes);
 for(const [i,c] of (changes??draft.changes).entries())if(c.kind==='word'&&c.action==='upsert'&&!c.id&&!clean(c.value.meaning_zh))fail('第 '+(i+1)+' 项 '+c.value.term_en+' 缺少中文释义，请补充后重新检查');
 const [master,recognition]=applyChanges(base,changes??draft.changes);
 const counts=validateRelease(master,recognition);
 const old=new Map(base.master.entries.map(w=>[w.id,w])),active=master.entries.filter(w=>!w.archived);
 const added=(field,keyOf)=>active.reduce((n,w)=>n+w[field].filter(x=>!old.get(w.id)?.[field]?.some(y=>keyOf(y)===keyOf(x))).length,0);
 const disabled=new Set(recognition.questions.filter(q=>q.disabled).map(q=>q.id));
 const impacts=[];
 const original=new Map(base.recognition.questions.map(q=>[q.id,q]));
 for(const q of recognition.questions)if(describe(original.get(q.id))!==describe(q))
  impacts.push({id:q.id,label:q.prompt_en+' · '+describe(original.get(q.id))+' → '+describe(q),action:'答案核对'});
 for(const [before,after,field,title] of [[base.master.entries,master.entries,'archived',['恢复','归档']],[base.recognition.questions,recognition.questions,'disabled',['启用','停用']]]){
  const prior=new Map(before.map(v=>[v.id,v]));
  for(const row of after)if(prior.has(row.id)?!!prior.get(row.id)[field]!==!!row[field]:field==='disabled'&&!row.disabled)
   impacts.push({id:row.id,label:row.term_en||row.prompt_en,action:title[Number(!!row[field])]});
 }
 return {impacts,revision:draft.revision,newWords:active.filter(w=>!old.has(w.id)).length,newSenses:added('senses',s=>s.id),newTopics:added('sections',key),disabled:base.recognition.questions.filter(q=>!q.disabled&&disabled.has(q.id)).length,baseReleaseId:draft.baseReleaseId,counts,wordDelta:counts.words-base.master.entries.filter(w=>!w.archived).length,questionDelta:counts.questions-base.recognition.questions.filter(q=>!q.disabled).length};
}
export async function publishDaily(db,id,owner,input){
 const requestId=limit(input?.requestId,100,'幂等键'),note=limit(input?.note,500,'版本说明');
 const prior=await db.prepare('SELECT id,state,draft_id,actor,note FROM daily_releases WHERE request_id=?').bind(requestId).first();
 if(prior){if(prior.state==='published'&&prior.draft_id===id&&prior.actor===owner&&prior.note===note)return {releaseId:prior.id,alreadyPublished:true};fail('幂等键已被其他发布使用',409)}
 const draft=await getDailyDraft(db,id,owner),h=await head(db);
 if(draft.state!=='open'||draft.revision!==input?.revision||draft.baseReleaseId!==h?.release_id)fail('版本已更新，请重新核对',409);
 if(!draft.changes.length)fail('草稿为空');
 for(const c of draft.changes)if(c.reviewedAgainst&&c.reviewRevision!==undefined&&c.reviewRevision!==draft.revision)fail('草稿修订已变化，请重新复核');
 const base=await release(db,draft.baseReleaseId),[master,recognition]=applyChanges(base,draft.changes);
 draftIndex(base.master.entries,draft.changes);
 const candidate=await insertCandidate(db,{master,recognition,parentId:h.release_id,draftId:id,actor:owner,note,requestId});
 const [switched]=await db.batch([db.prepare('UPDATE daily_head SET release_id=?,revision=revision+1 WHERE library_id=? AND release_id=? AND revision=? AND EXISTS (SELECT 1 FROM daily_drafts WHERE id=? AND revision=? AND state=\'open\')').bind(candidate.id,LIBRARY,h.release_id,h.revision,id,draft.revision),db.prepare("UPDATE daily_releases SET state='published' WHERE id=? AND EXISTS (SELECT 1 FROM daily_head WHERE release_id=?)").bind(candidate.id,candidate.id),db.prepare("UPDATE daily_drafts SET state='published' WHERE id=? AND EXISTS (SELECT 1 FROM daily_head WHERE release_id=?)").bind(id,candidate.id)]);
 if(!switched.meta.changes)fail('发布版本冲突，请刷新',409);
 return currentDaily(db);
}
export async function listDailyReleases(db){
 return (await db.prepare("SELECT id,parent_id,restored_from,note,active_words AS word_count,active_questions AS question_count,created_at,digest FROM daily_releases WHERE state='published' ORDER BY created_at DESC LIMIT 30").all()).results;
}
export async function exportDailyRelease(db,id){
 const data=await release(db,id);if(data.info.state!=='published')fail('版本不存在',404);
 return {releaseId:id,createdAt:data.info.created_at,digest:data.info.digest,master:data.master,recognition:data.recognition};
}
export async function restoreDaily(db,id,owner,input){
 const requestId=limit(input?.requestId,100,'幂等键'),note=limit(input?.note,500,'版本说明');
 const prior=await db.prepare('SELECT id,state,restored_from,actor,note FROM daily_releases WHERE request_id=?').bind(requestId).first();
 if(prior){if(prior.state==='published'&&prior.restored_from===id&&prior.actor===owner&&prior.note===note)return {releaseId:prior.id,alreadyRestored:true};fail('幂等键已被其他操作使用',409)}
 const h=await head(db);if(!h||input?.baseReleaseId!==h.release_id)fail('当前版本已变化，请刷新',409);
 const target=await release(db,id);if(target.info.state!=='published')fail('只能恢复已发布版本',404);
 const candidate=await insertCandidate(db,{master:target.master,recognition:target.recognition,parentId:h.release_id,restoredFrom:id,actor:owner,note,requestId});
 const [result]=await db.batch([db.prepare('UPDATE daily_head SET release_id=?,revision=revision+1 WHERE library_id=? AND release_id=? AND revision=?').bind(candidate.id,LIBRARY,h.release_id,h.revision),db.prepare("UPDATE daily_releases SET state='published' WHERE id=? AND EXISTS (SELECT 1 FROM daily_head WHERE release_id=?)").bind(candidate.id,candidate.id)]);
 if(!result.meta.changes)fail('当前版本已变化，请刷新',409);
 return currentDaily(db);
}

// Build an index including pending edits, without allocating persistent IDs.
function draftIndex(entries,changes){
 const byId=new Map(entries.map(w=>[w.id,w])),added=[];
 for(const [index,c] of changes.entries()){
  if(c.kind!=='word')continue;
  const word={...byId.get(c.id),...c.value,id:c.id,archived:c.action==='archive'||!!c.keepArchived,index};
  if(c.id)byId.set(c.id,word);else added.push(word);
 }
 const terms=new Map();
 for(const word of [...byId.values(),...added]){
  const k=key(word.term_en);
  if(!k||terms.has(k)){
   const index=word.index??terms.get(k)?.index;
   fail('英文为空或重复：'+word.term_en+(index===undefined?'':'，请核对草稿第 '+(index+1)+' 项'));
  }
  terms.set(k,word);
 }
 return terms;
}
export async function mergeDaily(db,id,owner,input){
 const draft=await getDailyDraft(db,id,owner);
 if(draft.state!=='open'||draft.revision!==input.revision||(await head(db))?.release_id!==draft.baseReleaseId)fail('版本已变化，请刷新并重新预览',409);
 if(!Array.isArray(input.rows)||input.rows.length>2000)fail('每批最多 2000 行');
 const base=await release(db,draft.baseReleaseId),changes=structuredClone(draft.changes);
 const terms=draftIndex(base.master.entries,changes),rows=[];
 for(const [i,row] of input.rows.entries()){
  const term=clean(row?.term),meaning=clean(row?.meaning),section=clean(row?.section);
  const report={line:i+1,term,meaning,section,target:destination(section)};rows.push(report);
  if(!term||!section||term.length>120||section.length>120||meaning.length>300||[term,meaning,section].some(x=>/^[=+@]|[\u0000-\u0008]/.test(x))){
   report.status='invalid';report.reason='英文或分类为空、字段过长或格式不安全';continue;
  }
  const k=key(term),word=terms.get(k);
  if(!word){
   const value={term_en:term,meaning_zh:meaning,sections:[section],source:'teacher',senses:[{meaning_zh:meaning}]};
   terms.set(k,{...value,index:changes.length});changes.push({kind:'word',action:'upsert',value});
   report.status='new';if(!meaning)report.reason='发布前需补中文';continue;
  }
  if(word.archived){report.status='archived';report.reason='请在归档区恢复或跳过';continue}
  const conflict=meaning&&![word.meaning_zh,...(word.senses||[]).map(s=>s.meaning_zh)].some(m=>key(m)===key(meaning));
  const link=!associated(word,section);
  report.current=word.meaning_zh;
  report.status=conflict?'conflict':link?'topic':'duplicate';
  if(conflict&&row.approveSense!==true)continue;
  if(!conflict&&!(link&&input.link===true))continue;
  const value={extraTopics:link&&input.link===true?[...(word.extraTopics||[]),section]:word.extraTopics,sections:link&&input.link===true?[...word.sections,section]:word.sections,
   senses:conflict?[...word.senses,{meaning_zh:meaning}]:word.senses};
  if(word.index===undefined||changes[word.index].action!=='upsert'){
   word.index=changes.length;changes.push({kind:'word',action:'upsert',id:word.id,value});
  }else Object.assign(changes[word.index].value,value);
  Object.assign(word,value);report.applied=true;
 }
 const count=rows.filter(x=>x.status==='new'||x.applied).length;
 if(input.save===true){
  if(!count||input.count!==count)fail('合并数量已变，请重新预览',409);
  return saveDailyDraft(db,id,owner,{changes,revision:draft.revision});
 }
 return {rows,count};
}

export async function listDrafts(db,owner){
 const rows=(await db.prepare("SELECT id,base_release_id AS baseReleaseId,updated_at AS updatedAt,revision,state,discarded_at,json_array_length(changes_json) AS count FROM daily_drafts WHERE owner=? ORDER BY updated_at DESC").bind(owner).all()).results;
 return {drafts:rows.map(r=>({...r,state:r.discarded_at?'discarded':r.state}))};
}
export async function discardDraft(db,id,owner,input){
 const r=await db.prepare("UPDATE daily_drafts SET discarded_at=?,revision=revision+1,updated_at=? WHERE owner=? AND id=? AND revision=? AND state='open' AND discarded_at IS NULL").bind(now(),now(),owner,id,input.revision).run();
 if(!r.meta.changes)fail('草稿已变更，请刷新',409);
 return {discarded:true};
}
const correctText=q=>q?.options?.find(o=>o.id===q.correct_option_id)?.text;
const describe=q=>q?[correctText(q)||'未确认',q.tested_sense_id,q.disabled?'停用':'启用'].join(' · '):'新增';
const equal=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
function content(row){
 if(!row)return row;
 const {revision,question_version,answer_snapshot,...value}=row;
 if(value.archived===false)delete value.archived;
 return value;
}
export async function copyDraft(db,id,owner,input){
 const draft=await getDailyDraft(db,id,owner),h=await head(db);
 if(draft.revision!==input.revision||input.baseReleaseId!==h.release_id)fail('草稿或版本已更新，请重新核对',409);
 const old=await release(db,draft.baseReleaseId),latest=await release(db,h.release_id);
 const changes=[],conflicts=[];
 if(checkReviewDraft(draft.changes,old)){
  checkReviewDraft(draft.changes,latest);applyReview(latest);changes.push(...draft.changes);
 }else if(draft.baseReleaseId===h.release_id){
  if(Object.keys(input.decisions||{}).length)fail('决策与本次冲突不匹配');
  changes.push(...draft.changes);
 }else {
 const final=new Map(),used=new Set();
 for(const [i,c] of draft.changes.entries()){
  const k=c.id?c.kind+':'+c.id:i,prev=final.get(k)?.[1];
  // Fold content independently from later state transitions.
  let change=c;
  if(prev?.action==='upsert'){
   if(c.action==='upsert')change={...c,value:{...prev.value,...c.value}};
   else if(c.kind==='question')change={...prev,keepDisabled:true,confirmed:false};
   else change={...prev,keepArchived:c.action==='archive'};
  }
  final.set(k,[i,change]);
 }
 for(const [index,c] of final.values()){
  const rows=r=>c.kind==='word'?r.master.entries:r.recognition.questions;
  const find=r=>rows(r).find(v=>c.id?v.id===c.id:key(v.term_en||v.prompt_en)===key(c.value?.term_en||c.value?.prompt_en));
  const base=find(old),current=find(latest);
  const mine=c.action==='upsert'?{...base,...c.value,...(c.kind==='question'?{disabled:!!c.keepDisabled}:{archived:!!c.keepArchived})}:c.kind==='word'?{...base,archived:c.action==='archive'}:{...base,disabled:true};
  const question=c.kind==='question',word=r=>r.master.entries.find(w=>w.id===(mine.word_id||base?.word_id));
  const oldWord=question&&word(old),newWord=question&&word(latest);
  const dependency=w=>w&&[w.archived||false,w.term_en,w.senses.find(s=>s.id===mine.tested_sense_id)];
  const risk=c.action==='upsert'&&(question?!!current&&(
   (current.disabled&&draft.baseReleaseId!==h.release_id&&!c.keepDisabled)||
   !!base?.disabled!==!!current.disabled||!!current.disabled&&!c.keepDisabled||
   !equal(dependency(oldWord),dependency(newWord))||base?.tested_sense_id!==current.tested_sense_id||
   base?.prompt_en!==current.prompt_en||base?.correct_option_id!==current.correct_option_id||
   correctText(base)!==correctText(current)||(!c.keepDisabled&&c.confirmed===true)):
   !!current?.archived||!!base?.archived!==!!current?.archived);
  if(!risk&&(equal(content(mine),content(current))||c.action==='disable'&&current?.disabled||c.action==='archive'&&current?.archived))continue;
  if(!c.id&&current&&c.kind==='word'&&key(current.meaning_zh)===key(mine.meaning_zh)&&
     equal(current.sections,mine.sections)&&(!mine.senses||equal(mine.senses.map(s=>s.meaning_zh),current.senses.map(s=>s.meaning_zh))))continue;
  if(!risk&&equal(base,current)&&(!c.id||current)){
   const clean={...c};delete clean.reviewedAgainst;changes.push(clean);continue
  }
  if(!risk&&base&&current&&c.action==='upsert'&&!!base.archived===!!current.archived){
   const edited=Object.keys(c.value).filter(k=>!equal(base[k],mine[k]));
   if(!c.keepArchived&&!c.keepDisabled&&(!question||equal(base.options,current.options))&&edited.every(k=>equal(base[k],current[k])||equal(mine[k],current[k]))){
    const value={...current};for(const k of edited)value[k]=mine[k];
    if(!equal(value,current)){const merged={...c,value};delete merged.reviewedAgainst;changes.push(merged)}
    continue;
   }
  }
  const reason=question?(current?.disabled?'最新题目已停用':'关联义项、题干或答案发生变化'):current?.archived?'最新词条已归档':'同一词条存在不同修改';
  const choice=input.decisions?.[index];
  if(choice===undefined){conflicts.push({index,kind:c.kind,reason,base:base||null,mine,current:current||null,word:newWord||null});continue}
  used.add(String(index));
  if(choice==='latest')continue;
  if(!c.id&&current)fail('新增条目与新版同名，请保留新版并单独核对');
  if(!current&&c.id)fail('原项已删除，请保留新版并单独重新添加');
  if(choice==='mine'&&!risk&&!question&&c.id){changes.push({...c,...(current?{id:current.id}:{})});continue}
  if(!bodyObject(choice)||!bodyObject(choice.value))fail('请逐项核对冲突');
  const allowed=question?['options','correct_option_id','tested_sense_id','prompt_en','category']:['term_en','meaning_zh','sections','senses'];
  if(Object.keys(choice.value).some(k=>!allowed.includes(k)))fail('不可修改系统字段');
  const candidate={kind:c.kind,action:'upsert',id:current?.id,value:{...current,...choice.value}};
  if(question){
   if(choice.mode==='hold')candidate.keepDisabled=true;
   else if(choice.mode==='enable'&&choice.confirmed===true&&choice.releaseId===h.release_id)candidate.confirmed=true;
   else fail('请明确选择停用或重新复核');
   const opts=candidate.value.options;
   if(!Array.isArray(opts)||opts.length!==4||new Set(opts.map(o=>key(o.text))).size!==4||new Set(opts.map(o=>o.id)).size!==4||!opts.every(o=>current.options.some(v=>v.id===o.id)))fail('请核对四个选项');
  }else{
   if(choice.mode==='archive')candidate.keepArchived=true;
   else if(choice.mode!=='edit'||current?.archived&&!choice.restore)fail('恢复归档词条需单独确认');
  }
  changes.push(candidate);
 }
 if(Object.keys(input.decisions||{}).some(k=>!used.has(k)))fail('决策与本次冲突不匹配');
 }
 if(conflicts.length||!input.save)return {conflicts,count:changes.length};
 const fresh=await getDailyDraft(db,id,owner);
 if(fresh.revision!==draft.revision||fresh.state!==draft.state)fail('草稿已变更',409);
 bindReviews(latest,changes,1);
 if(new TextEncoder().encode(JSON.stringify(changes)).length>900000)fail('草稿超出限制');
 draftIndex(latest.master.entries,changes);
 validateRelease(...applyChanges(latest,changes));
 const copyId=uuid();
 const result=await db.prepare("INSERT INTO daily_drafts(id,owner,base_release_id,changes_json,state,updated_at,revision) SELECT ?,?,?,?,'open',?,1 WHERE EXISTS (SELECT 1 FROM daily_head WHERE library_id=? AND release_id=?) AND EXISTS (SELECT 1 FROM daily_drafts WHERE id=? AND owner=? AND revision=? AND state=?)")
  .bind(copyId,owner,h.release_id,JSON.stringify(changes),now(),LIBRARY,h.release_id,id,owner,draft.revision,draft.state==='discarded'?'open':draft.state).run();
 if(!result.meta.changes)fail('发布版或原草稿已变化，请重新核对',409);
 return getDailyDraft(db,copyId,owner);
}
