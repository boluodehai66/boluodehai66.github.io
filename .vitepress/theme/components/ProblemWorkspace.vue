<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, useRoute } from 'vitepress'
import { getDifficultyBadge } from '../utils/difficulty'

interface CodeTab {
  title: string
  lang: string
  langLabel: string
  html: string
  raw: string
  lineCount: number
}

const { frontmatter } = useData()
const route = useRoute()

const sourceRef = ref<HTMLElement | null>(null)
const splitContainerRef = ref<HTMLElement | null>(null)
const leftScrollRef = ref<HTMLElement | null>(null)
const statementSectionRef = ref<HTMLElement | null>(null)
const analysisSectionRef = ref<HTMLElement | null>(null)
const statementTabRef = ref<HTMLElement | null>(null)
const analysisTabRef = ref<HTMLElement | null>(null)

const statementHtml = ref('')
const analysisHtml = ref('')
const codeTabs = ref<CodeTab[]>([])

const activeLeftTab = ref<'statement' | 'analysis'>('statement')
const tabPillLeft = ref(0)
const tabPillWidth = ref(0)
const tabPillVisible = ref(false)
const tabPillAnimated = ref(false)
const activeCodeIdx = ref(0)
const isSplitMode = ref(true)
const isZenMode = ref(false)
const leftRatio = ref(48)
const isDragging = ref(false)
const docFontSize = ref(15)
const codeFontSize = ref(14)
const copied = ref(false)

let copyTimer = 0
let scrollRafId = 0
let isProgrammaticScroll = false
let mutationObserver: MutationObserver | null = null

const isCf = computed(() => route.path.startsWith('/algo/cf/'))
const backHref = computed(() => (isCf.value ? '/algo/cf/' : '/algo/luogu/'))
const backLabel = computed(() => (isCf.value ? 'CF 题库' : '洛谷题库'))

const problemId = computed(() => {
  if (frontmatter.value.id) return String(frontmatter.value.id)
  return (
    route.path
      .split('/')
      .filter(Boolean)
      .pop()
      ?.replace(/\.html$/, '')
      .toUpperCase() || 'PROBLEM'
  )
})

const problemTitle = computed(() => String(frontmatter.value.title || problemId.value))
const problemContest = computed(() => String(frontmatter.value.contest || ''))
const problemLink = computed(() => String(frontmatter.value.link || ''))
const problemDate = computed(() =>
  frontmatter.value.date ? String(frontmatter.value.date).slice(0, 10) : ''
)

