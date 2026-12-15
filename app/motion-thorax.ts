import {CatmullRomCurve3,Matrix4,Vector3,MathUtils,Mesh,TubeGeometry} from 'three';
import {cartilageKeys,ribKeys,cartilage,rightRibs,leftRibs} from './motion-skeleton.ts';
import type {Pose} from './motion-rig.ts';
import type {SourceSurface} from './motion-view.ts';

// Approximate rest landmarks in atlas millimetres, first rib to twelfth.
// The posterior end must stay on its vertebra when the chest expands.
const heads=[
 [-18,1440,-25],[-19,1427,-31],[-17,1408,-45],[-18,1385,-48],
 [-18,1359,-57],[-18,1332,-60],[-17,1310,-64],[-17,1283,-61],
 [-19,1259,-57],[-19,1229,-49],[-21,1193,-46],[-21,1163,-39],
];
// Rib and sternal ends of the seven separate cartilages on each side.
const ends=[
 [-48,1393,26,-23,1380,46],[-45,1359,61,-13,1358,73],[-48,1332,75,-16,1331,85],
 [-57,1295,88,-18,1306,93],[-78,1257,93,-20,1286,99],[-89,1225,90,-18,1271,105],
 [-104,1194,75,-7,1261,108],
];
// Only cartilage can stretch. The displacement increases linearly along its
// axis from zero at the medial end to the full offset at the bony rib.
function bridge(origin:Vector3,tip:Vector3){
 const axis=tip.clone().sub(origin);
 axis.divideScalar(axis.lengthSq());
 const weights=[axis.x,axis.y,axis.z,-axis.dot(origin)];
 const delta=new Vector3(),rest=new Vector3();
 return (medial:Matrix4,rib:Matrix4,m=new Matrix4())=>{
  m.copy(medial);
  delta.copy(tip).applyMatrix4(rib).sub(rest.copy(tip).applyMatrix4(medial));
  for(const [j,w] of weights.entries()){
   m.elements[4*j]+=delta.x*w;
   m.elements[4*j+1]+=delta.y*w;
   m.elements[4*j+2]+=delta.z*w;
  }
  return m;
 };
}
const sides=[1,-1].map(sign=>{
 const point=([x,y,z]:number[])=>new Vector3(x*sign,y,z).multiplyScalar(.001);
 return {sign,point,shoulder:point([-162,1390,-23]),heads:heads.map(point),
  ends:ends.map(pair=>bridge(point(pair.slice(3)),point(pair)))};
});

function around(p:Vector3,m:Matrix4){
 return m.setPosition(p.clone().sub(p.clone().applyMatrix4(m)));
}

// The same cage is used for single-axis, combined and linked movements.
// vertebra(0) is T12; the sternum carries the sternoclavicular joints.
export function poseThorax(out:Pose,vertebra:(i:number)=>Matrix4,volume=0){
 const lift=MathUtils.degToRad(-6*volume);
 const breast=out.breast=vertebra(8).clone();
 // The pump-handle pivot lies behind and above the manubrium. A mid-chest
 // pivot would pull the upper sternum backwards on inspiration.
 if(volume)breast.multiply(around(new Vector3(0,1.43,-.031),new Matrix4().makeRotationX(lift)));
 const pitch=Math.atan2(breast.elements[6],breast.elements[5]);
 for(const [side,{sign,shoulder,heads,ends}] of sides.entries()){
  // Leave the relaxed arms hanging when flexing the spine. The scapula
  // and clavicle still follow the chest, with contact at the glenoid.
  out[side?'restL':'restR']=around(shoulder.clone().applyMatrix4(breast),
   new Matrix4().makeRotationX(-pitch)).multiply(breast);
  const rise=new Matrix4().makeRotationX(lift).multiply(new Matrix4().makeRotationZ(MathUtils.degToRad(-sign*2.5*volume)));
  for(const [i,p] of heads.entries()){
   const level=11-i,base=vertebra(level);
   const rib=out[ribKeys[side*12+level]]=volume?base.clone().multiply(around(p,rise.clone())):base;
   if(i<ends.length)out[cartilageKeys[side*7+i]]=ends[i](breast,rib);
  }
 }
 return out;
}

export function carryThorax(joint:string,out:Pose){
 if(joint==='颈部')return out;
 return poseThorax(out,i=>joint==='腰椎'?out.s4:out['s'+(joint==='躯干'?i+5:i)]);
}

// The source ends at cartilage VII. Join VIII–X to the cartilage above
// using approximate anterior rib-end centres. XI and XII remain free.
// These teaching surfaces share the cartilage group's picking and controls.
export function costalMargins(parts:SourceSurface[]){
 const surface=(id:number)=>parts.find(p=>p.id==='FJ'+id);
 if(!surface(cartilage[0]))return [];
 const paths=[
  [[-105,1171,80],[-116,1165,60]],
  [[-111,1146,58],[-120,1137,33]],
  [[-116,1121,38],[-120,1112,14]],
 ];
 return sides.flatMap(({point},side)=>{
  const ribs=side?leftRibs:rightRibs;
  const {part,mesh:seventh}=surface(cartilage[side*7+6])!;
  let parent=seventh,origin=point([-84,1191,93]);
  return paths.map(([bend,end],i)=>{
   const number=8+i;
   const medial=parent,rib=surface(ribs[12-number])!.mesh;
   const mid=point(bend),tip=point(end),connect=bridge(origin,tip);
   const curve=new CatmullRomCurve3([origin,mid,tip]);
   const mesh=new Mesh(new TubeGeometry(curve,16,.0042-i*.00035,10,false),seventh.material.clone());
   mesh.matrixAutoUpdate=false;
   mesh.userData.skipFrame=seventh.userData.skipFrame;
   origin=mid;parent=mesh;
   return {part,mesh,update(){
    connect(medial.matrix,rib.matrix,mesh.matrix);
    mesh.matrixWorldNeedsUpdate=true;
   }};
  });
 });
}
