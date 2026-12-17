import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {MeshoptSimplifier as optimizer} from 'meshoptimizer';
import {catalog,systemFor} from './catalog.mjs';
import supplements from './supplements.json' with {type:'json'};

const [, ,source,out]=process.argv;
const concepts=catalog(source);
const parts=[],chunks=[];
let triangles=0,sourceTriangles=0;
await optimizer.ready;

// Coordinates in metres, Y up. Keep full precision until packing. The 3.0
// jaw and torso require different registration against the 4.0 skeleton.
function point(version,n,x,y,z){
 if(version==='4.0')return [x*.001,z*.001+.0781112,-y*.001-.1];
 if(version==='4.3')return [x/1000,z/1000+.0781112,-y/1000-.1];
 if(n>=49000)return [x*1.06,z*1.0584-19.76,-y*1.059-115.64].map(v=>v*.001);
 const adjustment=n===13377||n===13378?7*Math.min(1,Math.max(0,(865-z)/48)):0;
 return [x,z+67,-y-100-adjustment].map(v=>v*.001);
}

function bounds(vertices){
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
 for(let i=0;i<vertices.length;i++){
  const axis=i%3;
  lo[axis]=Math.min(lo[axis],vertices[i]);
  hi[axis]=Math.max(hi[axis],vertices[i]);
 }
 return [lo,hi];
}

function parse(path,version,id){
 const text=readFileSync(join(source,path),'utf8');
 const xyz=[],normals=[],faces=[],n=Number(id.match(/\d+/)[0]);
 for(const line of text.split('\n')){
  if(line.startsWith('v ')){
   xyz.push(...point(version,n,...line.trim().split(/\s+/).slice(1).map(Number)));
  }else if(line.startsWith('vn ')){
   const [,x,y,z]=line.trim().split(/\s+/).map(Number);
   for(const c of [x,z,-y]){
    const v=c*32767;
    // Nearest even for 4.x, round ties toward +Infinity for 3.0.
    normals.push(version!=='3.0'&&v-Math.floor(v)===.5&&Math.floor(v)%2===0?Math.floor(v):Math.round(v));
   }
  }else if(line.startsWith('f ')){
   const corners=line.trim().split(/\s+/).slice(1).map(t=>parseInt(t,10)-1);
   if(corners.some(i=>!Number.isInteger(i)||i<0||3*i>=xyz.length))throw Error(`Bad face: ${id}`);
   // Ignore detached fragments on the opposite side of these two 3.0 meshes.
   if((n===49012||n===22349)&&corners.some(i=>xyz[3*i]*(n===49012?-1:1)<0))continue;
   for(let i=2;i<corners.length;i++)faces.push(corners[0],corners[i-1],corners[i]);
  }
 }
 if(!xyz.length||xyz.length!==normals.length||!faces.length)throw Error(`Incomplete OBJ: ${id}`);
 const header=field=>text.match(new RegExp(`^# ${field} : (.+)$`,'m'))?.[1].trim();
 const fallback=version==='4.0'&&!header('Concept ID')?concepts.lookup(id):undefined;
 const name=version==='3.0'?muscleNames.get(id):header('English name')||fallback?.name;
 const conceptId=version==='3.0'?id:header('Concept ID')||fallback?.id;
 if(!name||!conceptId||version!=='3.0'&&id!==header('File ID'))throw Error(`Bad metadata: ${path}`);
 return {xyz,normals,faces,name,conceptId};
}

function simplify(version,xyz,normals,faces){
 const vertices=Float32Array.from(xyz),indices=Uint32Array.from(faces);
 if(version==='4.3')return [vertices,Int16Array.from(normals),indices];
 const target=version==='3.0'?Math.max(1800,3*Math.floor(faces.length/24)):Math.max(96,3*Math.floor(faces.length*.22/3));
 const [lod]=optimizer.simplify(indices,vertices,3,Math.min(target,faces.length),.002);
 // Number vertices in first-use order, including topology seams.
 const ids=new Map(),position=[],normal=[];
 for(let i=0;i<lod.length;i++){
  const original=lod[i];
  if(!ids.has(original)){
   ids.set(original,ids.size);
   const offset=original*3;
   for(let k=offset;k<offset+3;k++){position.push(vertices[k]);normal.push(normals[k])}
  }
  lod[i]=ids.get(original);
 }
 return [Float32Array.from(position),Int16Array.from(normal),lod];
}

let block=Buffer.alloc(0);
function pack(version,paths,label){
 let used=0;
 function save(){
  const url=`/models/${label??'body-'+chunks.length}.bin`;
  const file=join(out,url.slice(8)),data=block.subarray(0,used);
  writeFileSync(file,data);
  if(version==='3.0')writeFileSync(file+'.gz',gzipSync(data,{level:9}));
  chunks.push({url,bytes:used,gzip:url+'.gz'});
  used=0;
 }
 function store(array){
  const start=used;
  used+=array.byteLength;
  if(used>block.length){
   const larger=Buffer.alloc(Math.max(used,block.length*2,4096));
   block.copy(larger);block=larger;
  }
  block.set(new Uint8Array(array.buffer,array.byteOffset,array.byteLength),start);
  return start;
 }
 for(const path of paths){
  const id=path.split('/').at(-1).split(/[_.]/)[0];
  const {name,conceptId,xyz,normals,faces}=parse(path,version,id);
  const [vertices,directions,index]=simplify(version,xyz,normals,faces);
  if(version!=='4.0')concepts.register(conceptId,name,id);
  const system=version==='4.0'?systemFor(id,name):version==='3.0'?'muscular':name.includes('thyroid')?'endocrine':'nervous';
  if(version==='4.0'&&used>4_000_000)save();
  const positions=store(vertices),normalOffset=store(directions);
  if(used%4)store(new Uint8Array(4-used%4));
  parts.push({id,name,conceptId,system,chunk:chunks.length,positions,normals:normalOffset,
   indices:store(index),vertexCount:vertices.length/3,indexCount:index.length,
   bounds:bounds(version==='3.0'?vertices:xyz)});
  triangles+=index.length/3;
  sourceTriangles+=faces.length/3;
 }
 save();
}

const muscleNames=new Map(readFileSync(join(source,'parts_list_e.txt'),'utf8').trim().split(/\r?\n/).map(r=>r.split('\t')));
const pairs=[49001,49004,49007,49012,49022,49024,13358,13377,13892,22344,22348,22878];
pack('4.0',concepts.base.map(id=>`4.0/${id}.obj`));
pack('3.0',pairs.flatMap(id=>[id,id+1].map(n=>`3.0/FMA${n}.obj`)),'muscles-3');
pack('4.3',Object.keys(supplements).filter(path=>path.startsWith('4.3/')).sort(),'neuro-43');
const atlas={version:'BodyParts3D 4.0 + 3.0 + 4.3',parts,chunks,triangles,concepts:concepts.export(),
 sourceTriangles,optimized:{method:'meshoptimizer quadric simplification',maximumRelativeError:.002,preservedMeshes:parts.length},
 sex:'male',source:'BodyParts3D',
 scope:'Adult male reference anatomy · 2,234 original meshes + 24 registered muscle meshes + selected neural and endocrine structures'};
writeFileSync(join(out,'atlas.json'),JSON.stringify(atlas));
