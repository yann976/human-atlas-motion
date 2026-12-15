import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,Triangle,Vector3} from 'three';
import {joints,jointFor} from '../app/motion-data.ts';
import {costalMargins} from '../app/motion-thorax.ts';

// Derive the expected units from the atlas, independently of the rig lists.
const atlas=JSON.parse(readFileSync(new URL('../public/models/atlas.json',import.meta.url)));
const byId=new Map(atlas.parts.map(p=>[p.id,p.name.toLowerCase()]));
const concept=name=>atlas.concepts.find(c=>c.name===name).elements;
const select=pattern=>[...byId].filter(([,name])=>pattern.test(name)).map(([id])=>id);
const skull=concept('skull').filter(id=>Number(id.slice(2))>=3152);
const teeth=select(/ tooth$/),cage=concept('rib cage'),pelvis=concept('bony pelvis');
const column=concept('vertebral column');
const region=re=>column.filter(id=>re.test(byId.get(id)));
const neck=region(/cervical|atlas|axis/),thoracic=region(/thoracic|^intervertebral disk$/),lumbar=region(/lumbar/);
const arms=select(/ (clavicle|scapula|humerus|radius|ulna|capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid|triquetral|metacarpal bone)$|phalanx of .*(finger|thumb)$/);
const legs=[...concept('right foot'),...concept('left foot'),...select(/ (femur|patella|tibia|fibula)$|^sesamoid bone of .* foot$/)];
const right=ids=>ids.filter(id=>byId.get(id).includes('right'));
assert.deepEqual([skull,teeth,neck,thoracic,lumbar,cage,pelvis,arms,legs].map(s=>s.length),[23,28,13,24,10,41,3,64,64]);
const head=[...skull,...teeth,...neck],upper=[...head,...thoracic,...cage,...arms];
const trunk=[...upper,...lumbar,...pelvis],lower=[...legs,...pelvis];
const expected={
 上颈椎:head,颞下颌关节:head,颈部:upper,肩关节:upper,肩胛带:upper,
 腰椎:trunk,胸椎:trunk,胸廓:trunk,躯干:trunk,
 骨盆:[...lower,...lumbar,'FJ3156','FJ3211'],髋关节:[...lower,...lumbar,'FJ3156','FJ3211'],膝关节:lower,
 肘关节:right(arms),前臂:right(arms),腕关节:right(arms),手指:right(arms),拇指:right(arms),
 踝关节:right(legs),足部:right(legs),足趾:right(legs),
};
const mirrored=new Map();
for(const id of right([...arms,...legs])){
 const name=byId.get(id).replace('right','left');
 // Each foot contains two different sesamoids with the same name.
 const twin=[...arms,...legs].find(k=>byId.get(k)===name&&![...mirrored.values()].includes(k));
 assert(twin,name);
 mirrored.set(id,twin);
}
const physical=({id,left})=>left?mirrored.get(id):id;
const reflect=new Matrix4().makeScale(-1,1,1);
const discs=column.filter(id=>byId.get(id).startsWith('intervertebral disk')).map(id=>{
 const level=byId.get(id).split(' of ')[1]??'twelfth thoracic vertebra';
 return [id,column.find(k=>byId.get(k)===level)];
});
export function localBones(parts){
 return parts.filter(p=>p.roles[0]==='骨骼').flatMap(p=>p.ids.map((id,i)=>({id,driver:p.drivers?.[i]??p.drivers?.[0]})));
}
export function checkCoverage(name,regions,rows){
 const actual=new Set(rows.map(physical));
 assert.equal(actual.size,rows.length,`${name} 重复骨骼`);
 const needed=new Set(regions.flatMap(j=>expected[j]));
 if(cage.some(id=>actual.has(id)))for(const id of upper)needed.add(id);
 if(rows.some(r=>r.frame&&cage.includes(r.id)))
  assert(rows.every(r=>!head.includes(r.id)||r.frame),`${name} 胸廓取景未包含完整头颈`);
 for(const id of needed)assert(actual.has(id),`${name} 缺少 ${id} ${byId.get(id)}`);
 for(const id of actual){
  const joint=jointFor(id);
  assert(joint&&joints[joint].parts.some(p=>p.ids.includes(id)),`${name} ${id} 图谱跳转错误`);
 }
}

