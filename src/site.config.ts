import type { Config, IntegrationUserConfig, ThemeUserConfig } from 'astro-pure/types'

export interface TulipSocialLink {
  label: string
  href: string
  external?: boolean
  visible?: boolean
}

export interface GiscusConfig {
  enable: boolean
  repo: `${string}/${string}`
  repoId: string
  category: string
  categoryId: string
  mapping?: 'pathname' | 'url' | 'title'
  lang?: string
}

export const tulip = {
  tagline: '记录技术思考、项目实践与日常随想。',
  email: 'a2813288477@outlook.com',
  githubUsername: 'kaguranananana',
  socials: [
    { label: 'GitHub', href: 'https://github.com/kaguranananana', external: true },
    { label: 'X', href: 'https://x.com/AnonTokyo44480', external: true, visible: false },
    {
      label: '小红书',
      href: 'https://www.xiaohongshu.com/user/profile/66a9f7b0000000001d021a8d',
      external: true,
      visible: false
    },
    { label: 'RSS', href: '/rss.xml', external: false, visible: false }
  ] satisfies TulipSocialLink[],
  // 开启 GitHub Discussions 后前往 https://giscus.app 获取 repoId 与 categoryId，改为 enable: true 即可零服务器启用评论
  giscus: {
    enable: false,
    repo: 'kaguranananana/kaguranananana.github.io',
    repoId: '',
    category: 'Announcements',
    categoryId: '',
    mapping: 'pathname',
    lang: 'zh-CN'
  } satisfies GiscusConfig
}

export const theme: ThemeUserConfig = {
  title: 'Tulip',
  author: 'Tulip',
  description: tulip.tagline,
  favicon: '/favicon/tulip.svg',
  socialCard: '/images/social-card.png',
  locale: {
    lang: 'zh-CN',
    attrs: 'zh_CN',
    dateLocale: 'zh-CN',
    dateOptions: {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }
  },
  logo: {
    src: '/src/assets/avatar.png',
    alt: 'Tulip'
  },

  titleDelimiter: '·',
  prerender: true,
  npmCDN: 'https://cdn.jsdelivr.net/npm',
  head: [],
  customCss: [],

  header: {
    menu: [
      { title: 'Blog', link: '/blog' },
      { title: 'Thoughts', link: '/thoughts' },
      { title: 'Projects', link: '/projects' },
      { title: 'About', link: '/about' }
    ]
  },

  footer: {
    year: `© ${new Date().getFullYear()}`,
    links: [],
    credits: false,
    social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/kaguranananana' }]
  },

  content: {
    externalLinks: {
      content: ' ↗',
      properties: { style: 'user-select:none' }
    },
    blogPageSize: 12,
    share: ['x']
  }
}

export const integ: IntegrationUserConfig = {
  links: {
    logbook: [],
    applyTip: [],
    cacheAvatar: false
  },
  pagefind: true,
  quote: {
    server: '',
    target: `() => ''`
  },
  typography: {
    class: 'prose text-base',
    blockquoteStyle: 'normal',
    inlineCodeBlockStyle: 'modern'
  },
  mediumZoom: {
    enable: true,
    selector: '.prose .zoomable',
    options: {
      className: 'zoomable'
    }
  },
  waline: {
    enable: false,
    server: ''
  }
}

const config = { ...theme, integ } as Config
export default config