const problemTags = computed<string[]>(() => {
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

const diffBadge = computed(() => {
  const rawRating = frontmatter.value.rating
  const rating =
    typeof rawRating === 'number'
      ? rawRating
      : typeof rawRating === 'string' && /^\d+$/.test(rawRating.trim())
        ? Number(rawRating.trim())
        : null
  return getDifficultyBadge(rating, frontmatter.value.difficulty)
})

const activeCodeTab = computed<CodeTab | null>(
  () => codeTabs.value[activeCodeIdx.value] || codeTabs.value[0] || null
)

const hasStatement = computed(() => statementHtml.value.trim().length > 0)
const hasAnalysis = computed(() => analysisHtml.value.trim().length > 0)

function cleanHeadingText(el: Element): string {
  const clone = el.cloneNode(true) as Element
  clone.querySelectorAll('.header-anchor').forEach((a) => a.remove())
  return (clone.textContent || '').trim()
}

function formatLangLabel(lang: string): string {
  const l = lang.toLowerCase()
  if (l === 'cpp' || l === 'c++' || l === 'cc') return 'C++'
  if (l === 'py' || l === 'python') return 'Python'
  if (l === 'java') return 'Java'
  if (l === 'ts' || l === 'typescript') return 'TypeScript'
  if (l === 'js' || l === 'javascript') return 'JavaScript'
  if (l === 'go') return 'Go'
  if (l === 'rs' || l === 'rust') return 'Rust'
  return lang.toUpperCase() || 'CODE'
}

function extractCodeBlock(el: Element, titleHint: string, idx: number): CodeTab | null {
  const pre = el.querySelector('pre')
  if (!pre) return null
  const codeEl = pre.querySelector('code')
  const langSpan = el.querySelector('.lang')
  const classLang = Array.from(el.classList)
    .find((c) => c.startsWith('language-'))
    ?.replace('language-', '')
  const lang = (langSpan?.textContent || classLang || 'cpp').trim()

  const rawText = (codeEl?.textContent || pre.textContent || '').replace(/\n$/, '')
  const lines = rawText ? rawText.split('\n') : ['']

  // 克隆 pre，避免污染原始 DOM
  const preClone = pre.cloneNode(true) as HTMLElement
  const defaultExt = lang === 'c++' ? 'cpp' : lang === 'python' ? 'py' : lang || 'cpp'
  const fallbackName = idx === 0 ? `solution.${defaultExt}` : `solution_${idx + 1}.${defaultExt}`

  return {
    title: titleHint || fallbackName,
    lang,
    langLabel: formatLangLabel(lang),
    html: preClone.outerHTML,
    raw: rawText,
    lineCount: lines.length
  }
}

function parseProblemContent() {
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

  const stParts: string[] = []
  const anParts: string[] = []
  const extractedCodes: CodeTab[] = []

  let bucket: 'statement' | 'analysis' | 'code' = 'statement'
  let pendingCodeTitle = ''

  for (const el of Array.from(container.children)) {
    const tag = el.tagName

    if (tag === 'H2') {
      const heading = cleanHeadingText(el)
      if (/代码|实现|源码|code|ac\s*代码/i.test(heading)) {
        bucket = 'code'
        pendingCodeTitle = ''
        continue
      }
      if (/思路|复盘|题解|解析|分析|总结|踩坑|solution|editorial/i.test(heading)) {
        bucket = 'analysis'
        anParts.push(el.outerHTML)
        continue
      }
      bucket = 'statement'
      stParts.push(el.outerHTML)
      continue
    }

    if (bucket === 'code') {
      if (tag === 'H3' || tag === 'H4') {
        pendingCodeTitle = cleanHeadingText(el)
      } else if (el.matches("div[class*='language-']")) {
        const tab = extractCodeBlock(el, pendingCodeTitle, extractedCodes.length)
        if (tab) extractedCodes.push(tab)
        pendingCodeTitle = ''
      } else {
        anParts.push(el.outerHTML)
      }
    } else if (bucket === 'analysis') {
      anParts.push(el.outerHTML)
    } else {
      stParts.push(el.outerHTML)
    }
  }

  // 兜底：若用户未写 "## 代码实现" 标题，自动提取页面中非 text 的代码块到右侧 IDE
  if (extractedCodes.length === 0) {
    const blocks = container.querySelectorAll("div[class*='language-']")
    blocks.forEach((blk) => {
      if (blk.classList.contains('language-text') || blk.classList.contains('language-txt')) return
      const tab = extractCodeBlock(blk, '', extractedCodes.length)
      if (tab) extractedCodes.push(tab)
    })
  }

  statementHtml.value = stParts.join('')
  analysisHtml.value = anParts.join('')
  codeTabs.value = extractedCodes
  if (activeCodeIdx.value >= extractedCodes.length) {
    activeCodeIdx.value = 0
  }
}

const copyActiveCode = async () => {
  const tab = activeCodeTab.value
  if (!tab) return
  try {
    await navigator.clipboard.writeText(tab.raw)
    copied.value = true
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => {
      copied.value = false
    }, 1800)
  } catch {
    // fallback
    const ta = document.createElement('textarea')
    ta.value = tab.raw
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    copied.value = true
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => {
      copied.value = false
    }, 1800)
  }
}

