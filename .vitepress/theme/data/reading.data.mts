import { createContentLoader } from 'vitepress'

export interface ReadingRecord {
  url: string
  slug: string
  id: string
  group: string
  shortGroup: string
  year: number | null
  exam: string
  order: number
  title: string
  topic: string
  questions: string
  status: string
  tags: string[]
  date: string
  summary: string
  passageWordCount: number
  vocabCount: number
  sentenceCount: number
  knowledgeCount: number
  wordsPreview: string[]
  allWords: string[]
}

declare const data: ReadingRecord[]
export { data }

function splitH2Sections(src = ''): Map<string, string> {
  const sections = new Map<string, string>()
  const cleaned = src.replace(/^---[\s\S]*?---\s*/, '')
  const lines = cleaned.split(/\r?\n/)
  let currentKey = ''
  let buf: string[] = []

  const flush = () => {
    if (currentKey) {
      sections.set(currentKey, buf.join('\n').trim())
    }
  }

  for (const line of lines) {
    const m = line.match(/^##\s+(.+?)\s*$/)
    if (m) {
      flush()
      currentKey = m[1].trim()
      buf = []
    } else if (currentKey) {
      buf.push(line)
    }
  }
  flush()
  return sections
}

function findSection(sections: Map<string, string>, pattern: RegExp): string {
  for (const [heading, body] of sections.entries()) {
    if (pattern.test(heading)) return body
  }
  return ''
}

function extractVocabWords(section = ''): string[] {
  if (!section) return []
  const words: string[] = []
  const lines = section.split(/\r?\n/)

  // 1. 优先从 ### 卡片标题提取词条（如：### handicap · /.../ · [P1] 或 ### 1. handicap）
  for (const raw of lines) {
    const m = raw.match(/^###\s+(.+?)\s*$/)
    if (!m) continue
    let head = m[1]
      .replace(/^\d+[.)、]\s*/, '')
      .replace(/\[(?:P|Q)\d+\]/gi, '')
      .split(/[·|｜—–/（(]/)[0]
      .replace(/[*`]/g, '')
      .trim()
    if (head && !/^待补充|示例|占位/.test(head)) {
      words.push(head)
    }
  }

  // 2. 兼容 Markdown 表格写法
  if (words.length === 0) {
    let inTable = false
    let passedSep = false
    for (const raw of lines) {
      const line = raw.trim()
      if (!line.startsWith('|')) {
        inTable = false
        passedSep = false
        continue
      }
      if (!inTable) {
        inTable = true
        passedSep = false
        continue
      }
      if (!passedSep && /^\|[\s:-]+\|/.test(line)) {
        passedSep = true
        continue
      }
      if (passedSep) {
        const cells = line
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim())
        if (!cells.length) continue
        const w = cells[0].replace(/[*`]/g, '').trim()
        if (w && w !== '单词' && w !== '词条' && !/^[-:]+$/.test(w)) {
          words.push(w)
        }
      }
    }
  }

  return words
}

function countH3Cards(section = ''): number {
  if (!section) return 0
  let count = 0
  for (const raw of section.split(/\r?\n/)) {
    const m = raw.match(/^###\s+(.+?)\s*$/)
    if (m && !/^待补充|示例|占位/.test(m[1].trim())) {
      count++
    }
  }
  return count
}

function countKnowledgePoints(section = ''): number {
  if (!section) return 0
  const h3 = countH3Cards(section)
  if (h3 > 0) return h3
  let bullets = 0
  for (const raw of section.split(/\r?\n/)) {
    if (/^[-*+]\s+\S/.test(raw.trim())) bullets++
  }
  return bullets
}

function countEnglishWords(section = ''): number {
  if (!section) return 0
  const stripped = section
    .replace(/^>.*$/gm, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`[\]()]/g, ' ')
  const matches = stripped.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)
  return matches ? matches.length : 0
}

function parseOrder(id: string, slug: string): number {
  const m = (id || slug).match(/(\d+)/)
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER
}

export default createContentLoader(['english/reading/**/*.md'], {
  includeSrc: true,
  transform(rawData): ReadingRecord[] {
    return rawData
      .filter((page) => {
        const url = page.url.replace(/index\.html$/, '')
        return url !== '/english/reading/'
      })
      .map((page) => {
        const fm = page.frontmatter || {}
        const segments = page.url.split('/').filter(Boolean)
        const slug = segments[segments.length - 1]?.replace(/\.html$/, '') || 'text'

        const rawTags = fm.tags
        const tags = Array.isArray(rawTags)
          ? rawTags.map((t) => String(t).trim()).filter(Boolean)
          : typeof rawTags === 'string'
            ? rawTags
                .split(/[,，、]/)
                .map((t) => t.trim())
                .filter(Boolean)
            : []

        const sections = splitH2Sections(page.src || '')
        const articleSec = findSection(sections, /原文|文章|正文|passage|article/i)
        const vocabSec = findSection(sections, /单词|词汇|生词|vocab/i)
        const sentenceSec = findSection(sections, /句型|长难句|句子|语法|sentence/i)
        const knowledgeSec = findSection(sections, /知识|考点|结构|逻辑|解题|总结|复盘|knowledge/i)

        const allWords = extractVocabWords(vocabSec)
        const vocabCount =
          typeof fm.vocabCount === 'number' ? fm.vocabCount : allWords.length
        const sentenceCount =
          typeof fm.sentenceCount === 'number'
            ? fm.sentenceCount
            : countH3Cards(sentenceSec)
        const knowledgeCount = countKnowledgePoints(knowledgeSec)

        const id = String(fm.id || slug.toUpperCase())
        const year =
          typeof fm.year === 'number'
            ? fm.year
            : typeof fm.year === 'string' && /^\d{4}$/.test(fm.year.trim())
              ? Number(fm.year.trim())
              : null

        const group = String(fm.group || (year ? `${year}年 考研英语` : '英语精读'))
        const shortGroup = String(fm.shortGroup || (year ? `${year}` : group))

        const inferredStatus =
          fm.status
            ? String(fm.status)
            : vocabCount > 0 || sentenceCount > 0
              ? '精读中'
              : '待批注'

        return {
          url: page.url,
          slug,
          id,
          group,
          shortGroup,
          year,
          exam: String(fm.exam || ''),
          order: typeof fm.order === 'number' ? fm.order : parseOrder(id, slug),
          title: String(fm.title || id),
          topic: String(fm.topic || ''),
          questions: String(fm.questions || ''),
          status: inferredStatus,
          tags,
          date: fm.date ? String(fm.date).slice(0, 10) : '',
          summary: String(fm.summary || ''),
          passageWordCount: countEnglishWords(articleSec),
          vocabCount,
          sentenceCount,
          knowledgeCount,
          wordsPreview: allWords.slice(0, 6),
          allWords
        }
      })
      .sort((a, b) => {
        if ((a.year ?? 0) !== (b.year ?? 0)) return (b.year ?? 0) - (a.year ?? 0)
        if (a.group !== b.group) return a.group.localeCompare(b.group, 'zh-CN')
        if (a.order !== b.order) return a.order - b.order
        return a.slug.localeCompare(b.slug)
      })
  }
})
