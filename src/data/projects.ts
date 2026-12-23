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

export const projects: ProjectItem[] = rawProjects as ProjectItem[]