// Probe the source meshes independently of the animation's pivot table. Use
// the centre of each patch of near-contact vertices, excluding rib tubercles.
export function thoraxChecks(models){
 const vertices=id=>{
  const v=models.get(id).attributes.position;
  return Array.from({length:v.count},(_,i)=>new Vector3().fromBufferAttribute(v,i));
 };
 const contacts=[];
 function probe(a,b,medial=false){
  const from=vertices(a).filter(p=>!medial||Math.abs(p.x)<.024),to=vertices(b);
  const distances=from.map(p=>Math.sqrt(to.reduce((d,q)=>Math.min(d,p.distanceToSquared(q)),Infinity)));
  const min=Math.min(...distances);
  assert(min<.003,`图谱接触点异常：${a} ${b}`);
  const patch=from.filter((_,i)=>distances[i]<min+.0015);
  const centre=patch.reduce((sum,p)=>sum.add(p),new Vector3()).divideScalar(patch.length);
  contacts.push({a,b,centre});
 }
 const named=name=>[...byId].find(([,n])=>n===name)[0];
 for(const id of cage){
  const match=/^(left|right) (\w+) rib$/.exec(byId.get(id));
  if(!match)continue;
  const [,side,n]=match;
  probe(id,named(n+' thoracic vertebra'),true);
  const cartilage=cage.find(k=>byId.get(k)===`${side} ${n} costal cartilage`);
  if(cartilage){
   probe(cartilage,id);
   probe(cartilage,n==='first'?'FJ3290':n==='seventh'?'FJ3153':'FJ3178');
  }
 }
 assert.equal(contacts.length,24+28);
 const p=new Vector3(),q=new Vector3();
 return (parts,name)=>{
  const margins=costalMargins(parts);
  const meshes=new Map(parts.map(r=>[r.id,r.mesh]));
  if(!meshes.has('FJ3290')){
   assert.equal(margins.length,0,name);
   return;
  }
  assert.equal(margins.length,6,name);
  const ends=[];
  for(const [i,{mesh,part}] of margins.entries()){
   assert.equal(part.name,'肋软骨');
   const rib=meshes.get('FJ'+[3347,3348,3330,3235,3236,3225][i]);
   const parent=i%3?margins[i-1].mesh:meshes.get(i<3?'FJ3345':'FJ3255');
   ends.push(ringContact(mesh,rib,true),ringContact(mesh,parent,false));
  }
  return ()=>{
   for(const {a,b,centre} of contacts){
    const gap=p.copy(centre).applyMatrix4(meshes.get(a).matrix).distanceTo(q.copy(centre).applyMatrix4(meshes.get(b).matrix));
    assert(gap<.002,`${name} ${a} 与 ${b} 接触区偏移 ${gap*1000} 毫米`);
   }
   for(const {mesh,update} of margins){
    update();
    const det=mesh.matrix.determinant();
    assert(det>.5&&det<1.5,`${name} 肋弓形变异常`);
   }
   for(const gap of ends)assert(gap()<.0025,`${name} 补建肋软骨端点分离 ${gap()*1000} 毫米`);
  };
 };
}

