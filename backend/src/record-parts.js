import {InputError} from './identity.js';
import {digest} from './auth.js';

export async function receive(db,student,b){
 const {id,total,checksum,op,part,data}=b||{};
 if(typeof id!=='string'||!/^[-a-zA-Z0-9_:./@]{1,180}$/.test(id)||!Number.isInteger(total)||total<1||total>80||
    typeof checksum!=='string'||!/^[a-f0-9]{64}$/.test(checksum))throw new InputError('分批参数无效');
 if(op==='part'){
  if(!Number.isInteger(part)||part<0||part>=total||typeof data!=='string'||!data.length||new TextEncoder().encode(data).length>140000)throw new InputError('批次无效');
  await db.prepare('INSERT OR IGNORE INTO record_parts(student_id,record_id,part,total,checksum,data) VALUES(?,?,?,?,?,?)').bind(student,id,part,total,checksum,data).run();
  const old=await db.prepare('SELECT data,total,checksum FROM record_parts WHERE student_id=? AND record_id=? AND part=?').bind(student,id,part).first();
  if(old.data!==data||old.total!==total||old.checksum!==checksum)throw new InputError('同批内容冲突',409);
  return {received:part};
 }
 const rows=(await db.prepare('SELECT part,total,checksum FROM record_parts WHERE student_id=? AND record_id=? ORDER BY part').bind(student,id).all()).results;
 if(rows.some(r=>r.total!==total||r.checksum!==checksum))throw new InputError('上传内容冲突',409);
 if(op==='status')return {parts:rows.map(r=>r.part)};
 if(op!=='finish'||rows.length!==total||rows.some((r,i)=>r.part!==i))throw new InputError('批次未齐，请重试',503);
 const raw=await assemble(db,student,id);
 if(await digest(raw)!==checksum)throw new InputError('分批摘要不符',409);
 let input;try{input=JSON.parse(raw)}catch{throw new InputError('记录格式无效')}
 const p=input?.payload,ids=p?.planned_question_ids,a=p?.answers;
 if(input?.id!==id||input.kind!=='daily'||p?.id!==id||!Array.isArray(ids)||!Array.isArray(a)||!a.length||
    ids.length!==new Set(ids).size||!ids.every(x=>typeof x==='string'&&x.length)||
    a.length>ids.length||a.some((row,i)=>row?.question_id!==ids[i])||p.finished!==(ids.length===a.length))throw new InputError('题序、计划或完成状态不匹配');
 return {input,checksum,total};
}
async function assemble(db,student,id){
 const parts=(await db.prepare('SELECT data FROM record_parts WHERE student_id=? AND record_id=? ORDER BY part').bind(student,id).all()).results;
 return parts.map(r=>r.data).join('');
}
export async function expandRecord(db,student,row){
 if(row.payload_json===null || row.payload_json==='null'){
  const raw=await assemble(db,student,row.record_id);
  row.payload_json=JSON.stringify(JSON.parse(raw).payload);
 }
}
export async function cleanParts(db){
 // A null JSON marker in student_records commits its immutable parts permanently.
 await db.prepare("DELETE FROM record_parts WHERE created_at<datetime('now','-14 days') AND NOT EXISTS (SELECT 1 FROM student_records s WHERE s.student_id=record_parts.student_id AND s.record_id=record_parts.record_id AND s.kind='daily' AND s.payload_json='null')").run();
}
