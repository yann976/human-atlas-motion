import assert from 'node:assert/strict';
import {courses,interpolate} from '../app/movement-courses.ts';
import {bodyPose,localPose} from '../app/course-rig.ts';
import {joints,catalogue} from '../app/motion-data.ts';
import {Vector3} from 'three';
import {directory,basicCourse,familyOf,variation} from '../app/course-index.ts';
import {coursePlan} from '../app/course-view.ts';
import {transforms} from '../app/motion-rig.ts';
import {checkCoverage,checkPose,localBones} from './skeleton-audit.mjs';

const ids=new Set(Object.values(joints).flatMap(r=>r.parts.flatMap(p=>p.ids)));
for(const [j,n,still,moving] of [
 ['拇指','指间屈曲','prox','tip'],['拇指','掌指屈曲','mc','prox'],
 ['足趾','拇趾跖趾伸展','d1_0','d0_0'],['足趾','拇趾趾间屈曲','d0_0','d0_1'],
]){
 const i=joints[j].actions.findIndex(a=>a.name===n);
 const pose=transforms(j,i,25);
 assert(pose[still].equals(pose.base)&&!pose[moving].equals(pose.base),n);
}
const shoulder=courses.find(c=>c.name==='肩关节 · 后伸＋内旋');
const start=localPose('肩关节',shoulder.frames[0]),end=localPose('肩关节',shoulder.frames.at(-1));
const elbow=joints.肘关节.pivot,wrist=joints.腕关节.pivot;
assert(elbow.clone().applyMatrix4(end.arm).z<elbow.z-.12,'上臂应有明显后伸');
assert(wrist.clone().applyMatrix4(end.fore).x>wrist.clone().applyMatrix4(start.fore).x+.12,'屈肘位前臂应向内摆');
assert(start.arm.clone().invert().multiply(start.fore).elements.every((v,i)=>
 Math.abs(v-end.arm.clone().invert().multiply(end.fore).elements[i])<1e-6),'屈肘角度应保持不变');
