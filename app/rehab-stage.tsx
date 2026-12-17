import {useEffect,useMemo,useRef,useState} from 'react';
import {Vector3} from 'three';
import {ArrowLeftRight,ChevronDown,Layers,RotateCcw,SkipBack,X} from 'lucide-react';
import {colors,joints,shownRole,type Role} from './motion-data';
import {PlaybackControls,StructureList,usePlaybackClock,useVisibility} from './motion-controls';
import {roleColors,type ColorBounds} from './motion-appearance';
import {motionRange} from './motion-range';
import {actionName,partName,partTitle} from './motion-study';
import {createView,focusedVisibility,opacityFor,type Models,type Preview} from './motion-view';
import {modelExtent} from './model-extent';
import {muscleFunction} from './muscle-guide';
import {baseName,rehabMuscles,rigName,type Area,type Association,type Demo,type Side} from './rehab-data';
import type {Section} from './rehab-body';
import {backMuscles,createBodyMap,muscleOpacity,type Facing,type Layer,type MapPick} from './rehab-map';

export function bodyColors(models:ColorBounds,demo?:Demo){
 const joint=demo?.joint??'肩关节',parts=joints[joint].parts;
 const roles=new Map<string,Role>();
 // Keep the player's part order for identical tones, then add static context.
 const all=[...parts,...rehabMuscles.filter(p=>!parts.some(q=>baseName(q.name)===p.name))];
 const palette=roleColors(joint,models,p=>{
  const role=['骨骼','筋膜','肌腱'].includes(p.roles[0])?p.roles[0]:demo&&parts.includes(p)?shownRole(p,joint,demo.index,false,false):'相关肌';
  if(!p.name.startsWith('左'))roles.set(baseName(p.name),role);
  return role;
 },all);
 for(const [name,color] of palette)if(name.startsWith('右'))palette.set(baseName(name),color);
 return {roles,palette,label:demo?.label};
}
function Legend({scheme,visible,action}:{scheme:ReturnType<typeof bodyColors>;visible:(name:string)=>boolean;action?:string}){
 const shown=new Set([...scheme.roles].filter(([name])=>visible(name)).map(([,role])=>role));
 return <div className="r-legend">{action}
  {(['主动肌','协同肌','稳定肌','拮抗肌','离心控制','相关肌'] as const).filter(r=>shown.has(r)).map(r=>
   <span style={{color:colors[r]}} key={r}>{r}</span>)}</div>;
}

interface Common {
 models:Models;side:Side;target:string;names:string[];scheme:ReturnType<typeof bodyColors>;
}
function Tooltip({item}:{item?:Preview}){
 if(!item)return null;
 return <span className="r-tip" role="tooltip" style={{left:`min(${(item.x??0)+10}px, 100% - 162px)`,top:`max(6px, ${(item.y??0)-44}px)`}}>{partTitle(item.name)}</span>;
}
function Inspection({name,close}:{name:string;close:()=>void}){
 const extent=modelExtent(name,true);
 return <div className="r-inspect"><span><b>{partTitle(name)}</b> {muscleFunction(name)?.[0]} {extent?.label}</span>
  <button onClick={close} aria-label="关闭结构说明"><X size={15}/></button>
 </div>;
}
function useLayers(){
 const [isolated,setIsolated]=useState(false),[bones,setBones]=useState(true),[opacity,setOpacity]=useState(0);
 const [cutaway,setCutaway]=useState(true);
 return {isolated,bones,opacity,cutaway,controls:<>
  <button aria-pressed={cutaway} title="让选中肌肉透过遮挡显示，关闭可看自然层次" onClick={()=>setCutaway(!cutaway)}>选中置顶</button>
  <button aria-pressed={isolated} onClick={()=>setIsolated(v=>!v)}>单独看</button>
  <button aria-pressed={bones} onClick={()=>setBones(v=>!v)}>骨骼</button>
  <label>参照肌肉<input aria-label="参照肌肉不透明度" type="range" min="0" max="1" step=".02" value={isolated?0:opacity}
   onChange={e=>{setOpacity(+e.target.value);setIsolated(false);}}/></label>
 </>};
}
const problem=<p role="alert">无法启动三维视图。仍可用部位列表查看肌肉和关联依据。<button onClick={()=>location.reload()}>重新加载</button></p>;

