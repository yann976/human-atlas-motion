import * as T from 'three';
import {bodyPose,localPose} from './course-rig.ts';
import {interpolate,segmentComponents,type Course} from './movement-courses.ts';
import {joints,roleFor,type Joint,type PartSpec,type Role} from './motion-data.ts';
import {transforms,viewingDirection,type Pose} from './motion-rig.ts';
import {spineLevels} from './motion-library.ts';
import type {createRig,Models} from './motion-view.ts';

const parentId:Record<Joint,number>={
 肩胛带:3158,肩关节:3158,肘关节:3368,前臂:3391,腕关节:3349,手指:3361,拇指:3361,
 髋关节:3152,膝关节:3365,踝关节:3387,足部:3387,足趾:3364,
 骨盆:3393,颈部:3158,上颈椎:3177,颞下颌关节:3309,胸廓:3156,躯干:3393,腰椎:3393,胸椎:3157,
};
const boneLabels=new Map<string,string>();
const column=[...spineLevels.躯干,...spineLevels.颈部];
for(const j of ['肩关节','颈部','颞下颌关节','腰椎','胸椎','胸廓','手指','拇指','髋关节','足趾','踝关节','骨盆'] as Joint[]){
 for(const p of joints[j].parts)if(p.roles[0]==='骨骼')for(const id of p.ids){
  const label=boneLabels.get(id);
  if(!label||p.name.length<label.length)boneLabels.set(id,p.name);
 }
}
// Build the structure list once, shared by the player, colour allocator and rig.
export function coursePlan(c:Course){
 const focus=new Set(c.components.map(v=>v.joint));
 const descending=/^(深蹲|前蹲|半蹲|宽距深蹲|过顶深蹲|坐下|低处取物|弯腰拾物|罗马尼亚硬拉|单腿硬拉|早安式体前屈|弓步蹲|侧弓步)$/.test(c.name);
 const combined=c.group==='组合运动'&&focus.size===1?c.components[0].joint:undefined;
 // Girdle, shoulder and hip rigs have only the moving limb. When the
 // torso is present use the paired skeleton, retaining the local muscle set.
 const local=combined&&!['肩关节','肩胛带','髋关节'].includes(combined)?combined:undefined;
 const regional=c.group==='特定体位'&&focus.size===1;
 const unilateral=c.mode==='单侧'&&!c.left;
 const within=(...js:Joint[])=>unilateral&&[...focus].every(j=>js.includes(j));
 const only=(...js:Joint[])=>[...focus].every(j=>js.includes(j));
 const axial=c.mode!=='仰卧'&&c.mode!=='俯卧'&&only('骨盆','腰椎','躯干','胸椎','胸廓','上颈椎','颈部','颞下颌关节');
 const calf=only('踝关节','足部','足趾');
 const head=only('上颈椎','颈部','颞下颌关节');
 const girdle=only('肩胛带');
 const close=within('腕关节','手指','拇指','前臂','肘关节');
 const lower=within('髋关节','膝关节','踝关节','足部','足趾');
 const upper=within('肩胛带','肩关节','肘关节','前臂','腕关节','手指','拇指','颈部','上颈椎','胸廓','胸椎','颞下颌关节');
 const bones=new Map<string,PartSpec>();
 const boneRows=local?[]:bodyPose(c,0).flatMap(({id,region,left},i)=>{
  if(close&&left)return [];
  if(upper&&['髋关节','踝关节','足部','足趾'].includes(region))return [];
  if(upper&&!focus.has('胸椎')&&!focus.has('胸廓')&&['骨盆','腰椎'].includes(region))return [];
  if(lower&&id!=='FJ3156'&&!['骨盆','腰椎','髋关节','踝关节','足部','足趾'].includes(region))return [];
  if(close&&!['腕关节','手指','拇指','前臂','肘关节','肩关节'].includes(region))return [];
  if(within('颞下颌关节')&&!['颈部','颞下颌关节'].includes(region))return [];
  const label=boneLabels.get(id)??region;
  const paired=!close&&['肩关节','肘关节','前臂','腕关节','手指','拇指','髋关节','踝关节','足部','足趾'].includes(region);
  const name=(left?'左':paired?'右':'')+label;
  const part:PartSpec=bones.get(name)??{name,ids:[],binding:'fixed',roles:['骨骼','骨骼']};
  part.ids.push(id);bones.set(name,part);
  const frame=unilateral&&left?false:
   c.name==='伏案低头'?['颈部','胸椎','胸廓','肩关节','肘关节','前臂','腕关节','手指','拇指'].includes(region):
   close?['腕关节','手指','拇指'].includes(region)||(focus.has('前臂')||focus.has('肘关节'))&&['肘关节','前臂','肩关节'].includes(region):
   calf?['足趾','踝关节','足部'].includes(region)||regional&&region==='髋关节':
   head?['颈部','颞下颌关节'].includes(region):
   axial?['胸椎','胸廓','腰椎'].includes(region)||focus.has('骨盆')&&region==='骨盆'||
    (focus.has('颈部')||focus.has('上颈椎'))&&region==='颈部':
   girdle?['FJ3384','FJ3362'].includes(id)||region==='胸廓'||region==='颈部':
   only('肩关节','前臂')?['肩关节','肘关节','前臂','腕关节','手指','拇指'].includes(region):true;
  return [{part,id,i,frame,left}];
 });
 const groups=new Map<Joint,Set<PartSpec>>();
 const seen=new Set<string>();
 const mirrors=new Map<PartSpec,PartSpec>();
 const sourceNames=new Map<string,string>();
 const symmetric=!c.left&&['双侧','俯卧','仰卧','悬垂'].includes(c.mode??'');
 const parts=local?joints[local].parts:[...bones.values()];
 if(!local){
  // Use one skin per source, preferring the wider shoulder/hip rig for
  // muscles that cross the elbow/knee. Hand bundles share a source ID.
  const sources=new Set(focus);
  if(focus.has('肘关节'))sources.add('肩关节');
  if(focus.has('膝关节'))sources.add('髋关节');
  // During heel rise the toes extend relative to the metatarsals. Their
  // long tendons need individual digit drivers, not the ankle's rigid foot.
  const priority=(j:Joint)=>j==='足趾'?2:Number(['肩关节','髋关节','踝关节','手指','拇指'].includes(j));
  const order=[...sources].sort((a,b)=>priority(b)-priority(a));
  const visible=new Set(c.components.flatMap(v=>[...v.muscles,...v.opposed]));
  if(focus.has('膝关节'))visible.add('股直肌');
  if(descending)for(const n of ['臀大肌','半腱肌','半膜肌','股二头肌长头'])visible.add(n);
  for(const j of order){
   const set=new Set<PartSpec>();
   for(const p of joints[j].parts){
    if(p.roles[0]==='骨骼')continue;
    if(!regional&&!combined&&!visible.has(p.name)&&
      !(j==='踝关节'&&['跟腱','腓肠肌内侧头','腓肠肌外侧头','比目鱼肌'].includes(p.name))&&
      !(j==='髋关节'&&focus.has(j)&&['臀大肌','髂胫束'].includes(p.name))&&
      !(j==='膝关节'&&p.binding==='quadriceps'))continue;
    const key=p.ids.join()+':'+(p.bundle??'');
    if(seen.has(key)||parts.some(q=>q.name===p.name))continue;
    seen.add(key);set.add(p);parts.push(p);
   }
   if(set.size)groups.set(j,set);
  }
  // A reflected surface is valid only when both limbs use the same pose.
  // Never copy the working side onto a resting, alternating or offset limb.
  if(symmetric)for(const [j,set] of groups){
   if(!['肩胛带','肩关节','肘关节','前臂','腕关节','手指','拇指','髋关节','膝关节','踝关节','足部','足趾'].includes(j))continue;
   for(const p of set){
    const name='左'+p.name;
    if(parts.some(q=>q.name===name)){
     sourceNames.set(name,p.name);
     continue;
    }
    const twin={...p,name};
    mirrors.set(p,twin);sourceNames.set(name,p.name);
    parts.push(twin);
   }
  }
 }
 const segments=c.frames.length>2?c.frames.slice(1).map((b,i)=>segmentComponents(c.frames[i],b)):[c.components];
 function contributions(p:PartSpec,segment:number){
  return segments[segment].flatMap(({joint,index})=>{
   const ref=joints[joint].parts.find(q=>q.name===p.name||q.name===sourceNames.get(p.name)||
    q.ids.join()===p.ids.join()&&q.bundle===p.bundle);
   if(!ref)return [];
   const action=joints[joint].actions[index];
   const role=roleFor(ref,action);
   return role==='相关肌'?[]:[{joint,action:action.name,role}];
  });
 }
 function role(p:PartSpec,segment=0):Role{
  if(['骨骼','肌腱','筋膜'].includes(p.roles[0]))return p.roles[0];
  const source=sourceNames.get(p.name);
  if(source)return role(parts.find(q=>q.name===source)!,segment);
  const roles:Role[]=contributions(p,segment).map(v=>v.role);
  const active=roles.includes('主动肌');
  if(descending){
   if(/^(左|右)?臀大肌$/.test(p.name)||p.name==='股直肌'||p.binding==='quadriceps'||p.name==='比目鱼肌')return '离心控制';
   if(/硬拉|体前屈|弯腰/.test(c.name)&&/^(股二头肌长头|半腱肌|半膜肌)$/.test(p.name))return '离心控制';
   if(/^(左|右)?(髂肌|腰大肌|胫骨前肌|股二头肌|半腱肌|半膜肌|腘肌|长收肌|短收肌|耻骨肌|缝匠肌|股薄肌|阔筋膜张肌|趾长伸肌|足拇长伸肌)/.test(p.name))return '相关肌';
  }
  if(c.group==='发力条件'&&active)return c.hold?'稳定肌':c.name.endsWith('离心')?'离心控制':'主动肌';
  if(c.name==='伸手推门'&&p.name.startsWith('胸大肌'))return '协同肌';
  if(c.name.includes('提踵')&&p.name.includes('伸肌'))return '相关肌';
  if(roles.includes('拮抗肌')&&!active&&roles.includes('协同肌'))return '相关肌';
  return (['主动肌','协同肌','稳定肌','拮抗肌'] as Role[]).find(r=>roles.includes(r))??'相关肌';
 }
 const antagonistNotes=segments.map((moves,i)=>{
  if(parts.some(p=>role(p,i)==='拮抗肌'))return '';
  if(moves.some(v=>v.opposed.length))return descending?
   '部分方向上的拮抗肌正离心控制下降。展开下方分量说明可查看各方向的拮抗肌。':
   '同一块肌肉可能在一个方向上拮抗、在另一个方向上发力或稳定关节。各方向的拮抗肌见下方分量说明。';
  if(moves.some(v=>v.joint==='颞下颌关节'))return '张口的拮抗肌包括咬肌、颞肌和翼内肌，图谱中没有独立模型。';
  if(moves.some(v=>v.joint==='骨盆'))return '骨盆侧倾与旋转的肌肉作用取决于支撑侧。这里标出支撑和控制肌，不指定整段动作的拮抗肌。';
  return '';
 });
 // Restrict camera fitting only. Retain distant anatomy for orbit and zoom.
 let minY=-Infinity,maxY=Infinity;
 if(local==='颈部')minY=1.34;
 if(local==='胸椎'||c.name==='胸腹联合吸气')minY=1.08;
 if(local==='腰椎')maxY=1.235;
 if(local==='骨盆'){minY=.74;maxY=1.06;}
 if(local==='颞下颌关节'||c.name==='咀嚼循环'){minY=1.435;maxY=1.625;}
 if(girdle){minY=1.16;maxY=1.59;}
 if(!local&&calf&&regional)maxY=.56;
 if(!local&&axial&&c.name!=='伏案低头'&&!focus.has('骨盆')&&!focus.has('腰椎')&&focus.has('颈部'))minY=1.125;
 return {c,local,combined,parts,boneRows,groups,role,regional,segments,contributions,antagonistNotes,minY,maxY,mirrors,sourceNames};
}
export type CoursePlan=ReturnType<typeof coursePlan>;
export function courseDirection(plan:CoursePlan){
 const {c,combined:local,regional}=plan;
 const {joint,index}=c.components[0];
 const view=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).normalize();
 const f=c.frames.at(-1)!;
 if(local&&['颈部','腰椎','胸椎','躯干'].includes(local)){
  const flex=f.neck??f.low??f.chest??f.trunk??0;
  const side=f.neckSide??f.lowSide??f.chestSide??f.side??0;
  const turn=f.neckTurn??f.lowTurn??f.chestTurn??f.turn??0;
  // Face across the diagonal rather than along it. A fixed lateral view
  // foreshortens one side and makes mirror pairs look unequal.
  if(flex&&side)return view(Math.sign(flex*side)*.82,turn ? .48 : .15,1);
  if(flex)return view(Math.sign(flex*turn),.55,.48);
  return view(.22*Math.sign(side*turn),.64,1);
 }
 if(local==='上颈椎')return view(Math.sign(f.nod!*f.atlas!),.48,.6);
 if(local==='骨盆')return view(f.hike ? .25 : -.8,f.twist ? .92 : .35,1);
 if(local==='足趾')return view(-1,.12,.42);
 if(local==='腕关节')return view(Math.sign(f.wrist!*f.dev!)*.8,-.45,1);
 if(local==='肩胛带')return view(-.4,.36,-1);
 if(local==='髋关节'&&c.frames[0].knee)return view(-.52,.5,1);
 if(c.name==='耸肩训练')return view(-.12,.04,-1);
 if(c.name==='伏案低头')return view(-1,.12,.68);
 if(c.name==='点头与颈部后移'||c.name==='咀嚼循环'||c.name==='俯卧背伸')return view(-1,.02,.18);
 if(c.name.includes('侧屈'))return view(-.06,.08,1);
 if(c.name.includes('旋转')&&c.group==='多关节协同')return view(-.3,1,.5);
 if(c.name.includes('提踵')||c.name==='足尖抬起'||regional&&joint==='踝关节')return view(-1,.08,.05);
 if(local==='肩关节'&&c.frames[0].elbow)return new T.Vector3(-.6,-.85,.63).normalize();
 if(!local&&!regional)return new T.Vector3(-.85,.08,.52).normalize();
 return viewingDirection(joint,joints[joint].actions[index].name).normalize();
}