assert.equal(new Set(courses.map(c=>c.name)).size,courses.length);
const indexed=directory.flatMap(f=>f.choices);
assert.equal(indexed.length,courses.length);
assert.equal(new Set(indexed).size,courses.length);
for(const f of directory){
 assert(f.title&&f.choices.every(c=>familyOf(c)===f));
 assert.equal(new Set(f.choices.map(variation)).size,f.choices.length,`${f.title} 选项重名`);
}
const pronation=familyOf(basicCourse('前臂',0));
assert.deepEqual(pronation.choices.map(variation),['伸肘位','屈肘 30°','屈肘 90°','屈肘 120°']);
const elbows=pronation.choices.slice(1).map(c=>{
 const bones=bodyPose(c,.5);
 return joints.腕关节.pivot.clone().applyMatrix4(bones.find(b=>b.id==='FJ3391').matrix);
});
assert(elbows[0].distanceTo(elbows[2])>.2,'体位必须改变实际肘角，不能只变更相机');
assert.equal(courses.filter(c=>!c.frames.length).length,catalogue.flatMap(r=>r.actions).length);
for(const c of courses){
 assert(c.components.length&&c.note,c.name);
 for(const {joint,index,muscles} of c.components){
  const r=joints[joint];
  assert(r.actions[index]&&muscles.every(m=>r.parts.some(p=>p.name===m)),c.name);
 }
 if(!c.frames.length){
  const j=c.components[0].joint;
  checkCoverage(c.name,[j],localBones(joints[j].parts));
  continue;
 }
 const plan=coursePlan(c);
 const rows=plan.local?localBones(plan.parts):plan.boneRows;
 checkCoverage(c.name,c.components.map(v=>v.joint),rows);
 const names=new Set(plan.parts.map(p=>p.name));
 for(const i of plan.segments.keys())assert(plan.parts.some(p=>plan.role(p,i)==='拮抗肌')||plan.antagonistNotes[i],`${c.name} 阶段 ${i} 未解释拮抗作用`);
 for(const v of c.components)for(const n of [...v.muscles,...v.opposed])
  assert(names.has(n)||n.startsWith('右')&&names.has(n.slice(1)),`${c.name} 缺少 ${n}`);
 if(plan.boneRows.length&&names.has('右肋骨')){
  for(const side of ['左','右'])for(const bone of ['肩胛骨','锁骨','肱骨','桡骨','尺骨','腕骨'])
   assert(names.has(side+bone),`${c.name} 缺少 ${side+bone}`);
 }
 for(const [p,twin] of plan.mirrors)for(const i of plan.segments.keys())
  assert.equal(plan.role(twin,i),plan.role(p,i),`${c.name} ${p.name} 双侧角色`);
 if(c.name==='深蹲')assert(names.has('左股直肌')&&names.has('左臀大肌'));
 if(c.name==='伏案低头')for(const side of ['左','右']){
  for(const n of ['头夹肌','颈半棘肌','胸最长肌'])
   assert.equal(plan.role(plan.parts.find(q=>q.name===side+n)),'拮抗肌');
 }
 if(c.name==='站姿提踵')assert([...plan.groups.get('足趾')].some(p=>p.name==='足拇长伸肌'));
 if(c.group==='多关节协同')assert(plan.parts.some(p=>plan.role(p)==='主动肌'),c.name);
 if(c.name==='伸手推门')for(const n of ['肱三头肌外侧头','前锯肌','三角肌前束']){
  assert.equal(plan.role(plan.parts.find(p=>p.name===n)),'主动肌',n);
 }
 let start,moving=false;
 for(const t of [-.001,0,.25,.5,.75,1]){
  const bones=bodyPose(c,t);
  assert.equal(new Set(bones.map(b=>b.id+b.left)).size,bones.length,c.name);
  const right=id=>bones.find(b=>!b.left&&b.id==='FJ'+id).matrix;
  if(c.name==='伏案低头')for(const side of [false,true]){
   const at=(id,p)=>p.clone().applyMatrix4(bones.find(b=>b.left===side&&b.id==='FJ'+id).matrix);
   const hand=at(3361,wrist),arm=at(3368,elbow);
   assert(hand.y>=plan.minY&&hand.y<=plan.maxY,'伏案时双手应纳入取景');
   assert(Math.abs(hand.y-arm.y)<.025&&hand.z-arm.z>.2,'伏案时前臂应近水平向前');
  }
  if(t===1){
   const mark=(id,x,y,z)=>new Vector3(x,y,z).multiplyScalar(.001).applyMatrix4(right(id));
   const thumb=mark(3198,-317,800,71),index=mark(3193,-307,742,85);
   if(c.name==='指尖捏取')assert(thumb.distanceTo(index)<.02,c.name);
   if(c.name==='侧捏钥匙')assert(thumb.distanceTo(mark(3303,-302,759,62))<.02,c.name);
   if(c.name==='三指捏笔')assert(Math.max(thumb.distanceTo(index),thumb.distanceTo(mark(3196,-277,733,93)))<.033,c.name);
   if(c.name==='低处取物')assert(index.y<.5,c.name);
   if(c.name==='系鞋带')assert(index.distanceTo(mark(3351,-118,19,87))<.12,c.name);
  }
  if(c.name==='伸手推门'){
   // Normal of the palm from the capitate and index/little finger bases.
   const axis=new Vector3(-.291,.799,.038).sub(new Vector3(-.256,.872,.019));
   const across=new Vector3(.061,.013,.001);
   const palm=axis.clone().cross(across).transformDirection(right(3361));
   assert(palm.z>.85&&axis.transformDirection(right(3361)).y>.82,`推门掌面或手指方向错误 ${t}`);
  }
  for(const {id,matrix} of bones){
   assert(ids.has(id)&&matrix.elements.every(Number.isFinite),`${c.name} ${id}`);
  }
  checkPose(c.name,bones);
  if(plan.local){
   const pose=localPose(plan.local,interpolate(c.frames,t));
   checkPose(c.name,rows.map(({id,driver})=>({id,matrix:pose[driver]})),plan.local);
  }
  if(c.group==='组合运动'){
   const j=c.components[0].joint,p=localPose(j,interpolate(c.frames,t));
   for(const part of joints[j].parts)if(part.roles[0]==='骨骼')
    assert(part.drivers.every(d=>p[d]?.elements.every(Number.isFinite)),`${c.name} ${part.name}`);
  }
  if(!start)start=bones;
  if(bones.some((b,i)=>!b.matrix.equals(start[i].matrix)))moving=true;
  if(c.name==='深蹲'){
   assert(joints.踝关节.pivot.clone().applyMatrix4(right(3385)).distanceTo(joints.踝关节.pivot)<1e-6);
   if(t===1)assert(new Vector3(0,.888,0).applyMatrix4(right(3152)).y<.7);
  }
  if(c.name.includes('俯卧撑')){
   const wrist=joints.腕关节.pivot.clone().applyMatrix4(right(3361));
   const toe=joints.足趾.pivot.clone().applyMatrix4(right(3351));
   assert(Math.abs(wrist.y-toe.y-.035)<1e-6,`${c.name} 足端悬空`);
  }
 }
 assert.equal(moving,!c.hold,c.name);
}
console.log(`Checked ${courses.length} courses: regional skeletons, components, pose drivers, bilateral contacts, stationary holds and squat anchoring.`);
