import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {topicIndex,review,classify,destination} from '../backend/src/daily-topics.js';
import {validateRelease} from '../backend/src/daily.js';

const release=JSON.parse(readFileSync(process.argv[2],'utf8'));
const {master,recognition}=release;
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const sorted=items=>[...items].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const digest=()=>createHash('sha256').update(JSON.stringify(stable([{...master,entries:sorted(master.entries)},{...recognition,questions:sorted(recognition.questions)}]))).digest('hex');
assert.equal(digest(),release.digest);
const counts=validateRelease(master,recognition);
const words=master.entries.filter(w=>!w.archived),index=topicIndex(words);
assert.deepEqual(new Set(index.groups.flatMap(g=>g.children.flatMap(c=>c.ids))),new Set(words.map(w=>w.id)));
assert.equal(digest(),release.digest);
const esc=s=>String(s).replace(/[|\r\n]/g,' ').replaceAll('<','&lt;');
const table=(headers,rows)=>[headers,headers.map(()=> '---'),...rows].map(row=>'| '+row.map(esc).join(' | ')+' |').join('\n');
const supplemental=words.filter(w=>w.sections.every(s=>!destination(s).includes(' / ')&&destination(s)!==review));
console.log([
 '# Word Check · 教师端分类映射预览',
 '已发布版本 `'+release.releaseId+'`，内容摘要 `'+release.digest+'`。',
 '原有 '+counts.words+' 个唯一词条，映射后 '+index.total+' 个。'+counts.questions+' 道有效识别题。跨主题词条在各主题内只统计一次。分类前后完整词表与题库摘要一致。',
 '## 主题分布',
 table(['大 Topic','唯一词条','二级分类及词数'],index.groups.map(g=>[g.name,g.count,g.children.map(c=>c.title+' '+c.ids.length).join('、')])),
 '## 原分类去向',
 '共 '+index.mapping.length+' 项，未匹配 '+index.mapping.filter(m=>m.target===review).length+' 项。新出现的未匹配项进入待分类审核，保留原文。',
 table(['原名','原词数','新路径或标签'],index.mapping.sort((a,b)=>a.source.localeCompare(b.source,'zh')).map(m=>[m.source,m.count,m.target])),
 '## 仅有标签的词条 · 教学归属建议',
 '以下 '+supplemental.length+' 项按原词条 ID 补充展示路径，建议教师复核。保留原词性和学习标签。',
 table(['词条','原释义','建议路径'],supplemental.sort((a,b)=>a.term_en.localeCompare(b.term_en)).map(w=>[w.term_en,w.meaning_zh,classify(w).topics.join('、')])),
 '## 迁移与回滚',
 '只在教师读取版本时计算索引。无需改动 D1 表、历史版本、学生记录或练习链接。正式启用前重新导出当前版本并运行审计。若发现未匹配项，先在审核区核对。',
 '回滚界面时恢复上一份教师端与 Worker 代码。无需还原数据库。若另行发布过词库变更，可在版本历史中预览旧版并经教师确认后创建恢复版本。不要把备份作为新词重新导入。'
].join('\n\n'));
