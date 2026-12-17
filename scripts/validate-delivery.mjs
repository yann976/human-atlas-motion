import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import source from '../public/models/atlas.json' with {type:'json'};
import view from '../dist/models/view.json' with {type:'json'};
import {initialStack,layerParts,visibleStack} from '../app/layer-data.ts';
import {skinId} from '../app/rehab-data.ts';

const read=(dir,url)=>readFileSync(new URL(`../${dir}${url}`,import.meta.url));
function delivered(url){
 const raw=read('dist',url);
 assert(gunzipSync(read('dist',url+'.gz')).equals(raw),url);
 return raw;
}
delivered('/models/view.json');
const original=source.chunks.map(c=>read('public',c.url));
const packed=view.chunks.map(c=>delivered(c.url));
const metadata=({parts,chunks,...rest})=>rest;
assert.deepEqual(metadata(view),metadata(source));
assert.equal(view.parts.length,source.parts.length);
const visible=visibleStack(layerParts(source),initialStack());
const skin=view.parts.find(p=>p.id===skinId);
assert(skin);
assert.deepEqual(view.parts.filter(p=>p.chunk===skin.chunk),[skin],'Skin should load without other structures');
const first=new Set();
for(const [i,p] of view.parts.entries()){
 const ref=source.parts[i];
 const delta=p.positions-ref.positions;
 assert.deepEqual(p,{...ref,chunk:p.chunk,positions:p.positions,normals:ref.normals+delta,indices:ref.indices+delta});
 const bytes=(data,part)=>data[part.chunk].subarray(part.positions,part.indices+4*part.indexCount);
 assert(bytes(packed,p).equals(bytes(original,ref)),p.id);
 if(visible.has(p.id))first.add(p.chunk);
}
for(const p of view.parts)assert.equal(first.has(p.chunk),visible.has(p.id),p.id);
const size=[...first].reduce((sum,i)=>sum+view.chunks[i].gzipBytes,0);
console.log(`Identical ${view.parts.length} meshes; ${visible.size} initial structures, ${size} gzip bytes.`);
