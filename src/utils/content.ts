import { getCollection, type CollectionEntry } from 'astro:content'

const isProd = import.meta.env.PROD

export async function getPublishedPosts(): Promise<CollectionEntry<'blog'>[]> {
  const posts = await getCollection('blog', ({ data }) => (isProd ? !data.draft : true))
  return posts.sort((a, b) => {
    if (a.data.pin && !b.data.pin) return -1
    if (!a.data.pin && b.data.pin) return 1
    return b.data.publishDate.valueOf() - a.data.publishDate.valueOf()
  })
}

export async function getPublishedThoughts(): Promise<CollectionEntry<'thoughts'>[]> {
  const thoughts = await getCollection('thoughts', ({ data }) => (isProd ? !data.draft : true))
  return thoughts.sort((a, b) => b.data.publishDate.valueOf() - a.data.publishDate.valueOf())
}

export function formatDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDateTime(date: Date): string {
  const base = formatDate(date)
  const h = date.getHours()
  const min = date.getMinutes()
  if (h === 0 && min === 0) return base
  return `${base} ${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export function groupPostsByYear(
  posts: CollectionEntry<'blog'>[]
): [number, CollectionEntry<'blog'>[]][] {
  const map = new Map<number, CollectionEntry<'blog'>[]>()
  for (const post of posts) {
    const year = post.data.publishDate.getFullYear()
    const bucket = map.get(year)
    if (bucket) {
      bucket.push(post)
    } else {
      map.set(year, [post])
    }
  }
  return Array.from(map.entries()).sort((a, b) => b[0] - a[0])
}
