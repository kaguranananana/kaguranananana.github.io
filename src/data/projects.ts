import rawProjects from './projects.json'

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

const LANGUAGE_ACCENTS: Record<string, string> = {
  python: '#3B7EA1',
  java: '#C96F4B',
  astro: '#6F58C9',
  typescript: '#2B50AA',
  javascript: '#C49A2C',
  rust: '#B35D43',
  go: '#2E8B99'
}

export function getLanguageAccent(language?: string): string {
  if (!language) return 'hsl(var(--primary))'
  return LANGUAGE_ACCENTS[language.toLowerCase()] ?? 'hsl(var(--primary))'
}

export const projects: ProjectItem[] = rawProjects as ProjectItem[]
