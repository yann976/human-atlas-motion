import {useState} from 'react';
import {directory,directoryJoint,variation,courseTitle} from './course-index';
import {courses,type Course} from './movement-courses';
import {regions} from './motion-data';

const storage='atlas-motion-saved';
export function useBookmarks(){
 const [names,setNames]=useState<string[]>(()=>{
  try{
   const old=JSON.parse(localStorage.getItem(storage)??'[]');
   if(Array.isArray(old))return [...new Set(old.flatMap(n=>{
    const c=courses.find(c=>c.name===n)??directory.find(f=>f.title===n)?.choices[0];
    return c?[c.name]:[];
   }))];
  }catch{}
  return [];
 });
 function toggle(c:Course){
  const next=names.includes(c.name)?names.filter(n=>n!==c.name):[c.name,...names];
  setNames(next);
  try{localStorage.setItem(storage,JSON.stringify(next));}catch{}
 }
 return {names,toggle};
}
export const modes=['基本运动','扩展运动','收藏'] as const;
export type Mode=typeof modes[number];
const normalize=(text:string)=>text.replace(/[\s·°＋+]/g,'').replaceAll('食指','示指');
export function CourseList({mode,query,saved,go,current,muscle}:{
 mode:Mode;query:string;saved:string[];go:(c:Course,m?:string)=>void;current?:Course;muscle:string;
}){
 const [region,setRegion]=useState('');
 const terms=query.trim().split(/\s+/).map(normalize);
 const rows=directory.flatMap(f=>{
  if(mode!=='收藏'&&mode!==f.category)return [];
  const choices=f.choices.filter(c=>{
   if(mode==='收藏'&&!saved.includes(c.name))return false;
    if(region&&directoryJoint(f)!==region&&!c.components.some(v=>v.joint===region))return false;
    if(muscle&&!c.components.some(v=>[...v.muscles,...v.opposed].some(n=>n===muscle||n==='右'+muscle)))return false;
   const text=normalize(`${f.title} ${c.terms} ${variation(c)}`);
   return terms.every(s=>text.includes(s));
  });
  return (mode==='收藏'?choices:choices.slice(0,1)).map(c=>({
    c,joint:directoryJoint(f),title:mode==='收藏'?courseTitle(c):f.title,
   active:mode==='收藏'?current===c:!!current&&f.choices.includes(current),
   hint:mode==='收藏'?'':c!==f.choices[0]?variation(c):choices.length>1?`${choices.length} 种`:'',
  }));
 });
  if(query)rows.sort((a,b)=>Number(normalize(b.c.name).includes(normalize(query)))-Number(normalize(a.c.name).includes(normalize(query))));
 return <>
  <select className="m-filter" aria-label="筛选部位" value={region} onChange={e=>setRegion(e.target.value)}>
    <option value="">全部部位</option>{regions.map(g=><optgroup key={g.group} label={g.group}>
     {g.items.map(([name])=><option key={name}>{name}</option>)}
    </optgroup>)}
  </select>
  {muscle&&<p>{muscle} · {rows.length} 个相关动作</p>}
  {regions.map(g=>{
   const items=rows.filter(r=>g.items.some(([name])=>name===r.joint));
   return items.length>0&&<section key={g.group}>
    <h3>{g.group} · {items.length}</h3>
    {items.map(({c,title,hint,active})=><button key={c.name} aria-current={active} onClick={()=>go(c,muscle)}>
     {title}{hint&&<small>{hint}</small>}
    </button>)}
   </section>;
  })}
  {!rows.length&&<p>{mode==='收藏'&&!saved.length?'在「动作与结构」中点书签，收藏当前动作。':'没有匹配的动作'}</p>}
 </>;
}
