import {Matrix4,Vector3,MathUtils} from 'three';
import {joints,type Joint} from './motion-data.ts';
import {carryThorax,poseThorax} from './motion-thorax.ts';

export type Pose=Record<string,Matrix4>;
export const patellaRatio=.53;
export function extensorWeight(y:number){
 const tibia=1-MathUtils.smoothstep(y,.430,.444);
 const patella=1-MathUtils.smoothstep(y,.480,.56);
 return tibia*(1-patellaRatio)+patella*patellaRatio;
}
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1);
const mm=(x:number,y:number,z:number)=>new Vector3(x,y,z).multiplyScalar(.001);
const move=(v:Vector3)=>new Matrix4().makeTranslation(v.x,v.y,v.z);
function turn(p:Vector3,axis:Vector3,degrees:number){
 return move(p).multiply(new Matrix4().makeRotationAxis(axis.clone().normalize(),MathUtils.degToRad(degrees)))
  .multiply(new Matrix4().makeTranslation(-p.x,-p.y,-p.z));
}

// Rest-space joint centres in millimetres. Child rotations are composed
// after the parent so that all points at their common centre stay coincident.
const fingerCentres=[
 [[-290,799,38],[-298,767,54],[-305,752,72]],
 [[-268,802,37],[-273,764,60],[-275,744,80]],
 [[-247,806,38],[-248,770,59],[-249,751,80]],
 [[-230,812,39],[-226,783,58],[-223,766,70]],
];
const toeCentres=[
 [[-98,20,88],[-110,15,114]],[[-117,17,85],[-129,16,110],[-136,13,123]],
 [[-128,17,77],[-141,14,98],[-149,12,114]],[[-138,16,66],[-151,13,86],[-158,12,97]],
 [[-148,14,52],[-159,12,73],[-164,12,78]],
];
function digits(out:Pose,foot:boolean,name:string,value:number){
 const middle=name.startsWith('中指');
 const spread=middle||name==='外展'||name==='内收';
 const isolated=name.startsWith('掌指')||name.startsWith('跖趾')?0:name.startsWith('近侧')?1:name.startsWith('远侧')?2:-1;
  const hallux=name.startsWith('拇趾');
  const extension=foot&&(name==='伸展'||name.endsWith('跖趾伸展'));
 const rows=foot?toeCentres:fingerCentres;
 rows.forEach((row,i)=>{
  const parent=new Matrix4();
  row.forEach(([x,y,z],j)=>{
   const factor=hallux?Number(i===0&&j===(name.includes('跖趾')?0:1)):isolated>=0?Number(j===isolated):name.startsWith('趾间')?[0,1,.6][j]:
    foot?[1,.7,.45][j]:[1,1.15,.64][j];
   const axis=foot?new Vector3(1,0,.42):new Vector3(1,(i-1)*.15,0);
   const splay=middle?(i===1?(name.includes('桡')?-1:1):0):foot?[1,0,-.5,-1,-1.4][i]:[-1,0,.65,1.3][i];
   const local=spread?turn(mm(x,y,z),foot?Y:new Vector3(0,.46,1),j?0:splay*value)
    :turn(mm(x,y,z),axis,value*factor*(foot&&!extension?1:-1));
   out[`d${i}_${j}`]=parent.multiply(local).clone();
  });
 });
}

// Inferior disc centres (height and anterior offset), from sacrum to skull.
export const discs:Record<string,number[][]>={
 腰椎:[[990,-30],[1026,-19],[1056,-17],[1085,-18],[1111,-18]],
 胸椎:[[1140,-20],[1167,-26],[1193,-34],[1220,-43],[1246,-51],[1273,-56],[1299,-60],[1326,-64],[1350,-64],[1374,-58],[1396,-49],[1418,-40]],
 颈部:[[1447,-34],[1466,-31],[1480,-28],[1494,-26],[1508,-27],[1521,-29],[1543,-34]],
};
discs.躯干=[...discs.腰椎,...discs.胸椎];

