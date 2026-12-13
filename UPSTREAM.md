# 如何跟踪与引入上游更新

本仓库独立维护。`origin` 指向 [yann976/human-atlas-motion](https://github.com/yann976/human-atlas-motion)，`upstream` 指向 [ashemag/human-atlas](https://github.com/ashemag/human-atlas)。最初基于 [`1c38bf3`](https://github.com/ashemag/human-atlas/commit/1c38bf35c254a891200d3cedecfd57abebe83d8d) 开发。

## 什么时候会收到提醒？

[检查原项目更新](https://github.com/yann976/human-atlas-motion/actions/workflows/upstream.yml) 每周一北京时间 09:17（UTC 01:17）计划运行，也可在 Actions 页面选 `main` 手动运行。GitHub 可能延迟执行；公开仓库连续 60 天无活动时，GitHub 可能停用定时工作流，可在该页面重新启用。

工作流对比上游 `main` 和[上次已审阅的提交](.github/upstream.sha)。有变化时创建 Issue 并指派仓库所有者。尚有待审阅的 Issue 时，后续新提交会更新同一条提醒并追加评论。相同差异不重复提醒。通知渠道取决于个人 GitHub 设置。工作流仅有仓库内容读取和 Issue 写入权限。

**已审阅不等于已合并。** 关闭 Issue 后同一差异不会再次提醒。对接受、部分引入或明确跳过的更新，都应记录决定并更新基线；暂缓处理时保留 Issue 和旧基线。

## 审阅变更

首次从本仓库克隆的工作副本需运行一次 `git remote add upstream https://github.com/ashemag/human-atlas.git`。已有 `upstream` 时直接执行以下步骤。先用 `git status` 确认工作区干净。

```sh
git remote -v
git switch main
git pull --ff-only origin main
git fetch upstream main
base=$(cat .github/upstream.sha)
head=$(git rev-parse upstream/main)
git merge-base --is-ancestor "$base" "$head"
git log --oneline "$base..$head"
git diff --stat "$base" "$head"
git diff "$base" "$head" -- LICENSE public/ATTRIBUTION.md
```

若祖先检查失败、上游重写历史或许可变化，先人工核对来源及授权。确认 `head` 是实际要审阅的版本；若抓取期间又有新提交，可将 `head` 设为 Issue 中的完整提交编号。

## 选择引入方式

在同一个终端中运行 `git switch -c "sync/upstream-$(git rev-parse --short "$head")"`，再选择一种方式：

- 仅需特定修复时，按依赖顺序执行 `git cherry-pick -x 提交编号`，保留上游出处。
- 需要全部历史变更时，先查看 `git log --oneline HEAD.."$head"`。完整合并也可能带入以前跳过的提交，确认后再执行 `git merge --no-ff "$head"`。
- 决定跳过时，只记录审核结论并更新基线。

遇到冲突时逐项处理，或按操作分别用 `git cherry-pick --abort`、`git merge --abort` 撤回。重点检查 `public/models/` 的编号、坐标和网格，`app/scene.tsx` 的加载与选择，以及 `app/page.tsx` 的图谱跳转。保留原作者声明和模型署名。

## 记录并验证

```sh
printf '%s\n' "$head" > .github/upstream.sha
npm ci
npm run check
node scripts/validate-atlas.mjs
node scripts/validate-interactions.mjs
node scripts/validate-courses.mjs
node scripts/document-courses.mjs --check
node scripts/audit-excursion.mjs
node scripts/validate-motion.mjs
npm run build
```

若上游改变网格、坐标、骨骼层级或肌肉形变，再运行 `ALL_COURSES=1 node scripts/validate-motion.mjs` 和 `AUDIT=1 node scripts/validate-motion.mjs`。对照[附着范围说明](运动解剖.md#如何判断肌肉范围)人工复核异常项。

用桌面和手机布局检查全身图谱跳转、肩内旋全程、伏案低头双肩及拮抗肌、深蹲左右侧独立隐藏、变式收藏和致谢入口。目录变化时用 `node scripts/document-courses.mjs` 更新[动作索引](docs/动作索引.md)。对用户可见的改动写入 [CHANGELOG.md](CHANGELOG.md)。提交审阅基线和文档，推送分支：

```sh
git add .github/upstream.sha CHANGELOG.md
git commit -m "记录上游审阅结果 $head"
git push -u origin HEAD
```

在 GitHub 发起合并请求，说明采用或跳过了哪些提交及理由。检查通过后合入 `main`，确认 Issue 中没有更新的待审提交再关闭。完整引入上游历史时，使用合并提交以保留历史关系。
