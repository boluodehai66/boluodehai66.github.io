import { createContentLoader } from 'vitepress'

export interface ProblemRecord {
  url: string
  id: string
  title: string
  platform: 'Codeforces' | 'Luogu'
  section: 'cf' | 'luogu'
  contest: string
  rating: number | null
  difficulty: string
  tags: string[]
  status: string
  date: string
  link: string
  summary: string
}

declare const data: ProblemRecord[]
export { data }

export default createContentLoader(['algo/cf/*.md', 'algo/luogu/*.md'], {
  transform(rawData): ProblemRecord[] {
    return rawData
      .filter((page) => {
        const url = page.url.replace(/index\.html$/, '')
        return url !== '/algo/cf/' && url !== '/algo/luogu/'
      })
      .map((page) => {
        const fm = page.frontmatter || {}
        const isCf = page.url.startsWith('/algo/cf/')
        const section: 'cf' | 'luogu' = isCf ? 'cf' : 'luogu'
        const fallbackId = page.url
          .split('/')
          .filter(Boolean)
          .pop()
          ?.replace(/\.html$/, '')
          .toUpperCase() || 'PROBLEM'

        const rawTags = fm.tags
        const tags = Array.isArray(rawTags)
          ? rawTags.map((t) => String(t).trim()).filter(Boolean)
          : typeof rawTags === 'string'
            ? rawTags
                .split(/[,，、]/)
                .map((t) => t.trim())
                .filter(Boolean)
            : []

        const parsedRating =
          typeof fm.rating === 'number'
            ? fm.rating
            : typeof fm.rating === 'string' && /^\d+$/.test(fm.rating.trim())
              ? Number(fm.rating.trim())
              : null

        return {
          url: page.url,
          id: String(fm.id || fallbackId),
          title: String(fm.title || fallbackId),
          platform: (fm.platform === 'Luogu' || fm.platform === '洛谷'
            ? 'Luogu'
            : isCf
              ? 'Codeforces'
              : 'Luogu') as 'Codeforces' | 'Luogu',
          section,
          contest: String(fm.contest || ''),
          rating: parsedRating,
          difficulty: String(fm.difficulty || (parsedRating ? `*${parsedRating}` : '')),
          tags,
          status: String(fm.status || 'AC'),
          date: fm.date ? String(fm.date).slice(0, 10) : '',
          link: String(fm.link || ''),
          summary: String(fm.summary || '')
        }
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date)
        return a.id.localeCompare(b.id)
      })
  }
})
