import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {muscleBorders} from './motion-appearance.ts';
import {costalMargins} from './motion-thorax.ts';
import {joints,type Joint} from './motion-data.ts';
import type {Models,Preview} from './motion-view.ts';
import {PointerTap} from './pointer-tap.ts';
import {areaAt,patches,referralSites,staticParts,skinId,showTract,type Area,type Side} from './rehab-data.ts';
import {sectionOf,sections,regions,type Section} from './rehab-body.ts';

export type Layer='体表'|'肌肉'|'牵涉痛';
export type Facing='正面'|'背面'|'左侧'|'右侧';
type MapState={
  layer:Layer;side:Side;areas:Area[];names:string[];target:string;section:Section|'全身';
 isolated:boolean;bones:boolean;opacity:number;cutaway:boolean;palette:Map<string,string>;
};
export type MapPick={area?:Area;side?:Side;name?:string};
export function muscleOpacity(name:string,target:string,names:string[],isolated:boolean,reference:number){
 return name===target?1:isolated?0:names.includes(name)?1:reference;
}

// Sample the picker's ellipsoids per fragment: triangles on the skin are
// sparse. A depth prepass keeps its far inner lining out of translucent views.
function surfaceLayer(body:T.BufferGeometry){
 const shell=new T.Mesh(body,new T.MeshDepthMaterial({colorWrite:false}));
 shell.renderOrder=1;
 const material=new T.MeshStandardMaterial({transparent:true,roughness:.87});
 const skin=new T.Mesh(body,material);
 // Pack right and left selection weights in w. Only the selected muscle's
 // referral sites need uniforms, keeping the fragment shader within WebGL2 limits.
 const centers=patches.map(([,x,y,z])=>new T.Vector4(x,y,z,0));
 const radii=patches.map(([,,,,a,b,c])=>new T.Vector4(a,b,c,0));
 const capacity=Math.max(...referralSites.map(s=>referralSites.filter(t=>s.name===t.name).length));
 const siteCenters=Array.from({length:capacity},()=>new T.Vector3());
 const siteRadii=siteCenters.map(()=>new T.Vector3(1,1,1));
 const count={value:0};
 const referral={value:false},side={value:0};
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{
   centers:{value:centers},radii:{value:radii},
   siteCenters:{value:siteCenters},siteRadii:{value:siteRadii},
   siteCount:count,referral,focusSide:side,
  });
  shader.vertexShader='varying vec3 surfacePoint;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\nsurfacePoint=position*1000.0;');
  shader.fragmentShader=`
   varying vec3 surfacePoint;
   uniform vec4 centers[${patches.length}], radii[${patches.length}];
   uniform vec3 siteCenters[${capacity}],siteRadii[${capacity}];
   uniform int siteCount;
   uniform bool referral;
   uniform float focusSide;
   float squareLength(vec3 v){return dot(v,v);}
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   vec3 pt=vec3(abs(surfacePoint.x),surfacePoint.yz);
   float marked=10.0,other=1.0,hot=0.0;
   for(int i=0;i<${patches.length};i++){
    float d=squareLength((pt-centers[i].xyz)/radii[i].xyz);
    float state=surfacePoint.x<0.0?centers[i].w:radii[i].w;
    if(state>0.0){
     if(d<marked)hot=state-1.0;
     marked=min(marked,d);
    }else other=min(other,d);
   }
   vec3 base=vec3(.81,.61,.47);
   float available=1.0-smoothstep(.55,1.0,min(marked,other));
   float fill=smoothstep(-.03,.075,other-marked);
   vec3 surface=referral?base:mix(base,vec3(.79,.43,.19),available);
   surface=mix(surface,mix(vec3(1.,.32,.022),vec3(1.,.56,.12),hot),fill);
   if(referral){
    float d=10.0;
    for(int i=0;i<siteCount;i++){
     d=min(d,squareLength((pt-siteCenters[i])/siteRadii[i]));
    }
    float tint=surfacePoint.x*focusSide>=0.0?1.0-smoothstep(.27,1.16,d):0.0;
    float edge=1.0-smoothstep(.025,.12,abs(other-marked));
    surface=mix(surface,vec3(.30,.14,.68),tint);
    surface=mix(surface,vec3(1.,.32,.022),edge);
    diffuseColor.a=max(mix(.28,.78,smoothstep(-90.,0.,pt.z)),max(.95*tint,.85*fill));
   }
   diffuseColor.rgb=surface;
  `);
 };
 return {skin,shell,paint(state:MapState,hovered?:MapPick){
  referral.value=state.layer==='牵涉痛';shell.visible=referral.value;
  side.value=state.side==='双侧'?0:state.side==='左侧'?1:-1;
  count.value=0;
  for(const {name,area,patch} of referralSites)if(state.target===name&&state.areas.includes(area)){
   siteCenters[count.value].fromArray(patch);
   siteRadii[count.value++].fromArray(patch,3);
  }
  patches.forEach(([area],i)=>{
   const chosen=state.areas.includes(area)||(state.areas.includes('整个肩部')&&sectionOf(area)==='肩部');
   const mask=(s:Side)=>chosen&&(state.side==='双侧'||state.side===s)?1:hovered?.side===s&&hovered.area===area?2:0;
   centers[i].w=mask('右侧');radii[i].w=mask('左侧');
  });
 }};
}
export const backMuscles=/背阔肌|多裂肌|腰方肌|冈上|冈下|圆肌|后束|菱形|斜方|肩胛提|肱三头|肘肌|腕伸|指伸|拇长伸|拇短伸|骨间背|夹肌|棘肌|最长|髂肋|回旋肌|头后|头上斜|头下斜|臀|梨状|孖肌|闭孔内|股方|股二头|半腱|半膜|腘肌|腓肠|比目鱼|跖肌|胫骨后/;
// The shoulder and hip rigs also contain the opposite limb, unlike the
// individual wrist and ankle rigs. Use their paired bones for static context.
const skeleton=new Map(sections.map(key=>{
 const joint:Joint=key==='肩部'||key==='肘与上臂'||key==='手腕'||key==='前臂'||key==='手与拇指'?'肩关节':
  ['大腿','小腿','脚踝','膝盖','足与脚趾','骨盆与髋'].includes(key)?'髋关节':regions[key].joints[0];
 return [key,new Set(joints[joint].parts.filter(p=>p.roles[0]==='骨骼').flatMap(p=>p.ids))] as const;
}));
export function createBodyMap(host:HTMLDivElement,models:Models,pick:(p:MapPick)=>void,preview:(p?:Preview)=>void){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.5:2));
 const canvas=renderer.domElement;
 host.appendChild(canvas);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,8);
 const controls=new OrbitControls(camera,canvas);
 controls.minZoom=.35;controls.maxZoom=15;
 const key=new T.DirectionalLight(0xfff9f4,1.95),rim=new T.DirectionalLight(0xe7f2ff,1.1);
 key.position.set(-2,3,4);rim.position.set(2,1,-3);
 scene.add(new T.HemisphereLight(0xffffff,0xcacfd3,1.65),key,rim);

 // Each renderer owns its geometry listeners; share only the immutable
 // buffers with the atlas so closing this view can release its GPU state.
 function geometry(id:string){
  const source=models.get(id)!;
  return new T.BufferGeometry().setIndex(source.index)
   .setAttribute('position',source.attributes.position).setAttribute('normal',source.attributes.normal);
 }
 const {skin,shell,paint}=surfaceLayer(geometry(skinId));
 scene.add(skin,shell);
 const surfaces=staticParts.filter(({id})=>models.has(id)).map(({part,id,left})=>({
  id,part,left,mesh:new T.Mesh(geometry(id),new T.MeshStandardMaterial({roughness:.76})),
 }));
 const margins=costalMargins(surfaces);
 const parts=[...surfaces,...margins.map(m=>({...m,id:'',left:false}))];
 const borders=muscleBorders(parts,renderer);
 for(const {mesh} of parts)scene.add(mesh);
 const labels=([-1,1] as const).map(sign=>{
  const tag=document.createElement('span');
  tag.className='r-side-label';tag.textContent=sign<0?'右侧':'左侧';host.appendChild(tag);
  return {tag,anchor:new T.Vector3(sign*.177,1.508,-.038)};
 });
 let state:MapState,span=.32,wide=.28,hovered:MapPick|undefined;
 function draw(){
  if(!state)return;
  if(state.layer!=='体表')borders.render(camera,true);
  renderer.render(scene,camera);
  const show=state.layer==='体表'&&(state.section==='全身'||state.section==='肩部')&&Math.abs(camera.position.z-controls.target.z)>.86;
  for(const {tag,anchor} of labels){
   tag.hidden=!show;
   if(!show)continue;
   const p=anchor.clone().project(camera);
   tag.style.left=`${(1+p.x)*50}%`;tag.style.top=`${(1-p.y)*50}%`;
  }
 }
 function project(){
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h);
  camera.top=Math.max(span,wide*h/w);camera.bottom=-camera.top;
  camera.right=camera.top*w/h;camera.left=-camera.right;
  camera.updateProjectionMatrix();draw();
 }
 function face(facing?:Facing){
  const {layer,side,target,areas,section}=state;
  const sign=side==='左侧'?1:-1,both=side==='双侧';
  const last=areas.at(-1),muscle=layer==='肌肉';
  const back=muscle?backMuscles.test(target):layer==='牵涉痛'
   ?referralSites.some(s=>s.name===target&&areas.includes(s.area)&&['肩后侧','肩胛骨周围','肩颈交界','肩顶部'].includes(s.area))
   :last==='肩后侧'||last==='肩胛骨周围';
  const lateral=!areas.includes('肩前侧')&&(areas.includes('肩外侧')||target==='冈上肌');
  const angle=muscle&&/前锯|中束/.test(target)?1.1:muscle?.32:layer==='牵涉痛'?(lateral?1.6:.5):0;
  const direction=new T.Vector3(both?0:sign*angle,layer==='牵涉痛'&&areas.includes('肩顶部')?1:.055,back?-1:1);
  if(section==='全身'&&layer==='体表'){
   controls.target.set(0,.855,0);span=.91;wide=.38;direction.set(0,0,1);
  }else if(section!=='肩部'||(muscle&&target==='背阔肌')){
   const box=new T.Box3();
   const region=patches.filter(([a])=>sectionOf(a)===section);
   function include(x:number,y:number,z:number,rx:number,ry:number,rz:number){
    for(const s of both?[-1,1]:[sign]){
     const mid=new T.Vector3(s*x,y,z).multiplyScalar(.001),d=new T.Vector3(rx,ry,rz).multiplyScalar(.001);
     box.expandByPoint(mid.clone().sub(d));box.expandByPoint(mid.add(d));
    }
   }
   if(layer==='体表')for(const [, ...p] of region)include(...p);
   else{
    for(const {part,mesh} of parts)if(part.name===target&&mesh.visible){
     if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
     box.union(mesh.geometry.boundingBox!);
    }
    if(layer==='牵涉痛')for(const s of referralSites)if(s.name===target&&areas.includes(s.area))include(...s.patch);
    if(muscle)for(const [a,...p] of region)if(areas.includes(a))include(...p);
   }
   if(box.isEmpty())for(const [, ...p] of region)include(...p);
   const size=box.getSize(new T.Vector3());
   box.getCenter(controls.target);
   const rear=muscle?backMuscles.test(target):/后|背|臀|膝窝|腿肚|中间/.test(last??'')||(!last&&section==='腰腹');
   const foot=section==='足与脚趾';
   const tilt=foot&&last!=='脚后跟'?(/底|足弓|脚掌|趾短屈|蚓状|拇展/.test(muscle?target:last??'')?-1.8:1.5):.04;
   const lateralView=section==='下颌'||/外侧|外踝/.test(last??'');
   direction.set(both?0:sign*(lateralView?1.8:.28),tilt,rear?-1:1);
   span=Math.max(.078,size.y*.6,size.z*(foot?.66:.43));
   wide=Math.max(.075,size.x*.62,size.z*.57);
  }else if(layer==='体表'){
   controls.target.set(0,1.431,-.03);span=.31;wide=.29;
  }else{
   const arm=/肱二头|肱三头|喙肱/.test(target);
   controls.target.set(both?0:sign*.126,arm&&muscle?1.254:1.352,-.025);
   span=arm&&muscle?.288:layer==='牵涉痛'?.221:both||/斜方|肩胛提|前锯/.test(target)?.25:.19;
   wide=both?.28:.18;
  }
  if(facing)direction.set(facing==='左侧'?1:facing==='右侧'?-1:0,0,facing==='正面'?1:facing==='背面'?-1:0);
  camera.position.copy(controls.target).addScaledVector(direction.normalize(),1.65);
  camera.zoom=1;controls.update();project();
 }
 function update(next:MapState,refocus=false){
  const changed=!state||state.layer!==next.layer||state.side!==next.side||state.section!==next.section||
   (next.layer==='肌肉'&&state.target!==next.target);
  state=next;hovered=undefined;
  skin.visible=state.layer!=='肌肉';
  paint(state);
  canvas.setAttribute('aria-label',state.layer==='体表'?'人体体表，点选位置或使用部位列表':`${state.side} · ${state.target} · ${state.layer}示意`);
  const bones=next.section==='全身'?undefined:skeleton.get(next.section);
  const tract=showTract(state.target,state.names,state.isolated);
  parts.forEach(({id,left,part,mesh},i)=>{
   const bone=part.roles[0]==='骨骼',chosen=part.name===state.target;
   const same=part.name==='膈肌'||state.side==='双侧'||(left?'左侧':'右侧')===state.side;
   const fascia=part.name==='髂胫束';
   const visible=state.layer==='肌肉'?(bone?state.bones&&bones?.has(id||'FJ3333'):same&&(fascia?tract:chosen||!state.isolated)):
    state.layer==='牵涉痛'&&!bone&&chosen&&same;
   const opacity=bone?.58:fascia?.78:muscleOpacity(part.name,state.target,state.names,state.isolated,state.opacity);
   mesh.visible=!!visible&&opacity>0;
   if(!mesh.visible)return;
   const mat=mesh.material;
   if(mat.transparent!==(opacity<1))mat.needsUpdate=true;
   mat.opacity=opacity;mat.transparent=opacity<1;mat.depthWrite=opacity===1;
   mat.color.set(bone?'#e1c99a':fascia?'#d1c1ac':state.layer==='牵涉痛'?'#029888':state.palette.get(part.name)!);
   borders.emphasize(i,chosen,false,state.layer==='肌肉'&&state.cutaway);
  });
  if(changed||refocus)face();else draw();
 }
 const ray=new T.Raycaster(),tap=new PointerTap();
 function hit(e:PointerEvent){
  const bounds=canvas.getBoundingClientRect();
  const x=e.clientX-bounds.left,y=e.clientY-bounds.top;
  ray.setFromCamera(new T.Vector2(2*x/bounds.width-1,1-2*y/bounds.height),camera);
  let item:MapPick={};
  if(state.layer==='体表'){
   const point=ray.intersectObject(skin,false)[0]?.point;
   if(point)item={area:areaAt(point.x,point.y,point.z),side:point.x<0?'右侧':'左侧'};
  }else if(state.layer==='肌肉'){
   const hits=ray.intersectObjects(parts.filter(p=>p.mesh.visible).map(p=>p.mesh),false);
   const found=(state.cutaway&&hits.find(h=>parts.find(p=>p.mesh===h.object)?.part.name===state.target))||
    hits.find(h=>!(h.object as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material.transparent)||hits[0];
   item.name=parts.find(p=>p.mesh===found?.object)?.part.name;
  }
  return {item,x,y};
 }
 function highlight(item?:MapPick){
  if(hovered?.area===item?.area&&hovered?.side===item?.side&&hovered?.name===item?.name)return;
  hovered=item;
  if(state.layer==='体表')paint(state,item);
  else parts.forEach(({part},i)=>borders.emphasize(i,part.name===state.target,part.name===item?.name,state.layer==='肌肉'&&state.cutaway));
  draw();
 }
 let hold=0;
 function clear(){
  clearTimeout(hold);preview();highlight();canvas.style.cursor='grab';
 }
 function identify(e:PointerEvent){
  const {item,x,y}=hit(e);
  const name=item.area?`${item.side} · ${item.area}`:item.name;
  preview(name?{name,x,y}:undefined);
  highlight(name?item:undefined);canvas.style.cursor=name?'pointer':'grab';
 }
 canvas.onpointerdown=e=>{
  clear();tap.down(e.pointerId,e.clientX,e.clientY,e.pointerType==='touch'?12:5);
  if(e.pointerType==='touch'&&e.isPrimary)hold=window.setTimeout(()=>{tap.cancel(e.pointerId);identify(e);},450);
 };
 canvas.onpointermove=e=>{
  tap.move(e.pointerId,e.clientX,e.clientY);
  if(e.pointerType==='mouse'&&!e.buttons)identify(e);
  else clearTimeout(hold);
 };
 canvas.onpointerup=e=>{
  clear();
  if(tap.up(e.pointerId,e.clientX,e.clientY)&&state.layer!=='牵涉痛')pick(hit(e).item);
 };
 canvas.onpointercancel=e=>{tap.cancel(e.pointerId);clear();};
 canvas.onpointerleave=clear;
 canvas.oncontextmenu=e=>e.preventDefault();
 controls.addEventListener('change',draw);
 const resize=new ResizeObserver(project);resize.observe(host);
 return {update,face,dispose(){
  clearTimeout(hold);resize.disconnect();controls.dispose();borders.dispose();
  for(const {mesh} of parts){mesh.material.dispose();mesh.geometry.dispose();}
  shell.material.dispose();skin.material.dispose();skin.geometry.dispose();
  renderer.dispose();renderer.forceContextLoss();canvas.remove();
  labels.forEach(l=>l.tag.remove());
 }};
}
