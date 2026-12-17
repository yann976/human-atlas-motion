import {useRef} from 'react';
import {Info,X} from 'lucide-react';
import {Credits} from './credits';

export function Modules({active,motion='#elbow'}:{active:'全身图谱'|'运动解剖'|'运动康复';motion?:string}){
 return <nav className="modules" aria-label="模块切换">
  {Object.entries({'全身图谱':'#atlas','运动解剖':motion,'运动康复':'#rehab'}).map(([name,url])=>
   name===active?<strong key={name} aria-current="page">{name}</strong>:<a key={name} href={url}>{name}</a>)}
 </nav>;
}
export function About(){
 const ref=useRef<HTMLDialogElement>(null);
 return <>
  <button className="app-about" aria-label="关于与致谢" onClick={()=>ref.current?.showModal()}><Info size={18}/><span>关于</span></button>
  <dialog className="app-credits" ref={ref} aria-labelledby="credits-title" onCancel={e=>e.stopPropagation()}>
   <div><h2 id="credits-title">关于与致谢</h2><button aria-label="关闭关于与致谢" onClick={()=>ref.current?.close()}><X size={18}/></button></div>
   <Credits/>
  </dialog>
 </>;
}
