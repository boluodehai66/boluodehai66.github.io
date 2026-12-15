<script setup lang="ts">
import { computed, ref } from 'vue'
import { data as allUnits } from '../data/vocab.data.mts'

const keyword = ref('')
const selectedBook = ref('')
const selectedTag = ref('')

const totalWords = computed(() =>
  allUnits.reduce((sum, item) => sum + item.wordCount, 0)
)

const bookStats = computed(() => {
  const map = new Map<string, number>()
  for (const item of allUnits) {
    if (item.book) {
      map.set(item.book, (map.get(item.book) || 0) + 1)
    }
  }
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'zh-CN'))
})

const tagStats = computed(() => {
  const map = new Map<string, number>()
  for (const item of allUnits) {
    for (const t of item.tags) {
      map.set(t, (map.get(t) || 0) + 1)
    }
  }
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
})

const filteredUnits = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return allUnits.filter((item) => {
    if (selectedBook.value && item.book !== selectedBook.value) return false
    if (selectedTag.value && !item.tags.includes(selectedTag.value)) return false
    if (q) {
      const hay = [
        item.unit,
        item.title,
        item.book,
        item.summary,
        item.date,
        ...item.tags,
        ...item.allWords
      ]
        .join(' ')
        .toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const matchedWordsMap = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  const result = new Map<string, string[]>()
  if (!q) return result
  for (const item of filteredUnits.value) {
    const matched = item.allWords.filter((w) => w.toLowerCase().includes(q)).slice(0, 6)
    if (matched.length) result.set(item.url, matched)
  }
  return result
})

const toggleBook = (book: string) => {
  selectedBook.value = selectedBook.value === book ? '' : book
}

const toggleTag = (tag: string) => {
  selectedTag.value = selectedTag.value === tag ? '' : tag
}

const resetFilters = () => {
  keyword.value = ''
  selectedBook.value = ''
  selectedTag.value = ''
}
</script>

<template>
  <div class="vocab-canvas">
    <div class="vocab-inner">
      <header class="vocab-header">
        <a href="/english/" class="back-link">← 返回考研英语</a>
        <div class="vocab-top-row">
          <div>
            <div class="vocab-badge">KAOYAN VOCABULARY ARCHIVE</div>
            <h1 class="vocab-title">考研词汇本</h1>
            <p class="vocab-subtitle">
              按红宝书单元与真题来源沉淀生词、熟词僻义与高频搭配；支持按单元或任意英文单词反查。
            </p>
          </div>
          <div class="vocab-stats">
            <div class="stat-box">
              <span class="stat-val">{{ allUnits.length }}</span>
              <span class="stat-lbl">已归档单元</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ totalWords }}</span>
              <span class="stat-lbl">累计生词</span>
            </div>
          </div>
        </div>
      </header>

      <section class="filter-panel">
        <div class="filter-search-row">
          <div class="search-input-wrap">
            <span class="search-ico">⌕</span>
            <input
              v-model="keyword"
              type="text"
              class="vocab-search-input"
              placeholder="搜单元名、标签，或直接输入英文单词反查所在单元..."
            />
            <button
              v-if="keyword || selectedBook || selectedTag"
              type="button"
              class="clear-btn"
              @click="resetFilters"
            >
              重置筛选
            </button>
          </div>
        </div>

        <div v-if="bookStats.length > 1" class="filter-row">
          <span class="filter-label">词书来源</span>
          <div class="chip-group">
            <button
              type="button"
              class="filter-chip"
              :class="{ active: !selectedBook }"
              @click="selectedBook = ''"
            >
              全部
              <span class="chip-count">{{ allUnits.length }}</span>
            </button>
            <button
              v-for="[book, count] in bookStats"
              :key="book"
              type="button"
              class="filter-chip"
              :class="{ active: selectedBook === book }"
              @click="toggleBook(book)"
            >
              {{ book }}
              <span class="chip-count">{{ count }}</span>
            </button>
          </div>
        </div>

        <div v-if="tagStats.length" class="filter-row">
          <span class="filter-label">词汇标签</span>
          <div class="chip-group">
            <button
              type="button"
              class="filter-chip"
              :class="{ active: !selectedTag }"
              @click="selectedTag = ''"
            >
              全部
            </button>
            <button
              v-for="[tag, count] in tagStats"
              :key="tag"
              type="button"
              class="filter-chip"
              :class="{ active: selectedTag === tag }"
              @click="toggleTag(tag)"
            >
              {{ tag }}
              <span class="chip-count">{{ count }}</span>
            </button>
          </div>
        </div>
      </section>

      <section v-if="filteredUnits.length" class="unit-list">
        <div class="list-head">
          <span>单元</span>
          <span>词表信息 &amp; 生词预览</span>
          <span>词数</span>
          <span>进入</span>
        </div>

        <a
          v-for="(item, idx) in filteredUnits"
          :key="item.url"
          :href="item.url"
          class="unit-row"
          :style="{ '--stagger': idx }"
        >
          <span class="col-unit">
            <span class="unit-pill">{{ item.unit }}</span>
          </span>

          <div class="col-main">
            <div class="row-title-line">
              <span class="row-title">{{ item.title }}</span>
              <span v-if="item.book" class="row-book">{{ item.book }}</span>
            </div>

            <p v-if="item.summary" class="row-summary">{{ item.summary }}</p>

            <div class="row-meta-line">
              <span
                v-for="word in matchedWordsMap.get(item.url) || item.wordsPreview"
                :key="word"
                class="word-chip"
                :class="{ highlight: matchedWordsMap.has(item.url) }"
              >
                {{ word }}
              </span>
              <span
                v-if="!matchedWordsMap.has(item.url) && item.wordCount > item.wordsPreview.length"
                class="more-words"
              >
                +{{ item.wordCount - item.wordsPreview.length }}
              </span>
            </div>

            <div v-if="item.tags.length || item.date" class="row-tags-line">
              <span v-for="tag in item.tags" :key="tag" class="tag-pill">{{ tag }}</span>
              <span v-if="item.date" class="row-date">{{ item.date }}</span>
            </div>
          </div>

          <span class="col-count">
            <span class="count-pill">{{ item.wordCount }} 词</span>
          </span>

          <span class="col-action">
            <span class="enter-pill">查看词表 →</span>
          </span>
        </a>
      </section>

      <section v-else class="empty-card">
        <div class="empty-icon">✦</div>
        <h3 class="empty-title">
          {{ allUnits.length ? '没有匹配当前筛选条件的单元' : '还没有录入单词单元' }}
        </h3>
        <p class="empty-desc">
          <template v-if="allUnits.length">
            试试清空关键词或切换其他词书 / 标签。
          </template>
          <template v-else>
            在终端运行 <code>npm run vocab -- --unit 1 --words "mitigate, harbor, ubiquitous"</code>
            即可从本地开源考研词库自动查词，生成归档好的 Markdown 词表。
          </template>
        </p>
        <button
          v-if="allUnits.length"
          type="button"
          class="reset-primary"
          @click="resetFilters"
        >
          查看全部单元
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.vocab-canvas {
  width: 100%;
  min-height: 100vh;
  padding: 46px clamp(24px, 4.4vw, 68px) 136px;
  box-sizing: border-box;
}

