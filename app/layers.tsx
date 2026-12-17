import {useEffect,useMemo,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {Eye,EyeOff,Minus,Plus,Search,Undo2,X} from 'lucide-react';
import {type Atlas,type SystemId} from './anatomy';
import {layerParts,layers,systems,initialStack,visibleStack,changeDepth,organGroups,focusOpacity,type Stack,type LayerPart} from './layer-data';
import {layerView} from './layer-view';
import {About,Modules} from './navigation';
import './layers.css';

type Focus={system:SystemId;id?:string};
function Opacity({value,set}:{value:number;set:(value:number,record:boolean)=>void}){
 const dragging=useRef(false),changed=useRef(false);
 function end(){dragging.current=false;changed.current=false}
 return <label className="la-opacity">不透明度<input type="range" min={5} max={100} step={5} value={Math.round(value*100)}
  onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);dragging.current=true;changed.current=false}}
  onLostPointerCapture={end} onBlur={end}
  onChange={e=>{set(+e.target.value/100,!changed.current);changed.current=dragging.current}}/>{Math.round(value*100)}%</label>;
}
export function Layers({atlas}:{atlas:Atlas}){
 const items=useMemo(()=>layerParts(atlas),[atlas]);
 const totals=useMemo(()=>{
  const totals=new Map<SystemId,number>();
  for(const {system} of items)totals.set(system,(totals.get(system)??0)+1);
  return totals;
 },[items]);
 const groups=useMemo(()=>organGroups(atlas),[atlas]);
 const host=useRef<HTMLDivElement>(null),view=useRef<ReturnType<typeof layerView>|null>(null);
 const input=useRef<HTMLInputElement>(null);
 const [retryable,setRetryable]=useState(false);
 const [status,setStatus]=useState(''),[selected,select]=useState(''),[query,search]=useState('');
 const [tab,setTab]=useState<'layers'|'parts'>('layers'),[filter,setFilter]=useState<SystemId|''>('');
 const [onlyVisible,setOnlyVisible]=useState(false),[limit,setLimit]=useState(80);
 const [stack,setStack]=useState(initialStack),history=useRef<{stack:Stack;focus?:Focus;selected:string}[]>([]);
 const visible=useMemo(()=>visibleStack(items,stack),[items,stack]);
 const [focus,setFocus]=useState<Focus>();
 const focused=focus&&items.some(x=>visible.has(x.part.id)&&(focus.id?x.part.id===focus.id:x.system===focus.system))?focus:undefined;
 const display=useMemo(()=>focused?focusOpacity(items,visible,focused.system,focused.id):visible,[items,visible,focused]);
 function overview(){setFocus(undefined);view.current?.fit()}
 function inspect(system:SystemId,next=visible){
  const parts=items.filter(x=>x.system===system&&next.has(x.part.id)).map(x=>x.part);
  if(!parts.length)return overview();
  setFocus({system});view.current?.fitGroup(parts);
 }
 function depth(system:SystemId,n:number){
  const next=changeDepth(stack,items,system,n);
  apply(next);select('');
  if(n&&(['nervous','sensory','endocrine','cardiac','reproductive','urinary','lymphatic'].includes(system)||focused?.system===system)){
   inspect(system,visibleStack(items,next));
  }else if(focus)overview();
 }
 const current=items.find(x=>x.part.id===selected);
 function apply(next:Stack,record=true){
  if(record)history.current=[...history.current.slice(-39),{stack,focus:focused,selected}];
  setStack(next);
 }
 function undo(){
  const previous=history.current.pop();
  if(!previous)return;
  setStack(previous.stack);select(previous.selected);
  const target=previous.focus;
  if(target===focus)return;
  if(!target)return overview();
  if(!target.id)return inspect(target.system,visibleStack(items,previous.stack));
  setFocus(target);
  view.current?.fit(items.find(x=>x.part.id===target.id)?.part);
 }
 function manual(id:string,amount:number,record=true){apply({...stack,manual:new Map(stack.manual).set(id,amount)},record)}
 function toggleGroup(ids:string[],show:boolean){
  const manual=new Map(stack.manual);
  for(const id of ids)manual.set(id,show?1:0);
  apply({...stack,manual});
 }
 function reset(){apply(initialStack());select('');setTab('layers');overview()}
 function browse(system:SystemId|''){
  setFilter(system);search('');setOnlyVisible(false);setLimit(80);setTab('parts');
 }
 function openSearch(){
  flushSync(()=>browse(''));
  if(matchMedia('(pointer:fine)').matches)input.current?.focus({preventScroll:true});
 }
 function locate({part,system}:LayerPart){
  input.current?.blur();
  flushSync(()=>{
   select(part.id);
   setFocus({system,id:part.id});
   if(!visible.has(part.id))manual(part.id,1);
  });
  view.current?.fit(part);
 }
 useEffect(()=>{
  try{view.current=layerView(host.current!,atlas,items,select,setStatus,setRetryable)}catch{setStatus('无法启动三维视图，请检查 WebGL 2 支持')}
  return ()=>{view.current?.dispose();view.current=null};
 },[atlas,items]);
 useEffect(()=>view.current?.show(display,selected),[display,selected]);
 const directory=!filter&&!onlyVisible&&!query.trim();
 const results=useMemo(()=>{
  if(tab!=='parts'||directory)return [];
  const words=query.toLowerCase().trim().split(/\s+/).map(w=>/^(fma|fj)\d+m?$/.test(w)?` ${w} `:w);
  return items.filter(x=>(!filter||x.system===filter)&&(!onlyVisible||visible.has(x.part.id))&&words.every(w=>x.search.includes(w)));
 },[items,query,filter,onlyVisible,visible,tab,directory]);
 const counts=useMemo(()=>{
  const counts=new Map<SystemId,number>();
  for(const x of items)if(visible.has(x.part.id))counts.set(x.system,(counts.get(x.system)??0)+1);
  return counts;
 },[items,visible]);
 return <main className="la">
  <header><Modules active="全身图谱"/><About/></header>
  <section>
   <div className="la-tools">{(['正面','侧面','背面'] as const).map((name,i)=><button key={name} onClick={()=>view.current?.face(i===1?1:0,1-i)}>{name}</button>)}<button onClick={overview}>全身</button><small>{visible.size} 个可见</small></div>
   {focused&&<div className="la-focus">{focused.id?'选中结构':layers[focused.system][0]} · 已淡化其他结构<button onClick={()=>setFocus(undefined)}>恢复原色</button></div>}
   <div className="la-host" ref={host}/>
   {status&&<span role="status">{status}{retryable&&<button onClick={()=>view.current?.retry()}>重试</button>}</span>}
   {current?<div className="la-detail">
     <div><strong title={current.part.name}>{current.label}</strong><small>{layers[current.system][0]} · {layers[current.system][2][current.level-1]}</small><button aria-label="取消选择" onClick={()=>{select('');if(focus?.id)setFocus(undefined)}}><X size={16}/></button></div>
    <div><button onClick={()=>manual(selected,visible.has(selected)?0:1)}>{visible.has(selected)?'隐藏':'显示'}</button><button onClick={()=>view.current?.fit(current.part)}>放大选中</button><button onClick={()=>{const next=initialStack();next.depth.skeletal=0;next.manual.set(selected,1);apply(next)}}>单独看</button>
    {visible.has(selected)&&<Opacity value={visible.get(selected)!} set={(v,record)=>manual(selected,v,record)}/>}</div>
   </div>:null}
  </section>
  <aside>
    <nav><button aria-pressed={tab==='layers'} onClick={()=>setTab('layers')}>分层</button><button aria-pressed={tab==='parts'} onClick={openSearch}><Search size={14}/>查找结构</button><button disabled={!history.current.length} onClick={undo}><Undo2 size={15}/>撤销</button><button onClick={reset}>仅骨骼</button></nav>
   {tab==='layers'?<div className="la-scroll" key="systems">
    {systems.map(s=>{
     const [name,color,steps]=layers[s],d=stack.depth[s],count=counts.get(s)??0;
     const change=(n:number)=>depth(s,n);
     return <div className="la-row" key={s}>
      <div><button aria-label={`${count?'隐藏':'显示'}${name}`} aria-pressed={!!count} onClick={()=>change(count?0:steps.length)}><i style={{background:color}}/>{name}</button>
       <button className="la-count" aria-label={`查看${name}全部结构`} onClick={()=>browse(s)}>共 {totals.get(s)} 个 ›</button>
       <button aria-label={`减少一层${name}`} disabled={!d} onClick={()=>change(d-1)}><Minus size={16}/></button><small>{d} / {steps.length}</small><button aria-label={`增加一层${name}`} disabled={d===steps.length} onClick={()=>change(d+1)}><Plus size={16}/></button>
      </div>
      <div className="la-steps">{steps.map((label,i)=><button key={label} aria-pressed={i<d} onClick={()=>change(i+1)}>{label}</button>)}</div>
      {!!count&&<div className="la-adjust"><button aria-label={`聚焦${name}`} onClick={()=>inspect(s)}>聚焦</button>{!!d&&<Opacity value={stack.alpha[s]??1} set={(v,record)=>apply({...stack,alpha:{...stack.alpha,[s]:v}},record)}/>}</div>}
     </div>;
    })}
   </div>:<>
     <div className="la-find"><input ref={input} type="search" placeholder="如：臀中肌、肺" aria-label="搜索结构" value={query} onChange={e=>{search(e.target.value);setLimit(80)}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&results.length===1)locate(results[0])}}/>
     <select aria-label="系统" value={filter} onChange={e=>browse(e.target.value as SystemId|'')}><option value="">全部系统</option>{systems.map(s=><option key={s} value={s}>{layers[s][0]}</option>)}</select>
     <button aria-pressed={onlyVisible} onClick={()=>setOnlyVisible(!onlyVisible)}>仅可见</button></div>
     <div className="la-scroll" key={query+filter+onlyVisible}>
     {directory?<><small className="la-guide">共 {items.length} 个结构</small>
      <div className="la-directory">{systems.map(s=><button key={s} onClick={()=>browse(s)}>
       <i style={{background:layers[s][1]}}/>{layers[s][0]}<small>{totals.get(s)} ›</small>
      </button>)}</div></>:<>
     <small className="la-guide">{results.length} 项</small>
     {!filter&&!onlyVisible&&query.trim()&&groups.filter(g=>g.label.includes(query.trim())).map(({label,ids})=>{
      const all=ids.every(id=>visible.has(id));
      return <button key={label} aria-pressed={all} onClick={()=>toggleGroup(ids,!all)}>{all?'隐藏':'叠加'}{label}相关结构 · {ids.length} 个</button>;
     })}
     {!results.length&&<><p>{onlyVisible?'当前筛选下没有已显示的结构。':'当前系统中没有匹配的结构。'}</p>
      <button onClick={()=>{setOnlyVisible(false);setFilter('');if(!filter&&!onlyVisible)search('')}}>{onlyVisible||filter?'在全部结构中查找':'返回系统目录'}</button></>}
     {results.slice(0,limit).map(item=>{const {part:p,label,system,level}=item;return <div className="la-result" key={p.id}>
       <button aria-pressed={selected===p.id} onClick={()=>locate(item)}>{label}<small>{layers[system][0]} · {layers[system][2][level-1]} · {p.id}</small></button>
      <button aria-label={`${visible.has(p.id)?'隐藏':'显示'}${label}`} onClick={()=>manual(p.id,visible.has(p.id)?0:1)}>{visible.has(p.id)?<Eye size={17}/>:<EyeOff size={17}/>}</button>
     </div>})}
     {results.length>limit&&<button onClick={()=>setLimit(limit+80)}>加载更多 · 共 {results.length} 个</button>}
     </>}
    </div></>}
  </aside>
 </main>;
}
