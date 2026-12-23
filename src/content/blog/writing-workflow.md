---
title: Tulip 写作与发布工作流
description: 从 Markdown 组织、代码高亮与公式支持，到 GitHub Pages 自动部署的极简指南。
publishDate: 2026-12-20
tags:
  - 工具
  - Astro
---

这篇笔记记录 Tulip 的日常维护方式，也顺便测试排版、代码块与公式渲染效果。

## 内容目录

所有内容与页面设计完全解耦，日常写作只需要关注 `src/content/`：

```text
src/content/
├── blog/       # 正式文章（.md / .mdx）
├── thoughts/   # 随想片段（可无标题）
└── pages/      # About 等独立页面
```

## 快捷命令

```bash
bun dev                     # 本地实时预览
bun run new:post "标题"      # 在 src/content/blog/ 生成文章模板
bun run new:thought         # 在 src/content/thoughts/ 生成随想模板
bun run build               # 本地类型检查 + 静态构建 + Pagefind 索引
```

## 排版与公式测试

行内公式如 $E = mc^2$，以及块级公式：

$$
\text{Attention}(Q, K, V) = \text{softmax}\left(\frac{QK^T}{\sqrt{d_k}}\right)V
$$

> 好的写作工具应该安静地退到后面，让文字和思考成为主角。
