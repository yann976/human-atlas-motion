import type {Atlas} from './anatomy';

type Chunk=Atlas['chunks'][number];

// A slow tunnel can take minutes in total. Time out only when data stops.
export async function loadModelChunk(chunk:Chunk,signal:AbortSignal,onProgress:(fraction:number)=>void){
 let compressed=!!chunk.gzip&&typeof DecompressionStream!=='undefined';
 for(let attempt=0;;attempt++){
  const request=new AbortController();
  const cancel=()=>request.abort();
  if(signal.aborted)throw signal.reason;
  signal.addEventListener('abort',cancel,{once:true});
  let timer=setTimeout(cancel,60000);
  try{
   const response=await fetch(compressed?chunk.gzip!:chunk.url,{signal:request.signal});
   if(!response.ok)throw new Error(`HTTP ${response.status}`);
   const total=(compressed?chunk.gzipBytes:chunk.bytes)??chunk.bytes;
   let received=0;
   const result=await decodeModelResponse(response,chunk.bytes,compressed,n=>{
    clearTimeout(timer);timer=setTimeout(cancel,60000);
    received+=n;
    onProgress(Math.min(.98,received/total));
   });
   return result;
  }catch(e){
   if(signal.aborted)throw e;
   if(attempt===1){
    const detail=request.signal.aborted?'连续 60 秒未收到数据':e instanceof Error?e.message:'连接中断';
    throw new Error(`模型分片 ${chunk.url.split('/').pop()} 加载失败：${detail}`);
   }
   // Safari or the forwarding server may not handle a gzip payload correctly.
   compressed=false;
  }finally{
   clearTimeout(timer);
   signal.removeEventListener('abort',cancel);
  }
 }
}

/** Static hosts may serve .gz as a compressed response or as a gzip file.
 * Fetch already decodes Content-Encoding; inspect the payload to avoid decoding twice.
 */
export async function decodeModelResponse(response:Response,expectedBytes:number,compressed:boolean,progress?:(bytes:number)=>void):Promise<ArrayBuffer>{
  if(!response.ok)throw new Error(`HTTP ${response.status}`);
  let payload:ArrayBuffer;
  if(response.body&&progress){
   const reader=response.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];
   while(true){
    const {value,done}=await reader.read();
    if(done)break;
    progress(value.byteLength);parts.push(value);
   }
   payload=await new Blob(parts).arrayBuffer();
  }else payload=await response.arrayBuffer();
  const signature=new Uint8Array(payload,0,Math.min(2,payload.byteLength));
 const gzip=compressed&&signature[0]===0x1f&&signature[1]===0x8b;
  let buffer=payload;
  if(gzip){
   try{buffer=await new Response(new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
   catch{throw new Error('模型解压失败');}
  }
  if(buffer.byteLength!==expectedBytes)throw new Error('模型文件大小不符');
 return buffer;
}
