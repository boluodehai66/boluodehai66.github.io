<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, useRoute } from 'vitepress'
import { data as allReadings } from '../data/reading.data.mts'

interface NoteCard {
  id: string
  index: number
  kind: 'vocab' | 'sentence' | 'knowledge'
  term: string
  matchTerms: string[]
  meta: string
  para: string
  titleText: string
  bodyHtml: string
  plainText: string
  quoteText: string
  hasPolysemy: boolean
}

interface AnchorGroup {
  key: string
  label: string
  shortLabel: string
  cards: NoteCard[]
}

type LeftTab = 'article' | 'questions'
type RightTab = 'vocab' | 'sentence' | 'knowledge'

const RIGHT_TAB_ORDER: RightTab[] = ['vocab', 'sentence', 'knowledge']

const { frontmatter } = useData()
const route = useRoute()

const sourceRef = ref<HTMLElement | null>(null)
const splitContainerRef = ref<HTMLElement | null>(null)
const leftScrollRef = ref<HTMLElement | null>(null)
const vocabScrollRef = ref<HTMLElement | null>(null)
const sentenceScrollRef = ref<HTMLElement | null>(null)
const knowledgeScrollRef = ref<HTMLElement | null>(null)
const articleSectionRef = ref<HTMLElement | null>(null)
const questionsSectionRef = ref<HTMLElement | null>(null)

const articleTabRef = ref<HTMLElement | null>(null)
const questionsTabRef = ref<HTMLElement | null>(null)
const vocabTabRef = ref<HTMLElement | null>(null)
const sentenceTabRef = ref<HTMLElement | null>(null)
const knowledgeTabRef = ref<HTMLElement | null>(null)
const anchorTrackRef = ref<HTMLElement | null>(null)
const anchorBtnRefs = ref<Record<string, HTMLElement | null>>({})

const articleRawHtml = ref('')
const questionsHtml = ref('')
const vocabIntroHtml = ref('')
const sentenceIntroHtml = ref('')
const knowledgeIntroHtml = ref('')
const vocabCards = ref<NoteCard[]>([])
const sentenceCards = ref<NoteCard[]>([])
const knowledgeCards = ref<NoteCard[]>([])

const activeLeftTab = ref<LeftTab>('article')
const activeRightTab = ref<RightTab>('vocab')
const activeAnchorByTab = ref<Record<RightTab, string>>({
  vocab: '',
  sentence: '',
  knowledge: ''
})

const isSplitMode = ref(true)
const isZenMode = ref(false)
const highlightEnabled = ref(true)
const showTranslation = ref(true)
const showAnswers = ref(true)
const syncScrollEnabled = ref(true)
const leftRatio = ref(52)
const isDragging = ref(false)
const leftFontSize = ref(16)
const rightFontSize = ref(14)
const noteFilter = ref('')
const focusedNoteId = ref('')
const selectedOptions = ref<Record<string, string>>({})

// 左栏顶部滑动指示条
const leftPillLeft = ref(0)
const leftPillWidth = ref(0)
const leftPillVisible = ref(false)
const leftPillAnimated = ref(false)

// 右栏顶部滑动指示条
const rightPillLeft = ref(0)
const rightPillWidth = ref(0)
const rightPillVisible = ref(false)
const rightPillAnimated = ref(false)

// 段落/题目定位锚点滑动指示条
const anchorPillLeft = ref(0)
const anchorPillWidth = ref(0)
const anchorPillVisible = ref(false)
const anchorPillAnimated = ref(false)

let leftScrollRaf = 0
let rightScrollRaf = 0
let isProgrammaticLeftScroll = false
let isProgrammaticRightScroll = false
let lastLeftAnchor = ''
let focusTimer = 0
let pulseTimer = 0
let mutationObserver: MutationObserver | null = null

const normalizeRoute = (p: string) =>
  p.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '')

const currentRecordIndex = computed(() => {
  const cur = normalizeRoute(route.path)
  return allReadings.findIndex((r) => normalizeRoute(r.url) === cur)
})

const currentRecord = computed(() =>
  currentRecordIndex.value >= 0 ? allReadings[currentRecordIndex.value] : null
)

const groupSiblings = computed(() => {
  const curGroup = String(frontmatter.value.group || currentRecord.value?.group || '')
  if (!curGroup) return allReadings
  return allReadings.filter((r) => r.group === curGroup)
})

const siblingIndex = computed(() => {
  const cur = normalizeRoute(route.path)
  return groupSiblings.value.findIndex((r) => normalizeRoute(r.url) === cur)
})

const prevPassage = computed(() =>
  siblingIndex.value > 0 ? groupSiblings.value[siblingIndex.value - 1] : null
)

const nextPassage = computed(() =>
  siblingIndex.value >= 0 && siblingIndex.value < groupSiblings.value.length - 1
    ? groupSiblings.value[siblingIndex.value + 1]
    : null
)

const passageId = computed(() => String(frontmatter.value.id || currentRecord.value?.id || 'TEXT'))
const passageShortGroup = computed(() =>
  String(frontmatter.value.shortGroup || currentRecord.value?.shortGroup || '')
)
const passageGroup = computed(() =>
  String(frontmatter.value.group || currentRecord.value?.group || '英语精读')
)
const passageTitle = computed(() =>
  String(frontmatter.value.title || currentRecord.value?.title || passageId.value)
)
const passageTopic = computed(() =>
  String(frontmatter.value.topic || currentRecord.value?.topic || '')
)
const passageQuestions = computed(() =>
  String(frontmatter.value.questions || currentRecord.value?.questions || '')
)
const passageDate = computed(() =>
  frontmatter.value.date ? String(frontmatter.value.date).slice(0, 10) : ''
)
const passageStatus = computed(() => {
  if (frontmatter.value.status) return String(frontmatter.value.status)
  if (vocabCards.value.length || sentenceCards.value.length) return '精读中'
  return '待批注'
})

const statusClass = computed(() => {
  if (passageStatus.value === '已完成') return 'status-done'
  if (passageStatus.value === '精读中') return 'status-progress'
  return 'status-pending'
})

const passageTags = computed<string[]>(() => {
  const raw = frontmatter.value.tags
  if (Array.isArray(raw)) return raw.map((t) => String(t).trim()).filter(Boolean)
  if (typeof raw === 'string') {
    return raw
      .split(/[,，、]/)
      .map((t) => t.trim())
      .filter(Boolean)
  }
  return []
})

const hasArticle = computed(() => articleRawHtml.value.trim().length > 0)
const hasTranslation = computed(() => /<blockquote\b/i.test(articleRawHtml.value))
const hasQuestions = computed(() => questionsHtml.value.trim().length > 0)

const rightTabIndex = computed(() => RIGHT_TAB_ORDER.indexOf(activeRightTab.value))

const articleStats = computed(() => {
  if (!articleRawHtml.value) return { words: 0, paragraphs: 0 }
  const withoutTrans = articleRawHtml.value.replace(/<blockquote\b[\s\S]*?<\/blockquote>/gi, '')
  const text = withoutTrans.replace(/<[^>]+>/g, ' ')
  const words = (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []).length
  const paragraphs = (withoutTrans.match(/<p\b/gi) || []).length
  return { words, paragraphs }
})

function formatAnchorLabel(code: string): { shortLabel: string; fullLabel: string } {
  if (/^P\d+$/i.test(code)) {
    const n = code.slice(1)
    return { shortLabel: `第${n}段`, fullLabel: `第 ${n} 段 · ${code.toUpperCase()}` }
  }
  if (/^Q\d+$/i.test(code)) {
    const n = code.slice(1)
    return { shortLabel: `第${n}题`, fullLabel: `真题第 ${n} 题 · ${code.toUpperCase()}` }
  }
  return { shortLabel: code || '综合', fullLabel: code || '综合笔记' }
}

function compareAnchorKeys(a: string, b: string): number {
  const rank = (k: string) => (k.startsWith('P') ? 0 : k.startsWith('Q') ? 1 : 2)
  if (rank(a) !== rank(b)) return rank(a) - rank(b)
  const na = Number(a.replace(/\D/g, '')) || 999
  const nb = Number(b.replace(/\D/g, '')) || 999
  return na - nb
}

function filterCardsList(cards: NoteCard[], query: string): NoteCard[] {
  const q = query.trim().toLowerCase()
  if (!q) return cards
  return cards.filter((card) => {
    const hay = `${card.term} ${card.meta} ${card.para} ${card.titleText} ${card.plainText}`.toLowerCase()
    return hay.includes(q)
  })
}

function groupCardsByAnchor(cards: NoteCard[]): AnchorGroup[] {
  const byKey = new Map<string, NoteCard[]>()
  for (const card of cards) {
    const key = card.para || 'OTHER'
    const bucket = byKey.get(key)
    if (bucket) bucket.push(card)
    else byKey.set(key, [card])
  }
  return Array.from(byKey.entries())
    .sort((a, b) => compareAnchorKeys(a[0], b[0]))
    .map(([key, list]) => {
      const { shortLabel, fullLabel } = formatAnchorLabel(key === 'OTHER' ? '' : key)
      return {
        key,
        label: fullLabel,
        shortLabel,
        cards: list
      }
    })
}

const filteredVocabCards = computed(() => filterCardsList(vocabCards.value, noteFilter.value))
const filteredSentenceCards = computed(() => filterCardsList(sentenceCards.value, noteFilter.value))
const filteredKnowledgeCards = computed(() => filterCardsList(knowledgeCards.value, noteFilter.value))

const vocabGroups = computed(() => groupCardsByAnchor(filteredVocabCards.value))
const sentenceGroups = computed(() => groupCardsByAnchor(filteredSentenceCards.value))

const activeAnchorGroups = computed<AnchorGroup[]>(() => {
  if (activeRightTab.value === 'vocab') {
    return vocabGroups.value.filter((g) => g.key !== 'OTHER')
  }
  if (activeRightTab.value === 'sentence') {
    return sentenceGroups.value.filter((g) => g.key !== 'OTHER')
  }
  return []
})

