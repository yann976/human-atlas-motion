import * as T from 'three';
import type {PartSpec} from './motion-data.ts';

// Millimetres in atlas space. Coordinates are search seeds, not measured
// attachment centres. Snap each end to the corresponding side's own mesh.
type Point=[number,number,number];
type Path=[bone:number,anchor:Point,belly:Point,width:number,depth:number,via?:Point];
const paths:Record<string,Path[]>={
 颈半棘肌:[
  [3171,[-25,1337,-84],[-24,1372,-80],2.3,1.1,[-25,1353,-84]],
  [3177,[-5,1517,-58],[-4,1501,-50],1.9,1,[-4,1510,-54]],
 ],
 头最长肌:[
  [3166,[-31,1389,-75],[-31,1421,-64],2,1.2,[-32,1404,-71]],
  [3169,[-33,1359,-83],[-32,1426,-62],1.5,1,[-34,1392,-77]],
 ],
 前斜角肌:[[3161,[-25,1514,-20],[-24,1490,-16],1.9,1.1,[-25,1500,-17]]],
 胸半棘肌:[
  [3170,[-4,1464,-69],[-6,1426,-74],2,1,[-6,1446,-73]],
  [3172,[-4,1447,-76],[-7,1422,-76],1.7,1],
 ],
 胸髂肋肌:[[3172,[-32,1459,-30],[-52,1434,-35],2.6,1.2,[-42,1448,-35]]],
 胸最长肌:[[3152,[-39,986,-94],[-21,970,-81],5,1.3,[-29,979,-90]]],
 腰髂肋肌:[[3332,[-53,1136,-72],[-51,1127,-77],2.6,1]],
 大菱形肌:[[3169,[-2,1322,-100],[-48,1305,-102],7,1.6,[-24,1316,-102]]],
 拇短屈肌浅头:[[3388,[-269,875,34],[-264,872,38],2,1]],
 足拇长伸肌:[[3192,[-111,19,115],[-106,23,106],1.9,.8,[-109,22,112]]],
 足拇短屈肌内侧头:[
  [3364,[-92,36,7],[-71,41,23],1.8,.9,[-83,35,16]],
  [3373,[-94,40,18],[-71,41,23],1.5,.8,[-83,36,19]],
 ],
 足拇短屈肌外侧头:[
  [3364,[-93,37,9],[-85,35,23],1.9,.9,[-89,33,16]],
  [3373,[-94,40,18],[-85,35,23],1.6,.9],
 ],
 足拇收肌斜头:[[3310,[-104,14,87],[-102,14,73],1.5,.8,[-104,12,80]]],
 足拇收肌横头:[[3310,[-105,15,87],[-101,14,78],1.3,.8,[-104,14,81]]],
};
const opposite:Record<number,number>={3152:3288,3332:3227,3331:3226,3334:3228,3336:3229,3338:3230};
type Surface={part:PartSpec;mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>};
type Link={mesh:Surface['mesh'];index:number;rest:T.Vector3};
function snap(mesh:Surface['mesh'],seed:Point,left:boolean):Link{
 const v=mesh.geometry.getAttribute('position'),p=new T.Vector3();
 const target=new T.Vector3(...seed).multiplyScalar(.001);
 if(left)target.x*=-1;
 let index=0,best=Infinity;
 for(let j=0;j<v.count;j++){
  p.fromBufferAttribute(v,j);
  if(p.x*target.x<0)continue;
  const d=p.distanceToSquared(target);
  if(d<best){best=d;index=j;}
 }
 return {mesh,index,rest:p.fromBufferAttribute(v,index)};
}

// Ribs are separate paired structures. Only fill the missing spaces;
// the deepest layer is a shorter lateral strip, not a continuous sheet.
function ribBands(name:string){
 const deep=name==='肋间最内肌',external=name==='肋间外肌';
 const bands:{upper:number;lower:number;edges:[Point,Point][]}[]=[];
 if(!external){
  for(const upper of [3334,3336]){
   const edges:[Point,Point][]=[];
   for(let z=deep?-12:-22;z<=(deep?12:28);z+=4){
    const x=upper===3334?53:80;
    edges.push([[-x, (upper===3334?1406:1386)-z*.68,z],
     [upper===3334?-79:-99,(upper===3334?1402:1374)-z*.62,z-3]]);
   }
   bands.push({upper,lower:upper+2,edges});
  }
 }
 if(external||deep){
  const edges:[Point,Point][]=[];
  for(let x=deep?54:36;x<=(deep?78:84);x+=3){
   const z=-79+Math.max(0,x-59)*.75;
   edges.push([[-x,1210-x,z+(deep?5:0)],[-x,1190-x,z+11+(deep?5:0)]]);
  }
  bands.push({upper:3331,lower:3332,edges});
 }
 return bands;
}

