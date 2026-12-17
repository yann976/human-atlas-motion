// Keep the searchable index in the same order and terminology as the player.
import {readFile,writeFile} from 'node:fs/promises';
import {directory,directoryJoint,variation} from '../app/course-index.ts';
import {regions,joints} from '../app/motion-data.ts';
import {actionName} from '../app/motion-study.ts';

const path=new URL('../docs/动作索引.md',import.meta.url);
const basic=directory.filter(f=>f.category==='基本运动');
const extended=directory.filter(f=>f.category==='扩展运动');
const total=rows=>rows.reduce((n,f)=>n+f.choices.length,0);
const lines=[
 '# 动作索引','',
 '在此页用浏览器查找动作或变式。部位后的网址片段可接在站点地址后，打开该部位的基本运动。扩展运动请切换目录后搜索表中名称。','',
 `基本运动含体位共 **${total(basic)}** 个版本；扩展运动 **${extended.length}** 个目录项，共 **${total(extended)}** 个版本。跨部位动作只列在主要学习部位。`,'',
 regions.map(g=>`[${g.group}](#${g.group})`).join(' · ')+' · [使用说明](../运动解剖.md)','',
];
for(const g of regions){
 lines.push(`## ${g.group}`,'');
 for(const [joint] of g.items){
  const local=rows=>rows.filter(f=>directoryJoint(f)===joint);
  const r=joints[joint];
  lines.push(`### ${joint} · \`#motion/${r.hash}\``,'',`**基本运动**：${r.actions.map(a=>actionName(a.name)).join('、')}。`,'');
  for(const f of local(basic).filter(f=>f.choices.length>1))
   lines.push(`- ${f.title}：${f.choices.map(variation).join('、')}`);
  if(lines.at(-1))lines.push('');
  const rows=local(extended);
  if(!rows.length)continue;
  lines.push('| 扩展运动 | 变式 |','|---|---|');
  for(const f of rows)lines.push(`| ${f.title} | ${f.choices.length>1?f.choices.map(variation).join('、'):'—'} |`);
  lines.push('');
 }
}
lines.push('本页由 `node scripts/document-courses.mjs` 生成。','');
const text=lines.join('\n');
if(process.argv.includes('--check')){
 if(await readFile(path,'utf8')!==text)throw new Error('动作索引已过期，请运行 node scripts/document-courses.mjs');
}else await writeFile(path,text);