// Match each reconstructed end ring to the nearest point on the adjoining
// surface at rest, then track that pair through the full pose sequence.
function ringContact(mesh,other,distal){
 const v=mesh.geometry.attributes.position,w=other.geometry.attributes.position;
 const index=other.geometry.index.array,ring=mesh.geometry.parameters.radialSegments+1;
 const tri=new Triangle(),p=new Vector3(),q=new Vector3(),a=new Vector3(),b=new Vector3();
 let min=Infinity;
 for(let i=0;i<ring;i++){
  p.fromBufferAttribute(v,distal?v.count-ring+i:i);
  for(let k=0;k<index.length;k+=3){
   tri.setFromAttributeAndIndices(w,index[k],index[k+1],index[k+2]);
   const d=tri.closestPointToPoint(p,q).distanceToSquared(p);
   if(d<min){min=d;a.copy(p);b.copy(q);}
  }
 }
 return ()=>p.copy(a).applyMatrix4(mesh.matrix).distanceTo(q.copy(b).applyMatrix4(other.matrix));
}
export function checkPose(name,rows,local){
 const pose=new Map();
 for(const row of rows){
  const id=physical(row),m=row.left?row.matrix.clone().multiply(reflect):row.matrix;
  const det=m.determinant();
  assert(byId.get(id).includes('costal cartilage')?det>.5&&det<1.5:Math.abs(det-1)<1e-6,`${name} ${id} 变形异常`);
  pose.set(id,m);
 }
 const same=(id,other)=>{
  if(pose.has(id))assert(pose.get(id).equals(pose.get(other)),`${name} ${id} 未随 ${other} 移动`);
 };
 for(const id of skull)if(!['FJ3289','FJ3201'].includes(id))same(id,'FJ3309');
 for(const id of teeth)same(id,byId.get(id).includes('upper')?'FJ3309':'FJ3289');
 for(const [id,level] of discs)same(id,level);
 if(['肩关节','肩胛带','肘关节','前臂'].includes(local)){
  for(const id of right(arms))if(!/ (clavicle|scapula|humerus|ulna)$/.test(byId.get(id)))same(id,'FJ3349');
  for(const id of arms)if(byId.get(id).includes('left'))same(id,'FJ3290');
 }
 if(['髋关节','膝关节','骨盆'].includes(local)){
  for(const id of right(legs))if(!/ (patella|femur)$/.test(byId.get(id)))same(id,'FJ3387');
  for(const id of legs)if(byId.get(id).includes('left'))same(id,'FJ3259');
 }
 function contact(a,b,point,tolerance=1e-6){
  const p=pose.get('FJ'+a),q=pose.get('FJ'+b);
  if(!p||!q)return;
  const gap=point.clone().applyMatrix4(p).distanceTo(point.applyMatrix4(q));
  assert(gap<tolerance,`${name} ${a} 与 ${b} 连接偏移 ${gap*1000} 毫米`);
 }
 for(const [sign,clavicle,scapula,arm,ulna,radius,hand,hip,thigh,shin,ankle] of [
  [-1,3362,3384,3368,3391,3349,3361,3152,3365,3387,3385],
  [1,3237,3279,3262,3286,3277,3257,3288,3259,3282,3280],
 ]){
  const pivot=j=>joints[j].pivot.clone().multiply(new Vector3(-sign,1,1));
  contact(3290,clavicle,new Vector3(sign*.016,1.395,.037));
  contact(clavicle,scapula,new Vector3(sign*.138,1.420,-.036));
  contact(scapula,arm,pivot('肩关节'));
  contact(arm,ulna,pivot('肘关节'));
  contact(radius,hand,pivot('腕关节'));
  contact(hip,thigh,pivot('髋关节'));
  contact(thigh,shin,pivot('膝关节'));
  contact(shin,ankle,pivot('踝关节'));
  // Independent points near both ends of the longest costal cartilage.
  const seventh=sign<0?3345:3255;
  contact(seventh,sign<0?3346:3234,new Vector3(sign*.103,1.193,.076),.002);
  contact(seventh,3153,new Vector3(sign*.009,1.262,.108),.002);
  contact(sign<0?3332:3227,3156,new Vector3(sign*.02,1.163,-.04),.001);
 }
}
