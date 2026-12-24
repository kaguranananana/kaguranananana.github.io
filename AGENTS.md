# Tulip Blog Workspace Rules

## 变更后自动提交与部署

- 本仓库推送到 `main` 分支即通过 `.github/workflows/deploy.yml` 自动构建并部署到 GitHub Pages。
- 每次完成博客代码、配置或内容修改并验证通过（涉及代码/配置改动时先运行 `bun run build` 确认无报错）后，**无需再次询问用户**，直接 `git add` 本次涉及的变更、`git commit`（写明简洁清晰的提交信息）并 `git push origin main` 触发部署。
- 例外：如果构建/校验失败、存在无关的未确认脏改动，或用户明确要求先不提交，则停止推送并先向用户说明。
