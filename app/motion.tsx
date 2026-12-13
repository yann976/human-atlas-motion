import {useEffect,useMemo,useRef,useState} from 'react';
import {Activity,ChevronRight,Eye,EyeOff,List,Pause,Play,Repeat,RotateCcw,StepBack,StepForward,Undo2,X} from 'lucide-react';
import {joints,jointList,regions,related,shownRole,type Joint,type Link} from './motion-data';
import {actionName,counterparts,linkTitle,mechanics,measure,partName,partTitle,reading,regionName} from './motion-study';
import {motionRange} from './motion-range';
import {landmarks,muscleFunction} from './muscle-guide';
import {createView,opacityFor,type Models,type Visibility,type Preview} from './motion-view';
import {roleColors} from './motion-appearance';
import './motion.css';
import {Credits} from './credits';

interface Props {models:Models|null;error:string;progress:number;initial:Joint;study?:Link}
type Drawer='regions'|'parts'|null;
const all:Visibility={};
const regionTerms=(name:Joint)=>[name,regionName(name),name==='躯干'?'卷腹':'',
 ...joints[name].actions.flatMap((a,i)=>[a.name,a.note,actionName(a.name),linkTitle(name,i).replace(' · ','')]),
 ...joints[name].parts.flatMap(p=>[p.name,partName(p.name)])];
const muscleIndex=[...new Set(jointList.flatMap(j=>joints[j].parts.map(p=>p.name)))].filter(n=>muscleFunction(n))
 .map(name=>({name,terms:name+' '+partTitle(name),links:related(name),description:muscleFunction(name).join('')}));
function readingLink(item:typeof reading[number],move:string):Link{
 return {joint:item.joint,index:joints[item.joint].actions.findIndex(a=>a.name===move),muscle:item.name};
}

export function Motion({initial,study,...props}:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const credits=useRef<HTMLDialogElement>(null);
 const [region,setRegion]=useState(initial);
 const [drawer,setDrawer]=useState<Drawer>(null);
 const [query,setQuery]=useState('');
 const term=query.trim().replaceAll('食指','示指');
 const matches=term?muscleIndex.filter(m=>m.terms.includes(term)||m.description.includes(term)):[];
 const notes=term?reading.filter(m=>m.name.includes(term)||m.text.includes(term)):[];
 const [link,setLink]=useState<Link|undefined>(study?.joint===initial?study:undefined);
 useEffect(()=>{setRegion(initial);setDrawer(null);setLink(l=>l?.joint===initial?l:undefined);},[initial]);
 useEffect(()=>{
  const el=dialog.current!;
  el.showModal();
  return()=>el.close();
 },[]);
 function choose(name:Joint,next?:Link){
  setLink(next);
  setRegion(name);setDrawer(null);setQuery('');
  location.hash=joints[name].hash;
 }
 return <dialog ref={dialog} lang="zh-CN" className="motion" aria-label="运动解剖" onCancel={e=>{e.preventDefault();setDrawer(null);}} onKeyDown={e=>e.stopPropagation()}>
  <header className="m-header">
   <strong><Activity size={22}/>运动解剖</strong>
   <button className="m-mobile" onClick={()=>setDrawer('regions')}><List size={17}/>{region}</button>
   <div className="m-links">
    <button aria-label="关于与致谢" onClick={()=>credits.current?.showModal()}>关于</button>
    <a href="#atlas">全身图谱 <ChevronRight size={15}/></a>
   </div>
  </header>
  <dialog className="m-credits" ref={credits} aria-labelledby="credits-title" onCancel={e=>e.stopPropagation()}>
   <div className="m-heading"><h2 id="credits-title">关于与致谢</h2>
    <button aria-label="关闭关于与致谢" onClick={()=>credits.current?.close()}><X size={18}/></button>
   </div>
   <Credits/>
  </dialog>
  {drawer&&<button className="m-shade" aria-label="关闭面板" onClick={()=>setDrawer(null)}/>}
  <nav className={`m-nav ${drawer==='regions'?'open':''}`}>
   <div className="m-heading">身体部位<button className="m-mobile" aria-label="关闭部位" onClick={()=>setDrawer(null)}><X/></button></div>
   <input type="search" placeholder="搜索部位、动作或肌肉" aria-label="搜索部位、动作或肌肉" value={query} onChange={e=>setQuery(e.target.value)}/>
    {matches.some(m=>m.terms.includes(term))&&<section><h3>肌肉 · 点击学习</h3>{matches.filter(m=>m.terms.includes(term)).map(m=><button key={m.name} onClick={()=>choose(m.links[0].joint,m.links[0])}>{partName(m.name)}<small>{m.links.length} 个动作</small></button>)}</section>}
    {!!notes.length&&<section><h3>功能补充 · 无独立模型</h3>{notes.map(item=><button key={item.name} onClick={()=>choose(item.joint,readingLink(item,item.moves[0]))}>{item.name}<small>图文</small></button>)}</section>}
   {regions.map(group=>{
     const items=group.items.filter(([name])=>!term||regionTerms(name).some(s=>s.includes(term)));
    return items.length>0&&<section key={group.group}>
     <h3>{group.group}</h3>
     {items.map(([name])=><button key={name} aria-current={region===name} onClick={()=>choose(name)}>
       {regionName(name).split('（')[0]}<small className="m-ready">{joints[name].actions.length} 个动作</small>
     </button>)}
    </section>;
   })}
     {matches.some(m=>!m.terms.includes(term))&&<section><h3>功能提到「{term}」</h3>{matches.filter(m=>!m.terms.includes(term)).map(m=><button key={m.name} onClick={()=>choose(m.links[0].joint,m.links[0])}>{partName(m.name)}<small>{m.links.length} 个动作</small></button>)}</section>}
    <p className="m-empty">没有匹配的部位或肌肉</p>
  </nav>
   <Player key={`${region}-${link?.muscle??''}`} joint={region} drawer={drawer} setDrawer={setDrawer} start={link} jump={l=>choose(l.joint,l)} {...props}/>
 </dialog>;
}

