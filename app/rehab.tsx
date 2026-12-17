import {useEffect,useMemo,useRef,useState} from 'react';
import {Box3,Vector3} from 'three';
import {ArrowLeft,ArrowRight,BookOpen,Check,ChevronDown,ChevronRight,ChevronUp,CircleHelp,ExternalLink,LocateFixed,Maximize2,Minimize2,Search,Undo2,Waypoints,X} from 'lucide-react';
import {landmarks,muscleFunction} from './muscle-guide';
import {partTitle} from './motion-study';
import {modelExtent} from './model-extent';
import {rehabModels,skinId,staticParts,activities,sectionAreas,sectionMoves,associations,references,rigName,searchAreas,sides,toggleArea,
 type Activity,type Area,type Association,type Demo,type Side,type Source} from './rehab-data';
import type {MapPick} from './rehab-map';
import {AnimationSelect,BodyAnimation,BodyMap,bodyColors,demoLabel} from './rehab-stage';
import {adjacent,sections,sectionOf,regions,type Section} from './rehab-body';
import {joints} from './motion-data';
import {Modules} from './navigation';
import {useModels} from './model-store';
import type {Atlas} from './anatomy';
import './rehab.css';

const steps=['选择部位','相关肌肉','运动原理'] as const;
type Step=typeof steps[number];
interface Selection {side:Side;areas:Area[];moves:Activity[];section:Section|'全身'}
const empty:Selection={side:'右侧',areas:[],moves:[],section:'全身'};
const urgent='突发胸痛或呼吸困难，请立即呼叫急救。外伤后变形、突然无法抬臂或持续麻木，应尽快就医。';
const sources=Object.keys(references) as Source[];
function Cite({source}:{source:Source}){
 const [name,url]=references[source];
 return <a className="r-cite" href={url} target="_blank" rel="noreferrer" title={name} aria-label={`资料：${name}`}>[{sources.indexOf(source)+1}]</a>;
}
function Bibliography(){
 return <>
  <p>左右以模型本人为准，相邻位置可多选。点选体表或从列表选择位置，拖动旋转，滚轮或双指缩放。日常动作按平时的感受选，无需现场尝试。</p>
  <p>仅供解剖学习，不能诊断损伤。{urgent}<Cite source="urgent"/><Cite source="chest"/></p>
  <p>优先列出扳机点资料中提到该处局部痛或牵涉痛的肌肉，再补充肌腹、肌腱或附着点在附近的肌肉。动作只影响具体部位的排序和功能说明。颜色表示图例中动作的分工，不表示疼痛来源。</p>
  <p>体表分区是近似范围，动作只取部分运动分量。临床评估肩痛还要了解病史，检查主动和被动活动度、肌力等。仅凭位置和动作无法判定哪块肌肉需要康复。<Cite source="assessment"/></p>
  <p>扳机点也叫肌筋膜触发点。局部痛出现在扳机点所在区域，牵涉痛出现在其他部位。文献描述的是观察到或引用的区域，不能从痛区反推扳机点。不同检查者通过触诊识别扳机点的一致性也有限。<Cite source="consensus"/><Cite source="reliability"/></p>
  {sources.map((s,i)=><a key={s} href={references[s][1]} target="_blank" rel="noreferrer">
   <span>[{i+1}] {references[s][0]}</span><ExternalLink size={14}/>
  </a>)}
  <p>体表与静态肌肉使用BodyParts3D 对应侧网格。动画为教学模拟，左侧镜像自右侧；第 8～10 对肋软骨及部分肌肉附着为教学重建。选择和检索在本地完成。</p>
  <a href="/ATTRIBUTION.md" target="_blank" rel="noreferrer">人体模型来源与改编说明 <ExternalLink size={14}/></a>
 </>;
}
function OtherStructures({section='肩部'}:{section?:Section}){
 return <details>
  <summary>肌腱、关节和神经也有关吗？</summary>
   {section==='肩部'?<>
   <p>肩袖肌腱经过肩关节周围，肩峰下滑囊有助于减少滑动时的摩擦。肩顶还邻近锁骨与肩峰相接的肩锁关节。<Cite source="other"/></p>
   <p>颈部神经根受到刺激时，肩臂也可能有疼痛、麻木或无力。肌肉的神经支配不能用来反推症状来源。<Cite source="nerve"/></p>
   </>:<p>{regions[section].note}<Cite source={regions[section].source}/></p>}
 </details>;
}
function MuscleDetail({item,step,refer,toggleReferral,go,left}:{item:Association;step:Step;refer:boolean;toggleReferral:()=>void;go:(step:Step)=>void;left:boolean}){
 const {name,reasons}=item;
 const reports=reasons.filter(r=>r.kind==='牵涉痛');
 const section=sectionOf(reasons.find(r=>'area' in r)?.area??'整个肩部');
 const detail=landmarks(name)!,extent=modelExtent(name,step==='运动原理');
 return <div className="r-detail">
  <h3>{partTitle(name)}</h3>
  <p>{muscleFunction(name)?.[0]}</p>
  {reports.length<reasons.length&&<div className="r-reasons">
   <b>为什么展示这块肌肉？</b>
   {reasons.filter(r=>r.kind!=='牵涉痛').map((r,i)=><p key={i}>
     <span data-kind={r.kind}>{r.kind==='反向'?'牵拉':r.kind}</span>
     {'demo' in r&&<>{r.moves.join('、')}（{demoLabel(r.demo.label,left)}）：</>}{r.text}<Cite source={r.source}/>
   </p>)}
  </div>}
  {reports.length>0&&<div className="r-report">
   <b><Waypoints size={15}/>文献中的扳机点牵涉痛</b>
   {reports.map((r,i)=><p key={i}>{r.text}<Cite source={r.source}/></p>)}
   <p>牵涉范围因人而异，不能根据疼痛位置判断是否有扳机点。<Cite source="consensus"/><Cite source="reliability"/></p>
   <button className="r-refer" aria-pressed={refer} onClick={toggleReferral}><Waypoints size={15}/>{refer?'返回肌肉位置':'查看牵涉痛示意'}</button>
  </div>}
  {step==='选择部位'&&<div className="r-detail-actions">
   <button onClick={()=>go('相关肌肉')}>查看位置</button>
   <button className="r-primary" onClick={()=>go('运动原理')}>查看运动原理 <ArrowRight size={15}/></button>
  </div>}
  <details>
   <summary>起止点与神经支配</summary>
   <dl>{['起点','止点','神经'].map((label,i)=><div key={label}><dt>{label}</dt><dd>{detail[i]}</dd></div>)}</dl>
   {section==='肩部'?<><Cite source="anatomy"/><Cite source="scapula"/><Cite source="movement"/></>:<Cite source={regions[section].source}/>}
  </details>
  {extent&&<p>{extent.label}：{extent.text}</p>}
  <OtherStructures section={section}/>
 </div>;
}