const currentActiveAnchor = computed(() => {
  const cur = activeAnchorByTab.value[activeRightTab.value]
  if (cur && activeAnchorGroups.value.some((g) => g.key === cur)) return cur
  return activeAnchorGroups.value[0]?.key || ''
})

const activeTabTotalCount = computed(() => {
  if (activeRightTab.value === 'vocab') return vocabCards.value.length
  if (activeRightTab.value === 'sentence') return sentenceCards.value.length
  return knowledgeCards.value.length
})

const showRightToolsBar = computed(
  () => activeTabTotalCount.value >= 2 || activeAnchorGroups.value.length > 0 || noteFilter.value.length > 0
)

function getRightScroller(tab: RightTab = activeRightTab.value): HTMLElement | null {
  if (tab === 'vocab') return vocabScrollRef.value
  if (tab === 'sentence') return sentenceScrollRef.value
  return knowledgeScrollRef.value
}

function setAnchorBtnRef(el: unknown, key: string) {
  anchorBtnRefs.value[key] = el instanceof HTMLElement ? el : null
}

function cleanHeadingText(el: Element): string {
  const clone = el.cloneNode(true) as Element
  clone.querySelectorAll('.header-anchor').forEach((a) => a.remove())
  return (clone.textContent || '').trim()
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function parseCardHeading(rawHeading: string, kind: 'vocab' | 'sentence' | 'knowledge') {
  const bracketMatch = rawHeading.match(/\[((?:P|Q)\d+)\]/i)
  const fallbackMatch = !bracketMatch ? rawHeading.match(/\b((?:P|Q)\d+)\b/i) : null
  const para = (bracketMatch?.[1] || fallbackMatch?.[1] || '').toUpperCase()

  const withoutPara = rawHeading
    .replace(/\s*[·|｜]?\s*\[(?:P|Q)\d+\]/gi, '')
    .replace(/^\d+[.)、]\s*/, '')
    .trim()

  if (kind === 'vocab') {
    const parts = withoutPara
      .split(/\s*[·|｜]\s*/)
      .map((s) => s.trim())
      .filter(Boolean)
    const term = (parts[0] || withoutPara).replace(/[*`]/g, '').trim()
    const meta = parts.slice(1).join(' · ')
    return { term, meta, para, titleText: withoutPara || rawHeading }
  }

  return {
    term: withoutPara || rawHeading,
    meta: '',
    para,
    titleText: withoutPara || rawHeading
  }
}

function extractMatchTerms(term: string, bodyEls: Element[]): string[] {
  const set = new Set<string>()
  const add = (raw: string) => {
    const cleaned = raw.trim()
    if (cleaned.length >= 2 && /[A-Za-z]/.test(cleaned) && !/\b(sth|sb)\b/i.test(cleaned)) {
      set.add(cleaned)
    }
  }

  const parenMatches = term.match(/\(([^)]+)\)/g) || []
  for (const pm of parenMatches) {
    pm.slice(1, -1)
      .split(/[,/，\s]+/)
      .forEach((s) => add(s))
  }

  const base = term.replace(/\([^)]*\)/g, '').trim()
  add(base)

  for (const el of bodyEls) {
    el.querySelectorAll('li, p').forEach((node) => {
      const txt = node.textContent || ''
      if (/原文形态|文中形态|真题形态|匹配形态/.test(txt)) {
        node.querySelectorAll('code').forEach((codeEl) => {
          const val = (codeEl.textContent || '').trim()
          if (val.length >= 2 && val.length <= 42 && /[A-Za-z]/.test(val)) {
            add(val)
          }
        })
      }
    })
  }

  return Array.from(set)
}

function splitBucketIntoCards(
  elements: Element[],
  kind: 'vocab' | 'sentence' | 'knowledge'
): { introHtml: string; cards: NoteCard[] } {
  const introParts: string[] = []
  const cards: NoteCard[] = []

  let currentHeading = ''
  let currentEls: Element[] = []

  const flush = () => {
    if (!currentHeading) return
    const parsed = parseCardHeading(currentHeading, kind)
    const bodyHtml = currentEls.map((el) => el.outerHTML).join('')
    const plainText = currentEls.map((el) => el.textContent || '').join(' ').trim()
    const firstQuote = currentEls.find((el) => el.tagName === 'BLOCKQUOTE')?.textContent?.trim() || ''
    const hasPolysemy = /熟词生义|熟词僻义|一词多义/.test(`${currentHeading} ${plainText}`)

    cards.push({
      id: `${kind}-${cards.length}`,
      index: cards.length + 1,
      kind,
      term: parsed.term,
      matchTerms: kind === 'vocab' ? extractMatchTerms(parsed.term, currentEls) : [],
      meta: parsed.meta,
      para: parsed.para,
      titleText: parsed.titleText,
      bodyHtml,
      plainText,
      quoteText: firstQuote,
      hasPolysemy
    })
  }

  for (const el of elements) {
    if (el.tagName === 'H3') {
      flush()
      currentHeading = cleanHeadingText(el)
      currentEls = []
    } else if (currentHeading) {
      currentEls.push(el)
    } else {
      introParts.push(el.outerHTML)
    }
  }
  flush()

  return { introHtml: introParts.join(''), cards }
}

function parseReadingContent() {
  const root = sourceRef.value
  if (!root) return

  let container: Element | null = root
  while (
    container &&
    container.children.length === 1 &&
    container.firstElementChild?.tagName === 'DIV' &&
    !container.firstElementChild.className.includes('language-')
  ) {
    container = container.firstElementChild
  }
  if (!container) return

  const articleEls: Element[] = []
  const questionEls: Element[] = []
  const vocabEls: Element[] = []
  const sentenceEls: Element[] = []
  const knowledgeEls: Element[] = []

  type Bucket = 'article' | 'questions' | 'vocab' | 'sentence' | 'knowledge'
  let bucket: Bucket = 'article'

  for (const el of Array.from(container.children)) {
    const tag = el.tagName
    if (tag === 'H1') continue

    if (tag === 'H2') {
      const heading = cleanHeadingText(el)
      if (/单词|词汇|生词|词组|短语|vocab|word/i.test(heading)) {
        bucket = 'vocab'
        continue
      }
      if (/句型|长难句|句子|语法|sentence|grammar/i.test(heading)) {
        bucket = 'sentence'
        continue
      }
      if (/知识|考点|结构|逻辑|解题|总结|复盘|答案|notes|knowledge/i.test(heading)) {
        bucket = 'knowledge'
        continue
      }
      if (/题目|真题|问题|习题|question/i.test(heading)) {
        bucket = 'questions'
        questionEls.push(el)
        continue
      }
      bucket = 'article'
      articleEls.push(el)
      continue
    }

    if (bucket === 'vocab') vocabEls.push(el)
    else if (bucket === 'sentence') sentenceEls.push(el)
    else if (bucket === 'knowledge') knowledgeEls.push(el)
    else if (bucket === 'questions') questionEls.push(el)
    else articleEls.push(el)
  }

  articleRawHtml.value = articleEls.map((el) => el.outerHTML).join('')
  questionsHtml.value = questionEls.map((el) => el.outerHTML).join('')

  const vRes = splitBucketIntoCards(vocabEls, 'vocab')
  const sRes = splitBucketIntoCards(sentenceEls, 'sentence')
  const kRes = splitBucketIntoCards(knowledgeEls, 'knowledge')

  vocabIntroHtml.value = vRes.introHtml
  vocabCards.value = vRes.cards
  sentenceIntroHtml.value = sRes.introHtml
  sentenceCards.value = sRes.cards
  knowledgeIntroHtml.value = kRes.introHtml
  knowledgeCards.value = kRes.cards

  activeAnchorByTab.value = {
    vocab: vRes.cards.find((c) => c.para)?.para || '',
    sentence: sRes.cards.find((c) => c.para)?.para || '',
    knowledge: ''
  }
}

// 在左侧原文及真题题目中安全高亮已批注的单词/短语
function buildVocabHighlightedHtml(raw: string, skipHeadings: boolean): string {
  if (!raw || !highlightEnabled.value || !vocabCards.value.length || typeof document === 'undefined') {
    return raw
  }

  interface MatchRule {
    id: string
    regexPart: string
    exactLower: string
    isSingleWord: boolean
    priority: number
  }

  const rules: MatchRule[] = []
  const seen = new Set<string>()

  for (const card of vocabCards.value) {
    for (const term of card.matchTerms) {
      const key = term.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)

      const isSingleWord = /^[A-Za-z-]+$/.test(term) && term.length >= 4
      const esc = escapeRegExp(term)
      const regexPart = isSingleWord ? `${esc}(?:s|es|ed|d|ing|ly)?` : esc
      rules.push({
        id: card.id,
        regexPart,
        exactLower: key,
        isSingleWord,
        priority: term.length
      })
    }
  }

  if (!rules.length) return raw
  rules.sort((a, b) => b.priority - a.priority)

  const combined = new RegExp(
    `(?<![A-Za-z])(${rules.map((r) => r.regexPart).join('|')})(?![A-Za-z])`,
    'gi'
  )

  const resolveNoteId = (matched: string): string => {
    const lower = matched.toLowerCase()
    for (const r of rules) {
      if (r.exactLower === lower) return r.id
    }
    for (const r of rules) {
      if (r.isSingleWord && lower.startsWith(r.exactLower)) return r.id
    }
    return ''
  }

  const wrapper = document.createElement('div')
  wrapper.innerHTML = raw

  const skipTags = skipHeadings
    ? ['BUTTON', 'A', 'CODE', 'SCRIPT', 'STYLE', 'H2', 'H3', 'BLOCKQUOTE']
    : ['BUTTON', 'A', 'CODE', 'SCRIPT', 'STYLE', 'H2']

  const walker = document.createTreeWalker(wrapper, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []
  let node = walker.nextNode()
  while (node) {
    const parentEl = node.parentElement
    const parentTag = parentEl?.tagName || ''
    const isAnsBadge = parentEl?.classList.contains('rd-ans-badge')
    const insideBlockquote = skipHeadings && Boolean(parentEl?.closest('blockquote'))
    if (!skipTags.includes(parentTag) && !isAnsBadge && !insideBlockquote) {
      textNodes.push(node as Text)
    }
    node = walker.nextNode()
  }

  for (const tNode of textNodes) {
    const val = tNode.nodeValue || ''
    if (!val.trim()) continue
    combined.lastIndex = 0
    if (!combined.test(val)) continue

    combined.lastIndex = 0
    const frag = document.createDocumentFragment()
    let lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = combined.exec(val)) !== null) {
      if (m.index > lastIndex) {
        frag.appendChild(document.createTextNode(val.slice(lastIndex, m.index)))
      }
      const matched = m[0]
      const noteId = resolveNoteId(matched)
      if (noteId) {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'rd-hl-vocab'
        btn.dataset.noteId = noteId
        btn.title = '点击查看右侧单词解析'
        btn.textContent = matched
        frag.appendChild(btn)
      } else {
        frag.appendChild(document.createTextNode(matched))
      }
      lastIndex = m.index + matched.length
    }
    if (lastIndex < val.length) {
      frag.appendChild(document.createTextNode(val.slice(lastIndex)))
    }
    tNode.parentNode?.replaceChild(frag, tNode)
  }

  return wrapper.innerHTML
}

const displayArticleHtml = computed(() => buildVocabHighlightedHtml(articleRawHtml.value, true))
const displayQuestionsHtml = computed(() => buildVocabHighlightedHtml(questionsHtml.value, false))

// 丝滑三次缓出滚动引擎
const cancelLeftScroll = () => {
  if (leftScrollRaf) {
    cancelAnimationFrame(leftScrollRaf)
    leftScrollRaf = 0
  }
  isProgrammaticLeftScroll = false
}

const cancelRightScroll = () => {
  if (rightScrollRaf) {
    cancelAnimationFrame(rightScrollRaf)
    rightScrollRaf = 0
  }
  isProgrammaticRightScroll = false
}

const smoothScroll = (
  el: HTMLElement,
  targetTop: number,
  side: 'left' | 'right',
  duration = 420
) => {
  if (side === 'left') cancelLeftScroll()
  else cancelRightScroll()

  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight)
  const clamped = Math.max(0, Math.min(maxScroll, targetTop))
  const startTop = el.scrollTop
  const delta = clamped - startTop
  if (Math.abs(delta) < 1) return

  if (side === 'left') isProgrammaticLeftScroll = true
  else isProgrammaticRightScroll = true
  const startTime = performance.now()

  const step = (now: number) => {
    const progress = Math.min(1, (now - startTime) / duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    el.scrollTop = startTop + delta * eased
    if (progress < 1) {
      const id = requestAnimationFrame(step)
      if (side === 'left') leftScrollRaf = id
      else rightScrollRaf = id
    } else {
      if (side === 'left') {
        leftScrollRaf = 0
        isProgrammaticLeftScroll = false
      } else {
        rightScrollRaf = 0
        isProgrammaticRightScroll = false
      }
    }
  }

  const id = requestAnimationFrame(step)
  if (side === 'left') leftScrollRaf = id
  else rightScrollRaf = id
}

// 三组滑动玻璃指示条
const leftPillStyle = computed(() => ({
  transform: `translate3d(${leftPillLeft.value}px, 0, 0)`,
  width: `${leftPillWidth.value}px`,
  opacity: leftPillVisible.value ? 1 : 0
}))

const rightPillStyle = computed(() => ({
  transform: `translate3d(${rightPillLeft.value}px, 0, 0)`,
  width: `${rightPillWidth.value}px`,
  opacity: rightPillVisible.value ? 1 : 0
}))

const anchorPillStyle = computed(() => ({
  transform: `translate3d(${anchorPillLeft.value}px, 0, 0)`,
  width: `${anchorPillWidth.value}px`,
  opacity: anchorPillVisible.value ? 1 : 0
}))

const syncLeftPill = () => {
  const el =
    activeLeftTab.value === 'questions' && questionsTabRef.value
      ? questionsTabRef.value
      : articleTabRef.value || questionsTabRef.value
  if (!el) {
    leftPillVisible.value = false
    return
  }
  leftPillLeft.value = el.offsetLeft
  leftPillWidth.value = el.offsetWidth
  leftPillVisible.value = true
}

const syncRightPill = () => {
  const map: Record<RightTab, HTMLElement | null> = {
    vocab: vocabTabRef.value,
    sentence: sentenceTabRef.value,
    knowledge: knowledgeTabRef.value
  }
  const el = map[activeRightTab.value] || vocabTabRef.value
  if (!el) {
    rightPillVisible.value = false
    return
  }
  rightPillLeft.value = el.offsetLeft
  rightPillWidth.value = el.offsetWidth
  rightPillVisible.value = true
}

const syncAnchorPill = () => {
  const key = currentActiveAnchor.value
  const el = key ? anchorBtnRefs.value[key] : null
  if (!el) {
    anchorPillVisible.value = false
    return
  }
  anchorPillLeft.value = el.offsetLeft
  anchorPillWidth.value = el.offsetWidth
  anchorPillVisible.value = true

  // 如果锚点条超出可视宽，自动将激活项轻柔滚入中间
  const track = anchorTrackRef.value
  if (track && track.scrollWidth > track.clientWidth + 4) {
    const desired = Math.max(0, el.offsetLeft - (track.clientWidth - el.offsetWidth) / 2)
    track.scrollTo({ left: desired, behavior: 'smooth' })
  }
}

const scrollToLeftSection = (target: LeftTab) => {
  activeLeftTab.value = target
  syncLeftPill()

  const scroller = leftScrollRef.value
  const targetEl = target === 'questions' ? questionsSectionRef.value : articleSectionRef.value
  if (!scroller || !targetEl) return

  if (scroller.scrollHeight > scroller.clientHeight + 4) {
    const dest = target === 'article' ? 0 : Math.max(0, targetEl.offsetTop - 16)
    smoothScroll(scroller, dest, 'left', 420)
    return
  }

  const rectTop = targetEl.getBoundingClientRect().top + window.scrollY - 24
  window.scrollTo({
    top: target === 'article' ? 0 : Math.max(0, rectTop),
    behavior: 'smooth'
  })
}

// 右栏锚点平滑垂直滚动（点击 第1段 / 第2段 / 第11题 时丝滑滚动，而非突兀隐藏卡片）
const scrollToRightAnchor = (anchorKey: string, duration = 420) => {
  if (!anchorKey) return
  activeAnchorByTab.value[activeRightTab.value] = anchorKey
  syncAnchorPill()

  const scroller = getRightScroller(activeRightTab.value)
  if (!scroller) return

  const anchorEl = scroller.querySelector<HTMLElement>(`[data-anchor-section="${anchorKey}"]`)
  if (!anchorEl) return

  const firstKey = activeAnchorGroups.value[0]?.key
  const dest = anchorKey === firstKey ? 0 : Math.max(0, anchorEl.offsetTop - 12)

  if (scroller.scrollHeight > scroller.clientHeight + 4) {
    smoothScroll(scroller, dest, 'right', duration)
  } else {
    anchorEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

// 右栏滚动监听：随右栏卡片上下滚动，顶部段落/题目滑块自动丝滑跟随
const handleRightScroll = (tab: RightTab) => {
  if (isProgrammaticRightScroll || tab !== activeRightTab.value) return
  const scroller = getRightScroller(tab)
  if (!scroller) return

  const anchors = Array.from(scroller.querySelectorAll<HTMLElement>('[data-anchor-section]'))
  if (!anchors.length) return

  const nearBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 24
  let activeKey = anchors[0].dataset.anchorSection || ''

  if (nearBottom) {
    activeKey = anchors[anchors.length - 1].dataset.anchorSection || activeKey
  } else {
    const threshold = scroller.scrollTop + 64
    for (const el of anchors) {
      if (el.offsetTop <= threshold) {
        activeKey = el.dataset.anchorSection || activeKey
      } else {
        break
      }
    }
  }

  if (activeKey && activeAnchorByTab.value[tab] !== activeKey) {
    activeAnchorByTab.value[tab] = activeKey
    syncAnchorPill()
  }
}

// 检测左侧当前视线所在段落 (P1-P4) 或题目 (Q11-Q14)
function detectLeftViewportAnchor(): string {
  const scroller = leftScrollRef.value
  if (!scroller) return ''
  const scrollerRect = scroller.getBoundingClientRect()
  const focusY = scrollerRect.top + Math.min(130, scrollerRect.height * 0.25)

  const candidates: { key: string; top: number }[] = []

  const paragraphs = Array.from(
    articleSectionRef.value?.querySelectorAll<HTMLElement>(':scope > p') || []
  )
  paragraphs.forEach((p, idx) => {
    candidates.push({ key: `P${idx + 1}`, top: p.getBoundingClientRect().top })
  })

  const qHeads = Array.from(questionsSectionRef.value?.querySelectorAll<HTMLElement>('h3') || [])
  qHeads.forEach((h) => {
    const m = (h.textContent || '').trim().match(/^(\d+)\./)
    if (m) candidates.push({ key: `Q${m[1]}`, top: h.getBoundingClientRect().top })
  })

  if (!candidates.length) return ''

  const nearBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 28
  if (nearBottom) return candidates[candidates.length - 1].key

  let current = candidates[0].key
  for (const item of candidates) {
    if (item.top <= focusY) current = item.key
    else break
  }
  return current
}

const handleLeftScroll = () => {
  if (isProgrammaticLeftScroll) return
  const scroller = leftScrollRef.value
  const qEl = questionsSectionRef.value

  if (scroller && qEl && hasArticle.value && hasQuestions.value) {
    const nearBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 24
    const nextTab: LeftTab =
      nearBottom || scroller.scrollTop + 96 >= qEl.offsetTop ? 'questions' : 'article'

    if (activeLeftTab.value !== nextTab) {
      activeLeftTab.value = nextTab
      syncLeftPill()
    }
  }

  // 左 -> 右段落跟随：跨段阅读时，右侧锚点滑块与对应词卡/句型卡顺滑同步滚动
  if (syncScrollEnabled.value && !noteFilter.value.trim()) {
    const anchor = detectLeftViewportAnchor()
    if (anchor && anchor !== lastLeftAnchor) {
      lastLeftAnchor = anchor
      const hasMatch = activeAnchorGroups.value.some((g) => g.key === anchor)
      if (hasMatch && activeAnchorByTab.value[activeRightTab.value] !== anchor) {
        scrollToRightAnchor(anchor, 380)
      }
    }
  }
}

// 右栏顶部分类横向滑动切换（单词解析 <-> 句型解析 <-> 知识点）
const switchRightTab = (tab: RightTab) => {
  activeRightTab.value = tab
  nextTick(() => {
    syncRightPill()
    syncAnchorPill()
  })
}

// 左 -> 右联动：点击原文或题目中的高亮词，横向切到单词解析并顺滑滚到该词卡
const focusRightNote = async (noteId: string) => {
  if (!noteId) return
  const targetTab: RightTab = noteId.startsWith('sentence-')
    ? 'sentence'
    : noteId.startsWith('knowledge-')
      ? 'knowledge'
      : 'vocab'

  const card = vocabCards.value.find((c) => c.id === noteId)
  activeRightTab.value = targetTab
  noteFilter.value = ''
  if (card?.para) {
    activeAnchorByTab.value[targetTab] = card.para
  }

  await nextTick()
  syncRightPill()
  syncAnchorPill()

  const scroller = getRightScroller(targetTab)
  const cardEl = scroller?.querySelector<HTMLElement>(`[data-card-id="${noteId}"]`)
  if (scroller && cardEl) {
    const dest = Math.max(0, cardEl.offsetTop - 20)
    if (scroller.scrollHeight > scroller.clientHeight + 4) {
      smoothScroll(scroller, dest, 'right', 400)
    } else {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  focusedNoteId.value = noteId
  window.clearTimeout(focusTimer)
  focusTimer = window.setTimeout(() => {
    focusedNoteId.value = ''
  }, 1900)
}

const handleArticleClick = (e: MouseEvent) => {
  const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('.rd-hl-vocab, [data-note-id]')
  if (target?.dataset.noteId) {
    focusRightNote(target.dataset.noteId)
  }
}

// 右 -> 左联动：点击卡片“定位原文 ↗”，平滑滚动到左侧对应词、段落或真题选项
const locateInArticle = (card: NoteCard) => {
  const articleEl = articleSectionRef.value
  const questionsEl = questionsSectionRef.value
  const scroller = leftScrollRef.value
  if (!scroller) return

  const isQuestionCard = card.para.startsWith('Q')
  let targetEl: HTMLElement | null = null
  let inQuestions = false

  if (card.kind === 'vocab') {
    if (isQuestionCard && questionsEl) {
      targetEl = questionsEl.querySelector<HTMLElement>(`[data-note-id="${card.id}"]`)
      if (targetEl) inQuestions = true
    }
    if (!targetEl && articleEl) {
      targetEl = articleEl.querySelector<HTMLElement>(`[data-note-id="${card.id}"]`)
    }
    if (!targetEl && questionsEl) {
      targetEl = questionsEl.querySelector<HTMLElement>(`[data-note-id="${card.id}"]`)
      if (targetEl) inQuestions = true
    }
  }

  if (!targetEl && isQuestionCard && questionsEl) {
    const qNum = card.para.replace(/\D/g, '')
    const headings = Array.from(questionsEl.querySelectorAll<HTMLElement>('h3'))
    targetEl = headings.find((h) => (h.textContent || '').trim().startsWith(`${qNum}.`)) || null
    if (targetEl) inQuestions = true
  }

  if (!targetEl && card.para.startsWith('P') && articleEl) {
    const pIdx = Number(card.para.replace(/\D/g, '')) - 1
    const paragraphs = Array.from(articleEl.querySelectorAll<HTMLElement>(':scope > p'))
    if (pIdx >= 0 && pIdx < paragraphs.length) {
      targetEl = paragraphs[pIdx]
    }
  }

  if (!targetEl && articleEl && (card.quoteText || card.term)) {
    const snippet = (card.quoteText || card.term).slice(0, 32).toLowerCase()
    const paragraphs = Array.from(articleEl.querySelectorAll<HTMLElement>(':scope > p'))
    targetEl =
      paragraphs.find((p) => (p.textContent || '').toLowerCase().includes(snippet)) || null
  }

  if (!targetEl) return

  activeLeftTab.value = inQuestions ? 'questions' : 'article'
  syncLeftPill()

  const scrollerRect = scroller.getBoundingClientRect()
  const targetRect = targetEl.getBoundingClientRect()
  const dest = Math.max(
    0,
    scroller.scrollTop + (targetRect.top - scrollerRect.top) - scroller.clientHeight * 0.28
  )

  if (scroller.scrollHeight > scroller.clientHeight + 4) {
    smoothScroll(scroller, dest, 'left', 420)
  } else {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const pulseHost = targetEl.closest('p, li, h3') || targetEl
  scroller.querySelectorAll('.rd-locate-pulse').forEach((el) => el.classList.remove('rd-locate-pulse'))
  pulseHost.classList.add('rd-locate-pulse')
  window.clearTimeout(pulseTimer)
  pulseTimer = window.setTimeout(() => {
    pulseHost.classList.remove('rd-locate-pulse')
  }, 1900)
}

const handleQuestionClick = (e: MouseEvent) => {
  const hlBtn = (e.target as HTMLElement | null)?.closest<HTMLElement>('.rd-hl-vocab, [data-note-id]')
  if (hlBtn?.dataset.noteId) {
    focusRightNote(hlBtn.dataset.noteId)
    return
  }

  const li = (e.target as HTMLElement | null)?.closest<HTMLLIElement>('li')
  if (!li) return
  const ul = li.parentElement
  if (!ul || ul.tagName !== 'UL') return

  const siblings = Array.from(ul.children).filter((c) => c.tagName === 'LI')
  const optIdx = siblings.indexOf(li)
  if (optIdx < 0) return

  const allUls = Array.from(questionsSectionRef.value?.querySelectorAll('ul') || [])
  const qIdx = allUls.indexOf(ul as HTMLUListElement)
  if (qIdx < 0) return

  const key = `q-${qIdx}`
  const nextVal = String(optIdx)
  if (selectedOptions.value[key] === nextVal) {
    delete selectedOptions.value[key]
    li.classList.remove('rd-opt-selected')
  } else {
    siblings.forEach((el) => el.classList.remove('rd-opt-selected'))
    selectedOptions.value[key] = nextVal
    li.classList.add('rd-opt-selected')
  }
}

const adjustLeftFont = (delta: number) => {
  leftFontSize.value = Math.max(13, Math.min(22, leftFontSize.value + delta))
}

const adjustRightFont = (delta: number) => {
  rightFontSize.value = Math.max(12, Math.min(20, rightFontSize.value + delta))
}

const toggleZenMode = () => {
  isZenMode.value = !isZenMode.value
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('ide-zen-mode', isZenMode.value)
  }
  nextTick(() => {
    syncLeftPill()
    syncRightPill()
    syncAnchorPill()
  })
}

const startDrag = (e: PointerEvent) => {
  if (!isSplitMode.value) return
  e.preventDefault()
  isDragging.value = true
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'

  const onMove = (ev: PointerEvent) => {
    const box = splitContainerRef.value
    if (!box) return
    const rect = box.getBoundingClientRect()
    const pct = ((ev.clientX - rect.left) / rect.width) * 100
    leftRatio.value = Math.max(30, Math.min(70, pct))
  }

  const onUp = () => {
    isDragging.value = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    nextTick(() => {
      syncLeftPill()
      syncRightPill()
      syncAnchorPill()
    })
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

const resetSplit = () => {
  leftRatio.value = 52
}

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isZenMode.value) {
    isZenMode.value = false
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('ide-zen-mode')
    }
  }
}

const handleResize = () => {
  syncLeftPill()
  syncRightPill()
  syncAnchorPill()
}

onMounted(async () => {
  await nextTick()
  parseReadingContent()
  await nextTick()
  syncLeftPill()
  syncRightPill()
  syncAnchorPill()
  requestAnimationFrame(() => {
    leftPillAnimated.value = true
    rightPillAnimated.value = true
    anchorPillAnimated.value = true
  })
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleResize)

  if (sourceRef.value && typeof MutationObserver !== 'undefined') {
    mutationObserver = new MutationObserver(async () => {
      parseReadingContent()
      await nextTick()
      syncLeftPill()
      syncRightPill()
      syncAnchorPill()
    })
    mutationObserver.observe(sourceRef.value, { childList: true, subtree: true })
  }
})

watch([activeAnchorGroups, noteFilter], async () => {
  await nextTick()
  syncAnchorPill()
})

watch(
  () => route.path,
  async () => {
    cancelLeftScroll()
    cancelRightScroll()
    activeLeftTab.value = 'article'
    activeRightTab.value = 'vocab'
    noteFilter.value = ''
    lastLeftAnchor = ''
    selectedOptions.value = {}
    if (leftScrollRef.value) leftScrollRef.value.scrollTop = 0
    if (vocabScrollRef.value) vocabScrollRef.value.scrollTop = 0
    if (sentenceScrollRef.value) sentenceScrollRef.value.scrollTop = 0
    if (knowledgeScrollRef.value) knowledgeScrollRef.value.scrollTop = 0
    await nextTick()
    parseReadingContent()
    await nextTick()
    syncLeftPill()
    syncRightPill()
    syncAnchorPill()
  }
)

onUnmounted(() => {
  cancelLeftScroll()
  cancelRightScroll()
  window.clearTimeout(focusTimer)
  window.clearTimeout(pulseTimer)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', handleResize)
  mutationObserver?.disconnect()
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('ide-zen-mode')
  }
})
</script>

<template>
  <div class="reading-workspace" :class="{ 'zen-active': isZenMode, 'single-col': !isSplitMode }">
    <!-- 隐藏源容器：让 VitePress 原生渲染 Markdown -->
    <div ref="sourceRef" class="reading-staging vp-doc" aria-hidden="true">
      <Content />
    </div>

    <!-- 顶部精读工作台栏（专注宽屏模式下自动收起） -->
    <header v-if="!isZenMode" class="rd-topbar">
      <div class="topbar-left">
        <a href="/english/reading/" class="back-chip">← 英语精读</a>
        <span class="id-badge">
          {{ passageShortGroup ? `${passageShortGroup} · ${passageId}` : passageId }}
        </span>
        <h1 class="top-title" :title="passageTitle">{{ passageTitle }}</h1>
        <span v-if="passageTopic" class="topic-chip">{{ passageTopic }}</span>
        <span class="status-chip" :class="statusClass">{{ passageStatus }}</span>
      </div>

      <div class="topbar-right">
        <div v-if="prevPassage || nextPassage" class="sibling-nav">
          <a
            v-if="prevPassage"
            :href="prevPassage.url"
            class="sibling-btn"
            :title="`上一篇：${prevPassage.id} ${prevPassage.title}`"
          >
            ‹ {{ prevPassage.id }}
          </a>
          <a
            v-if="nextPassage"
            :href="nextPassage.url"
            class="sibling-btn"
            :title="`下一篇：${nextPassage.id} ${nextPassage.title}`"
          >
            {{ nextPassage.id }} ›
          </a>
        </div>

        <button
          type="button"
          class="tool-btn"
          :class="{ active: isSplitMode }"
          @click="isSplitMode = !isSplitMode"
        >
          {{ isSplitMode ? '◫ 双栏精读' : '▤ 单栏阅读' }}
        </button>

        <button
          type="button"
          class="tool-btn zen-btn"
          :class="{ active: isZenMode }"
          title="收起侧栏进入沉浸式双栏宽屏（Esc 退出）"
          @click="toggleZenMode"
        >
          {{ isZenMode ? '✕ 退出宽屏' : '⛶ 专注宽屏' }}
        </button>
      </div>
    </header>

    <!-- 主体双栏精读区 -->
    <div
      ref="splitContainerRef"
      class="rd-split-body"
      :class="{ dragging: isDragging }"
    >
      <!-- 左栏：文章原文 & 真题题目 -->
      <section
        class="rd-pane left-pane"
        :style="isSplitMode ? { flexBasis: `${leftRatio}%` } : undefined"
      >
        <div class="pane-header">
          <div class="pane-header-left">
            <span v-if="isZenMode" class="zen-id-pill">
              {{ passageShortGroup ? `${passageShortGroup} · ${passageId}` : passageId }}
            </span>
            <div class="pane-tabs" :class="{ 'pill-ready': leftPillVisible }">
              <div
                class="pane-tab-pill"
                :class="{ animated: leftPillAnimated }"
                :style="leftPillStyle"
                aria-hidden="true"
              />
              <button
                v-if="hasArticle"
                ref="articleTabRef"
                type="button"
                class="pane-tab"
                :class="{ active: activeLeftTab === 'article' }"
                @click="scrollToLeftSection('article')"
              >
                原文精读
              </button>
              <button
                v-if="hasQuestions"
                ref="questionsTabRef"
                type="button"
                class="pane-tab"
                :class="{ active: activeLeftTab === 'questions' }"
                @click="scrollToLeftSection('questions')"
              >
                真题题目
                <span v-if="passageQuestions" class="tab-sub">{{ passageQuestions }}</span>
              </button>
            </div>
          </div>

          <div class="pane-header-right">
            <button
              v-if="hasTranslation"
              type="button"
              class="trans-toggle-btn"
              :class="{ active: showTranslation }"
              title="点击显示/隐藏每段下方的中文参考译文"
              @click="showTranslation = !showTranslation"
            >
              译 逐段译文
            </button>
            <button
              v-if="hasQuestions"
              type="button"
              class="ans-toggle-btn"
              :class="{ active: showAnswers }"
              title="点击显示/隐藏真题正确答案标注"
              @click="showAnswers = !showAnswers"
            >
              ✓ 答案标注
            </button>
            <button
              type="button"
              class="hl-toggle-btn"
              :class="{ active: highlightEnabled }"
              title="开启后在原文与题目中自动高亮已批注词条，点击即可跳转右侧解析"
              @click="highlightEnabled = !highlightEnabled"
            >
              ✦ 词条高亮
            </button>
          </div>
        </div>

        <div
          ref="leftScrollRef"
          class="pane-scroll left-scroll"
          :style="{ '--left-font-size': `${leftFontSize}px` }"
          @scroll.passive="handleLeftScroll"
          @wheel.passive="cancelLeftScroll"
          @touchstart.passive="cancelLeftScroll"
        >
          <div class="passage-meta-strip">
            <div class="meta-group">
              <span>{{ passageGroup }}</span>
              <span v-if="passageQuestions" class="meta-dot">·</span>
              <span v-if="passageQuestions">{{ passageQuestions }}</span>
            </div>
            <div v-if="passageTags.length" class="meta-tags">
              <span v-for="tag in passageTags" :key="tag" class="meta-tag"># {{ tag }}</span>
            </div>
          </div>

          <div
            v-if="hasArticle"
            ref="articleSectionRef"
            class="vp-doc reading-md-body reading-article"
            :class="{ 'hide-translation': !showTranslation }"
            @click="handleArticleClick"
            v-html="displayArticleHtml"
          />

          <div v-if="hasArticle && hasQuestions" class="section-divider" />

          <div
            v-if="hasQuestions"
            ref="questionsSectionRef"
            class="vp-doc reading-md-body reading-questions"
            :class="{ 'hide-answers': !showAnswers }"
            @click="handleQuestionClick"
            v-html="displayQuestionsHtml"
          />
        </div>

        <footer class="rd-statusbar">
          <div class="status-left">
            <span class="status-indicator left-dot" />
            <span>{{ activeLeftTab === 'questions' ? '真题题目' : '原文精读' }}</span>
            <template v-if="articleStats.words">
              <span class="status-sep">·</span>
              <span>{{ articleStats.paragraphs }} 段</span>
              <span class="status-sep">·</span>
              <span>~{{ articleStats.words }} words</span>
            </template>
          </div>
          <div class="status-right">
            <div class="font-ctrl" title="调节原文与题目字号">
              <button type="button" @click="adjustLeftFont(-1)">A-</button>
              <span>{{ leftFontSize }}px</span>
              <button type="button" @click="adjustLeftFont(1)">A+</button>
            </div>
          </div>
        </footer>
      </section>

      <!-- 中间可拖拽分割条 -->
      <div
        v-if="isSplitMode"
        class="split-resizer"
        title="拖动调整左右栏比例，双击恢复默认"
        @pointerdown="startDrag"
        @dblclick="resetSplit"
      >
        <span class="resizer-grip" />
      </div>

      <!-- 右栏：单词解析 / 句型解析 / 知识点（横向丝滑切换 + 纵轴锚点联动） -->
      <section
        class="rd-pane right-pane"
        :style="isSplitMode ? { flexBasis: `${100 - leftRatio}%` } : undefined"
      >
        <div class="pane-header right-header">
          <div class="pane-tabs" :class="{ 'pill-ready': rightPillVisible }">
            <div
              class="pane-tab-pill right-pill"
              :class="{ animated: rightPillAnimated }"
              :style="rightPillStyle"
              aria-hidden="true"
            />
            <button
              ref="vocabTabRef"
              type="button"
              class="pane-tab"
              :class="{ active: activeRightTab === 'vocab' }"
              @click="switchRightTab('vocab')"
            >
              单词解析
              <span class="tab-count">{{ vocabCards.length }}</span>
            </button>
            <button
              ref="sentenceTabRef"
              type="button"
              class="pane-tab"
              :class="{ active: activeRightTab === 'sentence' }"
              @click="switchRightTab('sentence')"
            >
              句型解析
              <span class="tab-count">{{ sentenceCards.length }}</span>
            </button>
            <button
              ref="knowledgeTabRef"
              type="button"
              class="pane-tab"
              :class="{ active: activeRightTab === 'knowledge' }"
              @click="switchRightTab('knowledge')"
            >
              知识点
              <span class="tab-count">{{ knowledgeCards.length }}</span>
            </button>
          </div>

          <div class="pane-header-right">
            <button
              type="button"
              class="sync-toggle-btn"
              :class="{ active: syncScrollEnabled }"
              title="开启后，滑动左侧文章段落时，右侧对应段落的词条/句型会自动顺滑跟随"
              @click="syncScrollEnabled = !syncScrollEnabled"
            >
              ⇄ 段落跟随
            </button>
            <button
              v-if="isZenMode"
              type="button"
              class="zen-exit-btn"
              title="退出专注宽屏（或按 Esc）"
              @click="toggleZenMode"
            >
              ✕ 退出宽屏
            </button>
          </div>
        </div>

        <!-- 右栏快速搜索 & 段落/题目滑动定位条 -->
        <div v-if="showRightToolsBar" class="notes-tools-bar">
          <div class="mini-search">
            <span class="mini-ico">⌕</span>
            <input
              v-model="noteFilter"
              type="text"
              class="mini-input"
              :placeholder="
                activeRightTab === 'vocab'
                  ? '搜索本篇单词、熟词生义或搭配...'
                  : activeRightTab === 'sentence'
                    ? '搜索本篇长难句或语法结构...'
                    : '搜索本篇知识点...'
              "
            />
            <button
              v-if="noteFilter"
              type="button"
              class="mini-clear"
              @click="noteFilter = ''"
            >
              ✕
            </button>
          </div>

          <div v-if="activeAnchorGroups.length" class="anchor-nav-row">
            <span class="anchor-nav-label" title="点击顺滑滚动到对应段落/题目的解析，滚动页面时自动跟随">
              段落定位
            </span>
            <div ref="anchorTrackRef" class="anchor-track" :class="{ 'pill-ready': anchorPillVisible }">
              <div
                class="anchor-pill-indicator"
                :class="{ animated: anchorPillAnimated }"
                :style="anchorPillStyle"
                aria-hidden="true"
              />
              <button
                v-for="group in activeAnchorGroups"
                :key="group.key"
                :ref="(el) => setAnchorBtnRef(el, group.key)"
                type="button"
                class="anchor-btn"
                :class="{ active: currentActiveAnchor === group.key }"
                :title="`滚动到${group.label}（共 ${group.cards.length} 条）`"
                @click="scrollToRightAnchor(group.key)"
              >
                {{ group.shortLabel }}
              </button>
            </div>
          </div>
        </div>

        <!-- 横向三屏丝滑滑动容器 -->
        <div
          class="right-track-viewport"
          :style="{ '--right-font-size': `${rightFontSize}px` }"
        >
          <div
            class="right-track"
            :style="{ transform: `translate3d(-${rightTabIndex * 100}%, 0, 0)` }"
          >
            <!-- Slide 1: 单词解析 -->
            <div
              ref="vocabScrollRef"
              class="pane-scroll right-slide"
              :class="{ 'is-active-slide': activeRightTab === 'vocab' }"
              @scroll.passive="handleRightScroll('vocab')"
              @wheel.passive="cancelRightScroll"
              @touchstart.passive="cancelRightScroll"
            >
              <div
                v-if="vocabIntroHtml"
                class="vp-doc notes-intro-block"
                v-html="vocabIntroHtml"
              />

              <div v-if="vocabGroups.length" class="grouped-cards-flow">
                <div
                  v-for="group in vocabGroups"
                  :key="group.key"
                  :data-anchor-section="group.key !== 'OTHER' ? group.key : undefined"
                  class="anchor-group-block"
                >
                  <div v-if="group.key !== 'OTHER'" class="anchor-group-divider">
                    <span class="divider-pill">{{ group.label }}</span>
                    <span class="divider-line" />
                    <span class="divider-count">{{ group.cards.length }} 词</span>
                  </div>

                  <div class="notes-card-list">
                    <article
                      v-for="card in group.cards"
                      :key="card.id"
                      :data-card-id="card.id"
                      class="note-card vocab-card"
                      :class="{ 'is-focused': focusedNoteId === card.id }"
                    >
                      <header class="note-card-head">
                        <div class="note-head-main">
                          <span class="note-index">{{ String(card.index).padStart(2, '0') }}</span>
                          <span class="vocab-term">{{ card.term }}</span>
                          <span v-if="card.meta" class="vocab-meta">{{ card.meta }}</span>
                          <span v-if="card.para" class="para-badge">{{ card.para }}</span>
                          <span v-if="card.hasPolysemy" class="polysemy-badge">熟词生义</span>
                        </div>
                        <button
                          type="button"
                          class="locate-btn"
                          title="定位到左侧原文/题目对应位置"
                          @click="locateInArticle(card)"
                        >
                          定位原文 ↗
                        </button>
                      </header>
                      <div class="vp-doc note-card-body" v-html="card.bodyHtml" />
                    </article>
                  </div>
                </div>
              </div>

              <div v-else-if="!vocabIntroHtml" class="notes-empty">
                <div class="empty-glyph">Aa</div>
                <h3 class="empty-title">
                  {{ vocabCards.length ? '没有匹配的单词批注' : '本篇单词解析已就绪' }}
                </h3>
                <p class="empty-desc">
                  <template v-if="vocabCards.length">
                    当前搜索条件下无匹配词条，试试清空搜索词。
                  </template>
                  <template v-else>
                    将本篇需要重点精析的<strong>核心生词、熟词生义与高频搭配</strong>发给我，即可按段落归档在此处，并与左侧原文实现双向联动。
                  </template>
                </p>
              </div>
            </div>

            <!-- Slide 2: 句型解析 -->
            <div
              ref="sentenceScrollRef"
              class="pane-scroll right-slide"
              :class="{ 'is-active-slide': activeRightTab === 'sentence' }"
              @scroll.passive="handleRightScroll('sentence')"
              @wheel.passive="cancelRightScroll"
              @touchstart.passive="cancelRightScroll"
            >
              <div
                v-if="sentenceIntroHtml"
                class="vp-doc notes-intro-block"
                v-html="sentenceIntroHtml"
              />

              <div v-if="sentenceGroups.length" class="grouped-cards-flow">
                <div
                  v-for="group in sentenceGroups"
                  :key="group.key"
                  :data-anchor-section="group.key !== 'OTHER' ? group.key : undefined"
                  class="anchor-group-block"
                >
                  <div v-if="group.key !== 'OTHER'" class="anchor-group-divider sent-divider">
                    <span class="divider-pill">{{ group.label }}</span>
                    <span class="divider-line" />
                    <span class="divider-count">{{ group.cards.length }} 句</span>
                  </div>

                  <div class="notes-card-list">
                    <article
                      v-for="card in group.cards"
                      :key="card.id"
                      :data-card-id="card.id"
                      class="note-card sentence-card"
                      :class="{ 'is-focused': focusedNoteId === card.id }"
                    >
                      <header class="note-card-head">
                        <div class="note-head-main">
                          <span class="note-index sent-index">S{{ card.index }}</span>
                          <span class="sentence-title">{{ card.titleText }}</span>
                          <span v-if="card.para" class="para-badge">{{ card.para }}</span>
                        </div>
                        <button
                          type="button"
                          class="locate-btn"
                          title="定位到左侧原文对应段落"
                          @click="locateInArticle(card)"
                        >
                          定位原文 ↗
                        </button>
                      </header>
                      <div class="vp-doc note-card-body" v-html="card.bodyHtml" />
                    </article>
                  </div>
                </div>
              </div>

              <div v-else-if="!sentenceIntroHtml" class="notes-empty">
                <div class="empty-glyph">§</div>
                <h3 class="empty-title">
                  {{ sentenceCards.length ? '没有匹配的句型批注' : '本篇句型解析已就绪' }}
                </h3>
                <p class="empty-desc">
                  <template v-if="sentenceCards.length">
                    当前搜索条件下无匹配句型，试试清空搜索词。
                  </template>
                  <template v-else>
                    发送本篇需要拆解的<strong>长难句与固定句式</strong>后，这里会呈现主干切分、从句语法结构、地道译文与写作迁移模板，并支持一键定位原文段落。
                  </template>
                </p>
              </div>
            </div>

            <!-- Slide 3: 知识点 -->
            <div
              ref="knowledgeScrollRef"
              class="pane-scroll right-slide"
              :class="{ 'is-active-slide': activeRightTab === 'knowledge' }"
              @wheel.passive="cancelRightScroll"
              @touchstart.passive="cancelRightScroll"
            >
              <div
                v-if="knowledgeIntroHtml"
                class="vp-doc notes-intro-block"
                v-html="knowledgeIntroHtml"
              />

              <div v-if="filteredKnowledgeCards.length" class="notes-card-list">
                <article
                  v-for="card in filteredKnowledgeCards"
                  :key="card.id"
                  :data-card-id="card.id"
                  class="note-card knowledge-card"
                  :class="{ 'is-focused': focusedNoteId === card.id }"
                >
                  <header class="note-card-head">
                    <div class="note-head-main">
                      <span class="note-index know-index">K{{ card.index }}</span>
                      <span class="knowledge-title">{{ card.titleText }}</span>
                      <span v-if="card.para" class="para-badge">{{ card.para }}</span>
                    </div>
                  </header>
                  <div class="vp-doc note-card-body" v-html="card.bodyHtml" />
                </article>
              </div>

              <div v-else-if="!knowledgeIntroHtml" class="notes-empty">
                <div class="empty-glyph">✦</div>
                <h3 class="empty-title">本篇知识点与解题复盘区</h3>
                <p class="empty-desc">
                  用于沉淀本篇的<strong>篇章逻辑框架、真题答案与干扰项拆解、情感态度词、背景文化常识</strong>等全局知识点。
                </p>
              </div>
            </div>
          </div>
        </div>

        <footer class="rd-statusbar">
          <div class="status-left">
            <span class="status-indicator" />
            <span>
              {{
                activeRightTab === 'vocab'
                  ? '单词解析'
                  : activeRightTab === 'sentence'
                    ? '句型解析'
                    : '知识点'
              }}
            </span>
            <span class="status-sep">·</span>
            <span>{{ vocabCards.length }} 词 / {{ sentenceCards.length }} 句</span>
            <template v-if="passageDate">
              <span class="status-sep">·</span>
              <span>{{ passageDate }}</span>
            </template>
          </div>
          <div class="status-right">
            <div class="font-ctrl" title="调节右侧解析区字号">
              <button type="button" @click="adjustRightFont(-1)">A-</button>
              <span>{{ rightFontSize }}px</span>
              <button type="button" @click="adjustRightFont(1)">A+</button>
            </div>
            <template v-if="isZenMode">
              <span class="status-sep">·</span>
              <span>Esc 退出宽屏</span>
            </template>
          </div>
        </footer>
      </section>
    </div>
  </div>
</template>

<style scoped>
.reading-staging {
  display: none !important;
}

.reading-workspace {
  width: 100%;
  height: calc(100vh - 94px);
  padding: 14px 16px 10px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: height 0.32s cubic-bezier(0.22, 1, 0.36, 1), padding 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.reading-workspace.zen-active {
  height: 100vh;
  padding: 8px 10px;
  gap: 0;
}

.reading-workspace.single-col {
  height: auto;
  min-height: 100vh;
  padding-bottom: 126px;
}

/* 顶部工作台栏 */
.rd-topbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 16px;
  border-radius: 14px;
  background: linear-gradient(145deg, rgba(15, 23, 42, 0.56), rgba(8, 12, 24, 0.62));
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.back-chip {
  flex-shrink: 0;
  padding: 5px 11px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 500;
  text-decoration: none;
  transition: all 0.2s ease;
}

.back-chip:hover {
  color: #7dd3fc;
  border-color: rgba(125, 211, 252, 0.42);
  background: rgba(56, 189, 248, 0.1);
}

.id-badge {
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12.5px;
  font-weight: 700;
  color: #7dd3fc;
  padding: 3px 9px;
  border-radius: 8px;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(125, 211, 252, 0.3);
}

.top-title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topic-chip {
  flex-shrink: 0;
  font-size: 11.5px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 7px;
  color: #c7d2fe;
  background: rgba(99, 102, 241, 0.14);
  border: 1px solid rgba(129, 140, 248, 0.28);
}

.status-chip {
  flex-shrink: 0;
  font-size: 11.5px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid;
}

.status-chip.status-done {
  color: #86efac;
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(74, 222, 128, 0.34);
}

.status-chip.status-progress {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(251, 191, 36, 0.34);
}

.status-chip.status-pending {
  color: #94a3b8;
  background: rgba(148, 163, 184, 0.12);
  border-color: rgba(148, 163, 184, 0.24);
}

.topbar-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.sibling-nav {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.sibling-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(15, 23, 42, 0.48);
  color: #cbd5e1;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.2s ease;
}

.sibling-btn:hover {
  color: #7dd3fc;
  border-color: rgba(125, 211, 252, 0.42);
  background: rgba(56, 189, 248, 0.12);
}

.tool-btn {
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.5);
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.tool-btn:hover {
  color: #f8fafc;
  border-color: rgba(125, 211, 252, 0.45);
  background: rgba(30, 41, 59, 0.72);
}

.tool-btn.active {
  color: #7dd3fc;
  border-color: rgba(56, 189, 248, 0.48);
  background: rgba(56, 189, 248, 0.16);
}

.zen-btn.active {
  color: #f8fafc;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.65), rgba(99, 102, 241, 0.65));
  border-color: rgba(186, 230, 253, 0.55);
}

/* 双栏布局 */
.rd-split-body {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: stretch;
}

.reading-workspace.single-col .rd-split-body {
  flex-direction: column;
  gap: 16px;
}

.rd-pane {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.11);
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.34);
}

.left-pane {
  background: linear-gradient(180deg, rgba(11, 17, 32, 0.54), rgba(6, 10, 22, 0.6));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}

.right-pane {
  background: linear-gradient(180deg, rgba(8, 13, 27, 0.76), rgba(4, 7, 16, 0.84));
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.pane-header {
  flex-shrink: 0;
  height: 44px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: rgba(6, 10, 22, 0.58);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.pane-header-left,
.pane-header-right {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.zen-id-pill {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  color: #7dd3fc;
  padding: 2px 8px;
  border-radius: 7px;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(125, 211, 252, 0.28);
  white-space: nowrap;
}

.zen-exit-btn {
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid rgba(186, 230, 253, 0.42);
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.55), rgba(99, 102, 241, 0.55));
  color: #f8fafc;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.zen-exit-btn:hover {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.78), rgba(99, 102, 241, 0.78));
}

.pane-tabs {
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
}

.pane-tab-pill {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  border-radius: 8px;
  pointer-events: none;
  z-index: 0;
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(125, 211, 252, 0.34);
  box-shadow: 0 2px 10px rgba(14, 165, 233, 0.12);
  opacity: 0;
}

.pane-tab-pill.animated {
  transition:
    transform 0.36s cubic-bezier(0.22, 1, 0.36, 1),
    width 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.pane-tab {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.22s ease, background 0.22s ease;
}

.pane-tab:hover {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.05);
}

.pane-tab.active {
  color: #7dd3fc;
}

.pane-tab.active:hover {
  background: transparent;
}

.pane-tabs:not(.pill-ready) .pane-tab.active {
  background: rgba(56, 189, 248, 0.15);
  border-color: rgba(125, 211, 252, 0.34);
}

.tab-sub,
.tab-count {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.14);
  color: #94a3b8;
}

.pane-tab.active .tab-sub,
.pane-tab.active .tab-count {
  background: rgba(56, 189, 248, 0.2);
  color: #bae6fd;
}

.trans-toggle-btn,
.ans-toggle-btn,
.hl-toggle-btn,
.sync-toggle-btn {
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(15, 23, 42, 0.5);
  color: #94a3b8;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.trans-toggle-btn:hover,
.ans-toggle-btn:hover,
.hl-toggle-btn:hover,
.sync-toggle-btn:hover {
  color: #e2e8f0;
  border-color: rgba(125, 211, 252, 0.35);
}

.trans-toggle-btn.active {
  color: #c7d2fe;
  background: rgba(99, 102, 241, 0.16);
  border-color: rgba(129, 140, 248, 0.42);
}

.ans-toggle-btn.active {
  color: #86efac;
  background: rgba(16, 185, 129, 0.15);
  border-color: rgba(52, 211, 153, 0.4);
}

.hl-toggle-btn.active {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(251, 191, 36, 0.38);
}

.sync-toggle-btn.active {
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(125, 211, 252, 0.38);
}

.pane-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  position: relative;
}

.left-scroll {
  padding: 20px 26px 36px;
}

.passage-meta-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding-bottom: 14px;
  margin-bottom: 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.meta-group {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: #94a3b8;
}

.meta-dot {
  opacity: 0.45;
}

.meta-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.meta-tag {
  font-size: 11.5px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(125, 211, 252, 0.25);
  color: #bae6fd;
}

.section-divider {
  height: 1px;
  margin: 28px 0 24px;
  background: linear-gradient(90deg, rgba(125, 211, 252, 0.34), rgba(255, 255, 255, 0.06));
}

/* 左栏原文排版 */
.reading-md-body {
  font-size: var(--left-font-size, 16px);
}

.reading-md-body :deep(.header-anchor) {
  display: none;
}

.reading-md-body :deep(h2) {
  margin-top: 2px;
  margin-bottom: 16px;
  padding-top: 0;
  border-top: none;
  font-size: calc(var(--left-font-size, 16px) * 1.18);
  color: #f8fafc;
  letter-spacing: 0.2px;
}

.reading-article {
  counter-reset: rd-para;
}

.reading-article :deep(> p) {
  counter-increment: rd-para;
  position: relative;
  padding: 10px 14px 10px 44px;
  margin: 0 0 14px;
  border-radius: 12px;
  font-family: 'Georgia', 'Cambria', 'Times New Roman', 'PingFang SC', 'Microsoft YaHei', serif;
  font-size: var(--left-font-size, 16px);
  line-height: 1.92;
  color: #e2e8f0;
  background: rgba(15, 23, 42, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.05);
  transition: background 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}

.reading-article :deep(> p)::before {
  content: 'P' counter(rd-para);
  position: absolute;
  left: 11px;
  top: 14px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  color: #7dd3fc;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(125, 211, 252, 0.22);
  line-height: 1.4;
}

.reading-article :deep(> p.rd-locate-pulse) {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(125, 211, 252, 0.55);
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.15);
}

/* 每段下方对应的中文参考译文卡片 */
.reading-article :deep(> blockquote) {
  position: relative;
  margin: -6px 0 18px 14px;
  padding: 10px 14px 10px 42px;
  border-left: 2.5px solid rgba(129, 140, 248, 0.58);
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  border-right: 1px solid rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  border-radius: 0 11px 11px 0;
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.08), rgba(15, 23, 42, 0.32));
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.reading-article :deep(> blockquote)::before {
  content: '译';
  position: absolute;
  left: 11px;
  top: 12px;
  font-size: 11px;
  font-weight: 700;
  color: #c7d2fe;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(99, 102, 241, 0.2);
  border: 1px solid rgba(129, 140, 248, 0.34);
  line-height: 1.35;
}

.reading-article :deep(> blockquote p) {
  margin: 0;
  font-family: 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  font-size: calc(var(--left-font-size, 16px) * 0.89);
  line-height: 1.82;
  color: rgba(203, 213, 225, 0.9);
}

.reading-article.hide-translation :deep(> blockquote) {
  display: none;
}

.reading-md-body :deep(.rd-hl-vocab) {
  display: inline;
  padding: 0 4px;
  margin: 0 1px;
  border: none;
  border-bottom: 1.5px dashed rgba(251, 191, 36, 0.72);
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.14);
  color: #fef3c7;
  font: inherit;
  line-height: inherit;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
}

.reading-md-body :deep(.rd-hl-vocab:hover) {
  background: rgba(56, 189, 248, 0.26);
  border-bottom-color: #7dd3fc;
  color: #ffffff;
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.3);
}

/* 左栏真题题目 + 正确答案高亮标注 */
.reading-questions :deep(h3) {
  margin: 20px 0 10px;
  font-size: calc(var(--left-font-size, 16px) * 0.98);
  font-weight: 650;
  line-height: 1.65;
  color: #f1f5f9;
}

.reading-questions :deep(ul) {
  list-style: none;
  padding: 0;
  margin: 0 0 18px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.reading-questions :deep(li) {
  margin: 0;
  padding: 9px 14px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: calc(var(--left-font-size, 16px) * 0.93);
  line-height: 1.6;
  color: #cbd5e1;
  cursor: pointer;
  transition: all 0.22s ease;
}

.reading-questions :deep(li:hover) {
  background: rgba(30, 41, 59, 0.56);
  border-color: rgba(125, 211, 252, 0.34);
  color: #f8fafc;
}

.reading-questions :deep(li.rd-opt-selected) {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(125, 211, 252, 0.55);
  color: #e0f2fe;
}

.reading-questions :deep(li strong) {
  color: #7dd3fc;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  margin-right: 4px;
}

.reading-questions:not(.hide-answers) :deep(li:has(.rd-ans-badge)) {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(6, 78, 59, 0.22));
  border-color: rgba(52, 211, 153, 0.48);
  color: #ecfdf5;
}

.reading-questions:not(.hide-answers) :deep(li:has(.rd-ans-badge) strong) {
  color: #6ee7b7;
}

.reading-questions :deep(.rd-ans-badge) {
  display: inline-flex;
  align-items: center;
  margin-left: 8px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.45);
  vertical-align: middle;
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.reading-questions.hide-answers :deep(.rd-ans-badge) {
  display: none;
}

.reading-questions :deep(.rd-locate-pulse) {
  background: rgba(56, 189, 248, 0.16) !important;
  border-color: rgba(125, 211, 252, 0.6) !important;
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.18);
  border-radius: 10px;
}

/* 可拖拽分割条 */
.split-resizer {
  flex-shrink: 0;
  width: 10px;
  cursor: col-resize;
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
}

.resizer-grip {
  width: 3px;
  height: 44px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.28);
  transition: background 0.2s ease, height 0.2s ease, box-shadow 0.2s ease;
}

.split-resizer:hover .resizer-grip,
.rd-split-body.dragging .resizer-grip {
  height: 76px;
  background: #38bdf8;
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.8);
}

/* 右栏快速搜索 & 段落滑动定位条 */
.notes-tools-bar {
  flex-shrink: 0;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(6, 10, 22, 0.45);
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.mini-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 11px;
  height: 34px;
  border-radius: 9px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
  transition: border-color 0.2s ease;
}

.mini-search:focus-within {
  border-color: rgba(56, 189, 248, 0.48);
}

.mini-ico {
  font-size: 14px;
  color: #7dd3fc;
}

.mini-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #f1f5f9;
  font-size: 12.5px;
}

.mini-input::placeholder {
  color: rgba(148, 163, 184, 0.65);
}

.mini-clear {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  cursor: pointer;
}

.anchor-nav-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.anchor-nav-label {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
  letter-spacing: 0.4px;
}

.anchor-track {
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 2px 0;
}

.anchor-track::-webkit-scrollbar {
  display: none;
}

.anchor-pill-indicator {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 0;
  border-radius: 999px;
  pointer-events: none;
  z-index: 0;
  background: rgba(56, 189, 248, 0.18);
  border: 1px solid rgba(125, 211, 252, 0.48);
  box-shadow: 0 2px 10px rgba(14, 165, 233, 0.18);
  opacity: 0;
}

.anchor-pill-indicator.animated {
  transition:
    transform 0.36s cubic-bezier(0.22, 1, 0.36, 1),
    width 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.anchor-btn {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.2s ease, background 0.2s ease;
}

.anchor-btn:hover {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.05);
}

.anchor-btn.active {
  color: #7dd3fc;
}

.anchor-btn.active:hover {
  background: transparent;
}

.anchor-track:not(.pill-ready) .anchor-btn.active {
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(125, 211, 252, 0.48);
}

/* 横向三屏丝滑滑动轨道 */
.right-track-viewport {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  position: relative;
}

.right-track {
  display: flex;
  width: 100%;
  height: 100%;
  will-change: transform;
  transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

.right-slide {
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  overflow-y: auto;
  padding: 16px 18px 36px;
  box-sizing: border-box;
}

.reading-workspace.single-col .right-track-viewport {
  overflow: hidden;
}

.reading-workspace.single-col .right-track {
  height: auto;
  align-items: flex-start;
}

.reading-workspace.single-col .right-slide {
  height: auto;
  overflow-y: visible;
}

.reading-workspace.single-col .right-slide:not(.is-active-slide) {
  height: 0;
  padding-top: 0;
  padding-bottom: 0;
  overflow: hidden;
}

/* 段落分组标题分割线 */
.grouped-cards-flow {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.anchor-group-block {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.anchor-group-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 2px 0;
}

.divider-pill {
  flex-shrink: 0;
  font-size: 11.5px;
  font-weight: 700;
  color: #7dd3fc;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(125, 211, 252, 0.25);
}

.sent-divider .divider-pill {
  color: #c7d2fe;
  background: rgba(99, 102, 241, 0.14);
  border-color: rgba(129, 140, 248, 0.28);
}

.divider-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, rgba(125, 211, 252, 0.24), rgba(255, 255, 255, 0.04));
}

.divider-count {
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: #64748b;
}

/* 右栏笔记卡片 */
.notes-intro-block {
  margin-bottom: 14px;
  font-size: var(--right-font-size, 14px);
}

.notes-card-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.note-card {
  border-radius: 14px;
  padding: 14px 16px;
  background: linear-gradient(145deg, rgba(15, 23, 42, 0.6), rgba(9, 14, 28, 0.68));
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-left: 3px solid rgba(56, 189, 248, 0.55);
  transition: border-color 0.25s ease, box-shadow 0.25s ease, background 0.25s ease;
}

.note-card.sentence-card {
  border-left-color: rgba(129, 140, 248, 0.72);
}

.note-card.knowledge-card {
  border-left-color: rgba(52, 211, 153, 0.65);
}

.note-card:hover {
  border-color: rgba(125, 211, 252, 0.28);
  border-left-color: #38bdf8;
}

.note-card.sentence-card:hover {
  border-left-color: #818cf8;
}

.note-card.is-focused {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(125, 211, 252, 0.65);
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.18);
}

.note-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.note-head-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  min-width: 0;
}

.note-index {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  color: #7dd3fc;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.14);
}

.note-index.sent-index {
  color: #c7d2fe;
  background: rgba(99, 102, 241, 0.18);
}

.note-index.know-index {
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.16);
}

.vocab-term {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: calc(var(--right-font-size, 14px) * 1.12);
  font-weight: 700;
  color: #f8fafc;
}

.vocab-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: #94a3b8;
}

.sentence-title,
.knowledge-title {
  font-size: calc(var(--right-font-size, 14px) * 1.04);
  font-weight: 650;
  color: #f8fafc;
}

.para-badge {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 5px;
  color: #bae6fd;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(125, 211, 252, 0.25);
}

.polysemy-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.36);
}

.locate-btn {
  flex-shrink: 0;
  padding: 3px 9px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(15, 23, 42, 0.6);
  color: #94a3b8;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.locate-btn:hover {
  color: #7dd3fc;
  border-color: rgba(125, 211, 252, 0.45);
  background: rgba(56, 189, 248, 0.14);
}

.note-card-body {
  font-size: var(--right-font-size, 14px);
}

.note-card-body :deep(p),
.note-card-body :deep(li) {
  font-size: var(--right-font-size, 14px);
  line-height: 1.72;
  color: #cbd5e1;
  margin: 4px 0;
}

.note-card-body :deep(ul),
.note-card-body :deep(ol) {
  margin: 6px 0;
  padding-left: 18px;
}

.note-card-body :deep(strong) {
  color: #e2e8f0;
}

.note-card-body :deep(blockquote) {
  margin: 6px 0 10px;
  padding: 8px 12px;
  font-family: 'Georgia', 'Cambria', serif;
  font-size: calc(var(--right-font-size, 14px) * 1.02);
  line-height: 1.72;
  color: #e0f2fe;
  background: rgba(56, 189, 248, 0.08);
  border-left: 3px solid #38bdf8;
  border-radius: 0 8px 8px 0;
}

.note-card-body :deep(code) {
  font-size: 0.9em;
  color: #bae6fd;
  background: rgba(56, 189, 248, 0.12);
  padding: 1px 5px;
  border-radius: 5px;
}

/* 空状态占位卡 */
.notes-empty {
  margin: 28px 8px;
  padding: 36px 24px;
  border-radius: 16px;
  text-align: center;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.03), rgba(15, 23, 42, 0.34));
  border: 1px dashed rgba(148, 163, 184, 0.24);
}

.empty-glyph {
  width: 44px;
  height: 44px;
  margin: 0 auto 12px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Georgia', serif;
  font-size: 20px;
  font-weight: 700;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(125, 211, 252, 0.26);
}

.empty-title {
  margin: 0 0 8px;
  font-size: 15.5px;
  font-weight: 700;
  color: #f8fafc;
}

.empty-desc {
  margin: 0 auto;
  max-width: 400px;
  font-size: 13px;
  line-height: 1.75;
  color: #94a3b8;
}

.empty-desc strong {
  color: #bae6fd;
}

/* 底部状态栏 */
.rd-statusbar {
  flex-shrink: 0;
  height: 34px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: #64748b;
  background: rgba(4, 7, 16, 0.72);
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}

.status-left,
.status-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.status-indicator {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.8);
}

.status-indicator.left-dot {
  background: #818cf8;
  box-shadow: 0 0 8px rgba(129, 140, 248, 0.8);
}

.status-sep {
  opacity: 0.45;
}

.font-ctrl {
  display: inline-flex;
  align-items: center;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(15, 23, 42, 0.65);
}

.font-ctrl button {
  padding: 3px 7px;
  border: none;
  background: transparent;
  color: #cbd5e1;
  font-size: 11px;
  cursor: pointer;
}

.font-ctrl button:hover {
  background: rgba(56, 189, 248, 0.16);
  color: #fff;
}

.font-ctrl span {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: #94a3b8;
  padding: 0 5px;
}

@media (max-width: 1024px) {
  .reading-workspace {
    height: auto;
    min-height: 100vh;
    padding: 68px 14px 120px;
  }

  .rd-topbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .rd-split-body {
    flex-direction: column;
    gap: 14px;
  }

  .split-resizer {
    display: none;
  }

  .left-pane,
  .right-pane {
    flex-basis: auto !important;
  }

  .zen-btn {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .right-track,
  .pane-tab-pill,
  .anchor-pill-indicator {
    transition: none !important;
  }
}
</style>
