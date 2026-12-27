(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const state={view:null,draft:null,rows:[],checked:false,publishing:false,publishRequestId:null,editDraftIndex:null};
 const message=(value,error=false)=>{(error?$('error'):$('status')).textContent=value;if(error)$('status').textContent='';else $('error').textContent=''};
 async function api(path,method='GET',value){
  const response=await fetch('/api/teacher/daily'+path,{method,credentials:'same-origin',headers:value?{'Content-Type':'application/json'}:{},body:value?JSON.stringify(value):undefined,cache:'no-store'});
  const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error||'请求失败'),{status:response.status});return data;
 }
 function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
 function showError(error){if($('editor').open)$('editError').textContent=error.message;message(error.message||String(error),true)}
 function render(){
  const view=state.view;if(!view?.enabled){$('summary').textContent='尚未初始化';$('initialize').hidden=false;return}
  $('initialize').hidden=true;
  const batch=view.reviewBatch;
  $('reviewBatch').hidden=!batch;
  if(batch){
   $('reviewTotals').textContent='可试用 '+batch.ready+' 题 · 暂缓 '+batch.held.length+' 题，需先修订源释义。原题保持不变。';
   $('reviewHolds').textContent=batch.held.join('、');
   $('stageReview').disabled=!state.draft||!!state.draft.changes.length||state.publishing;
  }
  $('summary').textContent=`版本 ${view.releaseId.slice(0,8)} · ${view.words.length} 词 · ${view.questions.filter(q=>!q.disabled).length} 道识别题 · ${view.withoutQuestion} 个词暂无题`;
  const query=$('search').value.trim().toLowerCase();topics();showWords();
  $('summary').textContent+=' · 草稿 '+(state.draft?.changes.length||0)+' 项';




  $('archived').replaceChildren();for(const word of view.archived.filter(w=>w.term_en.toLocaleLowerCase().includes(query))){
   const row=node('div',`${word.term_en} · ${word.meaning_zh}`),button=node('button','恢复到草稿');button.type='button';button.className='secondary';button.addEventListener('click',()=>add([{kind:'word',action:'restore',id:word.id}]).catch(showError));row.append(' ',button);$('archived').append(row);
  }
  $('questionWord').replaceChildren();for(const word of view.words){const option=new Option(`${word.term_en} · ${word.meaning_zh}`,word.id);$('questionWord').add(option)}
  $('draftSummary').textContent=state.draft?`草稿 ${state.draft.id.slice(0,8)} · ${state.draft.changes.length} 项改动 · 基于 ${state.draft.baseReleaseId.slice(0,8)}`:'尚无草稿';
  $('draftChanges').replaceChildren();state.draft?.changes.forEach((change,index)=>{
   const label=change.action==='reviewBatch'?'认词单选题 · '+batch.ready+' 道可用，'+batch.held.length+' 道暂缓':change.kind==='word'?(change.value?.term_en||view.words.find(w=>w.id===change.id)?.term_en||change.id):change.value?.prompt_en||change.id;
   const row=node('div',`${index+1}. ${{upsert:change.id?'编辑':'新增',archive:'归档',restore:'恢复',disable:'停用',reviewBatch:'第二轮复审'}[change.action]} · ${label}${change.kind==='word'&&!change.id&&!change.value?.meaning_zh&&change.action==='upsert'?' · 中文待补':''}`);
   if(change.kind==='word'&&change.action==='upsert'&&!change.id){const button=node('button','补充/编辑');button.type='button';button.className='secondary';button.addEventListener('click',()=>editDraftWord(index));row.append(' ',button)}
   const remove=node('button','移除');remove.type='button';remove.className='secondary';remove.addEventListener('click',()=>saveChanges(state.draft.changes.filter((_,i)=>i!==index)).catch(showError));row.append(' ',remove);$('draftChanges').append(row);
  });
  renderSenses();
  $('questionList').replaceChildren();for(const q of view.questions.filter(x=>x.prompt_en.toLocaleLowerCase().includes(query))){
   const row=node('div',`${q.prompt_en} · ${q.options.find(o=>o.id===q.correct_option_id)?.text||''} · ${q.disabled?'待复核':'可用'}`);
   const editButton=node('button','复核/编辑');editButton.type='button';editButton.className='secondary';editButton.addEventListener('click',()=>editQuestion(q));row.append(' ',editButton);
   if(!q.disabled){const off=node('button','停用');off.type='button';off.className='secondary';off.addEventListener('click',()=>add([{kind:'question',action:'disable',id:q.id}]).catch(showError));row.append(' ',off)}$('questionList').append(row);
  }
  publication();
 }
 function renderSenses(){const word=state.view?.words.find(w=>w.id===$('questionWord').value);const previous=$('questionSense').value;$('questionSense').replaceChildren();for(const sense of word?.senses||[])$('questionSense').add(new Option(sense.meaning_zh,sense.id));if(word?.senses.some(x=>x.id===previous))$('questionSense').value=previous}
 function editQuestion(q){$('questionId').value=q.id;$('questionWord').value=q.word_id;renderSenses();$('questionSense').value=q.tested_sense_id;$('answer').value=q.options.find(o=>o.id===q.correct_option_id)?.text||'';const others=q.options.filter(o=>o.id!==q.correct_option_id);document.querySelectorAll('.distractor').forEach((input,i)=>input.value=others[i]?.text||'');$('questionForm').scrollIntoView({block:'center'})}
 function edit(word){state.editDraftIndex=null;$('editTopic').value='';$('editError').textContent='';$('editor').showModal();$('editForm').hidden=false;$('archive').hidden=false;$('wordId').value=word.id;$('editTitle').textContent='编辑 '+word.term_en;$('wordTerm').value=word.term_en;$('wordMeaning').value=word.meaning_zh;$('wordSections').value=word.sections.join('\n');$('wordSense').value=word.senses[0]?.meaning_zh||word.meaning_zh;$('otherSenses').value=word.senses.slice(1).map(s=>s.meaning_zh).join('\n');$('editForm').scrollIntoView({block:'nearest'})}
 function editDraftWord(index){const word=state.draft.changes[index].value;state.editDraftIndex=index;$('editTopic').value='';$('editError').textContent='';$('editor').showModal();$('editForm').hidden=false;$('archive').hidden=true;$('wordId').value='';$('editTitle').textContent='补充草稿 '+word.term_en;$('wordTerm').value=word.term_en;$('wordMeaning').value=word.meaning_zh||'';$('wordSections').value=word.sections?.join('\n')||'';$('wordSense').value=word.senses?.[0]?.meaning_zh||'';$('otherSenses').value=word.senses?.slice(1).map(s=>s.meaning_zh).join('\n')||'';$('editForm').scrollIntoView({block:'nearest'})}
 async function refresh(){state.view=await api('');render();const history=await api('/releases');$('history').replaceChildren();for(const item of history.releases){
   const row=node('div',`${item.created_at} · ${item.id.slice(0,8)} · ${item.word_count} 词 / ${item.question_count} 题 · ${item.note}`);row.style.margin='.5rem 0';
   const exportButton=node('button','导出 JSON');exportButton.className='secondary';exportButton.type='button';exportButton.addEventListener('click',()=>exportRelease(item).catch(showError));row.append(' ',exportButton);
   if(item.id!==state.view.releaseId){const button=node('button','预览并恢复');button.className='secondary';button.type='button';button.addEventListener('click',()=>restore(item));row.append(' ',button)}$('history').append(row);
  }}
 async function exportRelease(item){const data=await api('/releases/'+item.id),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`wordcheck-daily-${item.id.slice(0,8)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function getDraft(){if(state.draft?.state==='open'&&state.draft.baseReleaseId===state.view.releaseId)return state.draft;
  const saved=localStorage.getItem('wordcheck.daily.teacherDraft');if(saved){try{const draft=await api('/drafts/'+saved);if(draft.state==='open'&&draft.baseReleaseId===state.view.releaseId){state.draft=draft;render();return draft}if(draft.state==='open'&&draft.changes.length)throw Error('已保存草稿基于旧版本，无法直接合并。原草稿已保留。')}catch(e){if(e.status!==404)throw e}}
  state.draft=await api('/drafts','POST',{});localStorage.setItem('wordcheck.daily.teacherDraft',state.draft.id);render();return state.draft;
 }
 function saved(draft){state.draft=draft;state.checked=false;state.issue='';state.publishRequestId=null;resetSource();render();message('草稿已保存，学生尚不可见')}
 async function saveChanges(changes){await getDraft();saved(await api('/drafts/'+state.draft.id,'PATCH',{revision:state.draft.revision,changes}))}
 async function add(changes){await getDraft();return saveChanges([...state.draft.changes,...changes])}
 async function restore(item){let target;try{target=await api('/releases/'+item.id)}catch(error){showError(error);return}const words=target.master.entries.filter(w=>!w.archived).length,questions=target.recognition.questions.filter(q=>!q.disabled).length;
  if(!confirm(`恢复 ${item.id.slice(0,8)}：词条 ${state.view.words.length} → ${words}，可用题 ${state.view.questions.filter(q=>!q.disabled).length} → ${questions}。将创建新版本，历史保留。确认？`))return;
  try{const result=await api('/releases/'+item.id+'/restore','POST',{baseReleaseId:state.view.releaseId,requestId:crypto.randomUUID(),note:'恢复版本 '+item.id.slice(0,8)});state.checked=false;state.draft=null;localStorage.removeItem('wordcheck.daily.teacherDraft');await refresh();message('已恢复为新版本 '+result.releaseId.slice(0,8))}catch(error){showError(error)}}
 $('initialize').addEventListener('click',async()=>{try{message('正在导入初始词库…');await api('/initialize','POST',{});await refresh();message('初始词库已导入')}catch(error){showError(error)}});
 $('search').addEventListener('input',showWords);
 $('cancelEdit').addEventListener('click',()=>{$('editor').close();$('editForm').hidden=true;state.editDraftIndex=null});
 $('editForm').addEventListener('submit',async event=>{event.preventDefault();try{
   const id=$('wordId').value,word=state.view.words.find(w=>w.id===id),sections=[...new Set([...$('wordSections').value.split(/\r?\n/),$('editTopic').value].map(x=>x.trim()).filter(Boolean))];
   const draftWord=state.editDraftIndex===null?null:state.draft.changes[state.editDraftIndex]?.value;
   const original=word||draftWord;if(!original)throw Error('找不到要编辑的词条');
   const meanings=[$('wordSense').value,...$('otherSenses').value.split(/\r?\n/)].map(x=>x.trim()).filter(Boolean);
   if(!meanings.length)meanings.push($('wordMeaning').value.trim());
   const senses=meanings.map(meaning_zh=>({...original.senses?.find(s=>s.meaning_zh===meaning_zh),meaning_zh}));
   const change={kind:'word',action:'upsert',...(id?{id}:{}),value:{...original,extraTopics:sections.filter(t=>!original.sections?.includes(t)||original.extraTopics?.includes(t)),term_en:$('wordTerm').value.trim(),meaning_zh:$('wordMeaning').value.trim(),sections,senses}};
   if(state.editDraftIndex!==null){const changes=[...state.draft.changes];changes[state.editDraftIndex]=change;await saveChanges(changes)}else await add([change]);
   $('editor').close();$('editForm').hidden=true;state.editDraftIndex=null;
  }catch(error){showError(error)}});
 $('archive').addEventListener('click',async()=>{try{await add([{kind:'word',action:'archive',id:$('wordId').value}]);$('editor').close();$('editForm').hidden=true}catch(error){showError(error)}});
 $('questionWord').addEventListener('change',renderSenses);
 $('questionClear').addEventListener('click',()=>{$('questionForm').reset();$('questionId').value='';renderSenses();$('questionPreview').textContent=''});
 function openPanel(id){$(id).open=true;$(id).scrollIntoView({block:'start'})}
 $('batch').onclick=()=>{openPanel('bulk');$('paste').focus()};
 $('upload').onclick=()=>{openPanel('bulk');$('file').click()};
 $('review').onclick=()=>openPanel('draft');
 function wordRow(word){
  const row=node('div',word.term_en+' · '+word.meaning_zh+(state.covered.has(word.id)?' · 有题':' · 暂无题'));
  const tags=state.view.topicIndex.labels[word.id]||[];
  if(tags.length)row.append(node('small',tags.join(' · ')));
  const b=node('button','编辑');b.className='secondary';b.setAttribute('aria-label','编辑 '+word.term_en);
  row.onclick=()=>edit(word);row.append(b);return row;
 }
 function showWords(){
  const query=$('search').value.trim().toLowerCase();
  $('results').replaceChildren();
  if(query)for(const w of state.view.words)if([w.term_en,w.meaning_zh,...w.sections,...state.paths.get(w.id)].join(' ').toLowerCase().includes(query))$('results').append(wordRow(w));
 }
 function topics(){
  const view=state.view;
  state.covered=new Set(view.questions.filter(q=>!q.disabled).map(q=>q.word_id));
  const index=view.topicIndex;
  if(state.index===index)return;
  state.index=index;
  const words=new Map(view.words.map(w=>[w.id,w]));
  state.paths=new Map(view.words.map(w=>[w.id,[...(index.labels[w.id]||[])]]));
  $('choices').replaceChildren(...index.choices.map(t=>new Option(t,t)));
  $('editTopic').replaceChildren(new Option('不追加',''),...index.choices.map(t=>new Option(t,t)));
  $('mappingList').replaceChildren(...index.mapping.map(m=>node('p',m.source+'（'+m.count+'） → '+m.target)));
  $('groups').replaceChildren();
  function panel(name,count){
   const d=node('details',''),title=node('summary',name);
   title.append(node('span',count+' 词'));d.append(title);return d;
  }
  for(const group of index.groups){
   const main=panel(group.name,group.count);
   for(const child of group.children){
    for(const id of child.ids)state.paths.get(id).push(group.name,child.title);
   }
   main.ontoggle=()=>{
    while(main.children.length>1)main.lastElementChild.remove();
    if(!main.open)return;
    for(const child of group.children){
     const sub=panel(child.title,child.ids.length),list=node('div','');
     list.className='words';
     sub.ontoggle=()=>list.replaceChildren(...(sub.open?child.ids.map(id=>wordRow(words.get(id))):[]));
     sub.append(list);main.append(sub);
    }
   };
   $('groups').append(main);
  }
 }
 let sheets=[],matrix=[],source=[],preview=null;
 function resetPreview(){preview=null;$('addPaste').hidden=true;$('counts').textContent='';$('pasteResult').replaceChildren()}
 function resetSource(){source=[];resetPreview()}
 for(const id of ['en','zh','category','header','defaultCategory','force','link'])$(id).oninput=resetSource;
 $('paste').oninput=()=>{matrix=[];$('mapping').hidden=true;$('file').value='';resetSource()};
 async function mapSheet(){
  resetSource();matrix=[];
  try{
   const data=await sheets[$('sheet').selectedIndex].read();
   const width=Math.max(...data.map(r=>r.length));
   if(!data.length||data.length>2001||width<1||width>100)throw Error('工作表为空或超过 2000 行、100 列');
   matrix=data;
   const find=re=>data[0].findIndex(x=>re.test(String(x).trim()));
   const indices=[find(/^(english|term(_en)?|word|英文|单词)$/i),find(/^(中文(释义)?|释义|meaning(_zh)?|definition|chinese|translation)$/i),find(/^(topic|分类|sections?|category)$/i)];
   $('header').checked=indices.some(i=>i>=0);
   ['en','zh','category'].forEach((id,i)=>{
    const select=$(id);select.replaceChildren(new Option('不使用','-1'));
    for(let j=0;j<width;j++)select.add(new Option((j+1)+' · '+String(data[0][j]??'').slice(0,32),j));
    select.value=indices[i]>=0?indices[i]:$('header').checked?-1:i<width?i:-1;
   });
   $('counts').textContent='共 '+matrix.length+' 行，请核对字段映射';
  }catch(e){showError(e)}
 }
 $('sheet').onchange=mapSheet;
 $('file').onchange=async()=>{
  resetSource();matrix=[];$('mapping').hidden=true;
  try{
   if(!$('file').files.length)return;
   sheets=await DailyImport.file($('file').files[0]);
   if(!sheets.length)throw Error('未找到工作表');
   $('sheet').replaceChildren(...sheets.map((s,i)=>new Option(s.name,i)));
   $('mapping').hidden=false;$('paste').value='';await mapSheet();
  }catch(e){showError(e)}
 };
 function readRows(){
  const file=!$('mapping').hidden;
  const cols=file?['en','zh','category'].map(id=>Number($(id).value)):[0,1,2];
  if(cols[0]<0||new Set(cols.filter(x=>x>=0)).size!==cols.filter(x=>x>=0).length)throw Error('请选择英文列，并确保各列不重复');
  const data=file?matrix.slice($('header').checked?1:0):DailyImport.plain($('paste').value);
  if(!file&&data.some(r=>r.length>3))throw Error('粘贴最多三列');
  const fallback=$('defaultCategory').value.trim();
  return data.map((r,i)=>({term:r[cols[0]]||'',meaning:r[cols[1]]||'',section:(!$('force').checked&&r[cols[2]])||fallback,line:i+1+(file&&$('header').checked?1:0)})).filter(r=>r.term.trim()||r.meaning.trim());
 }
 async function checkImport(){
  resetPreview();
  if(!source.length)source=readRows();
  if(!source.length)throw Error('没有可检查的内容');
  await getDraft();
  const body={revision:state.draft.revision,rows:structuredClone(source),link:$('link').checked};
  const path='/drafts/'+state.draft.id+'/merge';
  const {rows,count}=await api(path,'POST',body);
  if(body.link!==$('link').checked||JSON.stringify(body.rows)!==JSON.stringify(source)||body.revision!==state.draft?.revision)return;
  const names={new:'新词',topic:'新关联',conflict:'义项待审',duplicate:'重复',invalid:'无效',archived:'已归档'};
  const skipped=node('details','');skipped.append(node('summary','查看跳过的行'));
  $('counts').textContent='共 '+rows.length+' 行 · '+Object.entries(names).map(([s,n])=>n+' '+rows.filter(r=>r.status===s).length).join(' · ')+' · 将合并 '+count+' 行';
  rows.forEach((r,i)=>{
   const line=node('p',source[i].line+'. '+r.term+' · '+r.meaning+' · '+names[r.status]+' · '+r.target+' '+(r.reason||''));
   const field=node('input','');field.value=r.section;field.setAttribute('list','choices');field.placeholder='选择 Topic';
   field.oninput=()=>{preview=null;$('addPaste').hidden=true};field.onchange=()=>{source[i].section=field.value;checkImport().catch(showError)};line.append(field);
   if(r.status==='conflict'){
    const box=node('input','');box.type='checkbox';box.checked=!!source[i].approveSense;
    box.onchange=()=>{source[i].approveSense=box.checked;checkImport().catch(showError)};
    line.append('原释义 '+r.current,box,'追加义项');
   }
   (['duplicate','archived'].includes(r.status)?skipped:$('pasteResult')).append(line);
  });
  $('pasteResult').append(skipped);preview={body,path,count,rows};$('addPaste').hidden=!count;
 }
 $('previewPaste').onclick=()=>checkImport().catch(showError);
 $('addPaste').onclick=async()=>{
  if(!preview)return;
  const {body,path,count,rows}=preview;
  const unknown=[...new Set(rows.filter(r=>r.target==='待分类审核'&&(r.status==='new'||r.applied)).map(r=>r.section))];
  if(!confirm('确认合并 '+count+' 行到草稿？'+(unknown.length?' 以下分类将进入待分类审核：'+unknown.join('、'):'')))return;
  $('addPaste').disabled=true;
  try{const draft=await api(path,'POST',{...body,count,save:true});saved(draft);resetSource();openPanel('draft')}
  catch(e){showError(e)}finally{$('addPaste').disabled=false}
 };


 $('questionForm').addEventListener('submit',async event=>{event.preventDefault();try{
   const word=state.view.words.find(w=>w.id===$('questionWord').value),options=[$('answer').value,...Array.from(document.querySelectorAll('.distractor'),x=>x.value)].map(text=>({id:'o_'+crypto.randomUUID().replaceAll('-','').slice(0,14),text:text.trim()}));
   if(new Set(options.map(o=>o.text.normalize('NFKC').toLocaleLowerCase())).size!==4)throw Error('四个选项必须不同');
   $('questionPreview').textContent=`学生预览：${word.term_en} → ${options.map(o=>o.text).join(' / ')}；正确答案：${options[0].text}`;
   if(!confirm('已核对题干、义项和干扰项，只有一个合理答案？'))return;
   await add([{kind:'question',action:'upsert',id:$('questionId').value||undefined,value:{word_id:word.id,tested_sense_id:$('questionSense').value,prompt_en:word.term_en,category:word.sections.at(-1),options,correct_option_id:options[0].id,source:'teacher'}}]);
   $('questionId').value='';
  }catch(error){showError(error)}});
 $('stageReview').onclick=async()=>{
  const batch=state.view?.reviewBatch;
  if(!batch||!state.draft||state.draft.changes.length)return;
  $('stageReview').disabled=true;
  try{
   await add([{kind:'question',action:'reviewBatch',id:batch.id}]);
   openPanel('draft');
  }catch(error){showError(error);$('stageReview').disabled=false}
 };
 function publication(){
  const draft=state.draft,ready=!!draft?.changes.length,hasNote=!!$('note').value.trim();
  $('checkDraft').disabled=!ready||state.checking||state.publishing;
  $('publish').disabled=!ready||!hasNote||!state.checked||state.publishing;
  $('impact').className=state.issue?'error':'notice';
  $('impact').textContent=state.issue||(state.publishing?'正在发布…':state.checking?'正在核对…':!ready?'草稿为空，请先加入改动。':!state.checked?'请先点击「检查发布影响」。每次修改草稿后需重新检查。':state.report+(hasNote?' 可以发布。':' 请填写版本说明。'));
 }
 $('note').oninput=publication;
 $('checkDraft').onclick=async()=>{
  const draft=state.draft;
  state.checking=true;state.checked=false;state.issue='';publication();
  try{
   const r=await api('/drafts/'+draft.id+'/preview','POST',{});
   if(draft!==state.draft||r.revision!==draft.revision)throw Error('草稿已变化，请刷新后重新核对');
   state.checked=true;
   state.report='核对通过 · 新词 '+r.newWords+' · 新义项 '+r.newSenses+' · 新分类关联 '+r.newTopics+' · 停用题 '+r.disabled+'。发布后 '+r.counts.words+' 词、'+r.counts.questions+' 题。';
   message('已核对草稿');
  }catch(e){state.issue=e.message;showError(e)}finally{state.checking=false;publication()}
 };

 $('publish').addEventListener('click',async()=>{try{if(state.publishing||!state.checked||!$('note').value.trim())throw Error('请先核对并填写版本说明');if(!confirm('确认将草稿发布给学生的新一轮练习？'))return;
   state.issue='';state.publishing=true;publication();
   const result=await api('/drafts/'+state.draft.id+'/publish','POST',{revision:state.draft.revision,requestId:(state.publishRequestId ||= crypto.randomUUID()),note:$('note').value});state.draft=null;state.checked=false;state.publishRequestId=null;$('note').value='';resetSource();localStorage.removeItem('wordcheck.daily.teacherDraft');await refresh();message('已发布 '+result.releaseId.slice(0,8))
  }catch(error){state.issue=error.message;showError(error)}finally{state.publishing=false;render()}});
 refresh().then(()=>getDraft().catch(showError)).catch(showError);
})();
