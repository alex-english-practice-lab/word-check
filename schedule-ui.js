window.scheduleEditor=function(host,expires,manage){
 const wrap=document.createElement('details');
 wrap.innerHTML=`<summary>作业排期 · 温哥华</summary>
 <label>频率<select><option value="practice">仅供练习</option><option value="once">指定日期</option><option value="daily">每日</option><option value="weekly">每周</option></select></label>
 <div><label>生效日<input type="date"></label><label>结束日<input type="date"></label>
 <label>当地截止<input type="time" value="23:59"></label><p></p></div><output></output>`;
 const mode=wrap.querySelector('select'),[start,end,time]=wrap.querySelectorAll('input'),week=wrap.querySelector('p'),out=wrap.querySelector('output');
 const local=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver'});
 const today=local.format(new Date()),iso=t=>new Date(t).toISOString().slice(0,10);
 start.min=end.min=today;start.value=iso(Date.parse(today)+(manage?86400000:0));end.value=iso(Date.parse(start.value)+6*86400000);
 const boxes=Array.from('日一二三四五六',(day,i)=>{
  const label=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';box.checked=[1,3,5].includes(i);box.style.width='auto';label.style.display='inline-block';
  label.append(box,'周'+day);week.append(label);return box;
 });
 function read(){
  const config={mode:mode.value,start:start.value,end:mode.value==='once'?start.value:end.value,time:time.value,weekdays:boxes.flatMap((b,i)=>b.checked?[i]:[])};
  wrap.querySelector('div').hidden=config.mode==='practice';week.hidden=config.mode!=='weekly';end.parentNode.hidden=config.mode==='once';
  if(config.mode==='practice'){out.textContent=manage?'仅停止未来任务，今天和历史不变。':'不统计应交';return config}
  const dates=[];
  for(let t=Date.parse(config.start);t<=Date.parse(config.end)&&t<=Date.parse(today)+90*86400000;t+=86400000)
   if(config.mode!=='weekly'||config.weekdays.includes(new Date(t).getUTCDay()))dates.push(iso(t));
  const soon=dates.filter(d=>Date.parse(d)<Date.parse(today)+7*86400000);
  const limit=new Date(expires()),clock=limit.toLocaleTimeString('en-GB',{timeZone:'America/Vancouver'}).slice(0,5);
  out.textContent='预计应交 '+dates.length+' 次 · 未来 7 天 '+(soon.join('、')||'无')+
   (!dates.length?' · 请检查日期和星期':dates.at(-1)+time.value>=local.format(limit)+clock?' · 超出链接有效期，请调整':'');
  return config;
 }
 wrap.oninput=read;wrap.ontoggle=read;host.append(wrap);read();
 if(manage){
  const save=document.createElement('button');save.type='button';save.textContent='保存排期';
  save.onclick=()=>{const c=read();if(confirm(out.textContent+' · 确认保存？'))manage(c)};wrap.append(save);
 }
 return read;
};