interface PlayerProps extends Omit<Props,'initial'> {joint:Joint;drawer:Drawer;setDrawer:(d:Drawer)=>void;start?:Link;jump:(l:Link)=>void}
function Player({models,error,progress,joint,drawer,setDrawer,start,jump}:PlayerProps){
 const {parts,actions}=joints[joint];
 const label=regions[2].items.some(([n])=>n===joint)?regionName(joint):`右${regionName(joint)}`;
 const host=useRef<HTMLDivElement>(null),view=useRef<ReturnType<typeof createView>|null>(null);
 const first=start?.index??0;
 const [full,setFull]=useState(true),[trace,setTrace]=useState(false);
 const [angle,setAngle]=useState(()=>motionRange(joint,first,true).start),[direction,setDirection]=useState(first);
 const [returning,setReturning]=useState(false);
 const range=useMemo(()=>motionRange(joint,direction,full),[joint,direction,full]);
 const {min,max,label:valueText,neutral}=range;
 const phase=useMemo(()=>range.phase(returning),[range,returning]);
 const {index:active,backward,reset}=phase;
 const action=actions[active];
 const movement=reset?'复位':actionName(action.name);
 const finished=angle===(backward?min:max);
 const step=joint==='颞下颌关节'&&direction>=2 ? .1 : action.name==='环转'?3.6:1;
 const [playing,setPlaying]=useState(true),[loop,setLoop]=useState(true),[speed,setSpeed]=useState(1);
 const [failed,setFailed]=useState(false);
 const [compare,setCompare]=useState(false);
 const [loaded,setLoaded]=useState(false);
 const canLoad=joint==='肘关节'||(joint==='膝关节'&&direction<2);
 const [note,setNote]=useState(reading.find(n=>n.name===start?.muscle));
 const [multi,setMulti]=useState(false),[selected,setSelected]=useState<string[]>(start&&!note?[start.muscle]:[]);
 const info=mechanics(joint,action.name);
 const currentRole=useMemo(()=> (p:typeof parts[number])=>shownRole(p,joint,active,reset,loaded&&canLoad),[joint,active,reset,loaded,canLoad]);
 const palette=useMemo(()=>roleColors(joint,models,currentRole),[joint,models,currentRole]);
 const [preview,setPreview]=useState<Preview>();
 const detail=selected.length===1?landmarks(selected[0]):undefined;
 const purpose=detail?muscleFunction(selected[0]):undefined;
 const links=useMemo(()=>selected.length===1?related(selected[0]):[],[selected]);
 const peers=useMemo(()=>selected.length===1?counterparts(joint,selected[0]):[],[joint,selected]);
 const [visibility,setVisibility]=useState(all),[history,setHistory]=useState<Visibility[]>([]);
 const hovered=preview&&parts.find(p=>p.name===preview.name&&opacityFor(p,visibility)>0);
 const list=useRef<HTMLDivElement>(null),details=useRef<HTMLDivElement>(null);
 function showDetails(){
  setDrawer('parts');
  requestAnimationFrame(()=>{
   details.current?.scrollTo(0,0);
   details.current?.scrollIntoView({block:'nearest'});
  });
 }
 const chooseRef=useRef(select);
 chooseRef.current=select;
 function select(name:string,fromModel=false){
  setNote(undefined);
  setSelected(old=>multi?(old.includes(name)?old.filter(s=>s!==name):[...old,name]):old.length===1&&old[0]===name?[]:[name]);
  if(fromModel)list.current?.querySelector(`[data-name="${name}"]`)?.scrollIntoView({block:'nearest'});
 }
 function comparePart(name:string){
  const next={...visibility,[name]:1};
  if(visibility[selected[0]]===1&&visibility[name]!==undefined)next[selected[0]]=visibility[name];
  change(next);
  setSelected([name]);
 }
 useEffect(()=>{
  if(!models||!host.current)return;
  try{view.current=createView(host.current,models,joint,name=>chooseRef.current(name,true),setPreview);}
  catch(err){console.error(err);setFailed(true);}
  return()=>{view.current?.dispose();view.current=null;};
 },[models,joint]);
 useEffect(()=>{view.current?.update(angle,selected,visibility,compare,range,phase,palette,trace,hovered?.name);},[models,angle,selected,visibility,compare,range,phase,palette,trace,hovered]);
 function reverseDirection(){
  if(range.opposite!==undefined)setDirection(range.opposite);
  else setReturning(r=>!r);
 }
 useEffect(()=>{
  if(!playing||!models||failed||finished)return;
  let last=performance.now(),frame=0;
  const tick=(now:number)=>{
   const delta=Math.max(0,Math.min(now-last,100))*(max-min)/(range.split?6000:4500)*speed;
   last=now;
   setAngle(a=>Math.min(max,Math.max(min,a+(backward?-delta:delta))));
   frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[playing,backward,speed,models,failed,max,min,range,finished]);
 useEffect(()=>{
  if(!playing||!finished)return;
   if(!loop){setPlaying(false);return;}
  if(range.circle){setAngle(0);return;}
  const timer=setTimeout(reverseDirection,800);
  return()=>clearTimeout(timer);
 },[playing,finished,loop,range]);
 useEffect(()=>{details.current?.scrollTo(0,0);},[selected,note]);
 function play(d:number,mode=full){
  setFull(mode);
  setAngle(motionRange(joint,d,mode).start);
  setReturning(false);
  setDirection(d);setPlaying(true);setDrawer(null);
 }
 function seek(value:number){
  const next=Math.max(min,Math.min(max,value));
  if(!range.circle&&next!==angle&&(next<angle)!==backward)reverseDirection();
  setPlaying(false);setAngle(next);
 }
 function change(next:Visibility){
  setHistory(h=>[...h.slice(-39),visibility]);
  setVisibility(next);
 }
 function opacity(names:string[],value:number){
  const next={...visibility};
  names.forEach(name=>next[name]=value);
  change(next);
 }
 function isolate(ghost=false){
  const next:Record<string,number>={};
  const keepBones=parts.some(p=>selected.includes(p.name)&&p.roles[0]!=='骨骼');
  for(const p of parts){
    if(selected.includes(p.name)||(keepBones&&p.roles[0]==='骨骼')||(p.name==='跟腱'&&selected.some(s=>s.startsWith('腓肠肌')||s==='比目鱼肌'))||(p.name==='髂胫束'&&selected.includes('阔筋膜张肌')))next[p.name]=1;
   else next[p.name]=ghost?.12:0;
  }
  change(next);
 }
 const undo=()=>{if(history.length){setVisibility(history[history.length-1]);setHistory(history.slice(0,-1));}};
 const buttons=<div className="m-actions">{actions.map((a,i)=><button key={a.name} aria-pressed={!reset&&active===i} onClick={()=>play(i)}>{actionName(a.name)}</button>)}</div>;
 const explanation=<div ref={details} className="m-explanation" tabIndex={0} aria-label="功能与动作说明">
    {note&&<section className="m-guide"><strong>{note.name} · 无独立模型</strong><p>{note.text}</p>
     观察相关运动（不着色）{note.moves.map(move=><button key={move} onClick={()=>play(readingLink(note,move).index)}>{actionName(move)}</button>)}
     <button onClick={()=>setNote(undefined)}>收起</button>
    </section>}
   {detail&&purpose&&<section className="m-guide">
     <strong>{partTitle(selected[0])} · {currentRole(parts.find(p=>p.name===selected[0])!)}</strong>
    <p><b>功能：</b>{purpose[0]}</p><p>{purpose[1]}</p>
    {links.length>0&&<div>相关动作 {links.map(l=><button key={`${l.joint}${l.index}`} aria-current={!reset&&l.joint===joint&&l.index===active} onClick={()=>{setLoaded(false);l.joint===joint?play(l.index):jump(l);}}>{linkTitle(l.joint,l.index)}</button>)}</div>}
    {!!peers.length&&<div>切换对比 {peers.map(n=><button key={n} onClick={()=>comparePart(n)}>{partName(n)}</button>)}</div>}
    <dl>{['起点','止点','神经'].map((key,i)=><div key={key}><dt>{key}</dt><dd>{detail[i]}</dd></div>)}</dl>
   </section>}
   <b>{movement} · {valueText(phase.from)} → {valueText(phase.to)}</b>
   {!reset&&<p>{action.note}</p>}
   {canLoad&&<div className="m-condition">
    <button aria-pressed={!loaded} onClick={()=>setLoaded(false)}>主动运动</button>
    <button aria-pressed={loaded} onClick={()=>setLoaded(true)}>{joint==='肘关节'?'负重弯举':'坐姿负重伸膝'}</button>
   </div>}
   <p>{reset?'仅复位，不推断发力。':action.name==='环转'?'环转只标出部分稳定肌，不将全程归于同一组主动肌。':action.name==='呼气'?'安静呼气以被动回缩为主。':loaded&&canLoad?
     joint==='肘关节'?(active?'缓慢下放：屈肘肌离心控制伸肘。':'举起负重：屈肘肌向心收缩。'):
      (active?'抬起小腿：股四头肌向心收缩。':'缓慢下放：股四头肌离心控制屈膝。'):
     '角度表示当前姿势，角色按运动方向标注。经过中立位时，运动方向不变。'}{loaded&&canLoad?' 仅示意发力条件，保持原模型姿势。':''}</p>
   <details className="m-study">
    <summary>{info.plane}</summary>
    <p>{measure(joint,action.name)}{full&&range.canSplit?` · 全程 ${max-min}°`:''}</p>
    <p>{info.context}</p>
    <p>平面和轴为主要运动的近似描述，数值不是临床正常值。</p>
    {reading.filter(n=>n.joint===joint).map(item=><details key={item.name}><summary>{item.name} · 功能补充（无独立模型）</summary><p>{item.text}</p></details>)}
   </details>
   <details className="m-study"><summary>怎样理解肌肉角色？</summary>
    <p>主动肌提供主要动力，协同肌辅助或抵消不需要的分量，拮抗肌作用方向相反，稳定肌帮助固定支点。相关肌未指定主要角色。</p>
    <p>同一色系的深浅用于区分肌肉，不表示用力大小。青绿色边缘表示选中，金色边缘表示悬停或长按时的临时高亮。</p>
    <p>肌肉发力时缩短为向心收缩，被拉长为离心收缩，长度基本不变为等长收缩，例如屈肘持物不动。播放暂停仅用于观察姿势。</p>
   </details>
 </div>;
 return <>
  <main className="m-stage">
   <div className="m-toolbar">
     <strong>{label} · {movement}{returning&&!reset?'（回中立位）':''}</strong>
    <div>{['正面','侧面','背面'].map((name,i)=><button key={name} onClick={()=>view.current?.face(1-i)}>{name}</button>)}
    <button aria-label="复位视角" title="复位视角" onClick={()=>view.current?.reset()}><RotateCcw size={16}/></button></div>
   </div>
   <div ref={host} className="m-model">
    {hovered&&preview?.x!==undefined&&<div role="tooltip" className="m-preview"
     style={{left:`clamp(100px, ${preview.x}px, 100% - 100px)`,top:`max(6px, ${preview.y!-62}px)`}}>
     <strong>{partName(hovered.name)}</strong> · {currentRole(hovered)}
    </div>}
    {(failed||!models)&&<p role="status">{failed?'无法启动三维运动视图':error||`正在加载模型 · ${progress}%`}{(failed||error)&&<button onClick={()=>location.reload()}>重新加载</button>}</p>}
    {purpose&&<button className="m-mobile m-summary" onClick={showDetails}>{purpose[0]} ›</button>}
    {note&&<button className="m-mobile m-summary" onClick={showDetails}>{note.name} · {note.text} ›</button>}
   </div>
   <div className="m-info">
    {selected.length?<div className="m-selection">
      {detail?<button className="m-guide-button" title="查看功能、起止点与相关动作" onClick={showDetails}>{partName(selected[0])} · {currentRole(parts.find(p=>p.name===selected[0])!)} ›</button>
      :<strong title={selected.join('、')}>{selected.length===1?selected[0]:`已选 ${selected.length} 项`}</strong>}
     <button onClick={()=>opacity(selected,0)}>隐藏</button>
     <button onClick={()=>opacity(selected,.22)}>半透明</button>
     <button onClick={()=>isolate(true)}>看清选中</button>
     <button onClick={()=>isolate()}>单独看</button>
     <button aria-label="清除选择" onClick={()=>setSelected([])}><X size={16}/></button>
    </div>:<span>拖动旋转 · <span className="m-pointer-tip">悬停</span><span className="m-touch-tip">长按</span>辨认 · 点击选择</span>}
   </div>
     <div className="m-mobile m-quick">{actions.length<=2?buttons:<select aria-label="切换动作" value={reset?'':active} onChange={e=>play(+e.target.value)}>{reset&&<option value="" disabled>复位</option>}{actions.map((a,i)=><option key={a.name} value={i}>{actionName(a.name)}</option>)}</select>}<button onClick={()=>setDrawer('parts')}>动作与结构</button></div>
   <section className="m-player">
      <div className="m-scale">
       {range.canSplit&&<select aria-label="运动行程" value={full?'全程':'单向'} onChange={e=>play(active,e.target.value==='全程')}><option>全程</option><option>单向</option></select>}
       <span>{range.canSplit?`运动方向：${movement} → ${valueText(phase.to)}`:measure(joint,action.name)}{loaded&&canLoad?' · 负重示例':''}</span>
       <button aria-pressed={trace} onClick={()=>setTrace(!trace)}>轨迹</button>
      </div>
      <div className="m-timeline"><span>{valueText(min)}</span><div className="m-track">
       {neutral!==undefined&&neutral>min&&neutral<max&&<i style={{left:`${100*(neutral-min)/(max-min)}%`}}/>}
       <input type="range" aria-label={measure(joint,action.name)} aria-valuetext={valueText(angle)} min={min} max={max} step={step} value={Math.round(angle/step)*step} onChange={e=>seek(+e.target.value)}/>
      </div><span>{valueText(max)}</span><output aria-label="当前姿势">{valueText(angle)}</output></div>
    <div className="m-controls">
      <button aria-label="减小示范值" onClick={()=>seek((Math.round(angle/step)-1)*step)}><StepBack size={18}/></button>
      <button className="m-play" aria-label={playing?'暂停':finished?'重播':'播放'} onClick={()=>!playing&&finished?play(direction):setPlaying(!playing)}>{playing?<Pause size={19}/>:<Play size={19}/>}</button>
      <button aria-label="增大示范值" onClick={()=>seek((Math.round(angle/step)+1)*step)}><StepForward size={18}/></button>
      <button aria-pressed={loop} title="往复循环" onClick={()=>setLoop(!loop)}><Repeat size={16}/>循环</button>
      <button aria-pressed={compare} title="用蓝灰色骨骼对照动作起点" onClick={()=>setCompare(!compare)}>起点对照</button>
     <select aria-label="播放速度" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.25,.5,1,2].map(s=><option key={s} value={s}>{s}×</option>)}</select>
    </div>
   </section>
    <footer>{trace?'蓝线为骨面参考点轨迹，箭头示运动方向，橙线示部分动作的转轴':compare?'蓝灰色虚影为该动作的起始骨位':'BodyParts3D · 教学示意，角度与肌肉形变为近似值'}</footer>
  </main>
  <aside className={`m-parts ${drawer==='parts'?'open':''}`}>
   <div className="m-heading">{label}动作<button className="m-mobile" onClick={()=>setDrawer(null)} aria-label="关闭结构"><X/></button></div>
   {buttons}
   <div className="m-structures" ref={list}>
   <div className="m-tools">
    <button aria-pressed={multi} onClick={()=>{setMulti(!multi);setSelected(selected.slice(-1));}}>多选</button>
    <button disabled={!history.length} onClick={undo}><Undo2 size={14}/>撤销</button>
    <button onClick={()=>{change(all);setSelected([]);}}>全部恢复</button>
   </div>
   {(['肌肉','肌腱','筋膜','骨骼'] as const).map(group=>{
    const members=parts.filter(p=>(['骨骼','肌腱','筋膜'].includes(p.roles[0])?p.roles[0]:'肌肉')===group);
    return members.length>0&&<section key={group}>
    <h3><span>{group}{group==='肌肉'&&` · ${movement}`}</span><small>不透明度 / 显示</small></h3>
    {members.map(part=>{
     const {name}=part,role=currentRole(part),value=opacityFor(part,visibility);
     return <div key={name} data-name={name} className={`m-part ${selected.includes(name)?'chosen':''} ${hovered===part?'previewing':''}`}
      onPointerEnter={e=>{if(e.pointerType==='mouse')setPreview({name});}}
      onPointerLeave={e=>{if(e.pointerType==='mouse')setPreview(undefined);}}>
      <button className="m-name" aria-pressed={selected.includes(name)} onClick={()=>select(name)}>
       <i style={{background:palette.get(name)}}/>{partName(name)}
       {group==='肌肉'&&<small>{role}</small>}
      </button>
      <input type="range" aria-label={`${partName(name)}不透明度`} title={`不透明度 ${Math.round(value*100)}%`} min={0} max={100} value={Math.round(value*100)}
       onPointerDown={()=>setHistory(h=>[...h.slice(-39),visibility])}
       onKeyDown={e=>{if(!e.repeat&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageDown','PageUp'].includes(e.key))setHistory(h=>[...h.slice(-39),visibility]);}}
       onChange={e=>setVisibility({...visibility,[name]:Number(e.target.value)/100})}/>
      <button aria-label={`${value?'隐藏':'显示'}${partName(name)}`} onClick={()=>opacity([name],value?0:1)}>{value?<Eye size={17}/>:<EyeOff size={17}/>}</button>
     </div>;
    })}
   </section>})}
   </div>
   {explanation}
  </aside>
 </>;
}
