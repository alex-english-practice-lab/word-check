// Files stay in the browser. Only mapped text columns go to the teacher API.
const DailyImport=(()=>{
 function parse(text,delimiter){
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
   const c=text[i];
   if(c==='"'&&(quoted||!field)){
    if(quoted&&text[i+1]==='"'){field+='"';i++}else quoted=!quoted;
   }else if(!quoted&&c===delimiter){row.push(field);field=''}
   else if(!quoted&&/[\r\n]/.test(c)){
    if(c==='\r'&&text[i+1]==='\n')i++;
    rows.push([...row,field]);row=[];field='';
   }else field+=c;
   if(rows.length>2001||row.length>100)throw Error('最多 2000 行、100 列');
  }
  if(quoted)throw Error('引号未闭合');
  if(field||row.length)rows.push([...row,field]);
  return rows;
 }
 function plain(text){
  return text.split(/\r?\n/).map(raw=>{
   if(raw.includes('\t'))return raw.split('\t');
   const m=/\s+[–—-]\s+/u.exec(raw);
   return m?[raw.slice(0,m.index),raw.slice(m.index+m[0].length)]:[raw];
  });
 }
 function decode(bytes){
  if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes);
  if(bytes[0]===254&&bytes[1]===255)return new TextDecoder('utf-16be').decode(bytes);
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
  catch{return new TextDecoder('gb18030',{fatal:true}).decode(bytes)}
 }
 async function workbook(bytes){
  const view=new DataView(bytes.buffer),u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  let p=bytes.length-22;
  while(p>=0&&u32(p)!==0x06054b50)p--;
  if(p<0||u16(p+10)>500)throw Error('无效或过大的工作簿');
  const files=new Map(),count=u16(p+10);p=u32(p+16);
  for(let i=0;i<count;i++){
   if(u32(p)!==0x02014b50)throw Error('工作簿损坏');
   const name=decode(bytes.slice(p+46,p+46+u16(p+28)));
   files.set(name,{method:u16(p+10),size:u32(p+20),offset:u32(p+42)});
   p+=46+u16(p+28)+u16(p+30)+u16(p+32);
  }
  async function xml(name){
   const f=files.get(name);if(!f||![0,8].includes(f.method))throw Error('无法读取 '+name);
   const start=f.offset+30+u16(f.offset+26)+u16(f.offset+28);
   let stream=new Blob([bytes.slice(start,start+f.size)]).stream();
   if(f.method)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
   const reader=stream.getReader(),parts=[];let size=0;
   while(true){
    const {done,value}=await reader.read();if(done)break;
    if((size+=value.length)>8000000){await reader.cancel();throw Error('工作表解压后过大')}
    parts.push(value);
   }
   const text=await new Blob(parts).text();
   if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('拒绝外部实体');
   const doc=new DOMParser().parseFromString(text,'application/xml');
   if(doc.querySelector('parsererror'))throw Error('工作簿 XML 错误');
   return doc;
  }
  const rels=new Map(Array.from((await xml('xl/_rels/workbook.xml.rels')).querySelectorAll('Relationship'),r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
  const strings=files.has('xl/sharedStrings.xml')?Array.from((await xml('xl/sharedStrings.xml')).querySelectorAll('si'),x=>x.textContent):[];
  return Array.from((await xml('xl/workbook.xml')).querySelectorAll('sheet'),sheet=>({
   name:sheet.getAttribute('name'),async read(){
    const path=rels.get(sheet.getAttribute('r:id'));
    const doc=await xml(path.startsWith('/')?path.slice(1):'xl/'+path),rows=[];
    for(const row of doc.querySelectorAll('sheetData row')){
     const cells=[];
     for(const c of row.querySelectorAll('c')){
      if(c.querySelector('f'))throw Error('请将公式转换为文本后导入');
      const col=Array.from(c.getAttribute('r').match(/^[A-Z]+/)[0]).reduce((n,s)=>n*26+s.charCodeAt(0)-64,0);
      if(col>100)throw Error('超过 100 列');
      const v=c.querySelector('v')?.textContent||'',type=c.getAttribute('t');
      cells[col-1]=type==='s'?strings[Number(v)]:type==='inlineStr'?c.querySelector('is')?.textContent:v;
     }
     rows.push(cells);if(rows.length>2001)throw Error('超过 2000 行');
    }
    return rows;
   }
  }));
 }
 async function file(input){
  if(input.size>4000000)throw Error('文件超过 4 MB');
  const bytes=new Uint8Array(await input.arrayBuffer()),ext=input.name.split('.').pop().toLowerCase();
  if(ext==='xlsx')return workbook(bytes);
  const text=decode(bytes);
  let rows;
  if(ext==='json'){
   const data=JSON.parse(text),items=data.master?.entries??data.entries??data;
   const records=Array.isArray(data)?data:items;
   if(!Array.isArray(records)||records.length>2000||!records.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))throw Error('需要词条对象数组或 Daily V3');
   const headers=[...new Set(records.flatMap(Object.keys))];
   rows=[headers,...records.map(x=>headers.map(k=>Array.isArray(x[k])?String(x[k][0]??''):String(x[k]??'')))];
  }else if(ext==='txt'&&!text.includes('\t')&&!/^[^,\n]+,[^\n]+/m.test(text.split('\n')[0].split(/\s+[–—-]\s+/)[0]))rows=plain(text);
  else if(['txt','csv','tsv'].includes(ext))rows=parse(text,text.includes('\t')?'\t':text.split('\n')[0].includes(';')&&!text.split('\n')[0].includes(',')?';':',');
  else throw Error('仅支持 XLSX、CSV、TSV、TXT、JSON');
  return [{name:input.name,read:async()=>rows}];
 }
 return {file,plain,parse};
})();
if(typeof module!=='undefined')module.exports=DailyImport;
