import { createContentLoader } from 'vitepress'

export interface VocabUnitRecord {
  url: string
  slug: string
  unit: string
  unitOrder: number
  book: string
  title: string
  date: string
  tags: string[]
  wordCount: number
  wordsPreview: string[]
  allWords: string[]
  summary: string
}

declare const data: VocabUnitRecord[]
export { data }

function extractWordsFromMarkdown(src = ''): string[] {
  const words: string[] = []
  const lines = src.split(/\r?\n/)
  let inTable = false
  let passedSeparator = false

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line.startsWith('|')) {
      inTable = false
      passedSeparator = false
      continue
    }

    if (!inTable) {
      inTable = true
      passedSeparator = false
      continue
    }

    if (!passedSeparator && /^\|[\s:-]+\|/.test(line)) {
      passedSeparator = true
      continue
    }

    if (passedSeparator) {
      const cells = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim())
      if (!cells.length) continue
      const rawWord = cells[0]
        .replace(/\*\*/g, '')
        .replace(/`/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim()
      if (rawWord && rawWord !== '单词' && !/^[-:]+$/.test(rawWord)) {
        words.push(rawWord)
      }
    }
  }

  return words
}

function parseUnitOrder(unit: string, slug: string): number {
  const m = (unit || slug).match(/(\d+)/)
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER
}

export default createContentLoader(['english/vocab/*.md'], {
  includeSrc: true,
  transform(rawData): VocabUnitRecord[] {
    return rawData
      .filter((page) => {
        const url = page.url.replace(/index\.html$/, '')
        return url !== '/english/vocab/'
      })
      .map((page) => {
        const fm = page.frontmatter || {}
        const slug =
          page.url
            .split('/')
            .filter(Boolean)
            .pop()
            ?.replace(/\.html$/, '') || 'unit'

        const rawTags = fm.tags
        const tags = Array.isArray(rawTags)
          ? rawTags.map((t) => String(t).trim()).filter(Boolean)
          : typeof rawTags === 'string'
            ? rawTags
                .split(/[,，、]/)
                .map((t) => t.trim())
                .filter(Boolean)
            : []

        const allWords = extractWordsFromMarkdown(page.src || '')
        const unit = String(fm.unit || slug.toUpperCase())
        const wordCount =
          typeof fm.count === 'number' && fm.count > 0 ? fm.count : allWords.length

        return {
          url: page.url,
          slug,
          unit,
          unitOrder:
            typeof fm.order === 'number' ? fm.order : parseUnitOrder(unit, slug),
          book: String(fm.book || fm.source || '红宝书 · 必考词'),
          title: String(fm.title || unit),
          date: fm.date ? String(fm.date).slice(0, 10) : '',
          tags,
          wordCount,
          wordsPreview: allWords.slice(0, 6),
          allWords,
          summary: String(fm.summary || '')
        }
      })
      .sort((a, b) => {
        if (a.book !== b.book) return a.book.localeCompare(b.book, 'zh-CN')
        if (a.unitOrder !== b.unitOrder) return a.unitOrder - b.unitOrder
        return a.slug.localeCompare(b.slug)
      })
  }
})
