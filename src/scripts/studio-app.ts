import { marked } from 'marked'

import type { ProjectItem } from '@/data/projects'
import {
  arrayBufferToBase64,
  deleteFile,
  formatNowDate,
  formatNowIsoWithOffset,
  getFile,
  getLatestDeployStatus,
  GitHubError,
  listDirectory,
  parseFrontmatter,
  putBinaryFile,
  putTextFile,
  serializeAboutMarkdown,
  serializeBlogMarkdown,
  serializeThoughtMarkdown,
  slugifyFilename,
  verifyRepoAccess,
  type FrontmatterData
} from './studio-api'

const TOKEN_KEY = 'tulip:studio:token'
const DRAFT_PREFIX = 'tulip:studio:draft:'

type TabName = 'thoughts' | 'blog' | 'about' | 'projects'
type EditorMode = 'edit' | 'split' | 'preview'

interface LoadedMarkdownItem {
  name: string
  path: string
  sha: string
  data: FrontmatterData
  body: string
}

marked.setOptions({ gfm: true, breaks: true })

function sanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
}

function renderMarkdown(md: string): string {
  const html = marked.parse(md || '', { async: false }) as string
  return sanitizeHtml(html)
}

function parseTagsInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[,，\s]+/)
        .map((s) => s.replace(/^#/, '').trim().toLowerCase())
        .filter(Boolean)
    )
  )
}

function formatDisplayDate(raw?: string): string {
  if (!raw) return ''
  return raw.replace('T', ' ').replace(/\+\d\d:\d\d$/, '').slice(0, 16)
}

