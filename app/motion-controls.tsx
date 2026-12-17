import './motion.css';
import {useEffect,useState,type RefObject} from 'react';
import {Eye,EyeOff,Pause,Play,Repeat,StepBack,StepForward,Undo2} from 'lucide-react';
import type {PartSpec,Role} from './motion-data';
import {opacityFor,type Preview,type Visibility} from './motion-view';

export function useVisibility(initial:()=>Visibility=()=>({})){
 const [visibility,setVisibility]=useState(initial),[history,setHistory]=useState<Visibility[]>([]);
 function remember(){setHistory(h=>[...h.slice(-39),visibility]);}
 function change(next:Visibility){remember();setVisibility(next);}
 function opacity(names:string[],value:number){
  const next={...visibility};
  names.forEach(name=>next[name]=value);
  change(next);
 }
 function undo(){
  if(!history.length)return;
  setVisibility(history[history.length-1]);setHistory(history.slice(0,-1));
 }
 return {visibility,setVisibility,remember,change,opacity,undo,canUndo:!!history.length};
}

interface ListProps {
 list:RefObject<HTMLDivElement|null>;parts:PartSpec[];selected:string[];multi:boolean;toggleMulti:()=>void;
 layers:ReturnType<typeof useVisibility>;movement?:string;currentRole:(p:PartSpec)=>Role;
 palette:Map<string,string>;displayName:(s:string)=>string;select:(s:string)=>void;
 hovered?:PartSpec;setPreview:(p?:Preview)=>void;restore:()=>void;
}
export function StructureList({list,parts,selected,multi,toggleMulti,layers,movement,currentRole,palette,displayName,select,hovered,setPreview,restore}:ListProps){
 const {visibility,setVisibility,remember,opacity,undo,canUndo}=layers;
 return <div className="m-structures" ref={list}>
  <div className="m-tools">
   <button aria-pressed={multi} onClick={toggleMulti}>多选</button>
   <button disabled={!canUndo} onClick={undo}><Undo2 size={14}/>撤销</button>
   <button onClick={restore}>全部恢复</button>
  </div>
  {(['肌肉','肌腱','筋膜','骨骼'] as const).map(group=>{
   const members=parts.filter(p=>(['骨骼','肌腱','筋膜'].includes(p.roles[0])?p.roles[0]:'肌肉')===group);
   return members.length>0&&<section key={group}>
    <h3><span>{group}{group==='肌肉'&&movement&&` · ${movement}`}</span><small>不透明度 / 显示</small></h3>
    {members.map(part=>{
     const {name}=part,role=currentRole(part),value=opacityFor(part,visibility);
     return <div key={name} data-name={name} className={`m-part ${selected.includes(name)?'chosen':''} ${hovered===part?'previewing':''}`}
      onPointerEnter={e=>{if(e.pointerType==='mouse')setPreview({name});}}
      onPointerLeave={e=>{if(e.pointerType==='mouse')setPreview(undefined);}}>
      <button className="m-name" aria-pressed={selected.includes(name)} onClick={()=>select(name)}>
       <i style={{background:palette.get(name)}}/>{displayName(name)}
       {group==='肌肉'&&<small>{role}</small>}
      </button>
      <input type="range" aria-label={`${displayName(name)}不透明度`} title={`不透明度 ${Math.round(value*100)}%`} min={0} max={100} value={Math.round(value*100)}
       onPointerDown={remember}
       onKeyDown={e=>{if(!e.repeat&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageDown','PageUp'].includes(e.key))remember();}}
       onChange={e=>setVisibility({...visibility,[name]:Number(e.target.value)/100})}/>
      <button aria-label={`${value?'隐藏':'显示'}${displayName(name)}`} onClick={()=>opacity([name],value?0:1)}>{value?<Eye size={17}/>:<EyeOff size={17}/>}</button>
     </div>;
    })}
   </section>;
  })}
 </div>;
}

export function usePlaybackClock(running:boolean,duration:number,speed:number,from:number,to:number,setValue:(f:(v:number)=>number)=>void){
 useEffect(()=>{
  if(!running)return;
  let last=performance.now(),frame=0;
  const tick=(now:number)=>{
   const delta=Math.max(0,Math.min(now-last,100))*(to-from)/duration*speed;
   last=now;
   setValue(a=>to>from?Math.min(to,a+delta):Math.max(to,a+delta));
   frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[running,duration,speed,from,to,setValue]);
}

interface PlaybackProps {
 playing:boolean;finished:boolean;loop:boolean;compare:boolean;speed:number;
 togglePlay:()=>void;setLoop:(on:boolean)=>void;setCompare:(on:boolean)=>void;setSpeed:(v:number)=>void;
 stepBy:(n:number)=>void;
}
export function PlaybackControls({playing,finished,loop,compare,speed,togglePlay,setLoop,setCompare,setSpeed,stepBy}:PlaybackProps){
 return <div className="m-controls">
  <button aria-label="减小示范值" onClick={()=>stepBy(-1)}><StepBack size={18}/></button>
  <button className="m-play" aria-label={playing?'暂停':finished?'重播':'播放'} onClick={togglePlay}>{playing?<Pause size={19}/>:<Play size={19}/>}</button>
  <button aria-label="增大示范值" onClick={()=>stepBy(1)}><StepForward size={18}/></button>
  <button aria-pressed={loop} title="往复循环" onClick={()=>setLoop(!loop)}><Repeat size={16}/>循环</button>
  <button aria-pressed={compare} title="用蓝灰色骨骼对照动作起点" onClick={()=>setCompare(!compare)}>起点对照</button>
  <select aria-label="播放速度" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.25,.5,1,2].map(s=><option key={s} value={s}>{s}×</option>)}</select>
 </div>;
}
