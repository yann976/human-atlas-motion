import {useEffect,useState} from 'react';
import {BufferGeometry,BufferAttribute,Box3,Vector3} from 'three';
import type {Atlas,Part} from './anatomy.ts';
import type {Models} from './motion-view.ts';
import {directory,modelFile,storedModels} from './model-cache.ts';

export async function readAtlas(signal:AbortSignal):Promise<Atlas>{
 if(directory){
  const bytes=await readChunk(directory,signal);
  buffers.delete(directory.url);
  return JSON.parse(new TextDecoder().decode(bytes));
 }
 const file=modelFile('/models/atlas.json');
 let data=await file.cached();
 signal.throwIfAborted();
 if(!data){
  const response=await fetch(file.url(),{signal,cache:'no-cache'});
  if(!response.ok)throw Error(`HTTP ${response.status}`);
  data=await response.arrayBuffer();
  await file.save(data,signal);
 }
 signal.throwIfAborted();
 return JSON.parse(new TextDecoder().decode(data));
}

// Only immutable binary data survives a module switch. Views own their GPU resources.
const buffers=new Map<string,ArrayBuffer>();
type Chunk=Atlas['chunks'][number];
let foreground=0;
let warming:{url:string;promise:Promise<ArrayBuffer>}|undefined;
let started=false;

// A single low-priority transfer at a time. Only foreground requests keep
// decompressed buffers in memory or construct geometry.
export async function warmModels(atlas:Atlas){
 if(started)return;
 started=true;
 const connection=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
 if(connection?.saveData)return;
 const stored=await storedModels().catch(()=>undefined);
 if(!stored)return;
 const queue=atlas.chunks.filter(c=>!stored.has(c.url)&&!buffers.has(c.url));
 // Surface picking and the shared motion rigs are common next steps.
 const priority=(c:Chunk)=>c.url.endsWith('/skin.bin')?0:/\/(bones-|body-[1-5]\.|muscles-)/.test(c.url)?1:2;
 queue.sort((a,b)=>priority(a)-priority(b));
 async function next(){
  if(!queue.length||connection?.saveData)return;
  if(document.hidden){document.addEventListener('visibilitychange',next,{once:true});return}
  if(!navigator.onLine){window.addEventListener('online',next,{once:true});return}
  if(foreground){setTimeout(next,400);return}
  const chunk=queue.shift()!;
  if(!buffers.has(chunk.url)){
   const promise=download(chunk,new AbortController().signal,()=>{},true);
   warming={url:chunk.url,promise};
   try{await promise}catch{/* A foreground request can retry later. */}
   finally{warming=undefined}
  }
  setTimeout(next,100);
 }
 setTimeout(next,600);
}

export async function readChunk(chunk:Chunk,signal:AbortSignal,report=(fraction:number)=>{}){
 signal.throwIfAborted();
 foreground++;
 try{
  let data=buffers.get(chunk.url);
  if(!data&&warming?.url===chunk.url){
   try{data=await warming.promise}catch{signal.throwIfAborted()}
  }
  data??=await modelFile(chunk.url).cached();
  signal.throwIfAborted();
  data??=await download(chunk,signal,report,false);
  signal.throwIfAborted();
  buffers.set(chunk.url,data);
  return data;
 }finally{foreground--}
}

async function download(chunk:Chunk,signal:AbortSignal,report:(fraction:number)=>void,background:boolean){
 const file=modelFile(chunk.url);
 const gzip=typeof DecompressionStream!=='undefined'&&chunk.gzip;
 for(let attempt=0;attempt<2;attempt++){
  const url=attempt===0&&gzip?gzip:chunk.url;
  signal.throwIfAborted();
  const controller=new AbortController();
  const abort=()=>controller.abort();
  signal.addEventListener('abort',abort,{once:true});
  let timer=setTimeout(abort,60000);
  try{
   const response=await fetch(file.url(url),{signal:controller.signal,cache:attempt?'reload':'default',priority:background?'low':'high'});
   if(!response.ok||!response.body)throw new Error(`HTTP ${response.status}`);
   const reader=response.body.getReader(),blocks:BlobPart[]=[];
   let received=0;
   for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    clearTimeout(timer);timer=setTimeout(abort,60000);
    blocks.push(value);received+=value.byteLength;
    report(Math.min(.99,received/(url===gzip?chunk.gzipBytes??chunk.bytes:chunk.bytes)));
   }
   const blob=new Blob(blocks);
   // A proxy or Safari may have already decoded the gzip response.
   const signature=new Uint8Array(await blob.slice(0,2).arrayBuffer());
   const data=url===gzip&&signature[0]===31&&signature[1]===139
    ?await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    :await blob.arrayBuffer();
   signal.throwIfAborted();
   if(data.byteLength!==chunk.bytes)throw new Error('模型数据长度不符');
   await file.save(data,signal);
   signal.throwIfAborted();
   return data;
  }catch(error){
   signal.throwIfAborted();
   if(background||attempt===1)throw controller.signal.aborted?new Error('模型下载超时'):error;
  }finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
 }
 throw new Error(`模型加载失败：${chunk.url}`);
}

export function geometryFor(p:Part,data:ArrayBuffer){
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new BufferAttribute(new Float32Array(data,p.positions,p.vertexCount*3),3));
 geometry.setAttribute('normal',new BufferAttribute(new Int16Array(data,p.normals,p.vertexCount*3),3,true));
 geometry.setIndex(new BufferAttribute(new Uint32Array(data,p.indices,p.indexCount),1));
 geometry.boundingBox=new Box3(new Vector3().fromArray(p.bounds[0]),new Vector3().fromArray(p.bounds[1]));
 return geometry;
}

export function useModels(atlas:Atlas,required:Set<string>){
 const [attempt,setAttempt]=useState(0);
 const [loadedModels,setModels]=useState<{required:Set<string>;models:Models}|null>(null);
 const [error,setError]=useState(''),[progress,setProgress]=useState(0);
 useEffect(()=>{
  setError('');setProgress(0);setModels(null);
  const request=new AbortController(),{signal}=request;
  const parts=new Map<number,Part[]>();
  for(const p of atlas.parts)if(required.has(p.id)){
   if(!parts.has(p.chunk))parts.set(p.chunk,[]);
   parts.get(p.chunk)!.push(p);
  }
  const queue=[...parts.keys()];
  const total=queue.reduce((sum,i)=>sum+atlas.chunks[i].bytes,0);
  const loaded=atlas.chunks.map(()=>0),result:Models=new Map();
  async function worker(){
   while(queue.length){
    const i=queue.shift()!,chunk=atlas.chunks[i];
    function report(fraction:number){
     loaded[i]=Math.max(loaded[i],chunk.bytes*fraction);
     if(!signal.aborted)setProgress(Math.floor(loaded.reduce((sum,n)=>sum+n,0)*100/total));
    }
    const buffer=await readChunk(chunk,signal,report);
    if(signal.aborted)return;
    for(const part of parts.get(i)!)result.set(part.id,geometryFor(part,buffer));
    report(1);
   }
  }
  Promise.all([worker(),worker()]).then(()=>{
   if(signal.aborted)return;
   if(result.size!==required.size)throw new Error('模型目录缺少所需结构');
    setModels({required,models:result});
    void warmModels(atlas);
  }).catch(e=>{if(!signal.aborted){setError(`模型加载失败：${e.message}`);request.abort()}});
  return ()=>{request.abort();result.forEach(g=>g.dispose())};
 },[atlas,required,attempt]);
 return {models:loadedModels?.required===required?loadedModels.models:null,error,progress,retry:()=>setAttempt(n=>n+1)};
}
