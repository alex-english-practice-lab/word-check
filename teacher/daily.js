(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const state={view:null,draft:null,rows:[],checked:false,publishing:false,publishRequestId:null,editDraftIndex:null};
 const message=(value,error=false)=>{(error?$('error'):$('status')).textContent=value;if(error)$('status').textContent='';else $('error').textContent=''};
 async function api(path,method='GET',value){
  const response=await fetch('/api/teacher/daily'+path,{method,credentials:'same-origin',headers:value?{'Content-Type':'application/json'}:{},body:value?JSON.stringify(value):undefined,cache:'no-store'});
  const data=await response.json();if(!response.ok)throw Error(data.error||'请求失败');return data;
 }
 function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
 function showError(error){message(error.message||String(error),true)}
 function render(){
  const view=state.view;if(!view?.enabled){$('summary').textContent='尚未初始化';$('initialize').hidden=false;return}
  $('initialize').hidden=true;
  $('summary').textContent=`版本 ${view.releaseId.slice(0,8)} · ${view.words.length} 词 · ${view.questions.filter(q=>!q.disabled).length} 道识别题 · ${view.withoutQuestion} 个词暂无题`;
  const query=$('search').value.trim().toLocaleLowerCase();$('results').replaceChildren();
  for(const word of view.words.filter(w=>[w.term_en,w.meaning_zh,...w.sections].join(' ').toLocaleLowerCase().includes(query)).slice(0,30)){
   const row=node('div',`${word.term_en} · ${word.meaning_zh} · ${word.sections.join(' / ')}`);row.style.margin='.5rem 0';
   const button=node('button','编辑');button.type='button';button.className='secondary';button.addEventListener('click',()=>edit(word));row.append(' ',button);$('results').append(row);
  }
  $('archived').replaceChildren();for(const word of view.archived.filter(w=>w.term_en.toLocaleLowerCase().includes(query)).slice(0,30)){
   const row=node('div',`${word.term_en} · ${word.meaning_zh}`),button=node('button','恢复到草稿');button.type='button';button.className='secondary';button.addEventListener('click',()=>add([{kind:'word',action:'restore',id:word.id}]).catch(showError));row.append(' ',button);$('archived').append(row);
  }
  $('questionWord').replaceChildren();for(const word of view.words){const option=new Option(`${word.term_en} · ${word.meaning_zh}`,word.id);$('questionWord').add(option)}
  $('draftSummary').textContent=state.draft?`草稿 ${state.draft.id.slice(0,8)} · ${state.draft.changes.length} 项改动 · 基于 ${state.draft.baseReleaseId.slice(0,8)}`:'尚无草稿';
  $('draftChanges').replaceChildren();state.draft?.changes.forEach((change,index)=>{
   const label=change.kind==='word'?(change.value?.term_en||view.words.find(w=>w.id===change.id)?.term_en||change.id):change.value?.prompt_en||change.id;
   const row=node('div',`${index+1}. ${change.action} · ${label}${change.kind==='word'&&!change.value?.meaning_zh&&change.action==='upsert'?' · 中文待补':''}`);
   if(change.kind==='word'&&change.action==='upsert'&&!change.id){const button=node('button','补充/编辑');button.type='button';button.className='secondary';button.addEventListener('click',()=>editDraftWord(index));row.append(' ',button)}
   const remove=node('button','移除');remove.type='button';remove.className='secondary';remove.addEventListener('click',()=>saveChanges(state.draft.changes.filter((_,i)=>i!==index)).catch(showError));row.append(' ',remove);$('draftChanges').append(row);
  });
  renderSenses();
  $('questionList').replaceChildren();for(const q of view.questions.filter(x=>x.prompt_en.toLocaleLowerCase().includes(query)).slice(0,40)){
   const row=node('div',`${q.prompt_en} · ${q.options.find(o=>o.id===q.correct_option_id)?.text||''} · ${q.disabled?'待复核':'可用'}`);
   const editButton=node('button','复核/编辑');editButton.type='button';editButton.className='secondary';editButton.addEventListener('click',()=>editQuestion(q));row.append(' ',editButton);
   if(!q.disabled){const off=node('button','停用');off.type='button';off.className='secondary';off.addEventListener('click',()=>add([{kind:'question',action:'disable',id:q.id}]).catch(showError));row.append(' ',off)}$('questionList').append(row);
  }
  $('publish').disabled=state.publishing||!state.checked||!state.draft?.changes.length;
 }
 function renderSenses(){const word=state.view?.words.find(w=>w.id===$('questionWord').value);const previous=$('questionSense').value;$('questionSense').replaceChildren();for(const sense of word?.senses||[])$('questionSense').add(new Option(sense.meaning_zh,sense.id));if(word?.senses.some(x=>x.id===previous))$('questionSense').value=previous}
 function editQuestion(q){$('questionId').value=q.id;$('questionWord').value=q.word_id;renderSenses();$('questionSense').value=q.tested_sense_id;$('answer').value=q.options.find(o=>o.id===q.correct_option_id)?.text||'';const others=q.options.filter(o=>o.id!==q.correct_option_id);document.querySelectorAll('.distractor').forEach((input,i)=>input.value=others[i]?.text||'');$('questionForm').scrollIntoView({block:'center'})}
 function edit(word){state.editDraftIndex=null;$('editForm').hidden=false;$('archive').hidden=false;$('wordId').value=word.id;$('editTitle').textContent='编辑 '+word.term_en;$('wordTerm').value=word.term_en;$('wordMeaning').value=word.meaning_zh;$('wordSections').value=word.sections.join(', ');$('wordSense').value=word.senses[0]?.meaning_zh||word.meaning_zh;$('otherSenses').value=word.senses.slice(1).map(s=>s.meaning_zh).join('\n');$('editForm').scrollIntoView({block:'nearest'})}
 function editDraftWord(index){const word=state.draft.changes[index].value;state.editDraftIndex=index;$('editForm').hidden=false;$('archive').hidden=true;$('wordId').value='';$('editTitle').textContent='补充草稿 '+word.term_en;$('wordTerm').value=word.term_en;$('wordMeaning').value=word.meaning_zh||'';$('wordSections').value=word.sections?.join(', ')||'';$('wordSense').value=word.senses?.[0]?.meaning_zh||'';$('otherSenses').value=word.senses?.slice(1).map(s=>s.meaning_zh).join('\n')||'';$('editForm').scrollIntoView({block:'nearest'})}
 async function refresh(){state.view=await api('');render();const history=await api('/releases');$('history').replaceChildren();for(const item of history.releases){
   const row=node('div',`${item.created_at} · ${item.id.slice(0,8)} · ${item.word_count} 词 / ${item.question_count} 题 · ${item.note}`);row.style.margin='.5rem 0';
   const exportButton=node('button','导出 JSON');exportButton.className='secondary';exportButton.type='button';exportButton.addEventListener('click',()=>exportRelease(item).catch(showError));row.append(' ',exportButton);
   if(item.id!==state.view.releaseId){const button=node('button','预览并恢复');button.className='secondary';button.type='button';button.addEventListener('click',()=>restore(item));row.append(' ',button)}$('history').append(row);
  }}
 async function exportRelease(item){const data=await api('/releases/'+item.id),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`wordcheck-daily-${item.id.slice(0,8)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function getDraft(){if(state.draft?.state==='open'&&state.draft.baseReleaseId===state.view.releaseId)return state.draft;
  const saved=localStorage.getItem('wordcheck.daily.teacherDraft');if(saved){try{const draft=await api('/drafts/'+saved);if(draft.state==='open'&&draft.baseReleaseId===state.view.releaseId){state.draft=draft;render();return draft}}catch(_){/* Make a new draft. */}}
  state.draft=await api('/drafts','POST',{});localStorage.setItem('wordcheck.daily.teacherDraft',state.draft.id);render();return state.draft;
 }
 async function saveChanges(changes){await getDraft();state.draft=await api('/drafts/'+state.draft.id,'PATCH',{revision:state.draft.revision,changes});state.checked=false;state.publishRequestId=null;render();message('草稿已保存，学生尚不可见')}
 async function add(changes){await getDraft();return saveChanges([...state.draft.changes,...changes])}
 async function restore(item){let target;try{target=await api('/releases/'+item.id)}catch(error){showError(error);return}const words=target.master.entries.filter(w=>!w.archived).length,questions=target.recognition.questions.filter(q=>!q.disabled).length;
  if(!confirm(`恢复 ${item.id.slice(0,8)}：词条 ${state.view.words.length} → ${words}，可用题 ${state.view.questions.filter(q=>!q.disabled).length} → ${questions}。将创建新版本，历史保留。确认？`))return;
  try{const result=await api('/releases/'+item.id+'/restore','POST',{baseReleaseId:state.view.releaseId,requestId:crypto.randomUUID(),note:'恢复版本 '+item.id.slice(0,8)});state.draft=null;localStorage.removeItem('wordcheck.daily.teacherDraft');await refresh();message('已恢复为新版本 '+result.releaseId.slice(0,8))}catch(error){showError(error)}}
 $('initialize').addEventListener('click',async()=>{try{message('正在导入初始词库…');await api('/initialize','POST',{});await refresh();message('初始词库已导入')}catch(error){showError(error)}});
 $('search').addEventListener('input',render);
 $('cancelEdit').addEventListener('click',()=>{$('editForm').hidden=true;state.editDraftIndex=null});
 $('editForm').addEventListener('submit',async event=>{event.preventDefault();try{
   const id=$('wordId').value,word=state.view.words.find(w=>w.id===id),sections=$('wordSections').value.split(',').map(x=>x.trim()).filter(Boolean);
   const draftWord=state.editDraftIndex===null?null:state.draft.changes[state.editDraftIndex]?.value;
   const original=word||draftWord;if(!original)throw Error('找不到要编辑的词条');
   const meanings=[$('wordSense').value,...$('otherSenses').value.split(/\r?\n/)].map(x=>x.trim()).filter(Boolean);
   if(!meanings.length)throw Error('至少填写一个义项');
   const senses=meanings.map((meaning_zh,i)=>({...original.senses?.[i],meaning_zh}));
   const change={kind:'word',action:'upsert',...(id?{id}:{}),value:{...original,term_en:$('wordTerm').value.trim(),meaning_zh:$('wordMeaning').value.trim(),sections,senses}};
   if(state.editDraftIndex!==null){const changes=[...state.draft.changes];changes[state.editDraftIndex]=change;await saveChanges(changes)}else await add([change]);
   $('editForm').hidden=true;state.editDraftIndex=null;
  }catch(error){showError(error)}});
 $('archive').addEventListener('click',async()=>{try{await add([{kind:'word',action:'archive',id:$('wordId').value}]);$('editForm').hidden=true}catch(error){showError(error)}});
 $('questionWord').addEventListener('change',renderSenses);
 $('questionClear').addEventListener('click',()=>{$('questionForm').reset();$('questionId').value='';renderSenses();$('questionPreview').textContent=''});
 $('previewPaste').addEventListener('click',async()=>{try{const {rows}=await api('/paste','POST',{text:$('paste').value,category:$('defaultCategory').value});state.rows=rows;$('pasteResult').replaceChildren();for(const row of rows)$('pasteResult').append(node('p',`${row.line}. ${row.term||row.raw} · ${row.status}${row.reason?' · '+row.reason:''}`));$('addPaste').hidden=!rows.some(x=>x.status==='new');message(`已核对 ${rows.length} 行；缺中文的词可以暂存，补齐后再发布；冲突行不会加入草稿`)}catch(error){showError(error)}});
 $('addPaste').addEventListener('click',async()=>{try{const changes=state.rows.filter(x=>x.status==='new').map(x=>({kind:'word',action:'upsert',value:{term_en:x.term,meaning_zh:x.meaning,sections:[x.section],source:'teacher',senses:[{meaning_zh:x.meaning}]}}));if(!changes.length)throw Error('没有可添加的新词');await add(changes);$('addPaste').hidden=true}catch(error){showError(error)}});
 $('questionForm').addEventListener('submit',async event=>{event.preventDefault();try{
   const word=state.view.words.find(w=>w.id===$('questionWord').value),options=[$('answer').value,...Array.from(document.querySelectorAll('.distractor'),x=>x.value)].map(text=>({id:'o_'+crypto.randomUUID().replaceAll('-','').slice(0,14),text:text.trim()}));
   if(new Set(options.map(o=>o.text.normalize('NFKC').toLocaleLowerCase())).size!==4)throw Error('四个选项必须不同');
   $('questionPreview').textContent=`学生预览：${word.term_en} → ${options.map(o=>o.text).join(' / ')}；正确答案：${options[0].text}`;
   if(!confirm('已核对题干、义项和干扰项，只有一个合理答案？'))return;
   await add([{kind:'question',action:'upsert',id:$('questionId').value||undefined,value:{word_id:word.id,tested_sense_id:$('questionSense').value,prompt_en:word.term_en,category:word.sections.at(-1),options,correct_option_id:options[0].id,source:'teacher'}}]);
   $('questionId').value='';
  }catch(error){showError(error)}});
 $('checkDraft').addEventListener('click',async()=>{try{await getDraft();const result=await api('/drafts/'+state.draft.id+'/preview','POST',{});state.checked=true;render();message(`核对通过：发布后 ${result.counts.words} 词（${result.wordDelta>=0?'+':''}${result.wordDelta}），${result.counts.questions} 题（${result.questionDelta>=0?'+':''}${result.questionDelta}）。请填写版本说明再发布。`)}catch(error){state.checked=false;render();showError(error)}});
 $('publish').addEventListener('click',async()=>{try{if(!state.checked||!$('note').value.trim())throw Error('请先核对并填写版本说明');if(!confirm('确认将草稿发布给学生的新一轮练习？'))return;
   state.publishing=true;render();
   const result=await api('/drafts/'+state.draft.id+'/publish','POST',{revision:state.draft.revision,requestId:(state.publishRequestId ||= crypto.randomUUID()),note:$('note').value});state.draft=null;state.checked=false;state.publishRequestId=null;localStorage.removeItem('wordcheck.daily.teacherDraft');await refresh();message('已发布 '+result.releaseId.slice(0,8))
  }catch(error){showError(error)}finally{state.publishing=false;render()}});
 refresh().then(()=>getDraft().catch(showError)).catch(showError);
})();
