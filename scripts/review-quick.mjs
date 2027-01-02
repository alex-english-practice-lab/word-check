import {assemble} from '../backend/src/quick.js'
console.log('# QK01 · 教师审题清单\n\n状态为待教师审核。正式启用前复核所有义项及干扰项，修改时升级题组版本。识别按 Zipf ≥5、4–5、3–4 三层，各取四题。每组按表中顺序排除冲突后补齐。以下为教师标准顺序。fy-v1 在替补完成后逐题随机排列，学生字母会变化。同一会话保持顺序。\n')
const live=assemble(),pool=assemble([],true)
for(const q of pool){
 const primary=live.find(x=>x.sourceId===q.sourceId)
 const x=q
 console.log('## '+q.tier+' · '+(primary?'正题':'备用')+' · '+q.sourceId+'\n\n'+q.version+' r'+q.revision+'\n\n'+q.context+'  \n'+q.prompt+'\n\n'+x.choices.map((v,i)=>'- '+'ABCD'[i]+'. '+v).join('\n')+'\n\n参考 '+ 'ABCD'[x.correct]+' · '+q.term+' · '+x.choices[x.correct]+'\n')
}