.vocab-inner {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
}

.vocab-header {
  margin-bottom: 26px;
  animation: vocabFadeUp 440ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.back-link {
  display: inline-block;
  font-size: 13px;
  color: rgba(148, 163, 184, 0.8);
  text-decoration: none;
  margin-bottom: 14px;
  transition: color 0.2s ease, transform 0.2s ease;
}

.back-link:hover {
  color: #7dd3fc;
  transform: translateX(-3px);
}

.vocab-top-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.vocab-badge {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #7dd3fc;
  margin-bottom: 10px;
}

.vocab-title {
  font-size: clamp(28px, 3.4vw, 42px);
  font-weight: 800;
  color: #f8fafc;
  margin: 0 0 10px;
  letter-spacing: -0.4px;
}

.vocab-subtitle {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.7;
  color: rgba(203, 213, 225, 0.78);
  max-width: 660px;
}

.vocab-stats {
  display: flex;
  gap: 12px;
}

.stat-box {
  min-width: 102px;
  padding: 12px 16px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.32);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.stat-val {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 22px;
  font-weight: 700;
  color: #7dd3fc;
  line-height: 1.1;
}

.stat-lbl {
  font-size: 11.5px;
  color: #94a3b8;
  margin-top: 4px;
}

.filter-panel {
  padding: 18px 20px;
  border-radius: 18px;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.045), rgba(15, 23, 42, 0.28));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  animation: vocabFadeUp 460ms cubic-bezier(0.22, 1, 0.36, 1) 60ms backwards;
}

.search-input-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  height: 42px;
  border-radius: 12px;
  background: rgba(6, 10, 22, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.18);
  transition: border-color 0.2s ease;
}

.search-input-wrap:focus-within {
  border-color: rgba(56, 189, 248, 0.5);
}

.search-ico {
  font-size: 16px;
  color: #7dd3fc;
}

