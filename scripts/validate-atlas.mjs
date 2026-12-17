import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import atlas from '../public/models/atlas.json' with {type:'json'};
import {geometryFor} from '../app/model-store.ts';

const ids=new Set();
const read=path=>readFileSync(new URL('../public'+path,import.meta.url));
let triangles=0;
for(const [index,chunk] of atlas.chunks.entries()){
 const bytes=read(chunk.url);
 assert.equal(bytes.length,chunk.bytes);
 if(chunk.gzip){
  const packed=read(chunk.gzip);
  assert.equal(packed.length,chunk.gzipBytes);
  assert(gunzipSync(packed).equals(bytes),chunk.url);
 }
 const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 for(const part of atlas.parts.filter(p=>p.chunk===index)){
  assert(part.name.trim()&&part.name!=='-'&&!part.name.includes('Bounds(')&&part.system&&part.conceptId!=='-');
  assert(!ids.has(part.id),part.id);ids.add(part.id);
  const mesh=geometryFor(part,data);
  const {normal,position}=mesh.attributes;
  assert.equal(normal.count,position.count);
  assert(normal.normalized&&position.array.every(Number.isFinite));
  assert(mesh.index.count>=3&&mesh.index.count%3===0);
  assert(mesh.index.array.every(i=>i<position.count),part.id);
  const expected=mesh.boundingBox.clone().expandByScalar(1e-5);
  mesh.computeBoundingBox();
  assert(expected.containsBox(mesh.boundingBox),`Invalid framing bounds: ${part.id}`);
  triangles+=mesh.index.count/3;
 }
}
assert.equal(ids.size,atlas.parts.length);
assert.equal(ids.size,2374);
assert.equal(triangles,atlas.triangles);
assert.equal(atlas.concepts.length,3556);
for(const concept of atlas.concepts)assert(concept.elements.length&&concept.elements.every(id=>ids.has(id)),concept.name);
console.log(`${ids.size} meshes, ${triangles} triangles, raw and gzip assets verified.`);