const adjustDocFontSize = (delta: number) => {
  docFontSize.value = Math.max(12, Math.min(22, docFontSize.value + delta))
}

const adjustFontSize = (delta: number) => {
  codeFontSize.value = Math.max(12, Math.min(20, codeFontSize.value + delta))
}

const toggleZenMode = () => {
  isZenMode.value = !isZenMode.value
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('ide-zen-mode', isZenMode.value)
  }
}

// 中间分割线拖拽逻辑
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
    leftRatio.value = Math.max(28, Math.min(72, pct))
  }

  const onUp = () => {
    isDragging.value = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

const resetSplit = () => {
  leftRatio.value = 48
}

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isZenMode.value) {
    isZenMode.value = false
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('ide-zen-mode')
    }
  }
}

const tabPillStyle = computed(() => ({
  transform: `translate3d(${tabPillLeft.value}px, 0, 0)`,
  width: `${tabPillWidth.value}px`,
  opacity: tabPillVisible.value ? 1 : 0
}))

const syncLeftTabPill = () => {
  const el =
    activeLeftTab.value === 'analysis' && analysisTabRef.value
      ? analysisTabRef.value
      : statementTabRef.value || analysisTabRef.value
  if (!el) {
    tabPillVisible.value = false
    return
  }
  tabPillLeft.value = el.offsetLeft
  tabPillWidth.value = el.offsetWidth
  tabPillVisible.value = true
}

const cancelSmoothScroll = () => {
  if (scrollRafId) {
    cancelAnimationFrame(scrollRafId)
    scrollRafId = 0
  }
  isProgrammaticScroll = false
}

const smoothScrollElement = (el: HTMLElement, targetTop: number, duration = 420) => {
  cancelSmoothScroll()
  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight)
  const clampedTarget = Math.max(0, Math.min(maxScroll, targetTop))
  const startTop = el.scrollTop
  const delta = clampedTarget - startTop
  if (Math.abs(delta) < 1) return

  isProgrammaticScroll = true
  const startTime = performance.now()

  const step = (now: number) => {
    const progress = Math.min(1, (now - startTime) / duration)
    // 三次缓出，起动顺滑、到达前轻柔减速
    const eased = 1 - Math.pow(1 - progress, 3)
    el.scrollTop = startTop + delta * eased
    if (progress < 1) {
      scrollRafId = requestAnimationFrame(step)
    } else {
      scrollRafId = 0
      isProgrammaticScroll = false
    }
  }

  scrollRafId = requestAnimationFrame(step)
}

const scrollToLeftSection = (target: 'statement' | 'analysis') => {
  activeLeftTab.value = target
  syncLeftTabPill()

  const scroller = leftScrollRef.value
  const targetEl = target === 'analysis' ? analysisSectionRef.value : statementSectionRef.value
  if (!scroller || !targetEl) return

  // 双栏独立滚动模式
  if (scroller.scrollHeight > scroller.clientHeight + 4) {
    const destTop =
      target === 'statement' ? 0 : Math.max(0, targetEl.offsetTop - 16)
    smoothScrollElement(scroller, destTop, 420)
    return
  }

  // 单栏页面级滚动兜底
  const rectTop = targetEl.getBoundingClientRect().top + window.scrollY - 24
  window.scrollTo({
    top: target === 'statement' ? 0 : Math.max(0, rectTop),
    behavior: 'smooth'
  })
}

const handleLeftScroll = () => {
  if (isProgrammaticScroll) return
  const scroller = leftScrollRef.value
  const analysisEl = analysisSectionRef.value
  if (!scroller || !analysisEl || !hasStatement.value || !hasAnalysis.value) return

  const nearBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 24
  const nextTab: 'statement' | 'analysis' =
    nearBottom || scroller.scrollTop + 88 >= analysisEl.offsetTop ? 'analysis' : 'statement'

  if (activeLeftTab.value !== nextTab) {
    activeLeftTab.value = nextTab
    syncLeftTabPill()
  }
}

