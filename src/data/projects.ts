export interface ProjectItem {
  name: string
  description: string
  language?: string
  featured?: boolean
  links: {
    github?: string
    site?: string
    doc?: string
  }
}

export const projects: ProjectItem[] = [
  {
    name: 'Trivae',
    description: '面向高噪声群聊记录的本地优先 AI Agent，支持混合检索与带证据溯源的问答分析。',
    language: 'Python',
    featured: true,
    links: {
      github: 'https://github.com/kaguranananana/Trivae'
    }
  },
  {
    name: 'RepoPilot',
    description: 'Java Coding Agent Runtime，覆盖 Agent Loop、工具治理、上下文压缩、Skill 激活与 trace 控制面。',
    language: 'Java',
    featured: true,
    links: {
      github: 'https://github.com/kaguranananana/RepoPilot'
    }
  },
  {
    name: 'PerkFlow',
    description: '高并发营销权益履约引擎，结合 Redis 分片 Lua + WAL 与 RocketMQ 微批持久化。',
    language: 'Java',
    featured: true,
    links: {
      github: 'https://github.com/kaguranananana/perkflow'
    }
  },
  {
    name: 'Tulip',
    description: '基于 Astro Theme Pure 二次开发的个人空间，Markdown 内容与视觉设计独立演进。',
    language: 'Astro',
    featured: true,
    links: {
      github: 'https://github.com/kaguranananana/kaguranananana.github.io',
      site: 'https://kaguranananana.github.io'
    }
  }
]
