import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {readChunk} from '../app/model-store.ts';

const original=globalThis.fetch;
const bytes=Uint8Array.of(10,20,30,40);
const packed=gzipSync(bytes);
const signal=new AbortController().signal;
const chunk=url=>({url,gzip:url+'.gz',bytes:bytes.length,gzipBytes:packed.length});
const requests=[];
let responses=[];
globalThis.fetch=async url=>{
 requests.push(url);
 assert(responses.length,`Unexpected request: ${url}`);
 return new Response(responses.shift());
};
try{
 // Some hosts decompress the gzip file before delivering the response.
 for(const [url,body] of [['packed',packed],['decoded',bytes]]){
  responses=[body];
  const data=await readChunk(chunk(url),signal);
  assert.deepEqual(new Uint8Array(data),bytes);
  assert.equal(await readChunk(chunk(url),signal),data);
 }
 assert.deepEqual(requests,['packed.gz','decoded.gz']);

 // A truncated transfer must not poison the cache, even if fallback fails.
 responses=[packed.subarray(0,5),bytes.subarray(0,1)];
 await assert.rejects(readChunk(chunk('bad'),signal),/长度不符/);
 responses=[packed.subarray(0,5),bytes];
 assert.deepEqual(new Uint8Array(await readChunk(chunk('bad'),signal)),bytes);
 assert.deepEqual(requests.slice(-4),['bad.gz','bad','bad.gz','bad']);

 // Navigation during a read must neither start fallback nor cache the result.
 const controller=new AbortController();
 responses=[packed];
 await assert.rejects(readChunk(chunk('cancel'),controller.signal,()=>controller.abort()),{name:'AbortError'});
 responses=[packed];
 await readChunk(chunk('cancel'),signal);
 assert.deepEqual(requests.slice(-2),['cancel.gz','cancel.gz']);
 console.log('Model cache, gzip, fallback, retry and cancellation verified.');
}finally{
 globalThis.fetch=original;
}
