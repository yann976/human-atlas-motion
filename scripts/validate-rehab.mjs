import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {joints} from '../app/motion-data.ts';
import {focusedVisibility} from '../app/motion-view.ts';
import {rigName} from '../app/rehab-data.ts';
import {landmarks,muscleFunction} from '../app/muscle-guide.ts';
import {rehabMuscles,activities,activityNames,areas,areaAt,associations,demoRole,hasTrigger,references,referralSites,searchAreas,rehabModels,skinId,toggleArea,sectionAreas,sectionMoves,staticParts,patches} from '../app/rehab-data.ts';
import {sections} from '../app/rehab-body.ts';

const root=new URL('../public/',import.meta.url);
const atlas=JSON.parse(await readFile(new URL('models/atlas.json',root)));
const models=new Map(atlas.parts.map(p=>[p.id,p]));
for(const id of rehabModels)assert(models.has(id),`Missing anatomy model: ${id}`);
for(const joint of ['肩关节','肩胛带']){
 for(const p of joints[joint].parts){
  for(const id of p.ids){
   assert(rehabModels.has(id),`${joint} requires ${id}`);
   if(p.roles[0]==='骨骼')continue;
   const left=models.get(id==='FMA13358'?'FMA13359':id+'M');
    assert(rehabModels.has(left.id)&&/\bleft\b/i.test(left.name),`Missing left ${p.name}`);
   assert(left.bounds[1][0]>.01&&models.get(id).bounds[0][0]<-.01);
  }
 }
}

// Cast through both sides of the actual surface. Front and back may be
// different areas even at identical screen coordinates.
const skin=models.get(skinId);
const b=await readFile(new URL(atlas.chunks[skin.chunk].url.slice(1),root));
const geometry=new T.BufferGeometry();
geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(b.buffer,b.byteOffset+skin.positions,skin.vertexCount*3),3));
geometry.setIndex(new T.BufferAttribute(new Uint32Array(b.buffer,b.byteOffset+skin.indices,skin.indexCount),1));
const body=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
for(const side of [-1,1]){
 for(const [x,y,front,back] of [
  [80,1460,'肩颈交界','肩颈交界'],[160,1380,'肩前侧','肩后侧'],[215,1370,'肩外侧','肩外侧'],
   [80,1340,'胸前肋间','肩胛骨周围'],[220,1250,'上臂前侧','上臂后侧'],[70,1100,'腹部前侧','腰背两侧'],
   [80,460,'膝盖前面','膝窝'],[80,300,'小腿前面','小腿肚'],[80,675,'大腿前侧','大腿后侧'],
  [140,1430,'肩顶部','肩顶部'],
 ]){
  for(const z of [1,-1]){
   const ray=new T.Raycaster(new T.Vector3(side*x/1000,y/1000,z),new T.Vector3(0,0,-z));
   const hit=ray.intersectObject(body)[0];
   assert(hit,`No surface at ${x},${y}`);
    assert.equal(areaAt(...hit.point.toArray()),z>0?front:back,`${side*x},${y},${z}`);
  }
 }
}
assert.deepEqual(searchAreas('右肩膀靠近脖子的地方酸痛'),{side:'右侧',items:['肩颈交界']});
assert.deepEqual(searchAreas('左肩胛骨里面'),{side:'左侧',items:['肩胛骨周围']});
assert.deepEqual(searchAreas('双肩上方'),{side:'双侧',items:['肩顶部']});
assert.deepEqual(searchAreas('上臂外侧').items,['上臂外侧']);
assert.deepEqual(searchAreas('肩膀酸胀').items,areas);
assert.deepEqual(searchAreas('左脚腕外侧痛'),{side:'左侧',items:['外踝']});
assert.deepEqual(searchAreas('右腿膝盖外侧').items,['膝盖外侧']);
assert(searchAreas('手肘').items.includes('肘窝'));
assert(searchAreas('腰部').items.includes('后腰中间'));
const across=associations(['膝窝','小腿肚'],['弯膝','踮脚']);
assert.equal(across.filter(m=>m.name==='腓肠肌内侧头').length,1);
assert.equal(across.find(m=>m.name==='腓肠肌内侧头').coverage,2);
assert.deepEqual(toggleArea(['整个肩部'],'肩后侧'),['肩后侧']);
assert.deepEqual(toggleArea(['肩外侧','肩顶部'],'肩外侧'),['肩顶部']);