const sc=mm(-16,1395,37),ac=mm(-138,1420,-36);
// SC carries the lateral clavicle. Rotate the scapula about the transported
// AC joint, not about the sternum. Partial counter-rotation keeps a shrug
// predominantly translational. The thorax is fixed in all these views.
export function girdle(out:Pose,lift:number,reach:number,up:number,tilt=0,internal=0){
 out.clavicle=turn(sc,Y,reach).multiply(turn(sc,Z,-lift));
 out.blade=out.clavicle.clone()
  .multiply(turn(ac,Z,lift))
  .multiply(turn(ac,new Vector3(.65,0,1),-up))
  .multiply(turn(ac,Y,internal))
  .multiply(turn(ac,X,tilt));
}

export function spineTransforms(joint:Joint,index:number,a:number){
 const out:Pose={base:new Matrix4()};
 const name=joints[joint].actions[index].name;
 const levels=discs[joint],parent=new Matrix4();
 const rotation=name.endsWith('旋转');
 const axis=name.endsWith('侧屈')?Z:rotation?Y:X;
 const sign=['后伸','伸展','右旋转','左侧屈'].includes(name)?-1:1;
 const weights=levels.map((_,i)=>rotation?(joint==='颈部'&&i===6?5:joint==='躯干'&&i<5?.3:1):1);
 const total=weights.reduce((sum,n)=>sum+n,0);
 levels.forEach(([y,z],i)=>{
  const local=turn(mm(0,y,z),axis,sign*a*weights[i]/total);
  out[`s${i}`]=parent.multiply(local).clone();
 });
 return out;
}

