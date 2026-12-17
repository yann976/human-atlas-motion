import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import type {Plugin} from 'vite';
import type {Atlas,Part} from '../../app/anatomy.ts';
import {initialStack,layerParts,visibleStack} from '../../app/layer-data.ts';
import {skinId} from '../../app/rehab-data.ts';

// Repack only mixed chunks. Each mesh still occurs exactly once in the
// delivery catalogue, so opening another layer never downloads it again.
export function delivery():Plugin{
 const read=(url:string)=>readFileSync(new URL('../../public'+url,import.meta.url));
 const atlas:Atlas=JSON.parse(read('/models/atlas.json').toString());
 const initial=visibleStack(layerParts(atlas),initialStack());
 const files=new Map<string,Buffer>(),hashes:Record<string,string>={};
 function asset(name:string,data:Buffer){
  const url='/models/'+name,gzip=url+'.gz',packed=gzipSync(data,{level:6});
  files.set(url,data);files.set(gzip,packed);
  hashes[name]=createHash('sha256').update(data).digest('hex');
  return {url,gzip,bytes:data.length,gzipBytes:packed.length};
 }
 const source=new Map<number,Buffer>();
 function repack(index:number,name:string,parts:Part[]){
  let size=0;
  const segments=parts.map(p=>{
   const bytes=source.get(p.chunk)!.subarray(p.positions,p.indices+p.indexCount*4);
   const delta=size-p.positions;
   p.chunk=index;p.positions=size;p.normals+=delta;p.indices+=delta;
   size+=bytes.length;
   return bytes;
  });
  atlas.chunks[index]=asset(name,Buffer.concat(segments));
 }
 const bones=atlas.parts.filter(p=>initial.has(p.id));
 const skin=atlas.parts.find(p=>p.id===skinId)!;
 for(const index of new Set([...bones,skin].map(p=>p.chunk))){
  source.set(index,read(atlas.chunks[index].url));
  const rest=atlas.parts.filter(p=>p.chunk===index&&!initial.has(p.id)&&p!==skin);
  repack(index,`detail-${index}.bin`,rest);
 }
 // Two independent downloads allow partial rendering on slower connections.
 const middle=Math.ceil(bones.length/2);
 repack(atlas.chunks.length,'bones-0.bin',bones.slice(0,middle));
 repack(atlas.chunks.length,'bones-1.bin',bones.slice(middle));
 repack(atlas.chunks.length,'skin.bin',[skin]);
 const directory=asset('view.json',Buffer.from(JSON.stringify(atlas)));
 return {
  name:'model-delivery',
  config:()=>({define:{__DELIVERY__:JSON.stringify({hashes,directory})}}),
  configureServer(server){
   server.middlewares.use((req,res,next)=>{
    const data=files.get(req.url?.split('?')[0]??'');
    if(!data)return next();
    res.setHeader('Content-Type','application/octet-stream');
    res.setHeader('Content-Length',data.length);
    res.end(data);
   });
  },
  generateBundle(){
   for(const [url,data] of files)this.emitFile({type:'asset',fileName:url.slice(1),source:data});
  },
 };
}
