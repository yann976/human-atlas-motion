import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import type {Atlas,Part} from './anatomy';
import {layers,type LayerPart} from './layer-data';
import {PointerTap} from './pointer-tap';
import {geometryFor,readChunk,warmModels} from './model-store';

const muscleColors=['#923742','#b94d3b','#d06a4c','#ac3933'];
const nerveColors=['#c87515','#efb741','#dc5504','#a95216','#e24c12'];
export function layerView(host:HTMLElement,atlas:Atlas,items:LayerPart[],pick:(id:string)=>void,status:(text:string)=>void,retryable:(value:boolean)=>void){
 const renderer=new T.WebGLRenderer({antialias:true});
 const canvas=renderer.domElement;
 canvas.setAttribute('aria-label','原位解剖模型，拖动旋转，滚轮或双指缩放');
 host.appendChild(canvas);
 renderer.setClearColor('#edf2f2');
 renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.5:2));
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.002,20);
 const controls=new OrbitControls(camera,canvas);
 controls.minDistance=.025;controls.maxDistance=6;
 const light=new T.DirectionalLight(0xfffaf2,2.1);light.position.set(-2,3,4);
 camera.add(light);scene.add(camera,new T.HemisphereLight(0xffffff,0xd3d9e0,1.45));
 const abort=new AbortController(),signal=abort.signal;
 let frame=0;
 function draw(){
  if(!frame&&!signal.aborted)frame=requestAnimationFrame(()=>{frame=0;renderer.render(scene,camera)});
 }
 controls.addEventListener('change',draw);
 function fit(part?:Pick<Part,'bounds'>){
  const [lo,hi]=part?.bounds??[[-.34,0,-.15],[.34,1.72,.15]];
  const size=new T.Vector3().fromArray(hi).sub(new T.Vector3().fromArray(lo));
  const distance=(part?size.length()*1.32/Math.min(1,camera.aspect):Math.max(1.86,.76/camera.aspect))/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
  const dir=camera.position.clone().sub(controls.target).normalize();
  controls.target.fromArray(lo).addScaledVector(size,.5);
  camera.position.copy(controls.target).addScaledVector(dir,distance);controls.update();draw();
 }
 camera.position.z=3;
 function resize(){
  const {clientWidth:w,clientHeight:h}=host;if(!w||!h)return;
  const first=canvas.style.width==='';
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);
  if(first)fit();draw();
 }
 resize();const observer=new ResizeObserver(resize);observer.observe(host);
 const meshes=new Map<string,T.Mesh<T.BufferGeometry,T.MeshPhongMaterial>>();
 const ready=new Map<number,ArrayBuffer>(),pending=new Set<number>(),failed=new Set<number>();
 let opacity=new Map<string,number>(),selected='',lost=false;
 function createMesh({part,system,level}:LayerPart,buffer:ArrayBuffer){
  const color=system==='muscular'?muscleColors[level-1]:system==='nervous'?nerveColors[level-1]:layers[system][1];
  const material=new T.MeshPhongMaterial({color,specular:0x151515,shininess:18});
  if(system==='muscular')material.color.offsetHSL(0,0,(Number(part.id.replace(/\D/g,''))%5-2)*.026);
  const mesh=new T.Mesh(geometryFor(part,buffer),material);
  mesh.userData.baseColor=material.color.clone();
  mesh.name=part.id;mesh.matrixAutoUpdate=false;scene.add(mesh);meshes.set(part.id,mesh);
  return mesh;
 }
 function update(){
  const needed=new Set<number>();
  for(const item of items){
   const {part}=item,alpha=opacity.get(part.id);
   let mesh=meshes.get(part.id);
   if(!alpha){if(mesh)mesh.visible=false;continue}
   if(!mesh){
    const buffer=ready.get(part.chunk);
    if(!buffer){needed.add(part.chunk);continue}
    mesh=createMesh(item,buffer);
   }
   mesh.visible=true;
   const m=mesh.material;
   if(part.id===selected)m.color.set('#059e93');
   else m.color.copy(mesh.userData.baseColor);
   if(m.transparent!==(alpha<1)){m.transparent=alpha<1;m.depthWrite=!m.transparent;m.needsUpdate=true}
   m.opacity=alpha;mesh.renderOrder=item.system==='integumentary'?10:0;
  }
  draw();
  const missing=[...needed].filter(i=>failed.has(i)).length;
  if(!needed.size&&meshes.size)void warmModels(atlas);
  retryable(!lost&&missing>0);
  status(lost?'三维视图中断，等待恢复':missing?`${missing} 个分片加载失败`:needed.size?`正在加载 · ${needed.size} 个分片`:'');
  for(const chunk of needed){
   if(pending.size>=2)break;
   if(!pending.has(chunk)&&!failed.has(chunk))void load(chunk);
  }
 }
 async function load(chunk:number){
  pending.add(chunk);
  try{
   const buffer=await readChunk(atlas.chunks[chunk],signal);
   if(!signal.aborted)ready.set(chunk,buffer);
  }catch(e){
   if(!signal.aborted){failed.add(chunk);console.warn(atlas.chunks[chunk].url,e)}
  }finally{
   pending.delete(chunk);
   if(!signal.aborted)update();
  }
 }
 const tap=new PointerTap(),ray=new T.Raycaster();
 canvas.addEventListener('pointerdown',e=>tap.down(e.pointerId,e.clientX,e.clientY,e.pointerType==='touch'?10:4),{signal});
 canvas.addEventListener('pointermove',e=>tap.move(e.pointerId,e.clientX,e.clientY),{signal});
 canvas.addEventListener('pointercancel',e=>tap.cancel(e.pointerId),{signal});
 canvas.addEventListener('pointerup',e=>{
  if(!tap.up(e.pointerId,e.clientX,e.clientY))return;
  const r=canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
  const hits=ray.intersectObjects([...meshes.values()].filter(m=>m.visible),false);
  pick((hits.find(h=>opacity.get(h.object.name)===1)??hits[0])?.object.name??'');
 },{signal});
 canvas.addEventListener('webglcontextlost',()=>{lost=true;update()},{signal});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;update()},{signal});
 return {
  retry(){failed.clear();update()},
  show(next:Map<string,number>,id:string){opacity=next;selected=id;update()},fit,
  fitGroup(parts:Part[]){
   const box=new T.Box3();
   for(const part of parts)for(const point of part.bounds)box.expandByPoint(new T.Vector3().fromArray(point));
   if(box.isEmpty())return fit();
   if(box.max.y-box.min.y>1.45)return fit();
   fit({bounds:[box.min.toArray(),box.max.toArray()]});
  },
  face(x:number,z:number){const d=controls.getDistance();camera.position.copy(controls.target).addScaledVector(new T.Vector3(x,0,z),d);controls.update();draw()},
  dispose(){abort.abort();observer.disconnect();controls.dispose();cancelAnimationFrame(frame);for(const m of meshes.values()){m.geometry.dispose();m.material.dispose()}renderer.dispose();renderer.forceContextLoss();canvas.remove()}
 };
}
