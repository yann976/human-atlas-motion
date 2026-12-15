import {version} from '../package.json';

const project='https://github.com/yann976/human-atlas-motion';

export function Credits(){
 return <div className="about-copy" lang="zh-CN">
  <p><strong>运动解剖 · v{version}</strong><br/>通过三维动画观察关节运动、肌肉附着和功能分工。转轴、肌肉形变和发力角色是教学示意，不用于诊断或制定训练目标。</p>
  <h3>项目与代码</h3>
  <p>基于 ashemag 的 Human Atlas 独立开发。原始代码 © 2026 ashemag，修改和新增部分 © 2026 yann976。</p>
  <a href={project} target="_blank" rel="noreferrer">运动解剖项目仓库 ↗</a>
  <a href="https://github.com/ashemag/human-atlas" target="_blank" rel="noreferrer">原项目 · ashemag/human-atlas ↗</a>
  <a href={`${project}/blob/main/LICENSE`} target="_blank" rel="noreferrer">代码许可 · MIT ↗</a>
  <h3>人体模型与数据</h3>
  <p>BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.</p>
  <p>成年男性参考模型包含 2,234 个网格与 3,432 个命名概念，不能覆盖所有个体差异。网页版本简化了几何数据。运动播放器增加了分组拆分、运动变形和角色着色，部分肌肉附着和第 8～10 对肋软骨为教学重建。</p>
  <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">模型许可 · CC BY 4.0 ↗</a>
  <a href="/ATTRIBUTION.md" target="_blank" rel="noreferrer">完整署名、原始数据与参考文献 ↗</a>
 </div>;
}
