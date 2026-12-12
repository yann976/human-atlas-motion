# 运动解剖 · Human Atlas Motion

在浏览器里观察关节怎样运动、哪些肌肉参与，以及同一块肌肉在不同动作中的作用。基于 [ashemag/human-atlas](https://github.com/ashemag/human-atlas) 开发，默认进入中文运动播放器，保留原版全身图谱。

![选中大菱形肌，观察肩胛骨后缩，在右侧查看附着点并切换到小菱形肌](docs/preview.png)

## 可以学什么

- **20 个部位、118 个动作**：支持循环、慢放、逐步调整姿势、运动轨迹和起点对照。34 对动作可在全程和单向之间切换。
- **197 个肌肉学习条目**：按左右侧、肌头或分部分列，查看起止点、神经支配、功能和相关动作。没有独立网格的部分肌肉另附文字说明。
- **全身图谱**：探索 15 个系统、2,234 个可选网格和 3,432 个命名概念。可搜索、隐藏、调节透明度和拆开展示。

第一次使用可以搜索「肩胛下肌」，打开「轨迹」，观察前臂从外旋位经过中立位转向腹部。更多示例见[运动解剖使用说明](运动解剖.md)。

## 本地运行

建议使用 Node.js 24 和 npm。仓库已包含浏览器所需的模型，无需注册或配置密钥。

```sh
npm ci
npm run dev
```

打开 [运动播放器](http://localhost:3016/) 或 [全身图谱](http://localhost:3016/#atlas)。运行 `npm run build` 生成 `dist/`，部署时将其作为静态站点根目录。也可用仓库中的 `vercel.json` 部署到 Vercel。

## 验证

```sh
npm run check
node scripts/validate-atlas.mjs
node scripts/validate-interactions.mjs
node scripts/validate-motion.mjs
npm run build
```

检查覆盖模型数据、搜索与触控交互、运动方向、中立位衔接、关节连接及肌肉学习链接。

## 数据来源与使用范围

**BodyParts3D 4.0** 为成年男性参考模型，不能覆盖所有结构及个体差异。浏览器版包含约 229 万个三角面，压缩几何数据约 33 MB。转轴与肌肉形变为教学近似，颜色表示示例动作中的功能角色，不能用于推断实际肌电、受力或临床活动度。

## 重新生成模型（可选）

从[数据来源说明](public/ATTRIBUTION.md)获取原始 OBJ 及元数据，准备概念和显示系统映射后，依次运行 `scripts/convert-anatomy.py`、`node scripts/optimize-anatomy.mjs` 和 `node scripts/compress-models.mjs`。简化时每个结构采用 0.2% 的相对误差限制。

## 许可与致谢

- 应用代码沿用 [MIT 许可证](LICENSE)，保留原作者 ashemag 的版权声明。
- BodyParts3D，© The Database Center for Life Science，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。再分发时请保留[署名与改编说明](public/ATTRIBUTION.md)。第三方依赖遵循各自的许可证。
