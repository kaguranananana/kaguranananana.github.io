import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [, , type, ...rest] = process.argv
const rawTitle = rest.join(' ').trim()

if (type !== 'post' && type !== 'thought') {
  console.error('Usage:\n  bun run new:post "文章标题"\n  bun run new:thought [可选标题]')
  process.exit(1)
}

const now = new Date()
const pad = (n) => String(n).padStart(2, '0')
const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
const timePart = `${pad(now.getHours())}:${pad(now.getMinutes())}:00`
const compactTime = `${pad(now.getHours())}${pad(now.getMinutes())}`

const offsetMin = -now.getTimezoneOffset()
const sign = offsetMin >= 0 ? '+' : '-'
const tz = `${sign}${pad(Math.floor(Math.abs(offsetMin) / 60))}:${pad(Math.abs(offsetMin) % 60)}`

function slugify(input) {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48)
  return ascii || compactTime
}

if (type === 'post') {
  const title = rawTitle || '未命名文章'
  const slug = `${datePart}-${slugify(rawTitle)}`
  const dir = join(process.cwd(), 'src', 'content', 'blog')
  mkdirSync(dir, { recursive: true })

  let filePath = join(dir, `${slug}.md`)
  if (existsSync(filePath)) {
    filePath = join(dir, `${slug}-${compactTime}.md`)
  }

  const content = `---
title: ${title}
description: ''
publishDate: ${datePart}
tags: []
draft: false
---

`
  writeFileSync(filePath, content, 'utf8')
  console.log(`Created post: ${filePath}`)
} else {
  const dir = join(process.cwd(), 'src', 'content', 'thoughts')
  mkdirSync(dir, { recursive: true })

  const baseName = rawTitle ? `${datePart}-${slugify(rawTitle)}` : `${datePart}-${compactTime}`
  let filePath = join(dir, `${baseName}.md`)
  if (existsSync(filePath)) {
    filePath = join(dir, `${baseName}-${pad(now.getSeconds())}.md`)
  }

  const titleLine = rawTitle ? `title: ${rawTitle}\n` : ''
  const content = `---
${titleLine}publishDate: ${datePart}T${timePart}${tz}
tags: []
---

`
  writeFileSync(filePath, content, 'utf8')
  console.log(`Created thought: ${filePath}`)
}
