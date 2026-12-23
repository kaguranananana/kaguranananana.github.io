export const REPO_OWNER = 'kaguranananana'
export const REPO_NAME = 'kaguranananana.github.io'
export const REPO_BRANCH = 'main'

const API_BASE = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`

export interface GitHubDirItem {
  name: string
  path: string
  sha: string
  type: 'file' | 'dir'
}

export interface GitHubFile {
  path: string
  sha: string
  content: string
}

export interface FrontmatterData {
  title?: string
  description?: string
  publishDate?: string
  updatedDate?: string
  tags: string[]
  source?: string
  draft: boolean
  pin: boolean
  extraLines: string[]
}

export class GitHubError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s/g, '')
  const binary = atob(clean)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function encodeRepoPath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/')
}

async function ghFetch<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {})
    }
  })

  if (!res.ok) {
    let msg = `GitHub API 错误 (${res.status})`
    try {
      const data = await res.json()
      if (data?.message) msg = data.message
    } catch {
      // ignore non-json body
    }
    throw new GitHubError(res.status, msg)
  }

  return res.json() as Promise<T>
}

export async function verifyRepoAccess(token: string): Promise<{ login?: string }> {
  const repo = await ghFetch<{ permissions?: { push?: boolean }; full_name: string }>(token, API_BASE)
  if (!repo.permissions?.push) {
    throw new GitHubError(403, '该 Token 没有仓库写入权限，请勾选 Contents: Read and write。')
  }
  return { login: REPO_OWNER }
}

export async function listDirectory(token: string, dirPath: string): Promise<GitHubDirItem[]> {
  try {
    const items = await ghFetch<GitHubDirItem[]>(
      token,
      `${API_BASE}/contents/${encodeRepoPath(dirPath)}?ref=${REPO_BRANCH}`
    )
    return Array.isArray(items) ? items : []
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return []
    throw err
  }
}

export async function getFile(token: string, filePath: string): Promise<GitHubFile> {
  const data = await ghFetch<{ path: string; sha: string; content: string }>(
    token,
    `${API_BASE}/contents/${encodeRepoPath(filePath)}?ref=${REPO_BRANCH}`
  )
  return {
    path: data.path,
    sha: data.sha,
    content: decodeBase64Utf8(data.content)
  }
}

export async function putTextFile(
  token: string,
  filePath: string,
  content: string,
  message: string,
  sha?: string
): Promise<{ sha: string; path: string }> {
  const body: Record<string, string> = {
    message,
    content: encodeBase64Utf8(content),
    branch: REPO_BRANCH
  }
  if (sha) body.sha = sha

  const res = await ghFetch<{ content: { sha: string; path: string } }>(
    token,
    `${API_BASE}/contents/${encodeRepoPath(filePath)}`,
    {
      method: 'PUT',
      body: JSON.stringify(body)
    }
  )
  return { sha: res.content.sha, path: res.content.path }
}

export async function putBinaryFile(
  token: string,
  filePath: string,
  base64Content: string,
  message: string
): Promise<{ sha: string; path: string }> {
  const res = await ghFetch<{ content: { sha: string; path: string } }>(
    token,
    `${API_BASE}/contents/${encodeRepoPath(filePath)}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        message,
        content: base64Content,
        branch: REPO_BRANCH
      })
    }
  )
  return { sha: res.content.sha, path: res.content.path }
}

export async function deleteFile(
  token: string,
  filePath: string,
  sha: string,
  message: string
): Promise<void> {
  await ghFetch(token, `${API_BASE}/contents/${encodeRepoPath(filePath)}`, {
    method: 'DELETE',
    body: JSON.stringify({
      message,
      sha,
      branch: REPO_BRANCH
    })
  })
}

export async function getLatestDeployStatus(
  token: string
): Promise<{ status: string; conclusion: string | null; url: string } | null> {
  try {
    const res = await ghFetch<{
      workflow_runs: Array<{ status: string; conclusion: string | null; html_url: string }>
    }>(token, `${API_BASE}/actions/workflows/deploy.yml/runs?per_page=1`)
    const run = res.workflow_runs?.[0]
    if (!run) return null
    return { status: run.status, conclusion: run.conclusion, url: run.html_url }
  } catch {
    return null
  }
}

function unquoteYaml(val: string): string {
  const trimmed = val.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/''/g, "'")
  }
  return trimmed
}