onMounted(async () => {
  await nextTick()
  parseProblemContent()
  await nextTick()
  syncLeftTabPill()
  requestAnimationFrame(() => {
    tabPillAnimated.value = true
  })
  window.addEventListener('keydown', handleKeydown)

  if (sourceRef.value && typeof MutationObserver !== 'undefined') {
    mutationObserver = new MutationObserver(async () => {
      parseProblemContent()
      await nextTick()
      syncLeftTabPill()
    })
    mutationObserver.observe(sourceRef.value, { childList: true, subtree: true })
  }
})

watch(
  () => route.path,
  async () => {
    cancelSmoothScroll()
    activeLeftTab.value = 'statement'
    activeCodeIdx.value = 0
    if (leftScrollRef.value) leftScrollRef.value.scrollTop = 0
    await nextTick()
    parseProblemContent()
    await nextTick()
    syncLeftTabPill()
  }
)

onUnmounted(() => {
  cancelSmoothScroll()
  window.clearTimeout(copyTimer)
  window.removeEventListener('keydown', handleKeydown)
  mutationObserver?.disconnect()
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('ide-zen-mode')
  }
})
</script>

<template>
  <div class="problem-workspace" :class="{ 'zen-active': isZenMode, 'single-col': !isSplitMode }">
    <!-- 隐藏源容器：让 VitePress 原生渲染 Markdown / Shiki / MathJax -->
    <div ref="sourceRef" class="problem-staging vp-doc" aria-hidden="true">
      <Content />
    </div>

    <!-- 顶部 IDE 工具栏（专注宽屏模式下自动隐藏，整屏只留左题右码） -->
    <header v-if="!isZenMode" class="ide-topbar">
      <div class="topbar-left">
        <a :href="backHref" class="back-chip">← {{ backLabel }}</a>
        <span class="id-badge">{{ problemId }}</span>
        <h1 class="top-title" :title="problemTitle">{{ problemTitle }}</h1>
        <span
          class="diff-chip"
          :style="{
            color: diffBadge.color,
            background: diffBadge.bg,
            borderColor: diffBadge.border
          }"
        >
          {{ diffBadge.label }}
        </span>
      </div>

      <div class="topbar-right">
        <a
          v-if="problemLink"
          :href="problemLink"
          target="_blank"
          rel="noreferrer"
          class="tool-btn"
          title="在新标签页打开原题"
        >
          原题 ↗
        </a>
        <button
          type="button"
          class="tool-btn"
          :class="{ active: isSplitMode }"
          @click="isSplitMode = !isSplitMode"
        >
          {{ isSplitMode ? '◫ 双栏 IDE' : '▤ 单栏阅读' }}
        </button>
        <button
          type="button"
          class="tool-btn zen-btn"
          :class="{ active: isZenMode }"
          title="收起侧栏进入沉浸式宽屏 IDE（Esc 退出）"
          @click="toggleZenMode"
        >
          {{ isZenMode ? '✕ 退出宽屏' : '⛶ 专注宽屏' }}
        </button>
      </div>
    </header>

    <!-- 主体分屏工作区 -->
    <div
      ref="splitContainerRef"
      class="ide-split-body"
      :class="{ dragging: isDragging }"
    >
      <!-- 左栏：题面 & 复盘区 -->
      <section
        class="ide-pane left-pane"
        :style="isSplitMode ? { flexBasis: `${leftRatio}%` } : undefined"
      >
        <div class="pane-header">
          <div class="pane-header-left">
            <span v-if="isZenMode" class="zen-id-pill">{{ problemId }}</span>
            <div class="pane-tabs" :class="{ 'pill-ready': tabPillVisible }">
              <div
                class="pane-tab-pill"
                :class="{ animated: tabPillAnimated }"
                :style="tabPillStyle"
                aria-hidden="true"
              />
              <button
                v-if="hasStatement"
                ref="statementTabRef"
                type="button"
                class="pane-tab"
                :class="{ active: activeLeftTab === 'statement' }"
                @click="scrollToLeftSection('statement')"
              >
                题目描述
              </button>
              <button
                v-if="hasAnalysis"
                ref="analysisTabRef"
                type="button"
                class="pane-tab"
                :class="{ active: activeLeftTab === 'analysis' }"
                @click="scrollToLeftSection('analysis')"
              >
                思路复盘
              </button>
            </div>
          </div>

          <div class="pane-meta-right">
            <span v-if="isZenMode" class="zen-title-hint">{{ problemTitle }}</span>
            <span v-else-if="problemDate" class="meta-date">{{ problemDate }}</span>
          </div>
        </div>

        <div
          ref="leftScrollRef"
          class="pane-scroll left-scroll"
          :style="{ '--doc-font-size': `${docFontSize}px` }"
          @scroll.passive="handleLeftScroll"
          @wheel.passive="cancelSmoothScroll"
          @touchstart.passive="cancelSmoothScroll"
        >
          <!-- 题目元信息与算法标签条 -->
          <div class="problem-meta-strip">
            <div v-if="problemContest" class="meta-contest">{{ problemContest }}</div>
            <div v-if="problemTags.length" class="meta-tags">
              <span v-for="tag in problemTags" :key="tag" class="meta-tag"># {{ tag }}</span>
            </div>
          </div>

          <div
            v-if="hasStatement"
            ref="statementSectionRef"
            class="vp-doc problem-md-body"
            v-html="statementHtml"
          />

          <div
            v-if="hasStatement && hasAnalysis"
            class="section-divider"
          />

          <div
            v-if="hasAnalysis"
            ref="analysisSectionRef"
            class="vp-doc problem-md-body"
            v-html="analysisHtml"
          />
        </div>

        <!-- 左栏底部状态栏（与右侧代码栏对称对齐，提供题面字号调节） -->
        <footer class="ide-statusbar">
          <div class="status-left">
            <span class="status-indicator left-dot" />
            <span>{{ activeLeftTab === 'analysis' ? '思路复盘' : '题目描述' }}</span>
            <template v-if="problemDate">
              <span class="status-sep">·</span>
              <span>{{ problemDate }}</span>
            </template>
          </div>
          <div class="status-right">
            <div class="font-ctrl" title="调节题面与复盘字号">
              <button type="button" @click="adjustDocFontSize(-1)">A-</button>
              <span>{{ docFontSize }}px</span>
              <button type="button" @click="adjustDocFontSize(1)">A+</button>
            </div>
          </div>
        </footer>
      </section>

      <!-- 中间可拖拽分割条 -->
      <div
        v-if="isSplitMode"
        class="split-resizer"
        title="拖动调整左右宽度，双击重置"
        @pointerdown="startDrag"
        @dblclick="resetSplit"
      >
        <span class="resizer-grip" />
      </div>

      <!-- 右栏：仿 IDE 代码工作区 -->
      <section
        class="ide-pane right-pane"
        :style="isSplitMode ? { flexBasis: `${100 - leftRatio}%` } : undefined"
      >
        <div class="pane-header code-header">
          <div class="code-file-tabs">
            <span class="ide-dots" aria-hidden="true">
              <i /><i /><i />
            </span>
            <button
              v-for="(tab, idx) in codeTabs"
              :key="`${tab.title}-${idx}`"
              type="button"
              class="file-tab"
              :class="{ active: activeCodeIdx === idx }"
              @click="activeCodeIdx = idx"
            >
              <span class="file-dot" />
              <span>{{ tab.title }}</span>
            </button>
            <span v-if="!codeTabs.length" class="file-tab active">solution.cpp</span>
          </div>

          <div class="code-controls">
            <button
              type="button"
              class="copy-code-btn"
              :class="{ copied }"
              :disabled="!activeCodeTab"
              @click="copyActiveCode"
            >
              {{ copied ? '✓ 已复制' : '复制代码' }}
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

        <div class="pane-scroll code-scroll">
          <div
            v-if="activeCodeTab"
            class="ide-code-stage"
            :style="{ '--code-font-size': `${codeFontSize}px` }"
          >
            <div class="line-gutter" aria-hidden="true">
              <span v-for="n in activeCodeTab.lineCount" :key="n">{{ n }}</span>
            </div>
            <div class="shiki-host" v-html="activeCodeTab.html" />
          </div>

          <div v-else class="code-empty">
            <p>当前文档中尚未检测到代码块。</p>
            <p class="code-empty-hint">在 Markdown 中添加 <code>## 代码实现</code> 和代码块即可自动载入右侧 IDE。</p>
          </div>
        </div>

        <!-- 底部 IDE 状态栏（内置字号缩放与自动换行，释放顶部文件标签栏空间） -->
        <footer class="ide-statusbar">
          <div class="status-left">
            <span class="status-indicator" />
            <span>{{ activeCodeTab ? activeCodeTab.langLabel : 'C++' }}</span>
            <span class="status-sep">·</span>
            <span>UTF-8</span>
            <span v-if="activeCodeTab" class="status-sep">·</span>
            <span v-if="activeCodeTab">{{ activeCodeTab.lineCount }} 行</span>
          </div>
          <div class="status-right">
            <div class="font-ctrl" title="调节代码字号">
              <button type="button" @click="adjustFontSize(-1)">A-</button>
              <span>{{ codeFontSize }}px</span>
              <button type="button" @click="adjustFontSize(1)">A+</button>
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
.problem-staging {
  display: none !important;
}

