# Tulip

基于 [Astro Theme Pure](https://github.com/cworld1/astro-theme-pure) 二次开发的个人博客与思考空间。

## 两种零命令行写作方式（可同时使用）

### 1. 网页写作台 `/studio`（手机 / 电脑随时写）

访问 `https://kaguranananana.github.io/studio`：
1. 首次打开在 GitHub 创建一个 [Fine-grained Token](https://github.com/settings/personal-access-tokens/new)，Repository access 仅选 `kaguranananana.github.io`，权限勾选 `Contents: Read and write`（可选 `Actions: Read-only` 显示实时部署状态）。
2. 粘贴 Token 仅保存在当前浏览器本地，支持写/改/删 **Thoughts**、**Blog**、**About**、**Projects**，支持 Markdown 分屏预览和拖拽/粘贴传图。
3. 点击「发布」直接提交到 GitHub 并自动触发上线；每次保存都会携带远端文件 `sha`，不会覆盖 Obsidian 侧刚推送的修改。

### 2. Obsidian + Git 同步（写长文 / 离线打磨）

1. 打开 Obsidian → 选择「打开本地仓库」→ 选中本项目目录。
2. 目录已预置 `.obsidian/` 配置：自动隐藏代码文件只展示 `src/content/` 与 `_templates/`；启动时自动 `git pull` 同步 `/studio` 的最新内容。
3. 写完文章后，按 `Cmd+P` 搜索 `Git: Commit-and-sync`（或点左侧 Git 图标）即可一键拉取并推送上线。

## 本地开发命令（可选）

```bash
bun install                 # 安装依赖
bun dev                     # 启动本地预览（http://localhost:4321）
bun run new:post "文章标题"  # 新建一篇 Blog 文章
bun run new:thought         # 新建一条无标题随想
bun run build               # 类型检查 + 静态构建 + Pagefind 全文索引
```
