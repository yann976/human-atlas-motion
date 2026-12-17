import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {colors,joints,type Joint,type PartSpec} from './motion-data.ts';
import {muscleBorders} from './motion-appearance.ts';
import {landmarks} from './muscle-guide.ts';
import {localFrame,transforms,viewingDirection,patellaRatio,extensorWeight} from './motion-rig.ts';
import {rigParts} from './motion-skin.ts';
import {completeAttachments} from './attachment-reconstruction.ts';
import {costalMargins} from './motion-thorax.ts';
import type {MotionRange} from './motion-range.ts';
import {courseDirection,courseRig,type CoursePlan} from './course-view.ts';

export type Models=Map<string,T.BufferGeometry>;
export type SourceSurface={id:string;part:PartSpec;mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>};
export type Visibility=Record<string,number>;
export function opacityFor(part:PartSpec,visibility:Visibility){
 return visibility[part.name]??1;
}

// Keep the anatomical connection in view even when all other tissue is hidden.
export function focusedVisibility(parts:PartSpec[],selected:string[],ghost:boolean){
 const next:Visibility={};
 const keepBones=parts.some(p=>selected.includes(p.name)&&p.roles[0]!=='骨骼');
 for(const p of parts){
  const attached=selected.some(name=>{
   if(p.name==='屈肌支持带')return landmarks(name)?.slice(0,2).some(text=>text.includes('屈肌支持带'));
   if(name.startsWith('左')!==p.name.startsWith('左'))return false;
   return (p.name.endsWith('跟腱')&&/^[左右]?(腓肠肌|比目鱼肌)/.test(name))||
    (p.name.endsWith('髂胫束')&&/^[左右]?(阔筋膜张肌|臀大肌)$/.test(name));
  });
  const keep=selected.includes(p.name)||(keepBones&&p.roles[0]==='骨骼')||attached;
  next[p.name]=keep?1:ghost?.12:0;
 }
 return next;
}

// Bind in the atlas's rest coordinates. Muscle deformation and patellar
// tracking are schematic, not measurements of activation or joint mechanics.
function bind(source:T.BufferGeometry,part:PartSpec,joint:Joint){
 const {axis,pivot,max}=joints[joint];
 const rest=source.getAttribute('position');
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',rest.clone());
 geometry.setIndex(source.index!.clone());
 geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({roughness:.72}));
 const {binding}=part;
 const weights=new Float32Array(rest.count);
 if(binding==='quadriceps'||binding==='calf'||Array.isArray(binding)){
  for(let i=0;i<weights.length;i++){
   const y=rest.getY(i);
   if(binding==='calf')weights[i]=T.MathUtils.smoothstep(y,.28,.47);
   else weights[i]=binding==='quadriceps'?extensorWeight(y):1-T.MathUtils.smoothstep(y,...binding);
  }
 }
 const point=new T.Vector3(),correction=new T.Vector3(),origin=new T.Vector3();
 const calfAnchor=new T.Vector3(0,.47,-.052).sub(pivot);
 const twistAxis=new T.Vector3(0,1,0),twistOrigin=new T.Vector3(-.077,.44,-.023);
 function pose(angle:number,twist=0){
  if(binding==='fixed')return;
  const radians=T.MathUtils.degToRad(angle);
  if(binding==='moving'||binding==='patella'){
   mesh.quaternion.setFromAxisAngle(axis,radians*(binding==='patella'?patellaRatio:1));
    mesh.position.copy(pivot).applyQuaternion(mesh.quaternion).negate().add(pivot);
    if(twist&&binding==='moving'){
     const rotation=new T.Quaternion().setFromAxisAngle(twistAxis,twist);
     mesh.position.add(point.copy(twistOrigin).applyQuaternion(rotation).negate().add(twistOrigin).applyQuaternion(mesh.quaternion));
     mesh.quaternion.multiply(rotation);
    }
   return;
  }
  // Slide the calf along the moving lower leg instead of twisting it through
  // the tibia. Distribute the fixed femoral anchor's offset over the belly.
  if(binding==='calf'){
   correction.copy(calfAnchor).applyAxisAngle(axis,radians).negate().add(calfAnchor);
  }
  const position=geometry.getAttribute('position');
  for(let i=0;i<rest.count;i++){
   point.fromBufferAttribute(rest,i);
    const y=point.y;
    if(twist){
     // The patella tracks the femur; only the fibres below it follow tibial rotation.
     const tibial=binding==='quadriceps'?1-T.MathUtils.smoothstep(y,.430,.444)
      :binding==='calf'?1-weights[i]:weights[i];
     point.sub(twistOrigin).applyAxisAngle(twistAxis,twist*tibial).add(twistOrigin);
    }
   if(binding==='calf'){
    const proximal=T.MathUtils.smoothstep(y,.443,.47);
    point.sub(pivot).applyAxisAngle(axis,radians).add(pivot).addScaledVector(correction,weights[i]);
    if(proximal)point.lerp(origin.fromBufferAttribute(rest,i),proximal);
   }else point.sub(pivot).applyAxisAngle(axis,radians*weights[i]).add(pivot);
    if(part.name.startsWith('肱二头肌')||part.name==='肱肌'){
     const long=part.name.startsWith('肱二头肌');
    const belly=T.MathUtils.smoothstep(y,1.09,1.16)*(1-T.MathUtils.smoothstep(y,1.19,long?1.36:1.29));
    point.z+=belly*(long?.032:.019)*angle/max;
    point.y+=belly*.012*angle/max;
   }
   position.setXYZ(i,point.x,point.y,point.z);
  }
  position.needsUpdate=true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
 }
 return {mesh,part,pose};
}

