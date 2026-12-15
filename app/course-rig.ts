import {Matrix4,Vector3,MathUtils} from 'three';
import {joints,type Joint} from './motion-data.ts';
import {transforms,spineTransforms,girdle,patellaRatio,type Pose} from './motion-rig.ts';
import {interpolate,type Frame,type Course} from './movement-courses.ts';
import {discBelow,spineLevels,skull,upperTeeth,lowerTeeth,ids,movingThorax,wrist,palm,tarsus,metatarsus} from './motion-skeleton.ts';
import {carryThorax,poseThorax} from './motion-thorax.ts';

const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1);
const identity=new Matrix4(),mirror=new Matrix4().makeScale(-1,1,1);
const shift=(p:Vector3)=>new Matrix4().makeTranslation(p.x,p.y,p.z);
function turn(j:Joint,axis:Vector3,a=0){
 const p=joints[j].pivot;
 const m=new Matrix4().makeRotationAxis(axis.clone().normalize(),MathUtils.degToRad(a));
 return m.setPosition(p.clone().sub(p.clone().applyMatrix4(m)));
}
const chain=(...ms:Matrix4[])=>ms.reduce((m,v)=>m.multiply(v),new Matrix4());
function spine(j:'颈部'|'胸椎'|'腰椎'|'躯干',x=0,y=0,z=0){
 const poses=[x,y,z].map((a,i)=>spineTransforms(j,2*i+Number(a<0),Math.abs(a)));
 const out:Pose={base:identity};
 // Compose relative rotations at each disc, not three whole-spine transforms.
 let parent=identity;
 for(let i=0;poses[0]['s'+i];i++){
  const relative=poses.map(p=>i?chain(p['s'+(i-1)].clone().invert(),p['s'+i]):p.s0);
  parent=out['s'+i]=chain(parent,...relative);
 }
 return out;
}
function fingers(f:Frame,foot=false){
 const j=foot?'足趾':'手指';
 const signals=foot?[f.toe,f.curl,f.curl]:[f.knuckle,f.hook,f.tip];
 const jointsAt=signals.map((a,i)=>transforms(j,foot?(i?6:4):4+i*2,a??0));
 const out=transforms(j,0,foot?0:f.grip??0);
 const spread=transforms(j,2,f.spread??0);
 for(let i=0;i<(foot?5:4);i++){
  let parent=spread[`d${i}_0`];
  for(let k=0;k<(foot&&i===0?2:3);k++){
   const key=`d${i}_${k}`;
   if(!foot||k<2)parent=chain(parent,jointsAt[k][key]);
   else parent=chain(spread[`d${i}_0`],jointsAt[0][`d${i}_0`],jointsAt[1][key]);
   out[key]=chain(parent,out[key]);
  }
 }
 return out;
}
export function localPose(j:Joint,f:Frame):Pose{
 const p:Pose={base:identity,vertebrae:identity};
 switch(j){
  case '颈部':return spine(j,f.neck,f.neckSide,f.neckTurn);
  case '躯干':return carryThorax(j,spine(j,f.trunk,f.side,f.turn));
  case '胸椎':return carryThorax(j,spine(j,f.chest,f.chestSide,f.chestTurn));
  case '腰椎':return carryThorax(j,spine(j,f.low,f.lowSide,f.lowTurn));
  case '上颈椎':{
   p.atlas=transforms(j,2,f.atlas??0).atlas;
   p.head=chain(p.atlas,turn(j,X,f.nod));break;
  }
  case '颞下颌关节':
   p.jaw=chain(transforms(j,2,f.slide??0).jaw,transforms(j,(f.chew??0)<0?5:4,Math.abs(f.chew??0)).jaw,transforms(j,0,f.jaw??0).jaw);break;
  case '胸廓':return transforms(j,0,f.air??0);
  case '肩胛带':case '肩关节':{
   const elevation=Math.hypot(Math.max(f.arm??0,0),f.out??0);
   const up=f.up??Math.max(0,elevation-12)*.35;
   girdle(p,(f.shrug??0)+up*.44,(f.reach??0)-up*.18,up,f.blade,f.roll);
   const pivot=joints.肩关节.pivot;
   const transport=shift(pivot.clone().applyMatrix4(p.blade).sub(pivot));
   p.arm=chain(transport,turn('肩关节',Y,f.sweep),turn('肩关节',X,-(f.arm??0)),
    turn('肩关节',Z,-(f.out??0)),turn('肩关节',new Vector3(.052,.272,.009),f.spin));
   p.fore=chain(p.arm,turn('肘关节',joints.肘关节.axis,f.elbow));break;
  }
  case '腕关节':p.hand=chain(transforms(j,0,f.wrist??0).hand,transforms(j,2,f.dev??0).hand);break;
  case '手指':return fingers(f);
  case '足趾':return fingers(f,true);
  case '髋关节':
   p.thigh=chain(turn(j,X,-(f.hip??0)),turn(j,Z,-(f.wide??0)),turn(j,new Vector3(-.008,.421,.01),f.rotate));
   p.shin=chain(p.thigh,turn('膝关节',X,f.knee),turn('膝关节',Y,f.tibia));
   p.patella=chain(p.thigh,turn('膝关节',X,(f.knee??0)*patellaRatio));break;
  case '骨盆':{
   p.pelvis=chain(turn(j,X,f.tilt),turn(j,Z,-(f.hike??0)),turn(j,Y,-(f.twist??0)));
   for(const side of ['right','left']){
    const hip=new Vector3(side==='right'?-.085:.085,.888,-.014);
    p[side]=shift(hip.clone().applyMatrix4(p.pelvis).sub(hip));
   }
   break;
  }
  default:throw Error(`无组合姿势：${j}`);
 }
 return p;
}
type Bone={id:string;matrix:Matrix4;region:Joint;left:boolean};
const cranium=ids([...skull,...upperTeeth]),mandible=ids([3289,...lowerTeeth]);
const fixedPalm=ids([...wrist,...palm.slice(0,3)]),midfoot=ids([...tarsus,...metatarsus]);
// Reuse atlas coordinates for the whole chain. The opposite limbs are a
// reflected teaching copy, not an independent scan of the left side.
export function bodyPose(course:Course,t:number){
 const f=interpolate(course.frames,t);
 const other=course.left?interpolate(course.left,t):course.mode==='交替'?
  interpolate(course.frames,course.frames.length===2?1-t:(t+.5)%1):
  ['单侧','侧卧'].includes(course.mode??'')?{}:f;
 const bones:Bone[]=[];
 function put(region:Joint,ids:string[],matrix:Matrix4,left=false){
  for(const id of ids)bones.push({region,id,matrix,left});
 }
 function vertebra(region:'腰椎'|'胸椎'|'颈部',id:number,matrix:Matrix4){
  const disc=discBelow.get(id);
  put(region,ids(disc?[id,disc]:[id]),matrix);
 }
 function attach(j:Joint,base:Matrix4,pose:Pose,drivers?:string[],left=false){
  for(const part of joints[j].parts)if(part.roles[0]==='骨骼'&&!part.reference)part.ids.forEach((id,i)=>{
   const key=part.drivers![i]??part.drivers![0];
   if(drivers?!drivers.includes(key):key==='base')return;
   put(j,[id],chain(base,pose[key]),left);
  });
 }
 const root=chain(turn('骨盆',X,course.mode==='俯卧'?90:course.mode==='仰卧'?-90:0),
  turn('骨盆',Z,course.mode==='侧卧'?-90:0),localPose('骨盆',f).pelvis);
 put('骨盆',['FJ3152','FJ3288','FJ3393'],root);
 const lumbar=spine('腰椎',(f.low??0)+(f.trunk??0)*.4,(f.lowSide??0)+(f.side??0)*.4,(f.lowTurn??0)+(f.turn??0)*.15);
 const thorax=spine('胸椎',(f.chest??0)+(f.trunk??0)*.6,(f.chestSide??0)+(f.side??0)*.6,(f.chestTurn??0)+(f.turn??0)*.85);
 const back=chain(root,lumbar.s4),top=chain(back,thorax.s11);
 const cage=poseThorax({},i=>chain(back,thorax['s'+i]),(f.air??0)/100);
 for(const [j,base,pose] of [['腰椎',root,lumbar],['胸椎',back,thorax]] as const){
  spineLevels[j].forEach((id,i)=>vertebra(j,id,chain(base,pose['s'+i])));
 }
 for(const part of movingThorax)part.ids.forEach((id,i)=>
  put('胸廓',[id],cage[part.drivers![i]??part.drivers![0]]));
 const neck=localPose('颈部',f),upper=localPose('上颈椎',f);
 spineLevels.颈部.forEach((id,i)=>vertebra('颈部',id,chain(top,neck['s'+i],i===6?upper.atlas:identity)));
 const head=chain(top,neck.s6,upper.head);
 put('颈部',cranium,head);
 put('颞下颌关节',['FJ3201'],chain(top,neck.s3));
 put('颞下颌关节',mandible,chain(head,localPose('颞下颌关节',f).jaw));
 const relaxed=course.mode==='单侧'&&!course.left&&course.components.every(({joint})=>
  joint in spineLevels||['骨盆','胸廓','上颈椎','颞下颌关节'].includes(joint));
 let pin=identity;
 for(const left of [false,true]){
  const v=left?other:f,reflection=left?mirror:identity;
  const shoulder=localPose('肩关节',v),girdleBase=chain(cage.breast,reflection);
  attach('肩关节',girdleBase,shoulder,['blade','clavicle'],left);
  const base=relaxed?chain(left?cage.restL:cage.restR,reflection):girdleBase;
  attach('肩关节',base,shoulder,['arm'],left);
  const fore=chain(base,shoulder.fore),radius=chain(fore,transforms('前臂',0,v.fore??0).radius);
  put('肘关节',['FJ3391'],fore,left);put('前臂',['FJ3349'],radius,left);
  const hand=chain(radius,localPose('腕关节',v).hand);
  put('腕关节',fixedPalm,hand,left);
  const digits=fingers(v);
  if(!left&&['指尖捏取','三指捏笔','侧捏钥匙'].includes(course.name)){
   const relaxed=fingers({grip:18*t});
   for(let i=course.name==='三指捏笔'?2:1;i<4;i++)for(let k=0;k<3;k++)digits[`d${i}_${k}`]=relaxed[`d${i}_${k}`];
  }
  attach('手指',hand,digits,undefined,left);
  const thumbBase=v.palm?chain(hand,transforms('拇指',2,v.palm).mc):hand;
  attach('拇指',thumbBase,transforms('拇指',4,v.thumb??0),undefined,left);
  const hip=localPose('髋关节',v),leg=chain(root,reflection);
  attach('髋关节',leg,hip,undefined,left);
  const ankle=chain(leg,hip.shin,transforms('踝关节',0,v.ankle??0).foot);
  const foot=chain(ankle,transforms('足部',0,v.foot??0).foot);
  put('踝关节',['FJ3385'],ankle,left);
  put('足部',midfoot,foot,left);
  attach('足趾',foot,fingers(v,true),undefined,left);
  if(!left){
   const hang=course.mode==='悬垂',prone=course.mode==='俯卧'&&course.name.includes('俯卧撑');
   const anchor=hang||prone?joints.腕关节.pivot:course.frames.some(frame=>frame.toe)?joints.足趾.pivot:joints.踝关节.pivot;
   if(course.name.startsWith('负重足部'))pin=foot.clone().invert();
   else if(prone||course.name==='臀桥'){
    // Align the two support landmarks in the sagittal projection. Pinning
    // only the wrist would lift the feet bodily during a push-up.
    const pivot=prone?anchor.clone().applyMatrix4(hand):joints.肩关节.pivot.clone().applyMatrix4(top);
    const contact=prone?joints.足趾.pivot.clone():new Vector3(-.08,.01,-.06);
    const line=contact.applyMatrix4(foot).sub(pivot);
    const angle=Math.atan(line.y/line.z)+Math.asin((prone?.035:.08)*Math.sign(line.z)/Math.hypot(line.z,line.y));
    pivot.x=0;
    pin=chain(new Matrix4().makeRotationX(angle),shift(pivot.negate()));
   }else if(hang||course.mode==='双侧'&&v.knee!==undefined||course.name.includes('提踵')||course.name.includes('踮脚')){
    const target=anchor.clone().applyMatrix4(hang||prone?hand:foot);
    const offset=anchor.clone().sub(target);
    if(hang)offset.x=0;
    pin=shift(offset);
   }
  }
 }
 const matrices=new Map<Matrix4,Matrix4>();
 for(const b of bones){
  if(!matrices.has(b.matrix))matrices.set(b.matrix,chain(pin,b.matrix));
  b.matrix=matrices.get(b.matrix)!;
 }
 return bones;
}