// Share the main player's surfaces, hit testing and outline pass. A single
// regional skin drives all its visible muscles, rather than a rig per muscle.
export function courseRig(models:Models,plan:CoursePlan,build:typeof createRig){
 const {c,local}=plan;
 if(local){
  const rig=build(models,local);
  return {parts:rig.parts,apply(_:number,value:number,bonesOnly=false){
   const pose=localPose(local,interpolate(c.frames,value/100));
   for(const p of rig.parts)if('apply' in p&&(!bonesOnly||p.part.roles[0]==='骨骼'))p.apply(pose);
   if(!bonesOnly)rig.complete();
  }};
 }
 const bones=plan.boneRows.map(({part,id,frame})=>{
  const mesh=new T.Mesh(models.get(id)!.clone(),new T.MeshStandardMaterial({roughness:.72}));
  if(!mesh.geometry.hasAttribute('normal'))mesh.geometry.computeVertexNormals();
  mesh.matrixAutoUpdate=false;mesh.userData.skipFrame=!frame;
  return {mesh,part};
 });
 const parts=[...bones];
 const layers=Array.from(plan.groups,([j,selected])=>{
  const rig=build(models,j,selected);
  const surfaces=rig.parts.filter(p=>selected.has(p.part));
  parts.push(...surfaces);
  const copies=surfaces.flatMap(({part,mesh})=>{
   const twin=plan.mirrors.get(part);
   if(!twin)return [];
   // Reuse the deformed buffers but give each side its own draw range,
   // material, visibility and pick target (including shared tendons).
   const geometry=new T.BufferGeometry();
   geometry.setIndex(mesh.geometry.index);
   for(const [name,attribute] of Object.entries(mesh.geometry.attributes))geometry.setAttribute(name,attribute);
   const copy=new T.Mesh(geometry,mesh.material.clone());
   copy.matrixAutoUpdate=false;
   if(mesh.userData.shared)copy.userData.shared={...mesh.userData.shared,owner:'左'+mesh.userData.shared.owner};
   parts.push({part:twin,mesh:copy});
   return [{mesh,copy}];
  });
  const drivers=new Map<string,string>();
  for(const part of joints[j].parts)if(part.roles[0]==='骨骼'&&part.drivers)
   part.ids.forEach((id,i)=>{
    const key=part.drivers![i]??part.drivers![0];
    if(!drivers.has(key))drivers.set(key,id);
   });
  const references=rig.parts.filter(p=>p.part.roles[0]==='骨骼');
  const offsets=new Map<PartSpec,number>();
  const anchors=references.map(({part,mesh})=>{
   const i=offsets.get(part)??0;
   offsets.set(part,i+1);
   return {mesh,id:part.ids[i]};
  });
  return {rig,surfaces,drivers,j,anchors,copies};
 });
 function apply(_:number,value:number,bonesOnly=false){
  const t=value/100,body=bodyPose(c,t);
  bones.forEach(({mesh},k)=>{
   mesh.matrix.copy(body[plan.boneRows[k].i].matrix);
   mesh.matrixWorldNeedsUpdate=true;
  });
  if(bonesOnly)return;
  const byId=new Map(body.filter(b=>!b.left).map(b=>[b.id,b.matrix]));
  const f=interpolate(c.frames,t);
  const coupledSpine=c.components.some(v=>v.joint in spineLevels||v.joint==='上颈椎');
  for(const {rig,surfaces,drivers,j,anchors,copies} of layers){
   const base=byId.get('FJ'+parentId[j])!,inv=base.clone().invert();
   const pose:Pose={base:new T.Matrix4()};
   if(coupledSpine&&(j in spineLevels||j==='肩关节'||j==='肩胛带')){
    pose.sacrum=inv.clone().multiply(byId.get('FJ3393')!);
    column.forEach((id,i)=>pose['column'+i]=inv.clone().multiply(byId.get('FJ'+id)!));
    pose.skull=inv.clone().multiply(byId.get('FJ3309')!);
   }
   if(j==='前臂'||j==='手指'||j==='拇指'||j==='腕关节'){
    pose.arm=inv.clone().multiply(byId.get('FJ3368')!);
    pose.blade=inv.clone().multiply(byId.get('FJ3384')!);
    pose.ulna=inv.clone().multiply(byId.get('FJ3391')!);
    pose.radius=inv.clone().multiply(byId.get('FJ3349')!);
   }
   if(j==='肩关节')pose.ulna=inv.clone().multiply(byId.get('FJ3391')!);
   if(j==='足趾')pose.shin=inv.clone().multiply(byId.get('FJ3387')!);
   if(j==='踝关节'||j==='足部')pose.femur=inv.clone().multiply(byId.get('FJ3365')!);
   for(const [key,id] of drivers){
    if(key==='base'||key==='vertebrae')pose[key]=pose.base;
    else if(j==='骨盆'&&key==='left')pose.left=inv.clone().multiply(body.find(b=>b.id==='FJ3365'&&b.left)!.matrix).multiply(new T.Matrix4().makeScale(-1,1,1));
    else pose[key]=inv.clone().multiply(byId.get(id)??base);
   }
   if(j==='胸廓')pose.dome=transforms(j,0,f.air??0).dome;
   // The local rig can group several bones under a single driver. A
   // reconstructed attachment must follow its own bone in the full chain.
   for(const {mesh,id} of anchors){
    const m=byId.get(id);
    mesh.matrixAutoUpdate=false;
    mesh.matrix.copy(m?inv:pose.base);
    if(m)mesh.matrix.multiply(m);
    mesh.matrixWorldNeedsUpdate=true;
   }
   for(const p of rig.parts){
    if(p.part.roles[0]==='骨骼')continue;
    if('apply' in p)p.apply(pose);
    else p.pose(j==='膝关节'?f.knee??0:f.elbow??0,j==='膝关节'?T.MathUtils.degToRad(f.tibia??0):0);
   }
   for(const {mesh} of surfaces)mesh.matrixWorld.identity();
   rig.complete();
   for(const {mesh} of surfaces){
    mesh.matrixAutoUpdate=false;mesh.updateMatrix();mesh.matrix.premultiply(base);mesh.matrixWorldNeedsUpdate=true;
   }
   if(copies.length){
    const id=['髋关节','膝关节','踝关节','足部','足趾'].includes(j)?'FJ3365':'FJ3368';
    const reflection=body.find(b=>b.left&&b.id===id)!.matrix.clone().multiply(byId.get(id)!.clone().invert());
    for(const {mesh,copy} of copies){
     copy.matrix.multiplyMatrices(reflection,mesh.matrix);
     copy.matrixWorldNeedsUpdate=true;
     copy.geometry.boundingSphere=mesh.geometry.boundingSphere;
    }
   }
  }
 }
 return {parts,apply};
}
