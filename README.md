# 运动解剖 · Human Atlas Motion

在浏览器里观察关节怎样运动、哪些肌肉参与，以及同一块肌肉在不同动作中的作用。基于 [ashemag/human-atlas](https://github.com/ashemag/human-atlas) 开发，首页显示全身图谱，点「运动解剖」进入中文运动播放器。

![选中大菱形肌，观察肩胛骨后缩，在右侧查看附着点并切换到小菱形肌](docs/preview.png)

## 可以学什么

- **20 个部位、128 个基本动作、205 个扩展运动目录项**：含体位和变式共 456 个演示版本。支持收藏、分解学习、慢放、运动轨迹和起点对照。
- **197 个肌肉学习条目**：按左右侧、肌头或分部分列，查看起止点、神经支配、功能和相关动作。没有独立网格的部分肌肉另附文字说明。
- **辨认相邻肌肉**：用轮廓和同色系深浅区分结构，左右同名肌角色相同时保持同色。鼠标悬停或手机长按可临时高亮，角色随运动方向更新。
- **全身图谱**：探索 15 个系统、2,234 个可选网格和 3,432 个命名概念。可搜索、隐藏、调节透明度和拆开展示。

进入运动播放器后可以搜索「肩胛下肌」，打开「轨迹」，观察前臂从外旋位经过中立位转向腹部。更多示例见[运动解剖使用说明](运动解剖.md)。

## 下载与维护

- [下载最新发布版](https://github.com/yann976/human-atlas-motion/releases/latest) · [更新日志](CHANGELOG.md)
- 下载发布页的 `web.zip` 结尾的文件并解压。在解压目录运行 `python3 -m http.server 8080 --bind 127.0.0.1`，访问 <http://127.0.0.1:8080/>。请通过本地服务器加载模型，不要直接双击网页文件。
- 本仓库独立维护，保留上游历史。每周检查原项目更新，通过 Issue 提醒维护者审阅。详见[上游同步说明](UPSTREAM.md)。

## 本地运行

建议使用 Node.js 24 和 npm。仓库已包含浏览器所需的模型，无需注册或配置密钥。

```sh
npm ci
npm run dev
```

打开 [全身图谱](http://localhost:3016/) 或 [运动播放器](http://localhost:3016/#elbow)。运行 `npm run build` 生成 `dist/`，部署时将其作为静态站点根目录。也可用仓库中的 `vercel.json` 部署到 Vercel。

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

- 应用代码沿用 [MIT 许可证](LICENSE)。原始代码 © 2026 ashemag，修改和新增部分 © 2026 yann976。
- BodyParts3D，© The Database Center for Life Science，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。再分发时请保留[署名与改编说明](public/ATTRIBUTION.md)。第三方依赖遵循各自的许可证。
- 在播放器顶部点「关于」，或在全身图谱点信息按钮查看来源。部署与再分发时请保留构建目录中的 `LICENSE` 和 `ATTRIBUTION.md`。