export function createRig(models:Models,joint:Joint,selected?:Set<PartSpec>){
 const config=joints[joint];
 const standard=joint==='肘关节'||joint==='膝关节';
 const source=selected?config.parts.filter(p=>p.roles[0]==='骨骼'&&!p.reference||selected.has(p)||
  (p.name==='肱二头肌长头'&&[...selected].some(q=>q.name==='肱二头肌短头'))||
  (p.name==='尺侧腕屈肌肱骨头'&&[...selected].some(q=>q.name==='尺侧腕屈肌尺骨头'))):config.parts;
 const parts=standard?source.flatMap(part=>part.ids.map(id=>({id,...bind(models.get(id)!,part,joint)})))
  :rigParts(joint,source,models,!!selected);
 const complete=completeAttachments(parts);
 function apply(index:number,angle:number,bonesOnly=false){
  const matrices=standard?null:transforms(joint,index,angle);
  for(const p of parts){
   if(bonesOnly&&p.part.roles[0]!=='骨骼')continue;
   if('apply' in p)p.apply(matrices!);
   else if(index>=2)p.pose(65,T.MathUtils.degToRad(index===2?angle:-angle));
   else p.pose(angle);
  }
  if(!bonesOnly)complete();
 }
 return {parts,apply,standard,complete};
}

