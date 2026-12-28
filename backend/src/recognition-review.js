import batch from '../data/recognition-59328531-v2.json' with {type:'json'};
import {InputError} from './identity.js';

const batchId='recognition-59328531-v2';
const held=batch.questions.filter(q=>q.review_status==='needs_review');
const holds=new Map(held.map(q=>[q.word_id,q]));
const fail=message=>{throw new InputError(message,422)};
const correct=q=>q.options.find(o=>o.id===q.correct_option_id)?.text;

export const originalRelease=batch.source_release;
export function reviewInfo(releaseId,digest){
 if(releaseId!==batch.source_release||digest!==batch.source_digest)return null;
 return {id:batchId,ready:batch.questions.length-held.length,held:held.map(q=>q.prompt_en)};
}

export function checkReviewDraft(changes,base){
 if(!changes.some(c=>c.action==='reviewBatch'))return false;
 const [c]=changes;
 if(changes.length!==1||c.kind!=='question'||c.id!==batchId)fail('请单独使用空草稿导入本次识别题');
 if(!reviewInfo(base.reviewSource||base.info.id,base.info.digest))fail('复审题库与当前发布版本不匹配，请重新核对');
 return true;
}

// The reviewed source remains disabled. Only the candidate release gets enabled copies.
export function applyReview(base){
 const {master,recognition}=base;
 const words=new Map(master.entries.map(w=>[w.id,w]));
 const covered=new Set(recognition.questions.map(q=>q.word_id));
 const ids=new Set(recognition.questions.map(q=>q.id));
 const additions=batch.questions.map(row=>{
  const q={...batch.common,...row},word=words.get(q.word_id);
  const sense=word?.senses.find(s=>s.id===q.tested_sense_id);
  const answer=correct(q),hold=q.review_status==='needs_review';
  if(!word||word.archived||covered.has(q.word_id)||ids.has(q.id)||!sense||!answer||
     q.prompt_en!==word.term_en||!word.sections.includes(q.category)||answer!==sense.meaning_zh||
     q.disabled!==true||!['ready_for_pilot','needs_review'].includes(q.review_status)||
     hold!==q.quality_flags.includes('source_meaning_revision_required')||
     q.options.length!==4||new Set(q.options.map(o=>o.id)).size!==4||
     new Set(q.options.map(o=>o.text.trim().normalize('NFKC'))).size!==4)fail('复审题与原词条不匹配或重复：'+q.id);
  covered.add(q.word_id);ids.add(q.id);
  return {...q,disabled:hold,answer_snapshot:{prompt_en:q.prompt_en,correct_answer_text:answer,option_texts:q.options.map(o=>o.text)}};
 });
 const summary=batch.review_summary;
 if(covered.size!==words.size||held.length!==summary.source_hold||additions.length-held.length!==summary.pilot_eligible)fail('复审题覆盖数不一致');
 return [master,{...recognition,questions:[...recognition.questions,...additions]}];
}

export function checkHold(word,q){
 const original=holds.get(q.word_id);
 if(!original)return;
 const sense=word?.senses?.find(s=>s.id===q.tested_sense_id);
 if(q.id!==original.id||q.tested_sense_id!==original.tested_sense_id||!sense||sense.meaning_zh.normalize('NFKC').trim()===correct(original).normalize('NFKC').trim()||correct(q)!==sense.meaning_zh)fail('请先修订源义项，并核对正确答案：'+original.prompt_en);
}