interface MapProps extends Common {
 layer:Layer;areas:Area[];focus:number;pick:(p:MapPick)=>void;section:Section|'全身';
}
export function BodyMap({models,side,target,names,layer,areas,focus,pick,scheme,section}:MapProps){
 const host=useRef<HTMLDivElement>(null),map=useRef<ReturnType<typeof createBodyMap>|null>(null);
 const [preview,setPreview]=useState<Preview>(),[inspection,setInspection]=useState(''),[failed,setFailed]=useState(false);
 const {controls,bones,isolated,opacity,cutaway}=useLayers();
 const select=useRef(pick);
 select.current=item=>{
  if(item.name&&!names.includes(item.name))setInspection(item.name);
  else {setInspection('');pick(item);}
 };
 useEffect(()=>{
  try{map.current=createBodyMap(host.current!,models,p=>select.current(p),setPreview);}
  catch(e){console.error(e);setFailed(true);}
  return ()=>{map.current?.dispose();map.current=null;};
 },[models]);
 const lastFocus=useRef(focus);
 useEffect(()=>{
  setPreview(undefined);setInspection('');
  map.current?.update({section,layer,areas,side,names,target,isolated,bones,opacity,cutaway,palette:scheme.palette},lastFocus.current!==focus);
  lastFocus.current=focus;
 },[models,layer,areas,side,names,target,isolated,bones,opacity,focus,cutaway,scheme,section]);
 if(failed)return problem;
 return <>
  <div className="r-viewport">
   <div className="r-model" ref={host}/>
   <Tooltip item={preview}/>
   {inspection&&<Inspection name={inspection} close={()=>setInspection('')}/>}
  </div>
  <div className="r-tools">
   <div className="r-camera">
    {(['正面','背面','右侧','左侧'] as Facing[]).map(f=><button key={f} onClick={()=>map.current?.face(f)}>{f}</button>)}
    <button aria-label="复位视角" title="复位视角" onClick={()=>map.current?.face()}><RotateCcw size={15}/></button>
   </div>
   {layer==='肌肉'&&<div>{controls}</div>}
  </div>
  {layer==='肌肉'?<Legend scheme={scheme} action={scheme.label&&demoLabel(scheme.label,side==='左侧')} visible={name=>muscleOpacity(name,target,names,isolated,opacity)>0}/>:
   layer==='牵涉痛'?<div className="r-legend"><span className="r-teal">{target}</span><span className="r-orange">所选部位</span><span className="r-violet">文献示意</span></div>:
   areas.length>0&&<div className="r-legend"><span className="r-orange">已选区域</span></div>}
 </>;
}

export function demoLabel(label:string,left:boolean){
 return left?label.replace(/[左右]/g,c=>c==='左'?'右':'左'):label;
}
export function AnimationSelect({item,demo,change,left}:{item:Association;demo:Demo;change:(d:Demo)=>void;left:boolean}){
 const options=item.demos.map(d=><option key={d.label} value={d.label}>{demoLabel(d.label,left)}</option>);
 return <select aria-label="选择运动原理" value={demo.label} onChange={e=>change(item.demos.find(d=>d.label===e.target.value)!)}>
    {!item.demos.some(d=>d.label===demo.label)&&<option value={demo.label}>{demoLabel(demo.label,left)} · 对照</option>}
    {item.matchedCount&&item.matchedCount<options.length?<>
     <optgroup label="所选动作">{options.slice(0,item.matchedCount)}</optgroup>
     <optgroup label="这块肌肉的其他功能">{options.slice(item.matchedCount)}</optgroup>
    </>:options}
 </select>;
}
type AnimationProps=Pick<Common,'models'|'target'|'side'>&{demo:Demo;observe:(name:string)=>void};
type PlayerProps=AnimationProps&{left:boolean;switchSide:()=>void};
export function BodyAnimation(props:PlayerProps){
 const {demo}=props;
 return <Player key={demo.label} {...props}/>;
}

