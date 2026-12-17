import {useEffect,useState} from 'react';
import {BufferGeometry,BufferAttribute,Box3,Vector3} from 'three';
import type {Atlas,Part} from './anatomy.ts';
import type {Models} from './motion-view.ts';

// Only immutable binary data survives a module switch. Views own their GPU resources.
const buffers=new Map<string,ArrayBuffer>();
type Chunk=Atlas['chunks'][number];
export async function readChunk(chunk:Chunk,signal:AbortSignal,report=(fraction:number)=>{}){
 signal.throwIfAborted();
 const cached=buffers.get(chunk.url);
 if(cached)return cached;
 const gzip=typeof DecompressionStream!=='undefined'&&chunk.gzip;
 for(let attempt=0;attempt<2;attempt++){
  const url=attempt===0&&gzip?gzip:chunk.url;
  signal.throwIfAborted();
  const controller=new AbortController();
  const abort=()=>controller.abort();
  signal.addEventListener('abort',abort,{once:true});
  let timer=setTimeout(abort,60000);
  try{
   const response=await fetch(url,{signal:controller.signal,cache:attempt?'reload':'default'});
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
   buffers.set(chunk.url,data);return data;
  }catch(error){
   signal.throwIfAborted();
   if(attempt===1)throw controller.signal.aborted?new Error('模型下载超时'):error;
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
 const [models,setModels]=useState<Models|null>(null);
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
   setModels(result);
  }).catch(e=>{if(!signal.aborted){setError(`模型加载失败：${e.message}`);request.abort()}});
  return ()=>{request.abort();result.forEach(g=>g.dispose())};
 },[atlas,required,attempt]);
 return {models,error,progress,retry:()=>setAttempt(n=>n+1)};
}