// Use the existing distal tendon when the head carrying it is hidden.
// The extra faces track the donor vertices, even under forearm rotation.
const tendons:Record<string,[string,number]>={
 肱二头肌短头:['肱二头肌长头',1.145],
 尺侧腕屈肌尺骨头:['尺侧腕屈肌肱骨头',.913],
};
export function completeAttachments(parts:Surface[]){
 const bones=new Map<string,Surface['mesh']>();
 const offsets=new Map<PartSpec,number>();
 for(const {mesh,part} of parts){
  if(part.roles[0]!=='骨骼')continue;
  const i=offsets.get(part)??0;
  bones.set(part.ids[i],mesh);offsets.set(part,i+1);
 }
 const updates:(()=>void)[]=[];
 for(const {mesh,part} of parts){
  const name=part.name.replace(/^[左右]/,''),left=part.name.startsWith('左');
  if(!paths[name]&&!tendons[name]&&!name.startsWith('肋间'))continue;
  const bone=(id:number)=>bones.get('FJ'+(left?opposite[id]??id:id))!;
  const native=mesh.geometry,src=native.getAttribute('position');
  const xyz=Array.from(src.array),faces=Array.from(native.index!.array);
  const links:{a:Link;b:Link;weight:number}[]=[];
  function add(v:T.Vector3,a:Link,b:Link,weight:number){
   xyz.push(v.x,v.y,v.z);links.push({a,b,weight});
  }
  for(const [id,anchor,belly,w,d,via] of paths[name]??[]){
   const a=snap(bone(id),anchor,left),b=snap(mesh,belly,left);
   const mid=via?new T.Vector3(...via).multiplyScalar(.001):a.rest.clone().lerp(b.rest,.5);
   if(left&&via)mid.x*=-1;
   const curve=new T.CatmullRomCurve3([a.rest,mid,b.rest]);
   const steps=Math.max(6,Math.ceil(curve.getLength()/.0025)),sides=10;
   const tangent=curve.getTangent(.5);
   const normal=Math.abs(tangent.z)>.65?new T.Vector3(0,1,0):new T.Vector3(0,0,1);
   let prev=xyz.length/3;
   add(a.rest,a,b,0);
   for(let k=1;k<=steps;k++){
    const t=k/steps,centre=curve.getPoint(t),axis=curve.getTangent(t);
    const u=new T.Vector3().crossVectors(normal,axis).normalize();
    const v=new T.Vector3().crossVectors(axis,u);
    const r=Math.pow(Math.sin(Math.PI*t),.45)*.001;
    const start=xyz.length/3;
    if(k===steps)add(b.rest,a,b,1);
    for(let n=0;n<sides;n++){
     const next=(n+1)%sides,angle=2*Math.PI*n/sides;
     if(k<steps)add(centre.clone().addScaledVector(u,w*r*Math.cos(angle)).addScaledVector(v,d*r*Math.sin(angle)),a,b,t);
     if(k===steps)faces.push(prev+n,prev+next,start);
     else if(k===1)faces.push(prev,start+next,start+n);
     else faces.push(prev+n,prev+next,start+n,prev+next,start+next,start+n);
    }
    prev=start;
   }
  }
  if(name.startsWith('肋间')){
   for(const {upper,lower,edges} of ribBands(name)){
    let prev=-1;
    for(const [top,bottom] of edges){
     const a=snap(bone(upper),top,left),b=snap(bone(lower),bottom,left);
     const start=xyz.length/3;
     for(const sign of [-1,1]){
      const offset=new T.Vector3(left?1:-1,0,upper===3331?-1:0).normalize()
       .multiplyScalar(.001*(sign*.55+(name==='肋间最内肌'?-1.6:name==='肋间外肌'?1:0)));
      for(const t of [0,1])add(a.rest.clone().lerp(b.rest,t).add(offset),a,b,t);
     }
     if(prev>=0)for(const [i,j] of [[0,1],[1,3],[3,2],[2,0]]){
      faces.push(prev+i,start+i,prev+j,start+i,start+j,prev+j);
     }
     prev=start;
    }
   }
   mesh.material.side=T.DoubleSide;
  }
  const tendon=tendons[name];
  if(tendon){
   const [owner,cut]=tendon;
   const donor=parts.find(p=>p.part.name===owner)!.mesh;
   const positions=donor.geometry.getAttribute('position'),indices=donor.geometry.index!.array;
   const map=new Map<number,number>();
   for(let i=0;i<indices.length;i+=3){
    const tri=[indices[i],indices[i+1],indices[i+2]];
    if(tri.every(j=>positions.getY(j)>cut))continue;
    for(const index of tri){
     if(!map.has(index)){
      const rest=new T.Vector3().fromBufferAttribute(positions,index);
      const link={mesh:donor,index,rest};
      map.set(index,xyz.length/3);add(rest,link,link,0);
     }
     faces.push(map.get(index)!);
    }
   }
   mesh.userData.shared={owner,original:native.index!.count,sourceIndices:[...map.keys()]};
  }
  const out=new T.BufferGeometry(),positions=new T.Float32BufferAttribute(xyz,3);
  out.setAttribute('position',positions);out.setIndex(faces);out.computeVertexNormals();
  mesh.geometry=out;
  const delta=new T.Vector3(),q=new T.Vector3();
  const displacement=(link:Link,p:T.Vector3)=>{
   const g=link.mesh===mesh?native:link.mesh.geometry;
   return p.fromBufferAttribute(g.getAttribute('position'),link.index).applyMatrix4(link.mesh.matrixWorld).sub(link.rest);
  };
  updates.push(()=>{
   positions.array.set(src.array);
   links.forEach(({a,b,weight},i)=>{
    displacement(a,delta).lerp(displacement(b,q),weight);
    const j=src.count+i;
    positions.setXYZ(j,xyz[j*3]+delta.x,xyz[j*3+1]+delta.y,xyz[j*3+2]+delta.z);
   });
   positions.needsUpdate=true;out.computeVertexNormals();out.computeBoundingSphere();
  });
 }
 return ()=>{
  if(!updates.length)return;
  for(const mesh of bones.values())mesh.updateMatrixWorld(true);
  for(const update of updates)update();
 };
}