export function initStudio() {
  const lockScreen = document.getElementById('studio-lock') as HTMLElement
  const workspace = document.getElementById('studio-app') as HTMLElement
  const tokenInput = document.getElementById('token-input') as HTMLInputElement
  const tokenForm = document.getElementById('token-form') as HTMLFormElement
  const tokenError = document.getElementById('token-error') as HTMLElement
  const connectBtn = document.getElementById('connect-btn') as HTMLButtonElement
  const logoutBtn = document.getElementById('logout-btn') as HTMLButtonElement
  const deployStatusEl = document.getElementById('deploy-status') as HTMLAnchorElement
  const toastEl = document.getElementById('studio-toast') as HTMLElement

  // Tabs
  const tabBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab-btn]'))
  const tabPanels = Array.from(document.querySelectorAll<HTMLElement>('[data-tab-panel]'))

  // Thoughts DOM
  const thoughtBody = document.getElementById('thought-body') as HTMLTextAreaElement
  const thoughtTitle = document.getElementById('thought-title') as HTMLInputElement
  const thoughtTags = document.getElementById('thought-tags') as HTMLInputElement
  const thoughtSource = document.getElementById('thought-source') as HTMLInputElement
  const thoughtSubmit = document.getElementById('thought-submit') as HTMLButtonElement
  const thoughtCancel = document.getElementById('thought-cancel') as HTMLButtonElement
  const thoughtList = document.getElementById('thought-list') as HTMLElement
  const thoughtUploadBtn = document.getElementById('thought-upload-btn') as HTMLButtonElement
  const thoughtFileInput = document.getElementById('thought-file-input') as HTMLInputElement

  // Blog DOM
  const blogList = document.getElementById('blog-list') as HTMLElement
  const blogNewBtn = document.getElementById('blog-new-btn') as HTMLButtonElement
  const blogTitle = document.getElementById('blog-title') as HTMLInputElement
  const blogDesc = document.getElementById('blog-desc') as HTMLInputElement
  const blogDate = document.getElementById('blog-date') as HTMLInputElement
  const blogTags = document.getElementById('blog-tags') as HTMLInputElement
  const blogPin = document.getElementById('blog-pin') as HTMLInputElement
  const blogDraft = document.getElementById('blog-draft') as HTMLInputElement
  const blogBody = document.getElementById('blog-body') as HTMLTextAreaElement
  const blogPreview = document.getElementById('blog-preview') as HTMLElement
  const blogEditorWrap = document.getElementById('blog-editor-wrap') as HTMLElement
  const blogSaveBtn = document.getElementById('blog-save-btn') as HTMLButtonElement
  const blogDeleteBtn = document.getElementById('blog-delete-btn') as HTMLButtonElement
  const blogUploadBtn = document.getElementById('blog-upload-btn') as HTMLButtonElement
  const blogFileInput = document.getElementById('blog-file-input') as HTMLInputElement
  const blogModeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-blog-mode]'))

  // About DOM
  const aboutBody = document.getElementById('about-body') as HTMLTextAreaElement
  const aboutPreview = document.getElementById('about-preview') as HTMLElement
  const aboutEditorWrap = document.getElementById('about-editor-wrap') as HTMLElement
  const aboutSaveBtn = document.getElementById('about-save-btn') as HTMLButtonElement
  const aboutModeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-about-mode]'))

  // Projects DOM
  const projectsList = document.getElementById('projects-list') as HTMLElement
  const projectAddBtn = document.getElementById('project-add-btn') as HTMLButtonElement
  const projectsSaveBtn = document.getElementById('projects-save-btn') as HTMLButtonElement

  let token = ''
  let activeTab: TabName = 'thoughts'
  let thoughts: LoadedMarkdownItem[] = []
  let editingThought: LoadedMarkdownItem | null = null

  let posts: LoadedMarkdownItem[] = []
  let activePost: LoadedMarkdownItem | null = null
  let blogMode: EditorMode = 'split'

  let aboutSha = ''
  let aboutMode: EditorMode = 'split'

  let projectsData: ProjectItem[] = []
  let projectsSha = ''
  let toastTimer: number | undefined
  let deployPollTimer: number | undefined

  function showToast(message: string, isError = false) {
    toastEl.textContent = message
    toastEl.classList.remove('hidden', 'border-red-500/50', 'text-red-500')
    if (isError) {
      toastEl.classList.add('border-red-500/50', 'text-red-500')
    }
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      toastEl.classList.add('hidden')
    }, isError ? 5000 : 2800)
  }

  function handleApiError(err: unknown) {
    if (err instanceof GitHubError) {
      if (err.status === 401) {
        showToast('Token 已失效，请重新连接。', true)
        logout()
        return
      }
      if (err.status === 409) {
        showToast('远端文件已被其他设备（如 Obsidian）更新，请刷新后再保存。', true)
        return
      }
      showToast(err.message, true)
      return
    }
    showToast(err instanceof Error ? err.message : '操作失败', true)
  }

  async function refreshDeployStatus() {
    if (!token) return
    const run = await getLatestDeployStatus(token)
    if (!run) {
      deployStatusEl.classList.add('hidden')
      return
    }
    deployStatusEl.href = run.url
    deployStatusEl.classList.remove('hidden')
    const dot = deployStatusEl.querySelector<HTMLElement>('[data-dot]')
    const label = deployStatusEl.querySelector<HTMLElement>('[data-label]')
    if (!dot || !label) return

    if (run.status === 'completed' && run.conclusion === 'success') {
      dot.className = 'inline-block size-2 rounded-full bg-emerald-500'
      label.textContent = '已上线'
      window.clearInterval(deployPollTimer)
      deployPollTimer = undefined
    } else if (run.status === 'completed') {
      dot.className = 'inline-block size-2 rounded-full bg-red-500'
      label.textContent = '构建失败'
      window.clearInterval(deployPollTimer)
      deployPollTimer = undefined
    } else {
      dot.className = 'inline-block size-2 rounded-full bg-amber-500 animate-pulse'
      label.textContent = '部署中'
    }
  }

  function startDeployPolling() {
    window.clearInterval(deployPollTimer)
    window.setTimeout(refreshDeployStatus, 2500)
    deployPollTimer = window.setInterval(refreshDeployStatus, 6000)
  }

  async function uploadImageAndInsert(file: File, textarea: HTMLTextAreaElement) {
    if (!file.type.startsWith('image/')) {
      showToast('仅支持上传图片文件。', true)
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('图片不能超过 8MB。', true)
      return
    }
    showToast('正在上传图片…')
    try {
      const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
      const now = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
      const safeName = `${stamp}-${Math.random().toString(36).slice(2, 6)}.${ext || 'png'}`
      const repoPath = `public/images/uploads/${safeName}`
      const base64 = arrayBufferToBase64(await file.arrayBuffer())
      await putBinaryFile(token, repoPath, base64, `assets: upload ${safeName}`)

      const mdLink = `![](/images/uploads/${safeName})`
      const start = textarea.selectionStart ?? textarea.value.length
      const end = textarea.selectionEnd ?? textarea.value.length
      textarea.value = textarea.value.slice(0, start) + mdLink + textarea.value.slice(end)
      textarea.selectionStart = textarea.selectionEnd = start + mdLink.length
      textarea.dispatchEvent(new Event('input'))
      showToast('图片已上传并插入')
    } catch (err) {
      handleApiError(err)
    }
  }

  function bindImageUpload(textarea: HTMLTextAreaElement) {
    textarea.addEventListener('paste', (e) => {
      const files = e.clipboardData?.files
      if (!files?.length) return
      const img = Array.from(files).find((f) => f.type.startsWith('image/'))
      if (img) {
        e.preventDefault()
        uploadImageAndInsert(img, textarea)
      }
    })
    textarea.addEventListener('dragover', (e) => {
      e.preventDefault()
    })
    textarea.addEventListener('drop', (e) => {
      const files = e.dataTransfer?.files
      if (!files?.length) return
      const img = Array.from(files).find((f) => f.type.startsWith('image/'))
      if (img) {
        e.preventDefault()
        uploadImageAndInsert(img, textarea)
      }
    })
  }

  function switchTab(name: TabName) {
    activeTab = name
    for (const btn of tabBtns) {
      const active = btn.dataset.tabBtn === name
      btn.classList.toggle('text-primary', active)
      btn.classList.toggle('font-medium', active)
      btn.classList.toggle('text-muted-foreground', !active)
    }
    for (const panel of tabPanels) {
      panel.classList.toggle('hidden', panel.dataset.tabPanel !== name)
    }
  }

  function applyEditorMode(
    mode: EditorMode,
    wrap: HTMLElement,
    textarea: HTMLTextAreaElement,
    preview: HTMLElement,
    btns: HTMLButtonElement[]
  ) {
    for (const btn of btns) {
      const key = btn.dataset.blogMode || btn.dataset.aboutMode
      const active = key === mode
      btn.classList.toggle('bg-muted', active)
      btn.classList.toggle('text-foreground', active)
      btn.classList.toggle('text-muted-foreground', !active)
    }
    textarea.classList.toggle('hidden', mode === 'preview')
    preview.classList.toggle('hidden', mode === 'edit')
    wrap.classList.toggle('lg:grid-cols-2', mode === 'split')
    wrap.classList.toggle('grid-cols-1', mode !== 'split')
    if (mode !== 'edit') {
      preview.innerHTML = renderMarkdown(textarea.value)
    }
  }

  // ==================== Thoughts ====================
  async function loadThoughts() {
    thoughtList.innerHTML = '<p class="text-xs text-muted-foreground py-4">加载中…</p>'
    const dir = await listDirectory(token, 'src/content/thoughts')
    const mdFiles = dir.filter((f) => f.type === 'file' && /\.mdx?$/i.test(f.name))
    const loaded = await Promise.all(
      mdFiles.map(async (item) => {
        const file = await getFile(token, item.path)
        const parsed = parseFrontmatter(file.content)
        return { name: item.name, path: file.path, sha: file.sha, ...parsed }
      })
    )
    thoughts = loaded.sort((a, b) =>
      (b.data.publishDate || '').localeCompare(a.data.publishDate || '')
    )
    renderThoughtsList()
  }

  function resetThoughtComposer() {
    editingThought = null
    thoughtBody.value = ''
    thoughtTitle.value = ''
    thoughtTags.value = ''
    thoughtSource.value = ''
    thoughtSubmit.textContent = '发布随想'
    thoughtCancel.classList.add('hidden')
  }

  function renderThoughtsList() {
    if (!thoughts.length) {
      thoughtList.innerHTML = '<p class="text-xs text-muted-foreground py-4">还没有随想。</p>'
      return
    }
    thoughtList.innerHTML = ''
    for (const item of thoughts) {
      const card = document.createElement('article')
      card.className = 'flex flex-col gap-y-2.5 rounded-lg border border-border bg-card px-5 py-4'

      if (item.data.title) {
        const h3 = document.createElement('h3')
        h3.className = 'font-editorial text-base font-semibold text-foreground'
        h3.textContent = item.data.title
        card.appendChild(h3)
      }

      const content = document.createElement('div')
      content.className =
        'prose max-w-none text-sm leading-relaxed text-foreground/90 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0'
      content.innerHTML = renderMarkdown(item.body)
      card.appendChild(content)

      const footer = document.createElement('div')
      footer.className =
        'flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60 text-xs text-muted-foreground'

      const meta = document.createElement('div')
      meta.className = 'flex flex-wrap items-center gap-2'
      const time = document.createElement('span')
      time.className = 'font-mono-num'
      time.textContent = formatDisplayDate(item.data.publishDate)
      meta.appendChild(time)
      for (const tag of item.data.tags) {
        const span = document.createElement('span')
        span.textContent = `#${tag}`
        meta.appendChild(span)
      }
      if (item.data.source) {
        const src = document.createElement('span')
        src.className = 'rounded bg-muted px-1.5 py-0.5 text-[11px]'
        src.textContent = item.data.source
        meta.appendChild(src)
      }

      const actions = document.createElement('div')
      actions.className = 'flex items-center gap-3'

      const editBtn = document.createElement('button')
      editBtn.type = 'button'
      editBtn.className = 'hover:text-primary cursor-pointer'
      editBtn.textContent = '编辑'
      editBtn.addEventListener('click', () => {
        editingThought = item
        thoughtBody.value = item.body
        thoughtTitle.value = item.data.title || ''
        thoughtTags.value = item.data.tags.join(', ')
        thoughtSource.value = item.data.source || ''
        thoughtSubmit.textContent = '保存修改'
        thoughtCancel.classList.remove('hidden')
        thoughtBody.focus()
        window.scrollTo({ top: 0, behavior: 'smooth' })
      })

      const delBtn = document.createElement('button')
      delBtn.type = 'button'
      delBtn.className = 'hover:text-red-500 cursor-pointer'
      delBtn.textContent = '删除'
      delBtn.addEventListener('click', async () => {
        if (!confirm('确认删除这条随想？')) return
        try {
          await deleteFile(token, item.path, item.sha, `thought: delete ${item.name}`)
          thoughts = thoughts.filter((t) => t.path !== item.path)
          if (editingThought?.path === item.path) resetThoughtComposer()
          renderThoughtsList()
          showToast('已删除，正在同步线上')
          startDeployPolling()
        } catch (err) {
          handleApiError(err)
        }
      })

      actions.append(editBtn, delBtn)
      footer.append(meta, actions)
      card.appendChild(footer)
      thoughtList.appendChild(card)
    }
  }

  async function saveThought() {
    const body = thoughtBody.value.trim()
    if (!body) {
      showToast('先写点内容再发布。', true)
      return
    }
    thoughtSubmit.disabled = true
    try {
      const title = thoughtTitle.value.trim()
      const tags = parseTagsInput(thoughtTags.value)
      const source = thoughtSource.value.trim()
      const publishDate = editingThought?.data.publishDate || formatNowIsoWithOffset()
      const markdown = serializeThoughtMarkdown({ title, publishDate, tags, source }, body)

      let path: string
      let sha: string | undefined
      if (editingThought) {
        path = editingThought.path
        sha = editingThought.sha
      } else {
        const slug = slugifyFilename(title)
        path = `src/content/thoughts/${formatNowDate()}-${slug}.md`
      }

      const res = await putTextFile(
        token,
        path,
        markdown,
        editingThought ? `thought: update ${path.split('/').pop()}` : `thought: publish ${path.split('/').pop()}`,
        sha
      )

      const updated: LoadedMarkdownItem = {
        name: res.path.split('/').pop() || path,
        path: res.path,
        sha: res.sha,
        ...parseFrontmatter(markdown)
      }
      if (editingThought) {
        thoughts = thoughts.map((t) => (t.path === updated.path ? updated : t))
      } else {
        thoughts = [updated, ...thoughts]
      }
      resetThoughtComposer()
      renderThoughtsList()
      showToast('已发布，约 30 秒后同步到线上')
      startDeployPolling()
    } catch (err) {
      handleApiError(err)
    } finally {
      thoughtSubmit.disabled = false
    }
  }

  // ==================== Blog ====================
  async function loadPosts() {
    blogList.innerHTML = '<p class="text-xs text-muted-foreground p-3">加载中…</p>'
    const dir = await listDirectory(token, 'src/content/blog')
    const mdFiles = dir.filter((f) => f.type === 'file' && /\.mdx?$/i.test(f.name))
    const loaded = await Promise.all(
      mdFiles.map(async (item) => {
        const file = await getFile(token, item.path)
        const parsed = parseFrontmatter(file.content)
        return { name: item.name, path: file.path, sha: file.sha, ...parsed }
      })
    )
    posts = loaded.sort((a, b) =>
      (b.data.publishDate || '').localeCompare(a.data.publishDate || '')
    )
    renderBlogList()
    if (!activePost && posts.length) {
      selectPost(posts[0])
    } else if (!posts.length) {
      startNewPost()
    }
  }

  function draftKeyForPost(path: string | null) {
    return `${DRAFT_PREFIX}blog:${path || '__new__'}`
  }

  function renderBlogList() {
    blogList.innerHTML = ''
    for (const item of posts) {
      const btn = document.createElement('button')
      btn.type = 'button'
      const isSelected = activePost?.path === item.path
      btn.className = [
        'w-full text-left px-3 py-2.5 rounded-md transition-colors cursor-pointer flex flex-col gap-y-0.5',
        isSelected ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
      ].join(' ')

      const titleSpan = document.createElement('span')
      titleSpan.className = 'text-sm font-medium truncate'
      titleSpan.textContent = item.data.title || item.name

      const metaSpan = document.createElement('span')
      metaSpan.className = 'font-mono-num text-[11px] text-muted-foreground flex items-center gap-2'
      metaSpan.textContent = [
        formatDisplayDate(item.data.publishDate).slice(0, 10),
        item.data.draft ? '草稿' : '',
        item.data.pin ? '置顶' : ''
      ]
        .filter(Boolean)
        .join(' · ')

      btn.append(titleSpan, metaSpan)
      btn.addEventListener('click', () => selectPost(item))
      blogList.appendChild(btn)
    }
  }

  function selectPost(item: LoadedMarkdownItem) {
    activePost = item
    const cached = localStorage.getItem(draftKeyForPost(item.path))
    if (cached) {
      try {
        const parsed = JSON.parse(cached)
        blogTitle.value = parsed.title ?? item.data.title ?? ''
        blogDesc.value = parsed.description ?? item.data.description ?? ''
        blogDate.value = parsed.publishDate ?? (item.data.publishDate || formatNowDate()).slice(0, 10)
        blogTags.value = parsed.tags ?? item.data.tags.join(', ')
        blogPin.checked = parsed.pin ?? item.data.pin
        blogDraft.checked = parsed.draft ?? item.data.draft
        blogBody.value = parsed.body ?? item.body
      } catch {
        fillBlogForm(item)
      }
    } else {
      fillBlogForm(item)
    }
    blogDeleteBtn.classList.remove('hidden')
    blogSaveBtn.textContent = '保存并发布'
    renderBlogList()
    if (blogMode !== 'edit') blogPreview.innerHTML = renderMarkdown(blogBody.value)
  }

  function fillBlogForm(item: LoadedMarkdownItem) {
    blogTitle.value = item.data.title || ''
    blogDesc.value = item.data.description || ''
    blogDate.value = (item.data.publishDate || formatNowDate()).slice(0, 10)
    blogTags.value = item.data.tags.join(', ')
    blogPin.checked = item.data.pin
    blogDraft.checked = item.data.draft
    blogBody.value = item.body
  }

  function startNewPost() {
    activePost = null
    blogTitle.value = ''
    blogDesc.value = ''
    blogDate.value = formatNowDate()
    blogTags.value = ''
    blogPin.checked = false
    blogDraft.checked = false
    blogBody.value = ''
    blogDeleteBtn.classList.add('hidden')
    blogSaveBtn.textContent = '发布文章'
    renderBlogList()
    if (blogMode !== 'edit') blogPreview.innerHTML = ''
    blogTitle.focus()
  }

  function persistBlogDraft() {
    localStorage.setItem(
      draftKeyForPost(activePost?.path || null),
      JSON.stringify({
        title: blogTitle.value,
        description: blogDesc.value,
        publishDate: blogDate.value,
        tags: blogTags.value,
        pin: blogPin.checked,
        draft: blogDraft.checked,
        body: blogBody.value
      })
    )
  }

  async function savePost() {
    const title = blogTitle.value.trim()
    if (!title) {
      showToast('请填写文章标题。', true)
      blogTitle.focus()
      return
    }
    const publishDate = blogDate.value.trim() || formatNowDate()
    const description = blogDesc.value.trim()
    const tags = parseTagsInput(blogTags.value)
    const body = blogBody.value

    const markdown = serializeBlogMarkdown(
      {
        title,
        description,
        publishDate,
        tags,
        draft: blogDraft.checked,
        pin: blogPin.checked,
        extraLines: activePost?.data.extraLines
      },
      body
    )

    blogSaveBtn.disabled = true
    try {
      const path = activePost
        ? activePost.path
        : `src/content/blog/${publishDate}-${slugifyFilename(title)}.md`
      const res = await putTextFile(
        token,
        path,
        markdown,
        activePost ? `post: update ${title}` : `post: publish ${title}`,
        activePost?.sha
      )

      localStorage.removeItem(draftKeyForPost(activePost?.path || null))
      const updated: LoadedMarkdownItem = {
        name: res.path.split('/').pop() || path,
        path: res.path,
        sha: res.sha,
        ...parseFrontmatter(markdown)
      }
      if (activePost) {
        posts = posts.map((p) => (p.path === updated.path ? updated : p))
      } else {
        posts = [updated, ...posts]
      }
      selectPost(updated)
      showToast('文章已提交，约 30 秒后同步到线上')
      startDeployPolling()
    } catch (err) {
      handleApiError(err)
    } finally {
      blogSaveBtn.disabled = false
    }
  }

  async function removePost() {
    if (!activePost) return
    if (!confirm(`确认删除《${activePost.data.title || activePost.name}》？`)) return
    blogDeleteBtn.disabled = true
    try {
      await deleteFile(token, activePost.path, activePost.sha, `post: delete ${activePost.name}`)
      localStorage.removeItem(draftKeyForPost(activePost.path))
      posts = posts.filter((p) => p.path !== activePost?.path)
      activePost = null
      if (posts.length) selectPost(posts[0])
      else startNewPost()
      showToast('文章已删除')
      startDeployPolling()
    } catch (err) {
      handleApiError(err)
    } finally {
      blogDeleteBtn.disabled = false
    }
  }

  // ==================== About ====================
  async function loadAbout() {
    const file = await getFile(token, 'src/content/pages/about.md')
    aboutSha = file.sha
    const parsed = parseFrontmatter(file.content)
    aboutBody.value = parsed.body
    if (aboutMode !== 'edit') {
      aboutPreview.innerHTML = renderMarkdown(aboutBody.value)
    }
  }

  async function saveAbout() {
    aboutSaveBtn.disabled = true
    try {
      const markdown = serializeAboutMarkdown(aboutBody.value)
      const res = await putTextFile(
        token,
        'src/content/pages/about.md',
        markdown,
        'page: update about',
        aboutSha || undefined
      )
      aboutSha = res.sha
      showToast('About 已更新')
      startDeployPolling()
    } catch (err) {
      handleApiError(err)
    } finally {
      aboutSaveBtn.disabled = false
    }
  }

  // ==================== Projects ====================
  async function loadProjects() {
    const file = await getFile(token, 'src/data/projects.json')
    projectsSha = file.sha
    projectsData = JSON.parse(file.content) as ProjectItem[]
    renderProjectsEditor()
  }

  function renderProjectsEditor() {
    projectsList.innerHTML = ''
    projectsData.forEach((proj, idx) => {
      const card = document.createElement('div')
      card.className = 'flex flex-col gap-y-3 rounded-lg border border-border bg-card p-4'

      card.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input data-field="name" placeholder="项目名称" class="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground" />
          <input data-field="language" placeholder="语言（如 Python / Java）" class="rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground font-mono-num" />
          <label class="inline-flex items-center gap-2 text-xs text-muted-foreground sm:justify-end cursor-pointer">
            <input data-field="featured" type="checkbox" class="accent-primary" />
            <span>首页展示</span>
          </label>
        </div>
        <input data-field="description" placeholder="一句话介绍" class="rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground" />
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input data-field="github" placeholder="GitHub URL" class="rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground" />
          <input data-field="site" placeholder="线上地址 URL（可选）" class="rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground" />
          <input data-field="doc" placeholder="文档 URL（可选）" class="rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground" />
        </div>
        <div class="flex items-center justify-end gap-3 text-xs text-muted-foreground pt-1 border-t border-border/60">
          <button type="button" data-act="up" class="hover:text-primary cursor-pointer">上移</button>
          <button type="button" data-act="down" class="hover:text-primary cursor-pointer">下移</button>
          <button type="button" data-act="delete" class="hover:text-red-500 cursor-pointer">删除</button>
        </div>
      `

      const setVal = (field: string, value: string) => {
        const el = card.querySelector<HTMLInputElement>(`[data-field="${field}"]`)
        if (el) el.value = value
      }
      setVal('name', proj.name || '')
      setVal('language', proj.language || '')
      setVal('description', proj.description || '')
      setVal('github', proj.links?.github || '')
      setVal('site', proj.links?.site || '')
      setVal('doc', proj.links?.doc || '')
      const featEl = card.querySelector<HTMLInputElement>('[data-field="featured"]')
      if (featEl) featEl.checked = Boolean(proj.featured)

      card.addEventListener('input', (e) => {
        const target = e.target as HTMLInputElement
        const field = target.dataset.field
        if (!field) return
        if (field === 'name') proj.name = target.value
        else if (field === 'language') proj.language = target.value || undefined
        else if (field === 'description') proj.description = target.value
        else if (field === 'featured') proj.featured = target.checked
        else if (field === 'github' || field === 'site' || field === 'doc') {
          proj.links = proj.links || {}
          if (target.value.trim()) proj.links[field] = target.value.trim()
          else delete proj.links[field]
        }
      })

      card.querySelector('[data-act="up"]')?.addEventListener('click', () => {
        if (idx === 0) return
        ;[projectsData[idx - 1], projectsData[idx]] = [projectsData[idx], projectsData[idx - 1]]
        renderProjectsEditor()
      })
      card.querySelector('[data-act="down"]')?.addEventListener('click', () => {
        if (idx === projectsData.length - 1) return
        ;[projectsData[idx + 1], projectsData[idx]] = [projectsData[idx], projectsData[idx + 1]]
        renderProjectsEditor()
      })
      card.querySelector('[data-act="delete"]')?.addEventListener('click', () => {
        projectsData.splice(idx, 1)
        renderProjectsEditor()
      })

      projectsList.appendChild(card)
    })
  }

  async function saveProjects() {
    projectsSaveBtn.disabled = true
    try {
      const cleaned = projectsData
        .filter((p) => p.name.trim())
        .map((p) => ({
          name: p.name.trim(),
          description: p.description.trim(),
          ...(p.language?.trim() ? { language: p.language.trim() } : {}),
          featured: Boolean(p.featured),
          links: p.links || {}
        }))
      const json = `${JSON.stringify(cleaned, null, 2)}\n`
      const res = await putTextFile(
        token,
        'src/data/projects.json',
        json,
        'data: update projects',
        projectsSha || undefined
      )
      projectsSha = res.sha
      projectsData = cleaned
      renderProjectsEditor()
      showToast('Projects 已更新')
      startDeployPolling()
    } catch (err) {
      handleApiError(err)
    } finally {
      projectsSaveBtn.disabled = false
    }
  }

  // ==================== Auth & Bootstrap ====================
  async function connectWithToken(candidate: string, persist = true) {
    connectBtn.disabled = true
    tokenError.classList.add('hidden')
    try {
      await verifyRepoAccess(candidate)
      token = candidate
      if (persist) localStorage.setItem(TOKEN_KEY, token)
      lockScreen.classList.add('hidden')
      workspace.classList.remove('hidden')
      switchTab('thoughts')
      await Promise.all([loadThoughts(), loadPosts(), loadAbout(), loadProjects()])
      refreshDeployStatus()
    } catch (err) {
      const msg = err instanceof Error ? err.message : '连接失败，请检查 Token 权限。'
      tokenError.textContent = msg
      tokenError.classList.remove('hidden')
      localStorage.removeItem(TOKEN_KEY)
    } finally {
      connectBtn.disabled = false
    }
  }

  function logout() {
    token = ''
    localStorage.removeItem(TOKEN_KEY)
    window.clearInterval(deployPollTimer)
    workspace.classList.add('hidden')
    lockScreen.classList.remove('hidden')
    tokenInput.value = ''
  }

  // Event bindings
  tokenForm.addEventListener('submit', (e) => {
    e.preventDefault()
    const val = tokenInput.value.trim()
    if (!val) return
    connectWithToken(val)
  })
  logoutBtn.addEventListener('click', logout)

  for (const btn of tabBtns) {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tabBtn as TabName
      switchTab(tab)
    })
  }

  thoughtSubmit.addEventListener('click', saveThought)
  thoughtCancel.addEventListener('click', resetThoughtComposer)
  thoughtBody.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      saveThought()
    }
  })
  thoughtUploadBtn.addEventListener('click', () => thoughtFileInput.click())
  thoughtFileInput.addEventListener('change', () => {
    const file = thoughtFileInput.files?.[0]
    if (file) uploadImageAndInsert(file, thoughtBody)
    thoughtFileInput.value = ''
  })
  bindImageUpload(thoughtBody)

  blogNewBtn.addEventListener('click', startNewPost)
  blogSaveBtn.addEventListener('click', savePost)
  blogDeleteBtn.addEventListener('click', removePost)
  blogUploadBtn.addEventListener('click', () => blogFileInput.click())
  blogFileInput.addEventListener('change', () => {
    const file = blogFileInput.files?.[0]
    if (file) uploadImageAndInsert(file, blogBody)
    blogFileInput.value = ''
  })
  bindImageUpload(blogBody)
  bindImageUpload(aboutBody)

  for (const input of [blogTitle, blogDesc, blogDate, blogTags, blogPin, blogDraft, blogBody]) {
    input.addEventListener('input', () => {
      persistBlogDraft()
      if (input === blogBody && blogMode !== 'edit') {
        blogPreview.innerHTML = renderMarkdown(blogBody.value)
      }
    })
  }

  for (const btn of blogModeBtns) {
    btn.addEventListener('click', () => {
      blogMode = (btn.dataset.blogMode as EditorMode) || 'split'
      applyEditorMode(blogMode, blogEditorWrap, blogBody, blogPreview, blogModeBtns)
    })
  }
  applyEditorMode(blogMode, blogEditorWrap, blogBody, blogPreview, blogModeBtns)

  aboutBody.addEventListener('input', () => {
    if (aboutMode !== 'edit') {
      aboutPreview.innerHTML = renderMarkdown(aboutBody.value)
    }
  })
  aboutSaveBtn.addEventListener('click', saveAbout)
  for (const btn of aboutModeBtns) {
    btn.addEventListener('click', () => {
      aboutMode = (btn.dataset.aboutMode as EditorMode) || 'split'
      applyEditorMode(aboutMode, aboutEditorWrap, aboutBody, aboutPreview, aboutModeBtns)
    })
  }
  applyEditorMode(aboutMode, aboutEditorWrap, aboutBody, aboutPreview, aboutModeBtns)

  projectAddBtn.addEventListener('click', () => {
    projectsData.unshift({
      name: '',
      description: '',
      language: '',
      featured: true,
      links: {}
    })
    renderProjectsEditor()
  })
  projectsSaveBtn.addEventListener('click', saveProjects)

  // Global Cmd/Ctrl+S shortcut
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && token) {
      e.preventDefault()
      if (activeTab === 'blog') savePost()
      else if (activeTab === 'about') saveAbout()
      else if (activeTab === 'projects') saveProjects()
      else if (activeTab === 'thoughts') saveThought()
    }
  })

  // Auto-connect if token cached locally
  const savedToken = localStorage.getItem(TOKEN_KEY)
  if (savedToken) {
    connectWithToken(savedToken, false)
  }
}
