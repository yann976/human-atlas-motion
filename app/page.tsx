import {lazy,Suspense,useEffect,useState} from 'react';
import type {Atlas} from './anatomy';
import {jointFromHash,regions} from './motion-data';
import {Layers} from './layers';
import {readAtlas} from './model-store';

const Motion=lazy(()=>import('./motion'));
const Rehab=lazy(()=>import('./rehab'));

function currentRoute(){
 const hash=location.hash;
 const linked=jointFromHash(hash);
 if(hash==='#motion'||linked){
  const joint=linked??jointFromHash(history.state?.motionJoint??'')??regions[0].items[0][0];
  return {hash:'#motion',joint};
 }
 return {hash:hash==='#layers'?'#atlas':hash,joint:undefined};
}

export default function Home(){
 const [{hash:route,joint},setRoute]=useState(currentRoute);
 const [atlas,setAtlas]=useState<Atlas>();
 const [error,setError]=useState('');
 useEffect(()=>{
  function sync(){
   const next=currentRoute();
   if(next.hash!==location.hash){
    history.replaceState({...history.state,motionJoint:next.joint?location.hash:undefined},'',next.hash);
   }
   setRoute(next);
  }
  sync();window.addEventListener('hashchange',sync);
  return ()=>window.removeEventListener('hashchange',sync);
 },[]);
 useEffect(()=>{
  document.title=`${joint?'运动解剖':route==='#rehab'?'运动康复':'全身图谱'} · Human Atlas Motion`;
 },[route,joint]);
 useEffect(()=>{
  const request=new AbortController();
  const timer=setTimeout(()=>request.abort(),90000);
  readAtlas(request.signal).then(setAtlas).catch(e=>setError(request.signal.aborted?'连接超时':e.message)).finally(()=>clearTimeout(timer));
  return ()=>{clearTimeout(timer);request.abort()};
 },[]);
 if(error)return <main className="app-wait" role="alert">模型目录加载失败：{error}<button onClick={()=>location.reload()}>重新加载</button></main>;
 const loading=<main className="app-wait" role="status">正在加载{atlas?'模块':'模型目录'}…</main>;
 if(!atlas)return loading;
 return <Suspense fallback={loading}>{joint?<Motion atlas={atlas} initial={joint}/>:route==='#rehab'?<Rehab atlas={atlas}/>:<Layers atlas={atlas}/>}</Suspense>;
}