.problem-workspace {
  width: 100%;
  height: calc(100vh - 94px);
  padding: 14px 16px 10px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: height 0.32s cubic-bezier(0.22, 1, 0.36, 1), padding 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.problem-workspace.zen-active {
  height: 100vh;
  padding: 8px 10px;
  gap: 0;
}

.problem-workspace.single-col {
  height: auto;
  min-height: 100vh;
  padding-bottom: 126px;
}

/* 顶部工作台栏 */
.ide-topbar {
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
  font-size: 13px;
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

.diff-chip {
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 7px;
  border: 1px solid;
}

.topbar-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.tool-btn {
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.5);
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 500;
  text-decoration: none;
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

/* 双栏容器 */
.ide-split-body {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: stretch;
}

.problem-workspace.single-col .ide-split-body {
  flex-direction: column;
  gap: 16px;
}

.ide-pane {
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
  background: linear-gradient(180deg, rgba(11, 17, 32, 0.52), rgba(6, 10, 22, 0.58));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}

.right-pane {
  background: linear-gradient(180deg, rgba(7, 11, 23, 0.78), rgba(4, 7, 16, 0.86));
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
  gap: 10px;
  background: rgba(6, 10, 22, 0.58);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.pane-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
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

.zen-title-hint {
  font-size: 12.5px;
  font-weight: 600;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 240px;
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
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 600;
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

.left-scroll {
  position: relative;
}

.meta-date {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  color: #64748b;
}

.pane-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.left-scroll {
  padding: 20px 24px 32px;
}

.problem-meta-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding-bottom: 14px;
  margin-bottom: 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.meta-contest {
  font-size: 12.5px;
  color: #94a3b8;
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
  margin: 26px 0 22px;
  background: linear-gradient(90deg, rgba(125, 211, 252, 0.32), rgba(255, 255, 255, 0.06));
}

.problem-md-body {
  font-size: var(--doc-font-size, 15px);
}

.problem-md-body :deep(h2) {
  margin-top: 4px;
  margin-bottom: 14px;
  padding-top: 0;
  border-top: none;
  font-size: calc(var(--doc-font-size, 15px) * 1.24);
  color: #f8fafc;
}

.problem-md-body :deep(h3) {
  font-size: calc(var(--doc-font-size, 15px) * 1.08);
  color: #e0f2fe;
}

.problem-md-body :deep(p),
.problem-md-body :deep(li) {
  font-size: var(--doc-font-size, 15px);
  line-height: 1.78;
  color: #cbd5e1;
}

.problem-md-body :deep(pre code) {
  font-size: calc(var(--doc-font-size, 15px) * 0.92);
}

.status-indicator.left-dot {
  background: #818cf8;
  box-shadow: 0 0 8px rgba(129, 140, 248, 0.8);
}

.problem-md-body :deep(.header-anchor) {
  display: none;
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
.ide-split-body.dragging .resizer-grip {
  height: 76px;
  background: #38bdf8;
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.8);
}

/* 右栏 IDE 代码头 */
.code-header {
  padding: 0 12px;
}

.code-file-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-x: auto;
}

.ide-dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-right: 6px;
}

.ide-dots i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(148, 163, 184, 0.35);
  display: block;
}

.ide-dots i:first-child {
  background: rgba(248, 113, 113, 0.72);
}

.ide-dots i:nth-child(2) {
  background: rgba(251, 191, 36, 0.72);
}

.ide-dots i:nth-child(3) {
  background: rgba(74, 222, 128, 0.72);
}

.file-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s ease;
}

