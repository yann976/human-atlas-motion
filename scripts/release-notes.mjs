import {readFileSync} from 'node:fs';

const tag=process.argv[2];
if(!/^v\d+\.\d+\.\d+$/.test(tag))throw Error('Expected vX.Y.Z');
const changelog=readFileSync(new URL('../CHANGELOG.md',import.meta.url),'utf8');
const section=changelog.split(/^## /m).find(s=>s.startsWith(`[${tag.slice(1)}](`));
const summary=section?.split(/^### /m)[1]?.trim();
const [headline,...details]=summary?.split('\n')??[];
const root=`https://github.com/yann976/human-atlas-motion/blob/${tag}`;
console.log(`Human Atlas Motion ${tag}${headline?' · '+headline:''}`);
console.log(details.join('\n').trim());
console.log(`
### 下载与运行

下载附件 \`human-atlas-motion-${tag}-web.zip\`，解压后在包含 \`index.html\` 的目录运行：

\`\`\`sh
python3 -m http.server 8080 --bind 127.0.0.1
\`\`\`

打开 http://127.0.0.1:8080/ 。请使用支持 WebGL 2 的浏览器。

[使用说明](${root}/README.md) · [完整更新日志](${root}/CHANGELOG.md) · [模型来源和许可](${root}/public/ATTRIBUTION.md)`);
