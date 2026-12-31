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
  $('batchReason').textContent=!batch?'当前版本已导入或与复审基准不一致。可检查版本历史和来源后再试。':state.draft?.changes.length?'复审导入需要单独的新空草稿。':'';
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
  $('questionWord').replaceChildren();for(const word of draftWords()){const option=new Option(`${word.term_en} · ${word.meaning_zh}`,word.id);$('questionWord').add(option)}
  $('draftSummary').textContent=state.draft?`草稿 ${state.draft.id.slice(0,8)} · ${state.draft.changes.length} 项改动 · 基于 ${state.draft.baseReleaseId.slice(0,8)}`:'尚无草稿';
  $('draftChanges').replaceChildren();state.draft?.changes.forEach((change,index)=>{
   const label=change.keepDisabled?'保持停用 · '+(change.value?.prompt_en||change.id):change.action==='reviewBatch'?'认词单选题 · '+batch.ready+' 道可用，'+batch.held.length+' 道暂缓':change.kind==='word'?(change.value?.term_en||view.words.find(w=>w.id===change.id)?.term_en||change.id):change.value?.prompt_en||change.id;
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
 function renderSenses(){const word=draftWords().find(w=>w.id===$('questionWord').value);const previous=$('questionSense').value;$('questionSense').replaceChildren();for(const sense of word?.senses||[])$('questionSense').add(new Option(sense.meaning_zh,sense.id));if(word?.senses.some(x=>x.id===previous))$('questionSense').value=previous}
 const inputs=[$('answer'),...document.querySelectorAll('.distractor')],selector=$('correctChoice');
 const freshOption=()=>'o_'+crypto.randomUUID().replaceAll('-','').slice(0,14);
 const optionsNow=()=>inputs.map(x=>({id:x.dataset.id,text:x.value.trim()}));
 function choices(id){
  selector.replaceChildren(new Option('请确认正确答案',''),...optionsNow().map((o,i)=>new Option((i+1)+' · '+o.text,o.id)));
  selector.value=id||'';
 }
 function fill(q){
  inputs.forEach((x,i)=>{x.dataset.id=q?.options[i].id||freshOption();x.value=q?.options[i].text||''});
  $('holdQuestion').hidden=!q;choices(q?.correct_option_id);
 }
 fill();
 function resetAnswer(){
  $('questionPreview').textContent='原正确答案为'+selector.selectedOptions[0]?.text.split(' · ').slice(1).join(' · ')+'，请重新确认';
  choices('');
 }
 $('questionSense').addEventListener('change',resetAnswer);
 $('questionWord').addEventListener('change',resetAnswer);
 inputs.forEach((x,i)=>{
  x.oninput=()=>selector.value===x.dataset.id?resetAnswer():choices(selector.value);
  const move=node('button','下移');move.type='button';x.parentNode.after(move);
  move.onclick=()=>{
   const y=inputs[(i+1)%4];[x.value,y.value]=[y.value,x.value];[x.dataset.id,y.dataset.id]=[y.dataset.id,x.dataset.id];choices(selector.value);
  };
 });
 $('tryQuestion').onclick=()=>{
  const target=$('questionPreview'),result=node('span',''),opts=optionsNow(),answer=selector.value;
  if(!answer)return selector.reportValidity();
  target.replaceChildren(node('p',$('questionWord').selectedOptions[0].text));
  for(let i=3;i;i--){const j=Math.floor(Math.random()*(i+1));[opts[i],opts[j]]=[opts[j],opts[i]]}
  for(const o of opts){const b=node('button',o.text);b.type='button';b.onclick=()=>result.textContent=o.id===answer?'正确':'再试一次';target.append(b)}
  target.append(result);
 };
 function editQuestion(q){
  for(const c of state.draft?.changes||[])if(c.kind==='question'&&c.id===q.id)
   q={...q,...c.value,disabled:c.action==='disable'||!!c.keepDisabled};
  $('questionId').value=q.id;$('questionWord').value=q.word_id;renderSenses();$('questionSense').value=q.tested_sense_id;fill(q);$('questionForm').scrollIntoView({block:'center'})}
 function edit(word){word=draftWords().find(w=>w.id===word.id)||word;state.editDraftIndex=null;$('editTopic').value='';$('editError').textContent='';$('editor').showModal();$('editForm').hidden=false;$('archive').hidden=false;$('wordId').value=word.id;$('editTitle').textContent='编辑 '+word.term_en;$('wordTerm').value=word.term_en;$('wordMeaning').value=word.meaning_zh;$('wordSections').value=word.sections.join('\n');senseEditor(word);$('editForm').scrollIntoView({block:'nearest'})}
 function editDraftWord(index){const word=state.draft.changes[index].value;state.editDraftIndex=index;$('editTopic').value='';$('editError').textContent='';$('editor').showModal();$('editForm').hidden=false;$('archive').hidden=true;$('wordId').value='';$('editTitle').textContent='补充草稿 '+word.term_en;$('wordTerm').value=word.term_en;$('wordMeaning').value=word.meaning_zh||'';$('wordSections').value=word.sections?.join('\n')||'';senseEditor(word);$('editForm').scrollIntoView({block:'nearest'})}
 async function refresh(){state.view=await api('');render();if(state.view.enabled)await drafts();const history=await api('/releases');$('history').replaceChildren();for(const item of history.releases){
   const row=node('div',`${item.created_at} · ${item.id.slice(0,8)} · ${item.word_count} 词 / ${item.question_count} 题 · ${item.note}`);row.style.margin='.5rem 0';
   const exportButton=node('button','导出 JSON');exportButton.className='secondary';exportButton.type='button';exportButton.addEventListener('click',()=>exportRelease(item).catch(showError));row.append(' ',exportButton);
   const audit=node('div','');action(row,'核对答案变化',async()=>{
    const data=await api('/audit?id='+encodeURIComponent(item.id));
    audit.replaceChildren(node('p',data.coverage+' · '+data.changes.length+' 项'),...data.changes.map(c=>node('p',c.label+' · '+c.before+' → '+c.after)));
   });row.append(audit);
   if(item.id!==state.view.releaseId){const button=node('button','预览并恢复');button.className='secondary';button.type='button';button.addEventListener('click',()=>restore(item));row.append(' ',button)}$('history').append(row);
  }}
 async function exportRelease(item){const data=await api('/releases/'+item.id),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`wordcheck-daily-${item.id.slice(0,8)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function getDraft(){if(state.draft?.state==='open'&&state.draft.baseReleaseId===state.view.releaseId)return state.draft;
  const saved=localStorage.getItem('wordcheck.daily.teacherDraft');if(saved){try{const draft=await api('/drafts/'+saved);if(draft.state==='open'&&draft.baseReleaseId===state.view.releaseId){state.draft=draft;render();return draft}if(draft.state==='open'&&draft.changes.length){$('draftManager').open=true;throw Error('草稿基于旧版本，请在我的草稿选择另存合并。原草稿已保留。')}}catch(e){if(e.status!==404)throw e}}
  state.draft=await api('/drafts','POST',{});localStorage.setItem('wordcheck.daily.teacherDraft',state.draft.id);render();return state.draft;
 }
 function saved(draft){$('impactDetails')?.remove();state.draft=draft;localStorage.setItem('wordcheck.daily.teacherDraft',draft.id);$('resolveDraft').replaceChildren();state.checked=false;state.issue='';state.publishRequestId=null;resetSource();render();message('草稿已保存，学生尚不可见')}
 async function saveChanges(changes){await getDraft();saved(await api('/drafts/'+state.draft.id,'PATCH',{revision:state.draft.revision,changes}))}
 async function add(changes){await getDraft();return saveChanges([...state.draft.changes,...changes])}
 async function restore(item){let target;try{target=await api('/releases/'+item.id)}catch(error){showError(error);return}const words=target.master.entries.filter(w=>!w.archived).length,questions=target.recognition.questions.filter(q=>!q.disabled).length;
  if(!confirm(`未发布的内容将保留在我的草稿中，恢复后请另存合并。恢复 ${item.id.slice(0,8)}：词条 ${state.view.words.length} → ${words}，可用题 ${state.view.questions.filter(q=>!q.disabled).length} → ${questions}。将创建新版本，历史保留。确认？`))return;
  try{const result=await api('/releases/'+item.id+'/restore','POST',{baseReleaseId:state.view.releaseId,requestId:crypto.randomUUID(),note:'恢复版本 '+item.id.slice(0,8)});state.checked=false;state.draft=null;localStorage.removeItem('wordcheck.daily.teacherDraft');await refresh();message('已恢复为新版本 '+result.releaseId.slice(0,8))}catch(error){showError(error)}}
 $('initialize').addEventListener('click',async()=>{try{message('正在导入初始词库…');await api('/initialize','POST',{});await refresh();message('初始词库已导入')}catch(error){showError(error)}});
 $('search').addEventListener('input',showWords);
 $('cancelEdit').addEventListener('click',()=>{$('editor').close();$('editForm').hidden=true;state.editDraftIndex=null});
 $('editForm').addEventListener('submit',async event=>{event.preventDefault();try{
   const id=$('wordId').value,word=draftWords().find(w=>w.id===id),sections=[...new Set([...$('wordSections').value.split(/\r?\n/),$('editTopic').value].map(x=>x.trim()).filter(Boolean))];
   const draftWord=state.editDraftIndex===null?null:state.draft.changes[state.editDraftIndex]?.value;
   const original=word||draftWord;if(!original)throw Error('找不到要编辑的词条');
   const senses=senseValues();
   if(!senses.length||senses.some(s=>!s.meaning_zh))throw Error('请补全义项');
   const change={kind:'word',action:'upsert',...(id?{id}:{}),value:{...original,extraTopics:sections.filter(t=>!original.sections?.includes(t)||original.extraTopics?.includes(t)),term_en:$('wordTerm').value.trim(),meaning_zh:$('wordMeaning').value.trim(),sections,senses}};
   if(state.editDraftIndex!==null){const changes=[...state.draft.changes];changes[state.editDraftIndex]={...changes[state.editDraftIndex],...change};await saveChanges(changes)}else await add([change]);
   $('editor').close();$('editForm').hidden=true;state.editDraftIndex=null;
  }catch(error){showError(error)}});
 $('archive').addEventListener('click',async()=>{try{await add([{kind:'word',action:'archive',id:$('wordId').value}]);$('editor').close();$('editForm').hidden=true}catch(error){showError(error)}});
 $('questionWord').addEventListener('change',renderSenses);
 $('questionClear').addEventListener('click',()=>{$('questionForm').reset();fill();$('questionId').value='';renderSenses();$('questionPreview').textContent=''});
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
   const word=draftWords().find(w=>w.id===$('questionWord').value),options=optionsNow(),keepDisabled=event.submitter===$('holdQuestion');
   if(new Set(options.map(o=>o.text.normalize('NFKC').toLocaleLowerCase())).size!==4)throw Error('四个选项必须不同');
   $('questionPreview').textContent=`学生预览：${word.term_en} → ${options.map(o=>o.text).join(' / ')}；正确答案：${options.find(o=>o.id===selector.value)?.text||'待确认'}`;
   if(!keepDisabled&&!confirm('复核后启用，已核对题干、义项和干扰项，只有一个合理答案？'))return;
   await add([{kind:'question',action:'upsert',confirmed:!keepDisabled,keepDisabled,id:$('questionId').value||undefined,value:{word_id:word.id,tested_sense_id:$('questionSense').value,prompt_en:word.term_en,category:word.sections.at(-1),options,correct_option_id:selector.value,source:'teacher'}}]);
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
   $('impactDetails')?.remove();
   if(r.impacts?.length){
    const details=node('details','');details.id='impactDetails';
    details.append(node('summary',['启用','停用','归档','恢复'].map(t=>t+' '+r.impacts.filter(x=>x.action===t).length).join(' · ')));
    for(const i of r.impacts)details.append(node('div',i.action+' · '+i.label+' · '+i.id));
    $('impact').after(details);
   }
   state.report='核对通过 · 新词 '+r.newWords+' · 新义项 '+r.newSenses+' · 新分类关联 '+r.newTopics+' · 停用题 '+r.disabled+'。发布后 '+r.counts.words+' 词、'+r.counts.questions+' 题。';
   message('已核对草稿');
  }catch(e){state.issue=e.message;showError(e)}finally{state.checking=false;publication()}
 };

 $('publish').addEventListener('click',async()=>{try{if(state.publishing||!state.checked||!$('note').value.trim())throw Error('请先核对并填写版本说明');if(!confirm('确认将草稿发布给学生的新一轮练习？'))return;
   state.issue='';state.publishing=true;publication();
   const result=await api('/drafts/'+state.draft.id+'/publish','POST',{revision:state.draft.revision,requestId:(state.publishRequestId ||= crypto.randomUUID()),note:$('note').value});state.draft=null;state.checked=false;state.publishRequestId=null;$('note').value='';resetSource();localStorage.removeItem('wordcheck.daily.teacherDraft');await refresh();message('已发布 '+result.releaseId.slice(0,8))
  }catch(error){state.issue=error.message;showError(error)}finally{state.publishing=false;render()}});
 function draftWords(){
  const entries=new Map(state.view.words.map(w=>[w.id,w]));
  for(const c of state.draft?.changes||[])if(c.kind==='word'&&(c.id||c.localId)){
   if(c.action==='archive')entries.delete(c.id);
   else if(c.action==='upsert'&&!c.keepArchived&&c.value.senses?.length)entries.set(c.id||c.localId,{...entries.get(c.id),...c.value,id:c.id||c.localId});
  }
  return [...entries.values()];
 }
 function action(parent,label,fn){
  const b=node('button',label);b.type='button';b.className='secondary';
  b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){showError(e)}finally{b.disabled=false}};parent.append(b);
 }
 function senseValues(){
  return [...$('senseRows').querySelectorAll('input')].map(input=>({id:input.dataset.id,meaning_zh:input.value.trim()}));
 }
 function senseEditor(word){
  const rows=$('senseRows');rows.replaceChildren();
  function impact(){
   const box=$('affected');box.replaceChildren();
   const values=senseValues();
   for(const q of state.view.questions.filter(q=>q.word_id===word.id)){
    const original=state.view.words.find(w=>w.id===word.id);
    const old=original.senses.find(s=>s.id===q.tested_sense_id),current=values.find(s=>s.id===q.tested_sense_id);
    const changed=!current||current.meaning_zh!==old?.meaning_zh||$('wordTerm').value!==original.term_en;
    box.append(node('p',[q.prompt_en,old?.meaning_zh||'原义项已删','正确答案 '+q.options.find(o=>o.id===q.correct_option_id)?.text,
     '干扰项 '+q.options.filter(o=>o.id!==q.correct_option_id).map(o=>o.text).join(' / '),changed?'将停用，请复核':q.disabled?'待复核':'保持可用'].join(' · ')));
   }
  }
  function addRow(s){
   const row=node('div',''),input=node('input','');input.required=true;input.maxLength=300;
   input.dataset.id=s.id||'s_'+crypto.randomUUID().replaceAll('-','').slice(0,14);
   input.value=s.meaning_zh||'';input.oninput=impact;input.setAttribute('aria-label','义项');row.append(input);
   action(row,'上移',()=>{if(row.previousElementSibling)rows.insertBefore(row,row.previousElementSibling);impact()});
   action(row,'删除',()=>{row.remove();impact()});rows.append(row);
  }
  for(const s of word.senses?.length?word.senses:[{meaning_zh:word.meaning_zh}])addRow(s);
  $('addSense').onclick=()=>addRow({});$('wordTerm').oninput=impact;impact();
 }
 async function drafts(){
  const data=await api('/drafts'),list=$('draftList');list.replaceChildren();
  for(const d of data.drafts||[]){
   const path='/drafts/'+d.id,stale=d.baseReleaseId!==state.view.releaseId;
   const row=node('div',[d.id.slice(0,8),'基准 '+d.baseReleaseId.slice(0,8),new Date(d.updatedAt).toLocaleString(),d.count+' 项',
    d.state==='open'?(stale?'基准已变化':'编辑中'):d.state==='discarded'?'已放弃':'已发布'].join(' · '));
   const inspect=async()=>{const draft=await api(path);if(draft.revision!==d.revision)throw Error('草稿已变化，请刷新列表');return draft};
   action(row,'查看',async()=>{const box=node('pre',JSON.stringify((await inspect()).changes,null,2));box.style.whiteSpace='pre-wrap';$('resolveDraft').replaceChildren(box)});
   action(row,'导出',async()=>{const a=node('a','');a.href=URL.createObjectURL(new Blob([JSON.stringify(await inspect(),null,2)],{type:'application/json'}));a.download=d.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
   if(d.state==='open'&&!stale)action(row,'继续编辑',async()=>saved(await inspect()));
   action(row,'另存合并',()=>copy(d,{}));
   if(d.state==='open')action(row,'放弃',async()=>{
    if(!confirm('确认放弃该草稿？仍可导出或另存。'))return;
    await api(path+'/discard','POST',{revision:d.revision});
    if(state.draft?.id===d.id){state.draft=null;state.checked=false;localStorage.removeItem('wordcheck.daily.teacherDraft');render()}
    await drafts();
   });
   list.append(row);
  }
 }
 async function copy(d,decisions,save=false){
  const data=await api('/drafts/'+d.id+'/copy','POST',{revision:d.revision,baseReleaseId:state.view.releaseId,decisions,save});
  if(data.id){saved(data);await drafts();return}
  const box=$('resolveDraft'),list=data.conflicts;
  box.replaceChildren(node('h3','自动合并 '+data.count+' 项 · 待处理 '+list.length+' 项 · 涉及停用 '+list.filter(c=>c.current?.disabled).length+' 题'));
  const filter=node('input','');filter.placeholder='筛选英文、分类、题目、词条或停用状态';box.append(filter);
  const cards=[];
  for(const c of list){
   const question=c.kind==='question',mine=c.mine,current=c.current||{},base=c.base||{},card=node('fieldset','');
   const title=(question?'题目 · ':'词条 · ')+(mine.prompt_en||mine.term_en)+' · '+(mine.category||mine.sections?.join(' / ')||'未分类');
   card.append(node('legend',title),node('strong',c.reason),node('p','ID '+(current.id||'新增')+' · 基准 '+state.view.releaseId.slice(0,8)));
   const mode=node('select','');mode.setAttribute('aria-label','处理方式');
   const choices=question?[['hold','保存修改，保持停用'],['enable','复核后启用']]:[['archive','保存并归档'],['edit',current.archived?'修改并确认恢复归档':'保存修改']];
   for(const [v,t] of [['','请选择处理方式'],['latest','保留最新发布版'],...choices])mode.add(new Option(t,v));
   const fields=node('div','');card.append(mode,fields);box.append(card);
   const value={},getters=[];
   function field(label,read,save){
    const row=node('div','');row.className='compare';
    const values=[base,mine,current].map(o=>read(o)??'');
    const changed=new Set(values).size>1;
    fields.append(node('strong',label+(changed?' · 有变化':'')),row);
    values.forEach((v,i)=>{const cell=node('div','');cell.append(node('span',['原始','草稿','最新'][i]),node('b',v||'—'));if(changed&&i&&v!==values[0])cell.className='changed';row.append(cell)});
    const final=node('div',''),input=node('input',''),pick=node('select','');
    for(const [k,t] of [['1','采用草稿'],['2','采用最新'],['3','手动编辑']])pick.add(new Option(t,k));
    pick.value=values[1]===values[0]?'2':'1';input.value=values[Number(pick.value)];
    pick.onchange=()=>{if(pick.value!=='3')input.value=values[Number(pick.value)];else input.focus()};
    input.setAttribute('aria-label',label);input.oninput=() =>pick.value='3';final.append(pick,input);row.append(final);
    getters.push(()=>save(input.value.trim()));return {input,pick};
   }
   if(question){
    field('题干',o=>o.prompt_en,v=>value.prompt_en=v);
    field('分类',o=>o.category,v=>value.category=v);
    value.options=current.options?.map(o=>({...o}))||[];
    const correct=node('select',''),sense=node('select','');
    const legacy=value.options.some(o=>!mine.options?.some(x=>x.id===o.id)||!base.options?.some(x=>x.id===o.id));
    const answer=q=>q.options?.find(o=>o.id===q.correct_option_id)?.text;
    if(legacy)for(const [title,q] of [['原始',base],['草稿',mine],['最新',current]])
     fields.append(node('p',title+' · '+(q.options||[]).map(o=>o.text).join(' / ')+' · 正确项 '+answer(q)));
    correct.setAttribute('aria-label','合并正确答案');
    correct.add(new Option('请重新确认',''));
    const notice=node('p','');fields.append(notice);
    const invalidate=()=>{correct.value='';notice.textContent='原正确答案为'+answer(base)+'，请重新确认'};
    value.options.forEach((o,i)=>{
     const {input,pick}=field('选项 '+(i+1),x=>x.options?.find(v=>v.id===o.id)?.text,v=>o.text=v);
     if(legacy) {pick.value='2';input.value=o.text;pick.options[0].disabled=true}
     const opt=new Option((i+1)+' · '+input.value,o.id);correct.add(opt);
     const update=()=>{opt.text=(i+1)+' · '+input.value;if(correct.value===o.id)invalidate()};
     input.addEventListener('input',update);pick.addEventListener('change',update);
    });
    correct.value=current.correct_option_id;
    if(legacy||[mine,current].some(x=>x.correct_option_id!==base.correct_option_id||answer(x)!==answer(base)||x.tested_sense_id!==base.tested_sense_id))invalidate();
    sense.onchange=invalidate;
    sense.add(new Option('请选择有效义项',''));
    for(const s of c.word?.senses||[])sense.add(new Option(s.meaning_zh,s.id));
    sense.value=current.tested_sense_id||'';
    fields.append('正确答案',correct,'被测义项',sense);
    getters.push(()=>{
     value.correct_option_id=correct.value;value.tested_sense_id=sense.value||current.tested_sense_id;
     if(value.options.length!==4||value.options.some(o=>!o.text)||new Set(value.options.map(o=>o.text.normalize('NFKC'))).size!==4||(!correct.value&&mode.value!=='hold'))throw Error('请核对四个不同选项及正确答案');
     if(mode.value==='enable'&&!sense.value)throw Error('请选择有效义项');
    });
   }else{
    for(const [k,t] of [['term_en','英文'],['meaning_zh','释义']])field(t,o=>o[k],v=>value[k]=v);
    field('分类',o=>o.sections?.join(' / '),v=>value.sections=v.split(' / ').filter(Boolean));
    value.senses=[];
    const ids=new Set([mine,current,base].flatMap(o=>o.senses?.map(s=>s.id)||[]));
    for(const id of ids){
     const order=[base,mine,current].map(o=>(o.senses?.findIndex(s=>s.id===id)??-1)+1||'无').join(' → ');
     field('义项 '+id+' · 顺序 '+order,o=>o.senses?.find(s=>s.id===id)?.meaning_zh,v=>{if(v)value.senses.push({id,meaning_zh:v})});
    }
   }
   cards.push({card,mode,read(){
    if(!mode.value){card.hidden=false;mode.focus();throw Error('请先处理 '+title)}
    if(mode.value==='latest')return 'latest';
    if(!question)value.senses=[];
    getters.forEach(fn=>fn());
    const restore=mode.value==='edit'&&!!current.archived,enable=mode.value==='enable';
    if((restore||enable)&&!confirm(title+(restore?' · 确认恢复归档？':' · 已核对本版题干、义项、答案与干扰项，确认启用？')))throw Error('已取消确认');
    return {mode:mode.value,value,confirmed:enable,restore,releaseId:state.view.releaseId};
   },index:c.index});
  }
  filter.oninput=()=>cards.forEach(({card})=>card.hidden=!card.textContent.toLowerCase().includes(filter.value.trim().toLowerCase()));
  if(list.length)action(box,'全部保留最新',()=>{if(confirm('全部 '+list.length+' 项采用最新发布内容？'))cards.forEach(({mode})=>mode.value='latest')});
  action(box,'取消',()=>box.replaceChildren());
  action(box,'确认另存到最新版本',()=>{const selected={};for(const c of cards)selected[c.index]=c.read();return copy(d,selected,true)});
  cards[0]?.mode.focus();
 }
 $('newDraft').onclick=async()=>{try{saved(await api('/drafts','POST',{}));await drafts()}catch(e){showError(e)}};
 $('reloadDrafts').onclick=()=>drafts().catch(showError);
 $('draftManager').ontoggle=()=>{if($('draftManager').open)drafts().catch(showError)};
 refresh().then(()=>getDraft().catch(showError)).catch(showError);
})();
