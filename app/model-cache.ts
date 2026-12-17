import hashes from '../scripts/models/baseline.json' with {type:'json'};
import type {Atlas} from './anatomy.ts';

declare const __DELIVERY__:{hashes:Record<string,string>;directory:Atlas['chunks'][number]};
const delivery=typeof __DELIVERY__==='undefined'?undefined:__DELIVERY__;
export const directory=delivery?.directory;

// One slot per file: replacing a version never accumulates old copies.
const versions:Record<string,string>={...hashes,...delivery?.hashes};
const store='files';
let database:Promise<IDBDatabase>|undefined;

function open(){
 return database??=new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('human-atlas-motion-models',3);
  request.onupgradeneeded=event=>{
   const files=event.oldVersion===0?request.result.createObjectStore(store):request.transaction!.objectStore(store);
   files.createIndex('version','version');
   if(event.oldVersion===1){
    // Only the mixed chunks and the old directory were superseded.
    files.delete('/models/atlas.json');
    for(const i of [0,10,11,12,13])files.delete(`/models/body-${i}.bin`);
   }
  };
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Storage blocked'));
  request.onsuccess=()=>{
   const db=request.result;
   db.onversionchange=()=>{db.close();database=undefined};
   db.onclose=()=>{database=undefined};
   resolve(db);
  };
 });
}

// Check only the small version index; don't deserialize every cached mesh
// on each visit. Actual reads still validate the complete data.
export async function storedModels(){
 // This runs off the critical path. Don't time it out while the first
 // WebGL frame is compiling and main-thread callbacks may be delayed.
   const db=await open();
  return new Promise<Set<string>>((resolve,reject)=>{
   const paths=new Set<string>();
   const request=db.transaction(store).objectStore(store).index('version').openKeyCursor();
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const c=request.result;
    if(!c)return resolve(paths);
    const path=String(c.primaryKey);
    if(versions[path.split('/').at(-1)!]===c.key)paths.add(path);
    c.continue();
   };
  });
}

// Storage can be disabled, full, or stalled (especially on mobile Safari).
async function optional<T>(operation:()=>Promise<T>){
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  return await Promise.race([operation(),new Promise<undefined>(resolve=>{
   timer=setTimeout(()=>resolve(undefined),1500);
  })]);
 }catch{return undefined}
 finally{clearTimeout(timer)}
}

function read(db:IDBDatabase,key:string){
 return new Promise<{version:string;data:ArrayBuffer}|undefined>((resolve,reject)=>{
  const request=db.transaction(store).objectStore(store).get(key);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}

async function digest(data:ArrayBuffer){
 // Web Crypto is unavailable on plain HTTP LAN addresses.
 const bytes=globalThis.crypto?.subtle
  ?new Uint8Array(await crypto.subtle.digest('SHA-256',data))
  :(await import('@noble/hashes/sha2.js')).sha256(new Uint8Array(data));
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}

export function modelFile(path:string){
 const version=versions[path.split('/').at(-1)!];
 return {
  url:(url=path)=>version?`${url}?v=${version}`:url,
  async cached(){
   if(!version)return;
   return optional(async()=>{
    const record=await read(await open(),path);
    if(record?.version===version&&record.data instanceof ArrayBuffer&&await digest(record.data)===version)
     return record.data;
   });
  },
  async save(data:ArrayBuffer,signal:AbortSignal){
   if(!version)return;
   if(await digest(data)!==version)throw Error('模型数据校验失败');
   signal.throwIfAborted();
   // Verify before rendering, but don't hold the next download for disk I/O.
   void optional(async()=>{
    const db=await open();
    signal.throwIfAborted();
    await new Promise<void>((resolve,reject)=>{
     const tx=db.transaction(store,'readwrite');
     tx.oncomplete=()=>resolve();
     tx.onabort=()=>reject(tx.error);
     tx.objectStore(store).put({version,data},path);
    });
   });
  },
 };
}
