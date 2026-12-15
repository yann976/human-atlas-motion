# 运动解剖 · Human Atlas Motion

在浏览器里观察关节怎样运动、哪些肌肉参与，以及同一块肌肉在不同动作中的作用。基于 [ashemag/human-atlas](https://github.com/ashemag/human-atlas) 开发，首页显示全身图谱，点「运动解剖」进入中文运动播放器。

[下载网页版](https://github.com/yann976/human-atlas-motion/releases/latest) · [使用说明](运动解剖.md) · [完整动作索引](docs/动作索引.md) · [更新日志](CHANGELOG.md)

![扩展运动：颈部前屈加右侧屈，左侧搜索动作，中间查看行程，右侧切换变式和辨认肌肉](docs/preview.png)

## 第一次使用

1. 从全身图谱点「运动解剖」。在「基本运动」里选「头颈部」，分别播放前屈和右侧屈，记住两个方向。
2. 顶部切换到「扩展运动」，搜索 `颈部 前屈 右侧屈`，打开「颈部 · 前屈＋侧屈」。拖到终点，示范行程为前屈 30°、右侧屈 24°。切换「变式」可对照左侧屈。
3. 搜索 `伏案低头`，切到背面，点选蓝色的头夹肌。通过「分解动作」单独观察颈部前屈；通过「查看相关扩展运动」查找同一块肌肉参与的其他动作。
4. 点「收藏」保存当前演示版本。手机上用「目录」找动作，用「动作与结构」查看肌肉、说明和收藏按钮。

## 可以学什么

- **20 个部位、128 个基本动作、205 个扩展运动目录项**：含体位和变式共 456 个演示版本。支持收藏、分解学习、慢放、运动轨迹和起点对照。
- **[骨架与取景](运动解剖.md#骨架与取景)**：肩部演示可对照完整头颈、双侧胸廓与双臂。手指、足趾等动作默认近看，点「全景」可查看整条肢体。
- **197 个肌肉学习条目**：按左右侧、肌头或分部分列，查看起止点、神经支配、功能和相关动作。没有独立网格的部分肌肉另附文字说明。
- **辨认相邻肌肉**：用轮廓和同色系深浅区分结构，左右同名肌角色相同时保持同色。鼠标悬停或手机长按可临时高亮，角色随运动方向更新。
- **全身图谱**：探索 15 个系统、2,234 个可选网格和 3,432 个命名概念。可搜索、隐藏、调节透明度和拆开展示。

**目录项和演示版本有什么区别？** 基本运动有 128 个动作，另有 20 个特定体位。扩展运动把 308 个版本合并成 205 个目录项，例如「深蹲」一个入口包含半蹲、前蹲和负重等 8 种变式。合计 128 + 20 + 308 = 456 个演示版本。按部位查找：[头颈](docs/动作索引.md#头颈) · [躯干](docs/动作索引.md#躯干) · [上肢](docs/动作索引.md#上肢) · [下肢](docs/动作索引.md#下肢)。

## 下载与维护

- 在[发布页](https://github.com/yann976/human-atlas-motion/releases/latest)下载文件名以 `-web.zip` 结尾的附件，解压到本地。进入包含 `index.html` 的目录，运行 `python3 -m http.server 8080 --bind 127.0.0.1`，访问 <http://127.0.0.1:8080/>。直接双击网页文件无法正常加载模型。
- 上面的地址只供本机使用。手机可访问已部署的站点；自行部署时，将解压目录的内容放到静态站点根目录。收藏保存在当前浏览器，换设备或站点地址后不会自动同步。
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
node scripts/validate-courses.mjs
node scripts/document-courses.mjs --check
node scripts/audit-excursion.mjs
node scripts/validate-motion.mjs
npm run build
```

检查覆盖模型数据、搜索与触控交互、动作分解、双侧骨架、肌肉角色、投影行程和关节连接。调整目录或变式后，运行 `node scripts/document-courses.mjs` 重新生成索引，与数据改动一起提交。全量网格采样及附着范围检查见[数据和验证](运动解剖.md#数据和验证)。

## 数据来源与使用范围

**BodyParts3D 4.0** 为成年男性参考模型，不能覆盖所有结构及个体差异。浏览器版包含约 229 万个三角面，压缩几何数据约 33 MB。全身图谱保留原始模型；运动播放器补示[部分肌肉附着](运动解剖.md#如何判断肌肉范围)和[第 8～10 对肋软骨](运动解剖.md#骨架与取景)，并为联动动作镜像对侧肢体。转轴、关键帧和组织形变为教学近似，颜色表示示例动作中的功能角色，不能用于推断实际肌电、受力或临床活动度。

## 重新生成模型（可选）

从[数据来源说明](public/ATTRIBUTION.md)获取原始 OBJ 及元数据，准备概念和显示系统映射后，依次运行 `scripts/convert-anatomy.py`、`node scripts/optimize-anatomy.mjs` 和 `node scripts/compress-models.mjs`。简化时每个结构采用 0.2% 的相对误差限制。

## 许可与致谢

- 应用代码沿用 [MIT 许可证](LICENSE)。原始代码 © 2026 ashemag，修改和新增部分 © 2026 yann976。
- BodyParts3D，© The Database Center for Life Science，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。再分发时请保留[署名与改编说明](public/ATTRIBUTION.md)。第三方依赖遵循各自的许可证。
- 在播放器顶部点「关于」，或在全身图谱点信息按钮查看来源。部署与再分发时请保留构建目录中的 `LICENSE` 和 `ATTRIBUTION.md`。
