# 从 BodyParts3D 重建模型

日常开发、部署和浏览直接使用 `public/models/`。重建只需要此仓库的工具、npm 依赖和下列数据源，不读取现有模型包或 Git 历史。

## 重建与安装

在仓库根目录执行。已验证的环境为 Linux x86-64、Node.js 26.15.0、Python 3.13.5（zlib 1.3.1）和 curl。Python 至少需要 3.11。`meshoptimizer` 固定为 1.2.0。不同版本的压缩库可能产生不同的 gzip 字节，此时安装会被拒绝。

```sh
npm ci
npm run models:build
```

首次运行会将源文件缓存到 `work/sources/`，在 `work/rebuilt/` 生成并核对全部输出。两个目录均不提交。已有完整缓存时，可断网执行：

```sh
npm run models:build -- --offline --install
npm run models:verify
```

只有显式传入 `--install` 且全部文件通过核对，才会写入 `public/models/`。`models:verify` 单独检查该目录的文件哈希、解压结果、网格索引、包围盒与概念关联，持续集成也执行此检查。

## 数据和处理

- [4.0 官方档案](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/)：`isa_BP3D_4.0_obj_99.zip` 中的 2,234 个 OBJ，结合 IS-A 和 PART-OF 两张元素表建立目录。17 个 OBJ 缺少名称和概念编号，按包含网格数最少的概念补全；`FJ1450` 有多个同规模候选，固定为 `FMA19728`（会阴浅肌）。
- [3.0 官方档案](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20110915/)：从 `BodyParts3D_3.0_obj_99.zip` 选取 24 个肌肉 OBJ，使用 `parts_list_e.txt` 命名。下颌与躯干分别配准。
- [4.3 存档](https://github.com/olivercase/body_parts_3d_api/tree/fd527e6f4daf732fd814314d9257df5877b844bc/meshes)：使用固定提交中的 116 个神经和内分泌 OBJ。数据许可与变换说明见[署名文件](../../public/ATTRIBUTION.md)。

`rebuild.py` 校验 4.0 压缩包和 `supplements.json` 中的源文件，`catalog.mjs` 合并概念及兼容原始系统标签，`build.mjs` 转换坐标、简化 4.0 和 3.0 网格、量化法线并分片。4.3 保留原始三角面。界面分层由 `app/layer-data.ts` 单独定义。

`baseline.json` 保存提交 `51fecc1` 的 `atlas.json`、17 个 `.bin` 和 17 个 `.bin.gz` 的 SHA-256。源文件不符时先检查下载是否完整及档案版本；输出不符时检查工具版本和转换逻辑。重建不会自动更新基准。

`delivery.ts` 在开发和生产构建时从上述基准文件生成网页目录 `view.json`、首屏骨与牙分片、独立皮肤分片和剩余结构分片。不重新简化模型。`npm run build` 后执行 `node scripts/validate-delivery.mjs`，校验每个网格的完整字节、目录字段和首次加载范围。部署时使用完整的 `dist/`。
