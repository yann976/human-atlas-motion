import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {delivery} from './scripts/models/delivery.ts';
const path=(relative:string)=>fileURLToPath(new URL(relative,import.meta.url));
export default defineConfig({
 root:path('./web'),publicDir:path('./public'),
 plugins:[react(),delivery(),{
  name:'include-code-license',
  generateBundle(){
   this.emitFile({type:'asset',fileName:'LICENSE',source:readFileSync(path('./LICENSE'),'utf8')});
  },
 }],
 build:{
  outDir:path('./dist'),emptyOutDir:true,
  // Keep the rendering engine cacheable across UI and catalogue changes.
  rolldownOptions:{output:{codeSplitting:{groups:[
   {name:'three',test:/node_modules[\\/]three[\\/]/},
  ]}}},
 },
});