.file-tab:hover {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.05);
}

.file-tab.active {
  color: #e0f2fe;
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(125, 211, 252, 0.3);
}

.file-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #38bdf8;
}

.code-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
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

.copy-code-btn {
  padding: 4px 11px;
  border-radius: 8px;
  border: 1px solid rgba(125, 211, 252, 0.35);
  background: rgba(56, 189, 248, 0.16);
  color: #e0f2fe;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.copy-code-btn:hover {
  background: rgba(56, 189, 248, 0.28);
}

.copy-code-btn.copied {
  color: #bbf7d0;
  border-color: rgba(74, 222, 128, 0.5);
  background: rgba(34, 197, 94, 0.2);
}

/* 代码主体 + 行号 */
.code-scroll {
  padding: 14px 0;
}

.ide-code-stage {
  display: flex;
  align-items: flex-start;
  min-width: 100%;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: var(--code-font-size, 14px);
  line-height: 1.7;
}

.line-gutter {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding: 0 14px 0 16px;
  margin-right: 4px;
  border-right: 1px solid rgba(255, 255, 255, 0.07);
  color: rgba(148, 163, 184, 0.42);
  user-select: none;
  font-size: calc(var(--code-font-size, 14px) * 0.9);
  line-height: 1.7;
}

.line-gutter span {
  height: calc(var(--code-font-size, 14px) * 1.7);
  display: flex;
  align-items: center;
}

.shiki-host {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
}

.shiki-host :deep(pre) {
  margin: 0 !important;
  padding: 0 18px 0 12px !important;
  background: transparent !important;
  font-family: inherit !important;
  font-size: inherit !important;
  line-height: 1.7 !important;
  overflow: visible !important;
}

.shiki-host :deep(code) {
  font-family: inherit !important;
  font-size: inherit !important;
  line-height: 1.7 !important;
  display: block;
}

.code-empty {
  padding: 40px 24px;
  text-align: center;
  color: #94a3b8;
  font-size: 13.5px;
}

.code-empty-hint code {
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.12);
  padding: 2px 6px;
  border-radius: 5px;
}

/* 底部状态栏 */
.ide-statusbar {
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

.status-sep {
  opacity: 0.45;
}

@media (max-width: 1024px) {
  .problem-workspace {
    height: auto;
    min-height: 100vh;
    padding: 68px 14px 120px;
  }

  .ide-topbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .ide-split-body {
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
</style>
