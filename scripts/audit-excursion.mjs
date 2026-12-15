// Project sampled atlas bone vertices through the default orthographic view.
// Measure maximum travel from the start, including intermediate frames of loops.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {Vector3,Box3} from 'three';
import {courses,interpolate} from '../app/movement-courses.ts';
import {courseDirection,coursePlan} from '../app/course-view.ts';
import {localPose,bodyPose} from '../app/course-rig.ts';
import {joints} from '../app/motion-data.ts';

const root=new URL('../public/',import.meta.url);
const atlas=JSON.parse(await readFile(new URL('models/atlas.json',root)));
const skull=new Set(atlas.concepts.find(c=>c.name==='skull').elements);
const boneIds=new Set(Object.values(joints).flatMap(r=>r.parts.filter(p=>p.roles[0]==='骨骼').flatMap(p=>p.ids)));
const points=new Map();
for(const [chunk,c] of atlas.chunks.entries()){
 const bones=atlas.parts.filter(p=>p.chunk===chunk&&boneIds.has(p.id));
 if(!bones.length)continue;
 const data=await readFile(new URL(c.url.slice(1),root));
 for(const p of bones){
  const v=new Float32Array(data.buffer,data.byteOffset+p.positions,p.vertexCount*3);
  const samples=[];
  for(let i=0;i<p.vertexCount;i+=Math.ceil(p.vertexCount/100))samples.push(new Vector3().fromArray(v,i*3));
  points.set(p.id,samples);
 }
}
function measure(c){
 const plan=coursePlan(c),dir=courseDirection(plan);
 const right=new Vector3().crossVectors(new Vector3(0,1,0),dir).normalize();
 const up=new Vector3().crossVectors(dir,right);
 const box=new Box3(),p=new Vector3(),delta=new Vector3();
 let travel=0;
 const frames=Array.from({length:9},(_,k)=>{
  if(plan.local){
   const pose=localPose(plan.local,interpolate(c.frames,k/8));
   return joints[plan.local].parts.filter(p=>p.roles[0]==='骨骼').flatMap(p=>
    p.ids.map((id,i)=>({id,matrix:pose[p.drivers[i]??p.drivers[0]]})));
  }
  const body=bodyPose(c,k/8);
  return plan.boneRows.filter(r=>r.frame).map(r=>body[r.i]);
 });
 for(const frame of frames)for(const [i,{id,matrix}] of frame.entries()){
  for(const v of points.get(id)){
   p.copy(v).applyMatrix4(matrix);
   if(p.y<plan.minY||p.y>plan.maxY){
    assert(!skull.has(id),`${c.name} 取景截去颅骨或下颌骨 ${id}`);
    continue;
   }
   delta.copy(v).applyMatrix4(frames[0][i].matrix).sub(p).projectOnPlane(dir);
   travel=Math.max(travel,delta.length());
   box.expandByPoint(p.set(p.dot(right),p.dot(up),p.dot(dir)));
  }
 }
 const s=box.getSize(p);
 const px=(w,h)=>Math.round(travel/Math.max(.05/h,1.12*s.y/h,.72*s.z/h,1.12*s.x/w));
 assert(!box.isEmpty()&&Number.isFinite(travel)&&travel>.001,`${c.name} 未找到可见运动`);
 if(c.name.startsWith('颈部 · '))assert(px(600,400)>75&&px(350,465)>75,`${c.name} 投影行程过小`);
 return {name:c.name,desktop:px(600,400),mobile:px(350,465)};
}
const rows=courses.filter(c=>c.frames.length&&!c.hold).map(measure).sort((a,b)=>a.desktop-b.desktop);
for(const r of rows)if(r.desktop<55||r.mobile<45||r.name.includes('颈部 · 前屈')||process.env.ALL)console.log(r.desktop,r.mobile,r.name);
console.log(`动态演示 ${rows.length}，桌面位移不足 55 像素 ${rows.filter(r=>r.desktop<55).length}，手机不足 45 像素 ${rows.filter(r=>r.mobile<45).length}`);
