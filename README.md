# Tulip

基于 [Astro Theme Pure](https://github.com/cworld1/astro-theme-pure) 二次开发的个人博客与思考空间。

## 目录结构

```text
src/
├── content/
│   ├── blog/        # 正式文章（.md / .mdx）
│   ├── thoughts/    # 随想片段（可无标题）
│   └── pages/       # About 等独立 Markdown 页面
├── data/
│   └── projects.ts  # 项目展示数据
└── site.config.ts   # 站点名称、社交链接与 Giscus 评论配置
```

## 日常写作与预览

```bash
bun install                 # 安装依赖
bun dev                     # 启动本地预览（http://localhost:4321）
bun run new:post "文章标题"  # 新建一篇 Blog 文章
bun run new:thought         # 新建一条无标题随想（也可在后面附带标题）
bun run build               # 类型检查 + 静态构建 + Pagefind 全文索引
```

## 常用配置

- **修改社交链接（GitHub / X / 小红书）**：编辑 `src/site.config.ts` 中的 `tulip.socials`。
- **开启零服务器评论（Giscus）**：在仓库 Settings 开启 Discussions，前往 [giscus.app](https://giscus.app/zh-CN) 获取 `repoId` 与 `categoryId`，填入 `src/site.config.ts` 并将 `tulip.giscus.enable` 设为 `true`。
- **自动部署**：推送到 `main` 分支后，`.github/workflows/deploy.yml` 会自动构建并发布到 GitHub Pages。