export interface Preview {name:string;x?:number;y?:number}
type ViewOptions={plan?:CoursePlan;mirror?:boolean;solidOutline?:boolean};
export function createView(host:HTMLDivElement,models:Models,joint:Joint,onPick:(name:string)=>void,onPreview:(preview?:Preview)=>void,{plan,mirror,solidOutline}:ViewOptions={}){
 const config=joints[joint];
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer: coarse)').matches?1.5:2));
 const canvas=renderer.domElement;
  canvas.setAttribute('aria-label',`${joint}三维模型，拖动旋转，点击选择结构`);
 host.appendChild(canvas);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
 const orbit=new OrbitControls(camera,canvas);
 orbit.target.copy(config.target);
 camera.position.copy(orbit.target).add(new T.Vector3(-1,.06,.16));
  orbit.minZoom=.05;orbit.maxZoom=6;
 orbit.update();orbit.saveState();
 const light=new T.DirectionalLight(0xfff8ef,2.25);
 light.position.set(-2,3,4);
 scene.add(new T.HemisphereLight(0xffffff,0xd8dde3,1.6),light);
  const rig=plan?courseRig(models,plan,createRig):createRig(models,joint);
  const margins=costalMargins(rig.parts);
  const sources=[...rig.parts,...margins];
  // Keep the rig and attachment anchors in their original frame. Reflect
  // only the rendered surfaces, before picking, framing and tracing.
  const reflection=new T.Matrix4().makeScale(-1,1,1);
  const parts=mirror?sources.map(({part,mesh})=>{
   const copy=new T.Mesh(mesh.geometry,mesh.material);
   copy.matrixAutoUpdate=false;copy.userData=mesh.userData;
   return {mesh:copy,part};
  }):sources;
  function apply(index:number,angle:number,bonesOnly=false){
   rig.apply(index,angle,bonesOnly);
   for(const margin of margins)margin.update();
   if(mirror)parts.forEach(({mesh},i)=>{
    const src=sources[i].mesh;
    if(src.matrixAutoUpdate)src.updateMatrix();
    mesh.matrix.multiplyMatrices(reflection,src.matrix);
    mesh.matrixWorldNeedsUpdate=true;
   });
  }
  parts.forEach(({mesh})=>scene.add(mesh));
  const borders=muscleBorders(parts,renderer);
  const reference=new T.MeshBasicMaterial({color:0x426b83,transparent:true,opacity:.21,depthWrite:false});
  const ghosts=parts.filter(p=>p.part.roles[0]==='骨骼').map(({mesh,part})=>{
   const copy=new T.Mesh(mesh.geometry,reference);
   copy.visible=false;copy.matrixAutoUpdate=false;scene.add(copy);
   return {mesh,copy,start:new T.Matrix4()};
  });
  function startPose(range:MotionRange,from:number){
   const pose=range.pose(from);
   apply(pose.index,pose.angle,true);
   for(const g of ghosts){
    g.mesh.updateMatrixWorld(true);g.start.copy(g.mesh.matrixWorld);
   }
  }
  const draw=()=>{borders.render(camera,solidOutline);renderer.render(scene,camera);};
 orbit.addEventListener('change',draw);
  let span=config.half,wide=config.half*.64;
  const project=()=>{
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h);
   const half=Math.max(span,wide*h/w);
  camera.top=half;camera.bottom=-half;camera.left=-half*w/h;camera.right=-camera.left;
  camera.updateProjectionMatrix();draw();
  };
  const resize=new ResizeObserver(project);
 resize.observe(host);
 const ray=new T.Raycaster(),start=new T.Vector2();
  let foreground:string|undefined;
  function hitAt(x:number,y:number){
  const r=canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera);
  const hits=ray.intersectObjects(parts.filter(p=>p.mesh.visible).map(p=>p.mesh));
   const hit=(foreground&&hits.find(h=>parts.find(p=>p.mesh===h.object)?.part.name===foreground))||
    hits.find(h=>h.object instanceof T.Mesh&&!h.object.material.transparent)||hits[0];
  const part=parts.find(p=>p.mesh===hit?.object)?.part;
  return part&&{name:part.name,x:x-r.left,y:y-r.top};
 }
 let press:number|undefined,hold=0,hoverFrame=0,lastHit=0;
 let pointer:T.Vector2|undefined,lastPreview:Preview|undefined;
 function preview(next?:Preview){
  if(next?.name===lastPreview?.name&&next?.x===lastPreview?.x&&next?.y===lastPreview?.y)return;
  lastPreview=next;onPreview(next);
 }
 function hover(){
  hoverFrame=0;
  if(pointer){lastHit=performance.now();preview(hitAt(pointer.x,pointer.y));}
 }
 function cancel(){
  clearTimeout(hold);press=undefined;pointer=undefined;preview();
 }
 canvas.onpointerdown=e=>{
  cancel();
  if(!e.isPrimary||e.button!==0)return;
  press=e.pointerId;start.set(e.clientX,e.clientY);
  if(e.pointerType==='touch')hold=window.setTimeout(()=>{
   press=undefined;
   preview(hitAt(start.x,start.y));
  },450);
 };
 canvas.onpointermove=e=>{
  if(e.pointerType==='mouse'&&!e.buttons){
   pointer=new T.Vector2(e.clientX,e.clientY);
   if(!hoverFrame)hoverFrame=requestAnimationFrame(hover);
  }else if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>7)cancel();
 };
 canvas.onpointerup=e=>{
  const tap=press===e.pointerId&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<=7;
  cancel();
  const hit=tap&&hitAt(e.clientX,e.clientY);
  if(hit)onPick(hit.name);
 };
 canvas.onpointerleave=canvas.onpointercancel=cancel;
 canvas.oncontextmenu=e=>e.preventDefault();
  let previous=NaN,lastStart=NaN,lastKey='';
  const guide=new T.Group();
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x006f9a,depthTest:false}));
  const axis=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xcb6814,depthTest:false}));
  const radii=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:0x006f9a,transparent:true,opacity:.6,depthTest:false}));
  const marker=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial({color:0x005b85,depthTest:false}));
  const arrow=new T.Mesh(new T.ConeGeometry(1,2.6,16),marker.material);
  guide.add(line,axis,radii,marker,arrow);scene.add(guide);
  guide.visible=false;
  for(const child of guide.children)child.renderOrder=5;
  let curve:T.CatmullRomCurve3;
  const pathBounds=new T.Box3();
  let defaultSpan=span,defaultWide=wide;
  // Fit the entire path, not just the initial posture. Do this once per
  // movement so pauses, visibility edits and playback never move the camera.
  function frame(range:MotionRange){
   const index=range.positive;
   const action=config.actions[index];
   const dir=plan?courseDirection(plan):viewingDirection(joint,action.name).normalize();
   if(mirror)dir.x*=-1;
   const {minY,maxY}=plan??localFrame(joint,index);
   pathBounds.makeEmpty();
   const right=new T.Vector3().crossVectors(camera.up,dir).normalize(),up=new T.Vector3().crossVectors(dir,right);
   const box=new T.Box3(),p=new T.Vector3();
   const samples=range.circle?16:8;
   const matrices=new Map<T.Mesh,T.Matrix4[]>(),initial=new T.Vector3();
   let best=-1,tracked:{mesh:T.Mesh;i:number}|undefined;
   for(let k=0;k<=samples;k++){
    const pose=range.pose(range.min+(range.max-range.min)*k/samples);
    apply(pose.index,pose.angle,true);
    for(const {mesh,part} of parts){
     if(part.roles[0]!=='骨骼')continue;
     if(mesh.userData.skipFrame)continue;
     mesh.updateMatrixWorld(true);
     if(!k)matrices.set(mesh,[]);
     const path=matrices.get(mesh)!;
     path.push(mesh.matrixWorld.clone());
     // Static context was already included in the first sample. Keep the
     // transforms for the trace but avoid projecting its vertices again.
     if(k&&mesh.matrixWorld.equals(path[0]))continue;
     const positions=mesh.geometry.getAttribute('position');
     for(let i=0;i<positions.count;i++){
      p.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
      if(p.y<minY||p.y>maxY)continue;
      pathBounds.expandByPoint(p);
      if(!tracked)tracked={mesh,i}; // isometric holds have no moving landmark
      // Track a visible bone landmark with a large projected excursion.
      if(plan?k>0:k===(range.circle?samples/2:samples)){
       initial.fromBufferAttribute(positions,i).applyMatrix4(path[0]).sub(p).projectOnPlane(dir);
       if(initial.lengthSq()>best){
        best=initial.lengthSq();
        tracked={mesh,i};
       }
      }
      p.set(p.dot(right),p.dot(up),p.dot(dir));box.expandByPoint(p);
     }
    }
   }
   const c=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
   span=Math.max(.025,size.y*.56,size.z*.36);wide=Math.max(.025,size.x*.56);
   defaultSpan=span;defaultWide=wide;
   if(!tracked)throw new Error(`缺少运动参照点：${joint}`);
   const {mesh,i}=tracked;
   const track=matrices.get(mesh)!.map(m=>new T.Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'),i).applyMatrix4(m));
   curve=new T.CatmullRomCurve3(track,false,'catmullrom');
   line.geometry.setFromPoints(curve.getPoints(96));line.geometry.computeBoundingSphere();
   marker.scale.setScalar(span*.019);arrow.scale.setScalar(span*.032);
   // Only draw an axis for fixed-axis examples. Compound motion may have
   // a changing centre and cannot be inferred from a circular-looking path.
   axis.visible=radii.visible=false;
   if(!plan&&!range.circle&&(['肘关节','膝关节','腕关节','踝关节','前臂'].includes(joint)||
      (joint==='肩关节'&&action.name.endsWith('旋')))){
    const a=track[0],u=track[samples/2].clone().sub(a),v=track[samples].clone().sub(a);
    const normal=new T.Vector3().crossVectors(u,v);
    if(normal.lengthSq()>1e-14){
     const centre=v.clone().cross(normal).multiplyScalar(u.lengthSq())
      .addScaledVector(normal.clone().cross(u),v.lengthSq()).multiplyScalar(.5/normal.lengthSq()).add(a);
     radii.geometry.setFromPoints([a,centre,track[samples]]);
     radii.geometry.computeBoundingSphere();radii.computeLineDistances();
     radii.material.dashSize=span*.035;radii.material.gapSize=span*.025;
     radii.visible=true;
     normal.normalize().multiplyScalar(span*.6);
     axis.geometry.setFromPoints([centre.clone().sub(normal),centre.clone().add(normal)]);
     axis.geometry.computeBoundingSphere();axis.visible=true;
    }
   }
   orbit.target.copy(right).multiplyScalar(c.x).addScaledVector(up,c.y).addScaledVector(dir,c.z);
   camera.position.copy(orbit.target).addScaledVector(dir,1.5);camera.zoom=1;
   orbit.update();orbit.saveState();project();
  }
  return {
   reset(){
    span=defaultSpan;wide=defaultWide;
    orbit.reset();project();
   },
   focus(center:T.Vector3,direction:T.Vector3,half:number){
    orbit.target.copy(center);
    camera.position.copy(center).addScaledVector(direction.clone().normalize(),1.5);
    span=wide=half;
    camera.zoom=1;orbit.update();project();
   },
  // Fit the current pose without changing visibility or the saved joint view.
  overview(selected?:string[]){
   const box=new T.Box3(),p=new T.Vector3(),matrix=new T.Matrix4();
   camera.updateMatrixWorld();
   for(const {mesh,part} of parts){
    if(!mesh.visible||(selected&&!selected.includes(part.name)))continue;
    matrix.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);
    const v=mesh.geometry.getAttribute('position');
    for(let i=0;i<v.count;i++)box.expandByPoint(p.fromBufferAttribute(v,i).applyMatrix4(matrix));
   }
   if(box.isEmpty())return;
   const size=box.getSize(new T.Vector3());
   const shift=box.getCenter(p);
   shift.z=0;shift.applyQuaternion(camera.quaternion);
   orbit.target.add(shift);camera.position.add(shift);
   const fill=selected?.58:.85;
   camera.zoom=T.MathUtils.clamp(fill*Math.min(2*camera.right/size.x,2*camera.top/size.y),orbit.minZoom,orbit.maxZoom);
   camera.updateProjectionMatrix();orbit.update();draw();
  },
   face(direction:number){
    // Rotating a side-view crop in place can cut off the opposite shoulder
    // or fingertips. Fit the whole sampled path on each anatomical plane.
    if(pathBounds.isEmpty())return;
    const size=pathBounds.getSize(new T.Vector3());
    pathBounds.getCenter(orbit.target);
    span=Math.max(.025,size.y*.56,(direction===0?size.x:size.z)*.36);
    wide=Math.max(.025,(direction===0?size.z:size.x)*.56);
    camera.position.copy(orbit.target).add(new T.Vector3(direction===0?(mirror?1.5:-1.5):0,0,direction*1.5));
    camera.zoom=1;orbit.update();project();
  },
    update(angle:number,selected:string[],visibility:Visibility,compare:boolean,range:MotionRange,phase:ReturnType<MotionRange['phase']>,palette:Map<string,string>,trace:boolean,hovered?:string,cutaway=false){
    foreground=cutaway?selected[0]:undefined;
    const changed=lastKey!==range.key;
    if(changed)frame(range);
    if(changed||phase.from!==lastStart)startPose(range,phase.from);
    if(changed||previous!==angle||phase.from!==lastStart){
     const pose=range.pose(angle);
     apply(pose.index,pose.angle);
    }
    lastKey=range.key;
    guide.visible=trace;
    if(trace){
     const reverse=phase.backward,t=reverse ? .12 : .88;
     curve.getPoint((angle-range.min)/(range.max-range.min),marker.position);
     curve.getPoint(t,arrow.position);
     arrow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),curve.getTangent(t).multiplyScalar(reverse?-1:1));
    }
    for(const [i,{part,mesh}] of parts.entries()){
    const opacity=opacityFor(part,visibility);
    const shared=mesh.userData.shared;
    if(shared)mesh.geometry.setDrawRange(0,palette.has(shared.owner)&&(visibility[shared.owner]??1)>=opacity?shared.original:Infinity);
    mesh.visible=opacity>0;
    const mat=mesh.material;
    const chosen=selected.includes(part.name),highlight=hovered===part.name;
    const muscle=!['骨骼','肌腱','筋膜'].includes(part.roles[0]);
    borders.emphasize(i,chosen,highlight,cutaway);
    mat.color.set(chosen&&!muscle?colors.选中:palette.get(part.name)!);
    if(hovered&&muscle&&!highlight)mat.color.multiplyScalar(.64);
    mat.emissive.setHex(highlight?0x49370f:0);
    if(mat.transparent!==(opacity<1))mat.needsUpdate=true;
    mat.transparent=opacity<1;mat.opacity=opacity;mat.depthWrite=opacity===1;
   }
    for(const g of ghosts){
     g.mesh.updateMatrixWorld(true);
     g.copy.visible=compare&&g.mesh.visible&&!g.mesh.matrixWorld.equals(g.start);
     if(g.copy.visible){g.copy.matrix.copy(g.start);g.copy.matrixWorldNeedsUpdate=true;}
    }
    previous=angle;lastStart=phase.from;draw();
    if(pointer&&!hoverFrame&&performance.now()-lastHit>90)hover();
  },
  dispose(){
    clearTimeout(hold);cancelAnimationFrame(hoverFrame);borders.dispose();
    resize.disconnect();orbit.dispose();reference.dispose();
    for(const obj of [line,axis,radii,marker,arrow])obj.geometry.dispose();
    line.material.dispose();axis.material.dispose();radii.material.dispose();marker.material.dispose();
   parts.forEach(({mesh})=>{mesh.geometry.dispose();mesh.material.dispose();});
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  }
 };
}