function Player({models,target,demo,left,side,switchSide,observe}:PlayerProps){
 const {joint,index}=demo,{actions,parts}=joints[joint],action=actions[index];
 const host=useRef<HTMLDivElement>(null),view=useRef<ReturnType<typeof createView>|null>(null);
 const [preview,setPreview]=useState<Preview>(),[failed,setFailed]=useState(false);
 const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[loop,setLoop]=useState(false);
 const [trace,setTrace]=useState(false),[compare,setCompare]=useState(false);
 const [full,setFull]=useState(false);
 const range=useMemo(()=>motionRange(joint,index,full),[joint,index,full]);
 const [angle,setAngle]=useState(range.start),[returning,setReturning]=useState(false);
 const phase=useMemo(()=>range.phase(returning),[range,returning]);
 const finished=angle===phase.to;
 const currentRole=useMemo(()=> (p:typeof parts[number])=>shownRole(p,joint,phase.index,phase.reset,false),[joint,phase]);
 const palette=useMemo(()=>roleColors(joint,models,currentRole),[joint,models,currentRole]);
 const movement=phase.reset?'复位':demoLabel(actionName(actions[phase.index].name),left);
 const list=useRef<HTMLDivElement>(null);
 const [drawer,setDrawer]=useState(false),[multi,setMulti]=useState(false);
 const [selected,setSelected]=useState([rigName(target,joint)]);
 const [mode,setMode]=useState<'看清选中'|'单独看'|'自定义'>('看清选中');
 const [cutaway,setCutaway]=useState(true);
 const layers=useVisibility(()=>focusedVisibility(parts,selected,true));
 const {visibility,opacity,change}=layers;
 const hovered=preview&&parts.find(p=>p.name===preview.name&&opacityFor(p,visibility)>0);
 const display=(s:string)=>left?s.replace(/^[左右]/,c=>c==='左'?'右':'左'):s;
 const displayName=(s:string)=>partName(display(s));
 function focus(names:string[],preset:'看清选中'|'单独看'){
  setMode(preset);
  change(focusedVisibility(parts,names,preset==='看清选中'));
 }
 function select(name:string,fromModel=false){
  const next=multi?selected.includes(name)?selected.filter(s=>s!==name):[...selected,name]:[name];
  setSelected(next);
  if(next.length&&mode!=='自定义')focus(next,mode);
  if(!multi&&!name.startsWith('左'))observe(baseName(name));
  if(fromModel)list.current?.querySelector(`[data-name="${name}"]`)?.scrollIntoView({block:'nearest'});
 }
 const choose=useRef(select);
 choose.current=select;
 const previousTarget=useRef(target);
 useEffect(()=>{
  if(previousTarget.current===target)return;
  previousTarget.current=target;
  if(selected.length===1&&selected[0]===rigName(target,joint))return;
  const next=[rigName(target,joint)];
  setSelected(next);setMulti(false);focus(next,'看清选中');setCutaway(true);
 },[target,joint]);
 useEffect(()=>{
  if(!drawer)return;
  function close(e:KeyboardEvent){
   if(e.key==='Escape'){e.preventDefault();setDrawer(false);}
  }
  window.addEventListener('keydown',close,true);
  return ()=>window.removeEventListener('keydown',close,true);
 },[drawer]);
 useEffect(()=>{
  try{view.current=createView(host.current!,models,joint,name=>choose.current(name,true),setPreview,{mirror:left,solidOutline:true});}
  catch(e){console.error(e);setFailed(true);}
  return ()=>{view.current?.dispose();view.current=null;};
 },[models,joint,left]);
 useEffect(()=>{
  view.current?.update(angle,selected,visibility,compare,range,phase,palette,trace,hovered?.name,cutaway);
 },[models,left,range,phase,angle,selected,visibility,compare,palette,trace,hovered,cutaway]);
 function closeUp(){
  if(joint==='髋关节'&&action.name==='伸展'){
   const sign=left?1:-1;
   view.current?.focus(new Vector3(sign*.085,.76,-.09),new Vector3(sign,.08,-.38),.34);
   return;
  }
  if(joint!=='肩关节'&&joint!=='肩胛带'){
   view.current?.reset();
   return;
  }
  const sign=left?1:-1,arm=/肱二头|肱三头|喙肱/.test(target);
  if(target==='背阔肌'){
   view.current?.focus(new Vector3(sign*.105,1.18,-.06),new Vector3(sign*.4,.08,-1),.32);
   return;
  }
  // In the flexed-elbow demonstration the forearm shows humeral rotation.
  // Keep the elbow in frame so that the hand never appears detached.
  const rotation=joint==='肩关节'&&['外旋','内旋'].includes(action.name);
  const center=rotation?new Vector3(sign*.235,1.255,.025):new Vector3(sign*.13,arm?1.25:1.355,-.025);
  const dir=new Vector3(sign*(target==='肩胛下肌'?.22:rotation?.85:.42),rotation?.32:.12,backMuscles.test(target)?-1:1);
  view.current?.focus(center,dir,rotation?.305:arm?.29:.223);
 }
 useEffect(closeUp,[models,left,action,target]);
 usePlaybackClock(playing&&!failed&&!finished,range.split?6000:4500,speed,phase.from,phase.to,setAngle);
 useEffect(()=>{
  if(!playing||!finished)return;
  if(!loop){setPlaying(false);return;}
  const id=setTimeout(()=>range.circle?setAngle(range.start):setReturning(v=>!v),800);
  return ()=>clearTimeout(id);
 },[playing,finished,loop,range]);
 function seek(value:number){
  const next=Math.max(range.min,Math.min(range.max,value));
  if(!range.circle&&next!==angle)setReturning((next<angle)!==range.backward);
  setPlaying(false);setAngle(next);
 }
 const step=joint==='颞下颌关节'&&index>=2?.1:range.circle?3.6:1;
 const active=parts.find(p=>p.name===selected[0]);
 const label=selected.length>1?`已选 ${selected.length} 项`:active?displayName(active.name):'未选择';
 const visibleRoles=new Set(parts.filter(p=>opacityFor(p,visibility)>0).map(currentRole));
 function reset(){setPlaying(false);setReturning(false);setAngle(range.start);}
 function changeRange(next:boolean){
  setPlaying(false);setReturning(false);setFull(next);
  setAngle(motionRange(joint,index,next).start);
 }
 if(failed)return problem;
 return <>
  <div className="r-viewport">
   <div className="r-model" ref={host}/>
   <details className="r-role-key">
     <summary title="肌肉配色图例">{active&&<i style={{background:palette.get(active.name)}}/>}{label}{selected.length===1&&active&&` · ${currentRole(active)}`}<ChevronDown size={13}/></summary>
     <div className="r-legend">{[...visibleRoles].map(r=><span style={{color:colors[r]}} key={r}>{r}</span>)}</div>
   </details>
   {side==='双侧'?<button className="r-demo-side" onClick={switchSide} aria-label={`换到${left?'右':'左'}侧`}>
    {left?'左侧 · 镜像':'右侧'}<ArrowLeftRight size={13}/>
   </button>:<span className="r-demo-side">{left?'左侧 · 镜像':'右侧'}</span>}
    <Tooltip item={hovered&&preview?.x!==undefined?{...preview,name:display(hovered.name)+' · '+currentRole(hovered)}:undefined}/>
   </div>
   <aside className={`r-structures${drawer?' open':''}`} aria-label="动作结构">
    <div className="r-heading"><h2>动作结构</h2>
     <button className="r-close-parts" aria-label="关闭结构" onClick={()=>setDrawer(false)}><X size={18}/></button>
    </div>
    <strong>{label}</strong>
    <div className="r-part-actions">
     <button disabled={!selected.length} onClick={()=>{setMode('自定义');opacity(selected,0);}}>隐藏</button>
     <button disabled={!selected.length} onClick={()=>{setMode('自定义');opacity(selected,.22);}}>半透明</button>
     <button disabled={!selected.length} aria-pressed={mode==='看清选中'} onClick={()=>{setCutaway(true);focus(selected,'看清选中');}}>看清选中</button>
     <button disabled={!selected.length} aria-pressed={mode==='单独看'} onClick={()=>focus(selected,'单独看')}>单独看</button>
     <button aria-pressed={cutaway} onClick={()=>setCutaway(v=>!v)}>选中置顶</button>
     <button disabled={!selected.some(n=>(visibility[n]??1)>0)} onClick={()=>{view.current?.overview(selected);setDrawer(false);}}>放大选中</button>
    </div>
    <StructureList {...{list,parts,selected,multi,movement,currentRole,palette,displayName,select,hovered,setPreview}}
     layers={{...layers,undo:()=>{setMode('自定义');layers.undo();},remember:()=>{setMode('自定义');layers.remember();},
      opacity:(names,v)=>{setMode('自定义');opacity(names,v);}}}
     toggleMulti={()=>{setMulti(!multi);if(multi&&selected.length>1){const last=selected.slice(-1);setSelected(last);if(mode!=='自定义')focus(last,mode);}}}
     restore={()=>{setMode('自定义');setSelected([]);setCutaway(false);change({});}}/>
   </aside>
   <div className="r-tools r-anim-tools">
    <button className="r-open-parts" aria-expanded={drawer} onClick={()=>setDrawer(!drawer)}><Layers size={14}/>结构</button>
    <div className="r-camera">
    <button onClick={closeUp}>局部</button>
    {['正面','侧面','背面'].map((f,i)=><button key={f} onClick={()=>view.current?.face(1-i)}>{f}</button>)}
    <button onClick={()=>{setPlaying(false);view.current?.overview();}}>全景</button>
    <button aria-label="复位视角" onClick={()=>view.current?.reset()}><RotateCcw size={15}/></button>
   </div>
   </div>
   <div className="r-playback">
    <div className="r-track">
     <button aria-label="回到起点" onClick={reset}><SkipBack size={15}/></button>
     {range.canSplit&&<select aria-label="运动行程" value={full?'全程':'单向'} onChange={e=>changeRange(e.target.value==='全程')}>
      <option>单向</option><option>全程</option>
     </select>}
     <span>{movement}</span>
     <div className="m-track">
      {range.neutral!==undefined&&range.neutral>range.min&&range.neutral<range.max&&
       <i style={{left:`${100*(range.neutral-range.min)/(range.max-range.min)}%`}}/>}
      <input type="range" aria-label="运动进度" aria-valuetext={demoLabel(range.label(angle),left)}
       min={range.min} max={range.max} step={step} value={angle} onChange={e=>seek(+e.target.value)}/>
     </div>
     <output aria-label="当前姿势">{demoLabel(range.label(angle),left)}</output>
     <button aria-pressed={trace} onClick={()=>{if(!trace)view.current?.reset();setTrace(!trace);}}>轨迹</button>
    </div>
    <PlaybackControls {...{playing,finished,loop,compare,speed,setLoop,setCompare,setSpeed}}
     togglePlay={()=>{if(!playing&&finished)reset();setPlaying(!playing);}}
     stepBy={n=>seek((Math.round(angle/step)+n)*step)}/>
  </div>
 </>;
}