.vocab-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #f1f5f9;
  font-size: 13.5px;
}

.vocab-search-input::placeholder {
  color: rgba(148, 163, 184, 0.72);
}

.clear-btn {
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(30, 41, 59, 0.55);
  color: #cbd5e1;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.clear-btn:hover {
  border-color: rgba(125, 211, 252, 0.45);
  color: #f8fafc;
}

.filter-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.filter-label {
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
  padding-top: 5px;
  white-space: nowrap;
}

.chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(15, 23, 42, 0.36);
  color: #cbd5e1;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.filter-chip:hover {
  border-color: rgba(125, 211, 252, 0.42);
  color: #f8fafc;
}

.filter-chip.active {
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(125, 211, 252, 0.55);
  color: #7dd3fc;
  font-weight: 600;
}

.chip-count {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  opacity: 0.72;
}

.unit-list {
  border-radius: 18px;
  overflow: hidden;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.32), rgba(8, 12, 24, 0.38));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.list-head,
.unit-row {
  display: grid;
  grid-template-columns: 118px minmax(0, 1fr) 96px 118px;
  align-items: center;
  gap: 14px;
  padding: 0 20px;
}

.list-head {
  height: 42px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.8px;
  color: #64748b;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(6, 10, 22, 0.36);
}

.unit-row {
  position: relative;
  padding-top: 16px;
  padding-bottom: 16px;
  text-decoration: none;
  color: inherit;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  animation: vocabFadeUp 460ms cubic-bezier(0.22, 1, 0.36, 1) calc(90ms + var(--stagger, 0) * 40ms) backwards;
  transition: background 0.24s ease;
}

.unit-row:last-child {
  border-bottom: none;
}

.unit-row::before {
  content: '';
  position: absolute;
  left: 0;
  top: 16%;
  bottom: 16%;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: linear-gradient(180deg, #38bdf8, #818cf8);
  opacity: 0;
  transform: scaleY(0.4);
  transition: opacity 0.24s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.unit-row:hover {
  background: rgba(56, 189, 248, 0.075);
}

.unit-row:hover::before {
  opacity: 1;
  transform: scaleY(1);
}

.unit-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  border-radius: 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12.5px;
  font-weight: 700;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(125, 211, 252, 0.28);
}

.col-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.row-title-line {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.row-title {
  font-size: 15.5px;
  font-weight: 650;
  color: #f8fafc;
}

.row-book {
  font-size: 12px;
  color: #94a3b8;
}

.row-summary {
  margin: 0;
  font-size: 13px;
  color: rgba(203, 213, 225, 0.78);
  line-height: 1.5;
}

.row-meta-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.word-chip {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(30, 41, 59, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.18);
  color: #e2e8f0;
}

.word-chip.highlight {
  background: rgba(56, 189, 248, 0.2);
  border-color: rgba(125, 211, 252, 0.5);
  color: #bae6fd;
}

.more-words {
  font-size: 11.5px;
  color: #94a3b8;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.row-tags-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-pill {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 999px;
  color: #cbd5e1;
  background: rgba(148, 163, 184, 0.12);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.row-date {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  color: #64748b;
  margin-left: 4px;
}

.count-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: #a5f3fc;
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(34, 211, 238, 0.28);
}

.enter-pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 11px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
  background: rgba(30, 41, 59, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: all 0.2s ease;
}

.unit-row:hover .enter-pill {
  color: #7dd3fc;
  border-color: rgba(125, 211, 252, 0.45);
  background: rgba(56, 189, 248, 0.14);
}

.empty-card {
  padding: 48px 24px;
  border-radius: 18px;
  text-align: center;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.04), rgba(15, 23, 42, 0.3));
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.empty-icon {
  font-size: 28px;
  color: #7dd3fc;
  margin-bottom: 10px;
}

.empty-title {
  margin: 0 0 8px;
  font-size: 17px;
  color: #f8fafc;
}

.empty-desc {
  margin: 0 auto 18px;
  max-width: 620px;
  font-size: 13.5px;
  line-height: 1.7;
  color: #94a3b8;
}

.empty-desc code {
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.7);
  color: #bae6fd;
  font-size: 12.5px;
}

.reset-primary {
  padding: 8px 18px;
  border-radius: 10px;
  border: 1px solid rgba(125, 211, 252, 0.45);
  background: rgba(56, 189, 248, 0.16);
  color: #e0f2fe;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

@keyframes vocabFadeUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 780px) {
  .list-head {
    display: none;
  }

  .unit-row {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .col-action {
    justify-self: start;
  }
}
</style>