// Check that each literature overlay actually reaches its stated area on
// both sides, rather than being centred in empty space or another region.
const positions=geometry.getAttribute('position');
for(const side of [-1,1]){
 const hits=new Set();
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i);
  if(x*side>0)hits.add(areaAt(x,positions.getY(i),positions.getZ(i)));
 }
 assert.deepEqual(patches.map(([a])=>a).filter(a=>!hits.has(a)),[],`Unreachable skin regions on side ${side}`);
}
for(const {name,area,source,patch:[x,y,z,w,h,d]} of referralSites){
 const link=associations([area],[]).find(m=>m.name===name);
 assert(link?.reasons.some(r=>r.kind==='牵涉痛'&&r.area===area&&r.source===source));
 for(const side of [-1,1]){
  let overlap=0;
  for(let i=0;i<positions.count;i++){
   const a=positions.getX(i),b=positions.getY(i),c=positions.getZ(i);
   const dist=((side*a*1000-x)/w)**2+((b*1000-y)/h)**2+((c*1000-z)/d)**2;
   if(dist<.27&&areaAt(a,b,c)===area)overlap++;
  }
  assert(overlap>0,`${name} · ${area} misses skin on side ${side}`);
 }
}

assert.deepEqual(associations([],['耸肩']),[]);
const front=associations(['肩前侧'],['手臂向外转']);
assert.deepEqual(front.filter(r=>r.coverage).map(r=>r.name),['冈下肌','肩胛下肌']);
assert(front.some(r=>r.name==='肱二头肌长头'&&!r.coverage));
assert(!front.some(r=>r.name==='小圆肌'));
assert.deepEqual(front.find(m=>m.name==='肩胛下肌').reasons.map(r=>r.kind),['部位','反向']);
assert.deepEqual(front[0].reasons.map(r=>r.kind),['牵涉痛','动作']);
assert(front.filter(r=>r.coverage).every(r=>r.demos[0].label==='肩关节外旋'));
const lateral=associations(['肩外侧'],['从侧面抬手']);
assert.deepEqual(lateral.map(m=>m.name),['三角肌中束','冈上肌','冈下肌','小圆肌']);
assert(lateral.slice(2).every(m=>m.reasons.some(r=>r.kind==='稳定')));
assert(associations(['肩颈交界'],['手臂向外转']).every(r=>!r.coverage));
assert.deepEqual(associations(['肩颈交界'],['耸肩','从侧面抬手']).map(m=>m.coverage),[2,1,1]);
assert(associations(['肩后侧'],['手伸到背后']).some(m=>m.name==='冈下肌'&&m.coverage));
assert(!associations(['肩后侧'],['手臂向内转']).some(m=>m.name==='冈下肌'&&m.coverage));
assert.deepEqual(associations(['肩后侧'],['手臂横过胸前']).filter(m=>m.coverage).map(m=>m.name),['三角肌后束']);
const reach=associations(['肩后侧'],['手伸到背后','手臂向内转']);
assert.deepEqual(reach.filter(m=>m.coverage===2).map(m=>m.name).sort(),['大圆肌','背阔肌']);
assert.deepEqual(reach[0].demos.slice(0,reach[0].matchedCount).map(d=>d.label),['肩关节后伸','肩关节内旋']);
const mixed=associations(['肩前侧','肩后侧','上臂外侧'],['手臂向外转']).find(m=>m.name==='冈下肌');
assert.deepEqual(mixed.reasons.filter(r=>r.kind==='牵涉痛').map(r=>r.source),['elicited','report']);
assert.deepEqual(front.slice(0,3).map(m=>m.name),['冈下肌','三角肌前束','胸小肌']);
assert.deepEqual(front[2].reasons.map(r=>r.kind),['部位','牵涉痛']);
assert.deepEqual(associations(['肩后侧'],[]).filter(hasTrigger).map(m=>m.name),['三角肌后束','小圆肌','大圆肌']);
assert(!associations(['整个肩部'],[]).some(m=>m.reasons.some(r=>r.kind==='牵涉痛')));
for(const move of activityNames){
 assert(associations(['整个肩部'],[move]).length,`No overview for ${move}`);
 for(const d of activities[move]){
  for(const name of Object.keys(d.effects)){
   assert.notEqual(demoRole(name,d),'相关肌',`Unverified motion role: ${move} · ${name}`);
  }
 }
}
const names=new Set(),demos=new Set();
for(const area of areas){
 const byArea=associations([area],[]).map(m=>m.name);
 assert(byArea.length>0);
 for(const moves of [[],...activityNames.map(m=>[m])]){
  const items=associations([area],moves);
  if(area!=='整个肩部')assert(hasTrigger(items[0]),`Missing trigger references for ${area}`);
  if(area!=='整个肩部')assert.equal(items.length,byArea.length);
  const triggers=associations([area],[]).filter(hasTrigger);
  assert.deepEqual(new Set(items.slice(0,triggers.length).map(m=>m.name)),new Set(triggers.map(m=>m.name)));
  assert.equal(new Set(items.map(i=>i.name)).size,items.length);
  for(const {name,reasons,demos:links,matchedCount} of items){
   names.add(name);
   assert(byArea.includes(name),`Action alone added ${name} to ${area}`);
   assert(landmarks(name)&&muscleFunction(name)&&links.length,`Missing teaching content for ${name}`);
   assert(reasons.length&&reasons.every(r=>references[r.source]&&r.text&&r.label!==r.kind));
   assert(reasons.some(r=>r.area===area));
    assert.equal(!!matchedCount,reasons.some(r=>r.moves?.includes(moves[0])));
   assert.equal(new Set(links.map(d=>d.label)).size,links.length);
    if(matchedCount)assert(activities[moves[0]].some(d=>d.label===links[0].label));
   if(area==='整个肩部'||!reasons.some(r=>r.kind==='部位')){
    assert(links.slice(0,matchedCount).every(d=>demoRole(name,d)==='主动肌'));
   }
   for(const d of links){
    if(demoRole(name,d)==='拮抗肌'){
     assert(reasons.some(r=>r.kind==='反向'&&r.demo.label===d.label&&['stretch','behind','crossBody'].includes(r.source)));
    }else assert(['主动肌','协同肌','稳定肌'].includes(demoRole(name,d)),`${name} · ${d.label}`);
    demos.add(d.label);
   }
  }
 }
}
const covered=new Set();
const checkedLayers=new Set();
for(const section of sections){
 const picks=sectionAreas(section),moves=sectionMoves(section);
 for(const a of picks){
  const local=associations([a],[]);
  assert(local.length,a);
  assert.equal(searchAreas(a).items[0],a);
  for(const move of [[],...moves.map(m=>[m]),moves]){
   const items=associations([a],move);
   if(a!=='整个肩部')assert.deepEqual(new Set(items.map(i=>i.name)),new Set(local.map(i=>i.name)));
   for(const {name,demos:links,reasons} of items){
    names.add(name);
    assert(landmarks(name)&&muscleFunction(name)&&links.length,`${section} · ${a} · ${name}`);
    assert(reasons.every(r=>references[r.source]&&r.text));
    for(const left of [false,true])assert(staticParts.some(p=>p.part.name===name&&(p.left===left||name==='膈肌')),name);
    for(const d of links){
     assert(d.index>=0&&demoRole(name,d)!=='相关肌',`${a} · ${name} · ${d.label}`);
     covered.add(d.joint);demos.add(d.label);
     const key=d.label+':'+name;
     if(checkedLayers.has(key))continue;
     checkedLayers.add(key);
     const parts=joints[d.joint].parts,selected=rigName(name,d.joint);
     const clear=focusedVisibility(parts,[selected],true),solo=focusedVisibility(parts,[selected],false);
     assert.equal(clear[selected],1,key);
     assert.equal(solo[selected],1,key);
     for(const p of parts){
      if(p.roles[0]==='骨骼')assert.equal(solo[p.name],1,key);
      else if(p.name!==selected&&!['肌腱','筋膜'].includes(p.roles[0])){
       assert(clear[p.name]>0&&clear[p.name]<.2,`${key} blocked by ${p.name}`);
       assert.equal(solo[p.name],0,key);
      }
     }
    }
   }
  }
 }
 for(const move of moves){
  assert(associations(picks.filter(a=>a!=='整个肩部'),[move]).some(i=>i.coverage),`No functional link: ${move}`);
 }
}
assert.deepEqual(covered,new Set(Object.keys(joints)));
const hip=joints.髋关节.parts;
assert.equal(focusedVisibility(hip,['臀大肌'],false).髂胫束,1);
const deep=focusedVisibility(hip,['梨状肌','臀小肌'],false);
assert.deepEqual([deep.梨状肌,deep.臀小肌,deep.臀大肌,deep.髂胫束],[1,1,0,0]);
assert.equal(focusedVisibility(joints.踝关节.parts,['比目鱼肌'],false).跟腱,1);
assert.deepEqual(names,new Set(rehabMuscles.map(m=>m.name)));
console.log(`Rehab: ${covered.size} joints, ${patches.length} bilateral skin regions, ${Object.keys(activities).length} activities, ${names.size} muscle entries and ${demos.size} principle animations verified.`);
