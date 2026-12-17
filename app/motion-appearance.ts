import * as T from 'three';
import {colors,joints,type Joint,type PartSpec,type Role} from './motion-data.ts';
import {counterparts} from './motion-study.ts';

// Ordered by lightness. Stay within the functional hue even at the extremes.
const tones:Partial<Record<Role,string[]>>={
 主动肌:['#ae2635','#c83b37',colors.主动肌,'#ea6053','#f58476'],
 协同肌:['#b46a0c','#ce801a',colors.协同肌,'#f6b447','#ffce72'],
 拮抗肌:['#305395','#416cb3',colors.拮抗肌,'#619fdc','#89c2ed'],
 稳定肌:['#603989','#744c9d',colors.稳定肌,'#a17ac5','#bc99dc'],
 离心控制:['#973164','#af4076',colors.离心控制,'#d276a1','#ea95b9'],
 相关肌:['#795f60','#8c7371',colors.相关肌,'#b29a94','#c7b2a8'],
};

// Allocate contrasting tones to nearby structures in the rest pose. Do not
// recompute on camera, visibility or selection changes, or during animation.
export type ColorBounds=ReadonlyMap<string,{boundingBox:T.Box3|null;computeBoundingBox?():void}>;
export function roleColors(joint:Joint,models:ColorBounds|null,role:(p:PartSpec)=>Role,parts=joints[joint].parts){
 const result=new Map<string,string>();
 const groups=new Map<Role,{name:string;box:T.Box3;level:number}[]>();
 for(const part of parts){
  const {name}=part,r=role(part),palette=tones[r];
  if(!palette||!models){result.set(name,colors[r]);continue;}
  // Mirror only the colour allocation, never the mesh or the picking ID.
  // A different role on the opposite side has its own palette.
  const key=name.replace(/^[左右]/,'');
  const group=groups.get(r)??[];
  const twin=group.find(other=>other.name===key);
  if(twin){result.set(name,palette[twin.level]);continue;}
  const box=new T.Box3();
  for(const id of part.ids){
   const g=models.get(id)!;
   if(!g.boundingBox)g.computeBoundingBox?.();
   box.union(g.boundingBox!);
  }
  // Compare bilateral muscles in the same half of the body so proximity
  // has the same weight for mirrored movements.
  if(name.startsWith('左'))[box.min.x,box.max.x]=[-box.max.x,-box.min.x];
  const peers=counterparts(joint,name);
  const centre=box.getCenter(new T.Vector3());
  const neighbors=group.map(other=>{
   const distance=centre.distanceTo(other.box.getCenter(new T.Vector3()));
   const weight=(peers.includes(other.name)?5:box.intersectsBox(other.box)?2:1)/(.025+distance);
   return {level:other.level,weight};
  });
  const penalty=(level:number)=>neighbors.reduce((sum,n)=>sum+n.weight/(.12+(level-n.level)**2),0);
  const level=group.length?[0,4,2,1,3].reduce((a,b)=>penalty(a)<=penalty(b)?a:b):0;
  group.push({name:key,box,level});groups.set(r,group);
  result.set(name,palette[level]);
 }
 return result;
}

type Surface={part:PartSpec;mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>};

// Render visible structure IDs, sharing the animated geometry and depth-testing
// bones as occluders. Adjacent triangles of a single muscle share one ID.
export function muscleBorders(parts:Surface[],renderer:T.WebGLRenderer){
 const ids=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const mask=new T.Scene(),names=new Map<string,number>();
 const texel=new T.Vector2(1,1);
 const layers=parts.map(({part,mesh})=>{
  const muscle=!!tones[part.roles[0]];
  if(muscle&&!names.has(part.name))names.set(part.name,names.size+1);
  const id=(names.get(part.name)??0)/255;
  const material=new T.MeshBasicMaterial({color:new T.Color(id,0,0),side:mesh.material.side,toneMapped:false});
  const copy=new T.Mesh(mesh.geometry,material);
  copy.matrixAutoUpdate=false;mask.add(copy);
  const emphasis={value:0};
  // Optional shoulder cutaway: keep self-occlusion, but place the selected
  // muscle ahead of the context in both the ID pass and the colour pass.
  const foreground={value:false};
  function project(source:string){
   return 'uniform bool foreground;\n'+source.replace('#include <project_vertex>',`
    #include <project_vertex>
    if(foreground)gl_Position.z=mix(-gl_Position.w,gl_Position.z,0.01);`);
  }
  if(muscle)material.onBeforeCompile=shader=>{
   shader.uniforms.foreground=foreground;
   shader.vertexShader=project(shader.vertexShader);
  };
  if(muscle)mesh.material.onBeforeCompile=shader=>{
   shader.uniforms.foreground=foreground;
   shader.vertexShader=project(shader.vertexShader);
   shader.uniforms.structureMap={value:ids.texture};
   shader.uniforms.structureId={value:id};
   shader.uniforms.edgeStep={value:texel};
   shader.uniforms.emphasis=emphasis;
   shader.fragmentShader=`
    uniform sampler2D structureMap;
    uniform float structureId, emphasis;
    uniform vec2 edgeStep;
    float samePart(vec2 uv){
     return 1.0-step(0.002,abs(texture2D(structureMap,uv).r-structureId));
    }
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 uvEdge=gl_FragCoord.xy*edgeStep;
    vec2 d=edgeStep*(emphasis>0.0?2.0:1.0);
    float edge=samePart(uvEdge)*(1.0-
     samePart(uvEdge+vec2(d.x,0.0))*samePart(uvEdge-vec2(d.x,0.0))*
     samePart(uvEdge+vec2(0.0,d.y))*samePart(uvEdge-vec2(0.0,d.y)));
    vec3 stroke=emphasis>1.5?vec3(1.0,0.88,0.42):
                emphasis>0.5?vec3(0.0,0.62,0.52):outgoingLight*0.40;
    outgoingLight=mix(outgoingLight,stroke,edge);
    #include <opaque_fragment>`);
  };
  return {mesh,copy,emphasis,foreground};
 });
 return {
  emphasize(i:number,selected:boolean,hovered:boolean,cutaway=false){
   layers[i].emphasis.value=hovered?2:selected?1:0;
   layers[i].foreground.value=cutaway&&selected;
  },
  render(camera:T.Camera,solidOnly=false){
   const {width,height}=renderer.domElement;
   ids.setSize(width,height);texel.set(1/width,1/height);
   for(const {mesh,copy} of layers){
    copy.visible=mesh.visible&&(!solidOnly||!mesh.material.transparent);
    if(!copy.visible)continue;
    if(mesh.matrixAutoUpdate)mesh.updateMatrix();
    copy.matrix.copy(mesh.matrix);copy.matrixWorldNeedsUpdate=true;
   }
   renderer.setRenderTarget(ids);renderer.render(mask,camera);renderer.setRenderTarget(null);
  },
  dispose(){ids.dispose();layers.forEach(l=>l.copy.material.dispose());},
 };
}