function quoteYaml(val: string): string {
  if (/[:#[\]{}&*!|>'"%@`,?\n]/.test(val) || val.trim() !== val || val === '') {
    return `"${val.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
  }
  return val
}

export function parseFrontmatter(raw: string): { data: FrontmatterData; body: string } {
  const data: FrontmatterData = {
    tags: [],
    draft: false,
    pin: false,
    extraLines: []
  }

  const normalized = raw.replace(/\r\n/g, '\n')
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!match) {
    return { data, body: normalized.trimStart() }
  }

  const [, yamlBlock, body] = match
  const lines = yamlBlock.split('\n')
  let inTagsList = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim()) continue

    if (inTagsList) {
      const itemMatch = line.match(/^\s*-\s+(.+)$/)
      if (itemMatch) {
        const tag = unquoteYaml(itemMatch[1])
        if (tag) data.tags.push(tag)
        continue
      } else {
        inTagsList = false
      }
    }

    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/)
    if (!kv) {
      data.extraLines.push(line)
      continue
    }

    const [, key, rawVal] = kv
    const val = rawVal.trim()

    switch (key) {
      case 'title':
        data.title = unquoteYaml(val)
        break
      case 'description':
        data.description = unquoteYaml(val)
        break
      case 'publishDate':
        data.publishDate = unquoteYaml(val)
        break
      case 'updatedDate':
        data.updatedDate = unquoteYaml(val)
        break
      case 'source':
        data.source = unquoteYaml(val)
        break
      case 'draft':
        data.draft = val === 'true'
        break
      case 'pin':
        data.pin = val === 'true'
        break
      case 'tags':
        if (!val) {
          inTagsList = true
        } else if (val.startsWith('[') && val.endsWith(']')) {
          const inner = val.slice(1, -1).trim()
          data.tags = inner
            ? inner
                .split(',')
                .map((s) => unquoteYaml(s))
                .filter(Boolean)
            : []
        } else {
          data.tags = [unquoteYaml(val)]
        }
        break
      default:
        data.extraLines.push(line)
        break
    }
  }

  return { data, body: body.replace(/^\n+/, '') }
}

export function serializeBlogMarkdown(
  fields: {
    title: string
    description: string
    publishDate: string
    tags: string[]
    draft: boolean
    pin: boolean
    extraLines?: string[]
  },
  body: string
): string {
  const lines = [
    `title: ${quoteYaml(fields.title.trim())}`,
    `description: ${quoteYaml(fields.description.trim())}`,
    `publishDate: ${fields.publishDate.trim()}`
  ]
  if (fields.tags.length > 0) {
    lines.push('tags:')
    for (const t of fields.tags) {
      lines.push(`  - ${quoteYaml(t)}`)
    }
  } else {
    lines.push('tags: []')
  }
  if (fields.pin) lines.push('pin: true')
  if (fields.draft) lines.push('draft: true')
  if (fields.extraLines?.length) {
    lines.push(...fields.extraLines)
  }

  return `---\n${lines.join('\n')}\n---\n\n${body.trimEnd()}\n`
}

export function serializeThoughtMarkdown(
  fields: {
    title?: string
    publishDate: string
    tags: string[]
    source?: string
    draft?: boolean
  },
  body: string
): string {
  const lines: string[] = []
  if (fields.title?.trim()) {
    lines.push(`title: ${quoteYaml(fields.title.trim())}`)
  }
  lines.push(`publishDate: ${fields.publishDate.trim()}`)
  if (fields.tags.length > 0) {
    lines.push('tags:')
    for (const t of fields.tags) {
      lines.push(`  - ${quoteYaml(t)}`)
    }
  }
  if (fields.source?.trim()) {
    lines.push(`source: ${quoteYaml(fields.source.trim())}`)
  }
  if (fields.draft) {
    lines.push('draft: true')
  }

  return `---\n${lines.join('\n')}\n---\n\n${body.trimEnd()}\n`
}

export function serializeAboutMarkdown(body: string): string {
  return `---\ntitle: About\ndescription: 关于 Tulip\n---\n\n${body.trimEnd()}\n`
}

export function formatNowDate(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function formatNowIsoWithOffset(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  const offset = -now.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const tz = `${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`
  return `${date}T${time}${tz}`
}

export function slugifyFilename(title: string): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 42)
  return ascii || stamp
}
