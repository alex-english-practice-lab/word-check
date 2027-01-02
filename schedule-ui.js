(()=>{
let context,loading,timer;
const apiBase=window.WordCheckStudentConfig?.apiBase?.replace(/\/$/,'')||'';
async function calendarRequest(path,data){
 const response=await fetch(apiBase+'/api/teacher/'+path,{credentials:'include',cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
 const result=await response.json();
 if(!response.ok||!result.teachingDate)throw Error(result.error||'教学日加载失败，请重试');
 return result;
}
window.teachingCalendar=async function(force=false){
 if(!force&&context)return context;
 if(loading)return loading;
 loading=calendarRequest('calendar').then(value=>{
  const previous=context;context=value;clearTimeout(timer);
  timer=setTimeout(refreshCalendar,Math.max(1000,Date.parse(value.nextDayStartUtc)-Date.parse(value.serverNow)+100));
  if(previous&&previous.teachingDate!==value.teachingDate)window.dispatchEvent(new Event('teachingday'));
  return value;
 }).finally(()=>loading=null);
 return loading;
};
function refreshCalendar(){window.teachingCalendar(true).catch(()=>{timer=setTimeout(refreshCalendar,30000)})}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCalendar()});
window.scheduleEditor=function(host,days,manage,job){
 const wrap=document.createElement('details');
 wrap.innerHTML=`<summary>作业排期 · 温哥华</summary>
 <label>频率<select><option value="practice">仅供练习</option><option value="once">指定日期</option><option value="daily">每日</option><option value="weekly">每周</option></select></label>
 <div><label>生效日<input type="date"></label><label>结束日<input type="date"></label>
 <label>当地截止<input type="time" value="23:59"></label><p></p></div><output></output>`;
 const mode=wrap.querySelector('select'),[start,end,time]=wrap.querySelectorAll('input'),week=wrap.querySelector('p'),out=wrap.querySelector('output');

 let epoch=0,today;
 window.addEventListener('teachingday',()=>{if(wrap.isConnected&&today&&wrap.open){epoch++;out.textContent='教学日已切换，保留原输入。请核对日期后重新确认。'}});
 if(manage){mode.add(new Option('暂停未来任务','pause'));mode.add(new Option('恢复原排期','resume'))}
 const iso=t=>new Date(t).toISOString().slice(0,10);
 function init(value){
  today=value.teachingDate;start.min=end.min=today;
  if(!start.value){start.value=iso(Date.parse(today)+(manage?86400000:0));end.value=iso(Date.parse(start.value)+6*86400000)}
 }
 const boxes=Array.from('日一二三四五六',(day,i)=>{
  const label=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';box.checked=[1,3,5].includes(i);box.style.width='auto';label.style.display='inline-block';
  label.append(box,'周'+day);week.append(label);return box;
 });

 async function read(save=false){
  const run=++epoch;
  wrap.querySelector('div').hidden=['practice','pause','resume'].includes(mode.value);
  week.hidden=mode.value!=='weekly';end.parentNode.hidden=mode.value==='once';
  if(!manage&&mode.value==='practice'){out.textContent='不统计应交';return}
  try{
   const ctx=await window.teachingCalendar(save);
   if(run!==epoch)throw Error('排期已变更，请重试');
   if(today&&ctx.teachingDate!==today){init(ctx);throw Error('已跨日，请核对日期并重新确认')}
   init(ctx);
   const config={mode:mode.value,teachingDate:today,start:start.value,end:mode.value==='once'?start.value:end.value,time:time.value,weekdays:boxes.flatMap((b,i)=>b.checked?[i]:[])};
   const data=await calendarRequest('schedule-preview',{config,job,days:manage?undefined:days()});
   if(run!==epoch)throw Error('排期已变更，请重试');
   out.textContent=(data.paused?'暂停中，恢复后才生成任务。':'')+'预计应交 '+data.count+' 次 · 未来 7 天 '+(data.soon.join('、')||'无')+(manage?' · 替换未来 '+data.affected+' 项，今天和历史不变':'');
   return {...config,previous:data.previous};
  }catch(e){if(run===epoch)out.textContent=e.message;if(save)throw e}
 }
 wrap.oninput=()=>read();wrap.ontoggle=()=>{if(wrap.open)read()};host.append(wrap);if(!manage)read();
 if(manage){
  const save=document.createElement('button');save.type='button';save.textContent='保存排期';
  save.onclick=async()=>{try{const c=await read(true);if(c&&confirm(out.textContent+' · 确认保存？'))manage(c)}catch(e){out.textContent=e.message}};wrap.append(save);
 }
 return read;
};
})();
