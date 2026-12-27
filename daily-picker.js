/* One selector and release policy for both Learn and Learning Assignment. */
(function(root){
'use strict';
const S=root.DailyStudy,$=id=>document.getElementById(id);
const options=entries=>[...entries,{id:S.id,name:S.name}].map(e=>new Option(e.name,e.id));
async function load(pin,teacher=false){
 const base=root.WordCheckStudentConfig?.apiBase?.replace(/\/$/,'')||'';
 const {topicIndex}=await import(new URL(document.baseURI.includes('/teacher/setup-assets/')?'daily-topics.js':'backend/src/daily-topics.js',document.baseURI).href);
 const get=async path=>{
  const r=await fetch(base+'/api/daily/'+path,{cache:'no-store'});
  if(!r.ok)throw Error('无法读取发布版本，请联网重试。');
  return r.json();
 };
 const verify=data=>root.WordDailyContent.verify(data,root.WordCheckPracticeCore,crypto);
 const key='wordcheck.daily.lastRelease.v1';
 let data,offline=false;
 try{
  const current=pin?{releaseId:pin.libraryVersion,digest:pin.digest,enabled:true}:await get('current');
  if(!current.enabled)throw Object.assign(Error('日常词库尚未开放'),{disabled:true});
  data=await verify(await get('releases/'+encodeURIComponent(current.releaseId)));
  if(data.releaseId!==current.releaseId||(pin?data.digest:(data.sourceDigest||data.digest))!==current.digest)throw Error('词库版本不匹配');
  if(!pin)try{localStorage.setItem(key,JSON.stringify(data))}catch{}
 }catch(error){
  if(error.disabled)throw error;
  if(teacher||pin?.source.type==='teacher')throw Error('无法验证指定版本，请联网重试。'+error.message);
  try{data=await verify(JSON.parse(localStorage.getItem(key)));offline=true}catch{throw error}
 }
 const entries=data.master.entries.filter(w=>!w.archived),{groups}=topicIndex(entries);
 const words=entries.map(w=>({id:w.id,word:w.term_en,senses:[w.meaning_zh],pos:w.pos||'',phonetic:w.phonetic||''}));
 if(pin){
  const ids=new Set(words.map(w=>w.id));
  if(pin.libraryVersion!==data.releaseId||pin.digest!==data.digest||!pin.wordIds.every(id=>ids.has(id)))throw Error('无法恢复原词库版本或词条。');
 }
 return {id:S.id,name:S.name,version:data.releaseId,digest:data.digest,groups,words,
  label:(offline?'离线缓存版 · ':'发布版 · ')+data.releaseId.slice(0,8)+(groups.some(g=>g.name==='待分类审核'&&g.count)?' · 含待分类词条':'')};
}
function picker(prefix){
 const group=$(prefix+'Group'),sub=$(prefix+'Sub');
 function leaves(lib){
  const g=lib.groups.find(g=>g.name===group.value);
  sub.replaceChildren(new Option('全部二级分类',''),...(g?.children||[]).map(c=>new Option((c.title||'待分类审核')+' · '+c.ids.length,c.title)));
  sub.disabled=!g;
 }
 function reset(lib){
  group.disabled=false;
  group.replaceChildren(new Option('ALL Topics · '+lib.words.length,''),...lib.groups.filter(g=>g.count).map(g=>new Option(g.name+' · '+g.count,g.name)));
  leaves(lib);
 }
 const range=lib=>S.selection(lib.words,lib.groups,group.value,sub.value);
 const title=()=>[group.value||'全部主题',sub.value].filter(Boolean).join(' / ');
 const spec=(lib,selected,name)=>({name,topic:group.value,sub:sub.value,releaseId:lib.version,digest:lib.digest,wordIds:selected.map(w=>w.id)});
 return {reset,leaves,range,title,spec};
}
root.DailyPicker={picker,options,load};
})(window);
