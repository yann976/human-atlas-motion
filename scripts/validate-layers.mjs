import assert from 'node:assert/strict';
import atlas from '../public/models/atlas.json' with {type:'json'};
import {organGroups,layerParts,systems,layers,changeDepth,initialStack,visibleStack,focusOpacity} from '../app/layer-data.ts';
const original=structuredClone(atlas.parts);
const items=layerParts(atlas),pairs=new Map();
let stack=initialStack();
const lung=organGroups(atlas).find(g=>g.label==='左肺');
assert(lung.ids.length>100);
const found=new Set(items.filter(x=>x.search.includes('左肺')).map(x=>x.part.id));
assert(lung.ids.every(id=>found.has(id)));
const bones=visibleStack(items,stack);
const neural=items.filter(x=>x.system==='nervous');
assert.equal(neural.length,255);
for(const [id,label,level] of [['FJ4426','脊髓神经组织',4],['FJ4258','左尺神经',5],['FJ3671','左甲状腺叶',2],['FMA49001','右咬肌浅部',4]]){
 const item=items.find(x=>x.part.id===id);
 assert.equal(item.label,label);assert.equal(item.level,level);
}
const byId=new Map(items.map(x=>[x.part.id,x.search]));
for(const c of atlas.concepts)for(const id of c.elements)assert(byId.get(id).includes(c.id.toLowerCase()),c.id);
const skull=items.find(x=>x.label==='额骨').part.id;
const optic=neural.find(x=>x.label==='左视神经').part.id;
const combined=visibleStack(items,changeDepth(stack,items,'nervous',3));
const focused=focusOpacity(items,combined,'nervous');
assert.equal(focused.get(optic),1);
assert(focused.get(skull)<.2);
assert.equal(combined.get(skull),1);
assert(!focused.has('FJ2810'));
assert(focusOpacity(items,combined,'nervous',optic).get(neural.find(x=>x.label==='右视神经').part.id)<.1);
for(const {part,system,level} of items){
 const name=part.name.toLowerCase().replace(/\b(left|right) /g,'');
 if(pairs.has(name))assert.deepEqual([system,level],pairs.get(name),name);
 pairs.set(name,[system,level]);
 if(bones.has(part.id))assert.doesNotMatch(name,/tibialis|fibularis|iliotibial|subscapularis|levator|gingiva|skin/);
}
for(const [name,system,level] of [['gluteus minimus','muscular',1],['gluteus medius','muscular',3],['gluteus maximus','muscular',4],['third ventricle','nervous',1],['great saphenous vein','venous',3],['skin','integumentary',1],['stomach','digestive',2]])assert.deepEqual(pairs.get(name),[system,level],name);
for(const system of systems){
 for(let d=stack.depth[system]+1;d<=layers[system][2].length;d++){
  const previous=visibleStack(items,stack);
  stack=changeDepth(stack,items,system,d);
  const next=visibleStack(items,stack);
  assert(next.size>previous.size);
  for(const id of previous.keys())assert(next.has(id));
  assert.deepEqual(visibleStack(items,changeDepth(stack,items,system,d-1)),previous);
 }
}
assert.equal(visibleStack(items,stack).size,atlas.parts.length);
stack.manual.set('FJ2810',0);
stack.alpha.muscular=.25;
stack=changeDepth(stack,items,'arterial',0);
assert(!visibleStack(items,stack).has('FJ2810'));
assert.equal(visibleStack(items,stack).get(items.find(x=>x.label==='左臀中肌').part.id),.25);
assert.deepEqual(atlas.parts,original);
console.log(`${items.length} meshes, ${systems.length} systems, ${bones.size} initial structures`);
