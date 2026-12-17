import {version} from '../package.json';

const project='https://github.com/yann976/human-atlas-motion';

export function Credits(){
 return <div className="about-copy" lang="zh-CN">
  <h3>Human Atlas Motion · v{version}</h3>
  <p>拖动旋转，滚轮或双指缩放，点选结构。运动解剖支持悬停或长按辨认。</p>
  <p><strong>全身图谱</strong>：从静止骨骼开始，逐层查看肌肉、脏器、血管和皮肤。点＋逐层叠加，点系统名全部开关。层次为局部观察顺序，调整层数会重置该系统的单项显隐。神经层含脑、脊髓、马尾和部分周围神经，上肢以左侧为主，缺少完整下肢神经。</p>
  <p><strong>运动解剖</strong>：观察关节运动、肌肉附着和功能分工。角度、转轴、肌肉形变和发力角色是教学示意，不用于诊断或制定训练目标。</p>
  <p><strong>运动康复 · 全身体表定位</strong><br/>从体表和日常动作了解相关肌肉。分区与牵涉痛范围为示意，左侧动画采用镜像。点「资料与依据」查看来源。</p>
  <h3>项目与代码</h3>
  <p>© 2026 yann976 · 独立开发与维护。代码采用 MIT 许可。</p>
  <a href={project} target="_blank" rel="noreferrer">Human Atlas Motion 项目仓库 ↗</a>
  <a href={`${project}/blob/main/LICENSE`} target="_blank" rel="noreferrer">代码许可 · MIT ↗</a>
  <h3>人体模型与数据</h3>
  <p>BodyParts3D © The Database Center for Life Science。3.0、4.0 存档：CC BY 4.0。4.3 神经与内分泌补充包：CC BY-SA 2.1 JP。</p>
  <p>成年男性参考模型包含 2,374 个网格与 3,556 个命名概念，不能覆盖所有个体差异。网页版本简化了几何数据。运动播放器增加了分组拆分、运动变形和角色着色，部分肌肉附着和第 8～10 对肋软骨为教学重建。</p>
  <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">模型许可 · CC BY 4.0 ↗</a>
  <a href="/ATTRIBUTION.md" target="_blank" rel="noreferrer">完整署名、原始数据与参考文献 ↗</a>
 </div>;
}
