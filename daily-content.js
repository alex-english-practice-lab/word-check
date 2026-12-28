/* Load a complete, verified release for both daily practice views. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WordDailyContent=api})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const key='wordcheck.daily.lastRelease.v1';
 const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
 const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
 async function verify(content,core,cryptoApi){
  if(!content?.releaseId||!Array.isArray(content.master?.entries)||!Array.isArray(content.recognition?.questions))throw Error('版本内容不完整');
  const master={...content.master,entries:[...content.master.entries].sort(byId)},recognition={...content.recognition,questions:[...content.recognition.questions].sort(byId)};
  const bytes=new TextEncoder().encode(JSON.stringify(stable([master,recognition])));
  const hash=Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==content.digest)throw Error('词库摘要校验失败');
  core.validateQuestions(content.recognition,core.TYPES.recognition,content.master);
  return content;
 }
 async function load({fetchJson,core,storage,apiBase,cryptoApi=globalThis.crypto}){
  const fallback=async label=>{const [master,recognition]=await Promise.all([fetchJson('data/daily_v3_master.json'),fetchJson('data/recognition_v3_pilot.json')]);return {master,recognition,label,releaseId:null}};
  if(!apiBase)return fallback('内置 V3');
  try{
   const current=await fetchJson(apiBase+'/api/daily/current');if(!current.enabled)return fallback('内置 V3');
   const content=await verify(await fetchJson(apiBase+'/api/daily/releases/'+encodeURIComponent(current.releaseId)),core,cryptoApi);
   if(content.releaseId!==current.releaseId)throw Error('发布版本不匹配');
   try{storage?.setItem(key,JSON.stringify(content))}catch(_){/* Storage is optional. */}
   return {...content,label:'发布版 '+content.releaseId.slice(0,8)};
  }catch(error){
   console.warn('Daily release unavailable; using a complete previous version',error);
   try{const content=await verify(JSON.parse(storage?.getItem(key)),core,cryptoApi);return {...content,label:'离线缓存版 '+content.releaseId.slice(0,8)}}catch(_){/* Invalid cache. */}
   return fallback('内置 V3（动态词库暂不可用）');
  }
 }
 async function pinned(p,{fetchJson,core,storage,apiBase}){
  async function checked(data){
   if(data?.releaseId!==p.releaseId||data.digest!==p.digest)throw Error();
   return verify(data,core,globalThis.crypto);
  }
  try{return await checked(await fetchJson(apiBase+'/api/daily/releases/'+encodeURIComponent(p.releaseId)))}
  catch{
   try{return await checked(JSON.parse(storage?.getItem(key)))}
   catch{throw Error('指定发布版无法校验，请重试或联系老师。')}
  }
 }
 return {load,verify,pinned};
});
