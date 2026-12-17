import {lazy,Suspense,useEffect,useState} from 'react';
import type {Atlas} from './anatomy';
import {jointFromHash} from './motion-data';
import {Layers} from './layers';

const Motion=lazy(()=>import('./motion'));
const Rehab=lazy(()=>import('./rehab'));

export default function Home(){
 const [route,setRoute]=useState(location.hash);
 const [atlas,setAtlas]=useState<Atlas>();
 const [error,setError]=useState('');
 const joint=jointFromHash(route);
 useEffect(()=>{
  function sync(){
   if(location.hash==='#layers')history.replaceState(history.state,'','#atlas');
   setRoute(location.hash);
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
  fetch('/models/atlas.json',{signal:request.signal}).then(response=>{
   if(!response.ok)throw new Error(`HTTP ${response.status}`);
   return response.json();
  }).then(setAtlas).catch(e=>setError(request.signal.aborted?'连接超时':e.message)).finally(()=>clearTimeout(timer));
  return ()=>{clearTimeout(timer);request.abort()};
 },[]);
 if(error)return <main className="app-wait" role="alert">模型目录加载失败：{error}<button onClick={()=>location.reload()}>重新加载</button></main>;
 const loading=<main className="app-wait" role="status">正在加载{atlas?'模块':'模型目录'}…</main>;
 if(!atlas)return loading;
 return <Suspense fallback={loading}>{joint?<Motion atlas={atlas} initial={joint}/>:route==='#rehab'?<Rehab atlas={atlas}/>:<Layers atlas={atlas}/>}</Suspense>;
}