export function transforms(joint:Joint,index:number,a:number):Pose{
 if(joint in discs)return carryThorax(joint,spineTransforms(joint,index,a));
 const out:Pose={base:new Matrix4()};
 const {pivot:p,actions}=joints[joint],name=actions[index].name;
 const phase=MathUtils.degToRad(a);
 if(joint==='上颈椎'){
  out.atlas=index<2?out.base:turn(mm(0,1546,-28),Y,index===2?-a:a);
  out.head=index<2?turn(p,X,index?-a:a):out.atlas;
 }else if(joint==='颞下颌关节'){
  const slide=index<2?10*(a/23)**2:a;
   const side=index===4?-1:1;
   out.jaw=index>=4?turn(mm(side*48,1579,-4),Y,side*a*.75):
    move(mm(0,-slide*.4,slide)).multiply(turn(p,X,index<2?a:0));
 }else if(joint==='胸廓'){
  const volume=index===2?1-a/100:a/100;
  poseThorax(out,()=>out.base,volume);
  out.dome=move(mm(0,-32*volume,0));
 }else if(joint==='肩关节'){
  out.vertebrae=out.base;
  const circle=name==='环转',raisedRotation=name.startsWith('外展位');
  const elevated=index===0||index===2||index===3||name==='肩胛面上举';
  const horizontal=name.startsWith('水平');
  const upward=circle?12+9*Math.sin(phase):elevated?Math.max(0,a-12)*.35:horizontal||raisedRotation?26:0;
  girdle(out,upward*.44,horizontal?a*.1:-upward*.18,upward);
  const shaft=new Vector3(.052,.272,.009);
  const abduction=()=>turn(p,Z,-a).multiply(turn(p,shaft,-a*.26));
  const sweep=()=>turn(p,Y,a).multiply(turn(p,Z,-79));
  const local=circle?turn(p,X,-15-40*Math.cos(phase)).multiply(turn(p,Z,-22-30*Math.sin(phase))):
   raisedRotation?turn(p,Z,-79).multiply(turn(p,shaft,index===9?a:-a)):
   [()=>turn(p,X,-a),()=>turn(p,X,a),abduction,abduction,
   ()=>turn(p,shaft,a),()=>turn(p,shaft,-a),sweep,sweep,
   ()=>turn(p,new Vector3(.5,0,Math.sqrt(.75)),-a).multiply(turn(p,shaft,-a*.26))][index]();
  // The displayed elevation is humerothoracic. Carry the centre with the
  // glenoid without adding the blade angle a second time.
  out.arm=move(p.clone().applyMatrix4(out.blade).sub(p)).multiply(local);
  out.fore=out.arm.clone();
  if(index===4||index===5||raisedRotation)out.fore.multiply(turn(joints.肘关节.pivot,joints.肘关节.axis,raisedRotation?90:85));
 }else if(joint==='肩胛带'){
  out.vertebrae=out.base;
  if(index<2){
   const lift=index===0?a:-a;
   girdle(out,lift,0,lift*.18);
  }else if(index<4){
   const reach=index===2?a:-a;
   girdle(out,0,reach,0,0,reach*.15);
  }else if(index<6)girdle(out,a*.44,-a*.18,a);
  else if(index<8)girdle(out,0,0,0,index===6?a:-a);
  else girdle(out,0,0,0,0,index===8?a:-a);
  // Transport the relaxed humerus without adding scapular rotation twice.
  const centre=joints.肩关节.pivot;
  out.arm=move(centre.clone().applyMatrix4(out.blade).sub(centre));
 }else if(joint==='髋关节'){
  out.thigh=name==='环转'?turn(p,X,-15-33*Math.cos(phase)).multiply(turn(p,Z,-9-21*Math.sin(phase))):
   index<2||name==='屈膝位屈髋'?turn(p,X,index===1?a:-a):index<4?turn(p,Z,-a):turn(p,new Vector3(-.008,.421,.01),index===4?a:-a);
  const bend=index>=4&&name!=='环转'?85:0;
  out.shin=out.thigh.clone().multiply(turn(joints.膝关节.pivot,X,bend));
  out.patella=out.thigh.clone().multiply(turn(joints.膝关节.pivot,X,bend*patellaRatio));
 }else if(joint==='骨盆'){
  const right=mm(-85,888,-14),left=mm(85,888,-14);
  const support=index%2?left:right;
  out.pelvis=index<2?turn(p,X,index?-a:a):turn(support,index<4?Z:Y,index%2?a:-a);
  out.right=move(right.clone().applyMatrix4(out.pelvis).sub(right));
  out.left=move(left.clone().applyMatrix4(out.pelvis).sub(left));
 }else if(joint==='前臂'){
  out.radius=out.hand=turn(mm(-231,1108,-30),new Vector3(.006,.216,-.041),a);
 }else if(joint==='腕关节'){
  const deviation=new Vector3(0,.34,1);
  out.hand=name==='环转'?turn(p,X,-42*Math.cos(phase)).multiply(turn(p,deviation,5-23*Math.sin(phase))):
   index<2?turn(p,X,index?a:-a):turn(p,deviation,index===2?-a:a);
 }else if(joint==='手指'||joint==='足趾'){
  const pinky=name==='小指对掌';
  digits(out,joint==='足趾',name,pinky?0:a);
  if(joint==='手指'){
   const base=mm(-237,857,16);
   out.pinky=pinky?turn(base,X,-a).multiply(turn(base,Y,-a*.65)):out.base;
   if(pinky)for(let i=0;i<3;i++)out[`d3_${i}`]=out.pinky.clone().multiply(turn(mm(-230,812,39),X,-a*.45));
  }
 }else if(joint==='拇指'){
  if(name.startsWith('掌指')||name.startsWith('指间')){
   const axis=new Vector3(-.58,.34,.74).normalize();
   out.mc=out.base;
   out.prox=name.startsWith('掌指')?turn(mm(-305,842,48),axis,a):out.base;
   out.tip=name.startsWith('指间')?turn(mm(-314,817,61),axis,a):out.prox;
   return out;
  }
  const opposition=index===4||index===5;
  out.mc=name==='桡侧外展'?turn(p,new Vector3(0,.46,1),-a):
   opposition?turn(p,Y,a).multiply(turn(p,Z,a*.45)):index>=2?turn(p,X,-a):turn(p,Z,a*.55);
  out.prox=out.mc.clone().multiply(turn(mm(-307,842,49),new Vector3(.2,1,.5),opposition?a*.39:index<2?a:0));
  out.tip=out.prox.clone().multiply(turn(mm(-314,817,61),Y,opposition?a*.29:index<2?a*.65:0));
 }else if(joint==='踝关节'||joint==='足部'){
  const ankle=joint==='踝关节',inward=index%2===0;
  out.foot=ankle?turn(p,new Vector3(1,.08,.2),index?a:-a)
   :turn(p,new Vector3(-.36,0,1),(index===0||index===3)?a:-a);
  if(!ankle&&index>=2)out.foot.multiply(turn(p,Y,(inward?-1:1)*a*.58)).multiply(turn(p,X,(inward?-1:1)*a*.52));
  out.talus=ankle?out.foot:out.base;
 }
 return out;
}