const skinOnly=new Set([skinId]);
const inspectionModels=new Set([skinId,...staticParts.map(p=>p.id)]);
export default function Rehab({atlas}:{atlas:Atlas}){
 const dialog=useRef<HTMLDialogElement>(null),sourcesDialog=useRef<HTMLDialogElement>(null);
 const resultsPanel=useRef<HTMLElement>(null),choicesPanel=useRef<HTMLElement>(null);
 const [requested,setStep]=useState<Step>('选择部位'),[refer,setRefer]=useState(false);
 const [selection,setSelection]=useState(empty),[history,setHistory]=useState<Selection[]>([]);
 const [query,setQuery]=useState(''),[more,setMore]=useState(false),[hint,setHint]=useState('');
 const [picked,setPicked]=useState(''),[demo,setDemo]=useState<Demo>(),[focus,setFocus]=useState(0);
 const {side,areas,moves,section}=selection;
 const [showLeft,setShowLeft]=useState(false);
 const left=side==='左侧'||(side==='双侧'&&showLeft);
 const search=searchAreas(query,section==='全身'?'肩部':section);
 const browsing=section==='全身'&&!query.trim();
 const selectedGroups=[...new Set(areas.map(sectionOf))];
 const activityNames=section==='全身'?[]:[...new Set([section,...selectedGroups].flatMap(sectionMoves))];
 const [wide,setWide]=useState(false);
 const results=useMemo(()=>associations(areas,moves),[areas,moves]);
 const names=useMemo(()=>results.map(r=>r.name),[results]);
 const item=results.find(r=>r.name===picked)??results[0],target=item?.name??'';
 const step=item?requested:'选择部位';
 const overview=areas.includes('整个肩部');
 const layer=step==='选择部位'?'体表':refer?'牵涉痛':'肌肉';
 const locationReason=item?.reasons.filter(r=>'area' in r).find(r=>!refer||r.kind==='牵涉痛');
 const summary=`${side}${areas.length?' · '+areas.join('、'):''}`;
  const current=step==='运动原理'&&item?demo??item.demos[0]:undefined;
 const joint=current?.joint;
 const required=useMemo(()=>joint?new Set(joints[joint].parts.flatMap(p=>p.ids)):
  step==='选择部位'?skinOnly:inspectionModels,[joint,step]);
 const {models,error,progress,retry}=useModels(atlas,required);
 const colorDemo=current??(item?.matchedCount?item.demos[0]:moves.length?activities[moves[0]][0]:undefined);
 // Colour allocation needs only the catalogue bounds, even before meshes arrive.
 const bounds=useMemo(()=>new Map(atlas.parts.filter(p=>rehabModels.has(p.id)).map(({id,bounds:[lo,hi]})=>
  [id,{boundingBox:new Box3(new Vector3().fromArray(lo),new Vector3().fromArray(hi))}])),[atlas]);
 const scheme=useMemo(()=>bodyColors(bounds,colorDemo),[bounds,colorDemo]);
 const limit=5;
 const shown=more?results:results.slice(0,limit);
 if(item&&!shown.includes(item))shown[limit-1]=item;
 useEffect(()=>{
  const el=dialog.current!;
  el.showModal();
  return ()=>el.close();
 },[]);
 useEffect(()=>{
  if(!hint)return;
  const id=setTimeout(()=>setHint(''),3400);
  return ()=>clearTimeout(id);
 },[hint]);
 useEffect(()=>{resultsPanel.current?.scrollTo(0,0);},[step,selection]);
 function go(next:Step){
  setStep(next);setRefer(false);setHint('');setWide(false);
  if(next==='选择部位')choicesPanel.current?.scrollTo(0,0);
 }
 function change(next:Selection,record=true){
  setShowLeft(false);
  if(record)setHistory(h=>[...h.slice(-19),selection]);
  setSelection(next);setHint('');setPicked('');setDemo(undefined);setMore(false);setRefer(false);
  if(!next.areas.length)setStep('选择部位');
 }
 function chooseArea(area:Area,nextSide:Side=side,fromMap=false){
  const group=sectionOf(area);
  const keep=nextSide===side&&selectedGroups.every(s=>s===group||adjacent(s).includes(group));
  const next=toggleArea(keep?areas:[],area);
  const active=next.length&&!next.some(a=>sectionOf(a)===group)?sectionOf(next.at(-1)!):group;
  const available=new Set([active,...next.map(sectionOf)].flatMap(sectionMoves));
  change({section:active,side:nextSide,areas:next,moves:moves.filter(m=>available.has(m))});
  setQuery('');go('选择部位');
  if(!fromMap)setFocus(n=>n+1);
 }
 function navigate(section:Selection['section']){
  change({...empty,section,side});setQuery('');go('选择部位');setFocus(n=>n+1);
 }
 function chooseMuscle(name:string){
  if(current){
   const next=results.find(r=>r.name===name);
   if(next){
    setPicked(name);
    // Compare neighbouring muscles at the same pose, even if the current
    // motion is not one of the new muscle's documented actions.
    const present=joints[current.joint].parts.some(p=>p.name===rigName(name,current.joint));
    setDemo(present?current:undefined);
    return;
   }
  }
  setPicked(name);setDemo(undefined);
  go('相关肌肉');
  if(more)setMore(false);
  if(step==='相关肌肉'&&matchMedia('(max-width:960px),(max-height:540px)').matches){
   requestAnimationFrame(()=>resultsPanel.current?.querySelector('.r-detail')?.scrollIntoView({block:'start'}));
  }
 }
 function pick(p:MapPick){
  if(p.area)chooseArea(p.area,side==='双侧'?side:p.side,true);
  else if(p.name)chooseMuscle(p.name);
  else if(step==='选择部位')setHint('这里暂无细分位置。可以旋转模型或用列表选择附近区域。');
 }
 function reset(){
  change(empty,false);setHistory([]);setQuery('');setFocus(n=>n+1);go('选择部位');
 }
 return <dialog ref={dialog} lang="zh-CN" aria-label="运动康复" className="rehab" data-empty={!item} data-step={step} data-wide={wide}
  onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();if(step!=='选择部位')go(step==='运动原理'?'相关肌肉':'选择部位');else location.hash='atlas';}}>
  <header className="r-header">
   <Modules active="运动康复" motion={'#'+joints[current?.joint??item?.demos[0]?.joint??(section==='全身'||section==='肩部'?'肩关节':regions[section].joints[0])].hash}/>
   <div><span>{section}</span></div>
   <nav>
    <button onClick={()=>sourcesDialog.current?.showModal()} aria-label="资料与依据"><BookOpen size={16}/><span>资料与依据</span></button>
   </nav>
  </header>
  <dialog ref={sourcesDialog} aria-labelledby="r-refs" className="r-sources" onCancel={e=>e.stopPropagation()}>
   <div className="r-heading"><h2 id="r-refs">资料与依据</h2><button aria-label="关闭资料" onClick={()=>sourcesDialog.current?.close()}><X size={19}/></button></div>
   <Bibliography/>
  </dialog>
  <aside className="r-inputs" ref={choicesPanel} aria-label="选择部位和动作">
   <div className="r-heading">
    <h2>哪里不舒服？</h2>
    <div><button aria-label="撤销选择" title="撤销选择" disabled={!history.length} onClick={()=>{
     change(history.at(-1)!,false);setHistory(h=>h.slice(0,-1));setQuery('');setFocus(n=>n+1);
    }}><Undo2 size={16}/></button>
    <button onClick={reset}>重置</button></div>
   </div>
   <div className="r-sides">{sides.map(s=><button key={s} aria-pressed={s===side} onClick={()=>{
    if(side!==s){change({...selection,side:s});setQuery('');}
   }}>{s}</button>)}</div>
   <label className="r-search"><Search size={16}/><input type="search" aria-label="搜索全身位置" value={query} onChange={e=>setQuery(e.target.value)} placeholder="搜位置，如后腰、膝窝、左手腕"/></label>
   <div className="r-subheading">{browsing?'身体区域':query?'搜索结果':section}
    {section!=='全身'?<button className="r-back-body" onClick={()=>navigate('全身')}><ArrowLeft size={13}/>全身</button>:<span>{search.side?`将选择${search.side}`:'选择后放大'}</span>}</div>
   <div className="r-grid">
    {browsing?sections.map(s=><button key={s} onClick={()=>navigate(s)}>{s}<ChevronRight size={13}/></button>):search.items.map(a=><button key={a} aria-pressed={areas.includes(a)&&(!search.side||search.side===side)} onClick={()=>chooseArea(a,search.side)}>
     {a}{a==='整个肩部'&&<CircleHelp size={13}/>}
    </button>)}
   </div>
   {!search.items.length&&<p>没有匹配的位置。<button onClick={()=>setQuery('')}>显示全部</button></p>}
   {section!=='全身'&&areas.length>0&&!overview&&!query&&<details key={section}>
    <summary>加选相邻位置</summary>
    {adjacent(section).filter(s=>selectedGroups.every(g=>g===s||adjacent(g).includes(s))).map(s=><div key={s}>
     <p>{s}</p><div className="r-grid">{sectionAreas(s).filter(a=>a!=='整个肩部').map(a=>
      <button key={a} aria-pressed={areas.includes(a)} onClick={()=>chooseArea(a)}>{a}</button>)}</div>
    </div>)}
   </details>}
   {section!=='全身'&&<section>
    <div className="r-subheading">哪些动作时不适？ <span>选填</span></div>
    <div className="r-grid">
     {activityNames.map(a=><button key={a} aria-pressed={moves.includes(a)} onClick={()=>{
      change({...selection,moves:moves.includes(a)?moves.filter(v=>v!==a):[...moves,a]});
     }}>{a}</button>)}
    </div>
    {moves.length>0&&<div className="r-components">
     {moves.map(m=><p key={m}>{m}：观察{activities[m].map(d=>demoLabel(d.label,left)).join('、')}。</p>)}
     {(moves.includes('手臂向外转')||moves.includes('手臂向内转'))&&<p>这里指上臂转动，屈肘时前臂随之向外或向腹部摆动。单纯翻转掌心是前臂的动作。</p>}
     <button onClick={()=>change({...selection,moves:[]})}>清除动作，只看部位</button>
    </div>}
   </section>}
  </aside>
  <section className="r-stage" aria-label="人体三维学习">
   {current?<div className="r-player-heading">
    <button aria-label="返回相关肌肉" onClick={()=>go('相关肌肉')}><ArrowLeft size={17}/><span>返回</span></button>
     <strong aria-live="polite">{partTitle(target)}</strong>
    <AnimationSelect item={item} demo={current} change={setDemo} left={left}/>
    <button aria-label={wide?'还原窗口':'放大窗口'} title={wide?'还原窗口':'放大窗口'} onClick={()=>setWide(!wide)}>{wide?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button>
   </div>:<>
   <nav className="r-steps" aria-label="学习步骤">
    {steps.map((s,i)=><button key={s} aria-current={s===step?'step':undefined} disabled={i>0&&!item} onClick={()=>go(s)}>
     <i>{i<steps.indexOf(step)?<Check size={13}/>:i+1}</i>{s}
    </button>)}
   </nav>
   <div className="r-stage-title" aria-live="polite">
     {step==='选择部位'?!areas.length?section==='全身'?'点击模型选择部位':`${section} · 点选位置`:summary:refer?`${target} · 牵涉痛示意`:`${side} · ${partTitle(target)}`}
    </div>
   </>}
    {refer&&<div className="r-referral-note">紫色为文献示意。<button onClick={()=>setRefer(false)}>返回位置</button></div>}
   {hint&&<div role="status" className="r-hint">{hint}</div>}
   {models?current?<BodyAnimation {...{models,side,target,left}} switchSide={()=>setShowLeft(v=>!v)} demo={current}
    observe={name=>{if(names.includes(name))chooseMuscle(name);}}/>:
    <BodyMap {...{models,side,names,target,layer,areas,focus,pick,scheme}}
     section={step==='选择部位'?section:sectionOf(locationReason?.area??areas[0])}/>:
    <div role="status" className="r-wait">{error?<>{error}<button onClick={retry}>重新加载</button></>:<>正在装配人体模型 · {progress}%<progress max={100} value={progress}/></>}</div>}
   {!current&&<div className="r-next">
     {step==='选择部位'?<button className="r-primary" disabled={!item} onClick={()=>go('相关肌肉')}>查看相关肌肉 <ArrowRight size={16}/></button>:
     <>
      <button onClick={()=>go('选择部位')}><LocateFixed size={15}/>修改部位</button>
      <button className="r-primary" onClick={()=>go('运动原理')}>查看运动原理 <ArrowRight size={16}/></button>
     </>}
   </div>}
  </section>
  {item&&<aside className="r-results" ref={resultsPanel} aria-label="解剖关联">
    <div className="r-heading"><h2>{overview?'肩部肌肉概览':'相关肌肉'}</h2><span aria-live="polite">{results.length} 条</span></div>
    <p className="r-selection">{summary}{moves.length>0&&` · ${moves.join('、')}`}</p>
    {overview&&<p>{moves.length?'仅列主要动力肌。':'选择具体部位可查扳机点资料。'}</p>}
    <div className="r-list">
     {shown.map(r=><div key={r.name}>
      <button aria-pressed={r.name===target} onClick={()=>chooseMuscle(r.name)}>
      <i style={{background:scheme.palette.get(r.name)}} title={scheme.roles.get(r.name)}/><b>{r.name}</b>
      <span className="r-tags">{[...new Set(r.reasons.map(v=>v.kind))].filter(k=>k!=='部位'||!r.reasons.some(v=>v.kind==='局部痛')).map(kind=>
       <span key={kind} data-kind={kind}>{kind==='反向'?'牵拉':kind==='部位'?'局部':kind}</span>)}</span>
      <ChevronRight size={14}/>
      </button></div>)}
     {results.length>limit&&<button className="r-more" aria-expanded={more} onClick={()=>setMore(!more)}>{more?'收起':`再看 ${results.length-limit} 条`}{more?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</button>}
    </div>
    {current&&!item.demos.some(d=>d.label===current.label)?<p>在当前动作中对照位置。可从上方切换到这块肌肉的功能演示。</p>:
     moves.length>0&&!item.matchedCount&&<p>动画展示这块肌肉的其他功能。</p>}
    <MuscleDetail key={target} {...{item,step,refer,go,left}} toggleReferral={()=>{go('相关肌肉');setRefer(!refer);}}/>
  </aside>}
 </dialog>;
}