// Bound the camera target, not the skeleton. A hand or a cervical joint
// should stay legible even when the entire supporting chain is present.
export function localFrame(joint:Joint,index:number){
 let minY=-Infinity,maxY=Infinity;
 if(joint==='颈部')minY=1.30;
 if(joint==='肩胛带')minY=1.075;
 if(joint==='胸廓')minY=1.055;
 if(joint==='腕关节')maxY=1.19;
 if(joint==='手指'||joint==='拇指')maxY=.91;
 if(joint==='骨盆'){minY=.70;maxY=1.17;}
 if(joint==='膝关节'&&index>=2)maxY=.635;
 if(joint==='足部'||joint==='踝关节')maxY=.29;
 if(joint==='足趾')maxY=.096;
 return {minY,maxY};
}

export function viewingDirection(joint:Joint,name:string){
 if(name.endsWith('侧移'))return new Vector3(0,-.15,1);
 if(joint==='胸廓')return new Vector3(-.7,-.25,1);
 if(joint==='肩关节'&&['前屈','后伸'].includes(name))return new Vector3(-1,.08,.9);
 if(name==='环转')return new Vector3(-.65,-1,.24);
 if(joint==='肩胛带'&&name==='后缩')return new Vector3(-.12,.58,-1);
 // Look from the elbow end of the shaft so the chest cannot hide the wrist.
 if(joint==='肩关节'&&['内旋','外旋'].includes(name))return new Vector3(-.32,-1,.12);
 if(name.startsWith('外展位'))return new Vector3(-1,.04,.16);
 if(joint==='膝关节'&&name.includes('旋'))return new Vector3(-.68,-.38,-1);
 if(joint==='膝关节')return new Vector3(-1,.06,.44);
 if(joint==='髋关节'&&name.includes('旋'))return new Vector3(-.25,.32,-1);
 if(joint==='肩胛带'){
  if(['前伸','内旋','外旋'].includes(name))return new Vector3(-.6,1,-.62);
  if(name.endsWith('倾'))return new Vector3(-1,.08,-.26);
  return new Vector3(-.13,.04,-1);
 }
 if(name==='肩胛面上举')return new Vector3(.5,.08,.87);
 if(name.startsWith('水平'))return new Vector3(-.22,1,.28);
 if(joint==='手指'&&/指间|掌指/.test(name))return new Vector3(-1,.1,.25);
 if(joint==='手指'&&name==='小指对掌')return new Vector3(.6,-1,.45);
 if(joint==='拇指'&&name.includes('对掌'))return new Vector3(-.18,-.85,1);
 if(joint==='手指'||joint==='拇指')return new Vector3(-.55,.04,1);
 if(joint==='足趾')return ['外展','内收'].includes(name)?new Vector3(-.55,1,.3):new Vector3(-1,.17,-.3);
 if(joint==='足部')return new Vector3(-.22,-.25,1);
 if(joint==='腰椎'&&name.endsWith('旋转'))return new Vector3(-.25,1,.45);
 if(joint==='前臂'||/外展|内收|侧屈|侧倾|偏/.test(name))return new Vector3(-.18,.14,1);
 if(/旋转|内旋|外旋/.test(name))return new Vector3(-.42,1,.72);
 return new Vector3(-1,.06,.16);
}
