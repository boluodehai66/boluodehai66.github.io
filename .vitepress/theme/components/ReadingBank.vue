<script setup lang="ts">
import { computed, ref } from 'vue'
import { data as allReadings, type ReadingRecord } from '../data/reading.data.mts'

const keyword = ref('')
const selectedGroup = ref('')
const selectedTag = ref('')
const selectedStatus = ref('')

const totalVocab = computed(() =>
  allReadings.reduce((sum, item) => sum + item.vocabCount, 0)
)

const totalSentences = computed(() =>
  allReadings.reduce((sum, item) => sum + item.sentenceCount, 0)
)

const groupStats = computed(() => {
  const map = new Map<string, number>()
  for (const item of allReadings) {
    map.set(item.group, (map.get(item.group) || 0) + 1)
  }
  return Array.from(map.entries())
})

const tagStats = computed(() => {
  const map = new Map<string, number>()
  for (const item of allReadings) {
    for (const t of item.tags) {
      map.set(t, (map.get(t) || 0) + 1)
    }
  }
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
})

const statusStats = computed(() => {
  const order = ['已完成', '精读中', '待批注']
  const map = new Map<string, number>()
  for (const item of allReadings) {
    map.set(item.status, (map.get(item.status) || 0) + 1)
  }
  return Array.from(map.entries()).sort((a, b) => {
    const ia = order.indexOf(a[0])
    const ib = order.indexOf(b[0])
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })
})

const filteredReadings = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return allReadings.filter((item) => {
    if (selectedGroup.value && item.group !== selectedGroup.value) return false
    if (selectedTag.value && !item.tags.includes(selectedTag.value)) return false
    if (selectedStatus.value && item.status !== selectedStatus.value) return false
    if (q) {
      const hay = [
        item.id,
        item.group,
        item.shortGroup,
        item.title,
        item.topic,
        item.questions,
        item.summary,
        item.status,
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

const groupedReadings = computed(() => {
  const groups: { name: string; exam: string; items: ReadingRecord[] }[] = []
  const byName = new Map<string, { name: string; exam: string; items: ReadingRecord[] }>()

  for (const item of filteredReadings.value) {
    let entry = byName.get(item.group)
    if (!entry) {
      entry = { name: item.group, exam: item.exam, items: [] }
      byName.set(item.group, entry)
      groups.push(entry)
    }
    entry.items.push(item)
  }
  return groups
})

const matchedWordsMap = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  const result = new Map<string, string[]>()
  if (!q) return result
  for (const item of filteredReadings.value) {
    const matched = item.allWords.filter((w) => w.toLowerCase().includes(q)).slice(0, 6)
    if (matched.length) result.set(item.url, matched)
  }
  return result
})

const statusClass = (status: string) => {
  if (status === '已完成') return 'status-done'
  if (status === '精读中') return 'status-progress'
  return 'status-pending'
}

const toggleGroup = (group: string) => {
  selectedGroup.value = selectedGroup.value === group ? '' : group
}

const toggleTag = (tag: string) => {
  selectedTag.value = selectedTag.value === tag ? '' : tag
}

const toggleStatus = (status: string) => {
  selectedStatus.value = selectedStatus.value === status ? '' : status
}

const resetFilters = () => {
  keyword.value = ''
  selectedGroup.value = ''
  selectedTag.value = ''
  selectedStatus.value = ''
}
</script>

<template>
  <div class="reading-canvas">
    <div class="reading-inner">
      <header class="reading-header">
        <a href="/english/" class="back-link">← 返回考研英语</a>
        <div class="reading-top-row">
          <div>
            <div class="reading-badge">INTENSIVE READING ARCHIVE</div>
            <h1 class="reading-title">英语精读</h1>
            <p class="reading-subtitle">
              按年份与篇章归档真题精读笔记：左栏阅读原文与真题题目，右栏对照单词解析、长难句拆解与核心知识点。
            </p>
          </div>
          <div class="reading-stats">
            <div class="stat-box">
              <span class="stat-val">{{ allReadings.length }}</span>
              <span class="stat-lbl">精读篇章</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ totalVocab }}</span>
              <span class="stat-lbl">已析单词</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ totalSentences }}</span>
              <span class="stat-lbl">已拆句型</span>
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
              class="reading-search-input"
              placeholder="搜年份、Text 篇目、题材标签，或直接输入已批注的英文单词反查所在文章..."
            />
            <button
              v-if="keyword || selectedGroup || selectedTag || selectedStatus"
              type="button"
              class="clear-btn"
              @click="resetFilters"
            >
              重置筛选
            </button>
          </div>
        </div>

        <div v-if="groupStats.length" class="filter-row">
          <span class="filter-label">试卷合集</span>
          <div class="chip-group">
            <button
              type="button"
              class="filter-chip"
              :class="{ active: !selectedGroup }"
              @click="selectedGroup = ''"
            >
              全部
              <span class="chip-count">{{ allReadings.length }}</span>
            </button>
            <button
              v-for="[group, count] in groupStats"
              :key="group"
              type="button"
              class="filter-chip"
              :class="{ active: selectedGroup === group }"
              @click="toggleGroup(group)"
            >
              {{ group }}
              <span class="chip-count">{{ count }}</span>
            </button>
          </div>
        </div>

        <div v-if="tagStats.length" class="filter-row">
          <span class="filter-label">题材标签</span>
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

        <div v-if="statusStats.length > 1" class="filter-row">
          <span class="filter-label">精读进度</span>
          <div class="chip-group">
            <button
              type="button"
              class="filter-chip"
              :class="{ active: !selectedStatus }"
              @click="selectedStatus = ''"
            >
              全部
            </button>
            <button
              v-for="[st, count] in statusStats"
              :key="st"
              type="button"
              class="filter-chip"
              :class="{ active: selectedStatus === st }"
              @click="toggleStatus(st)"
            >
              {{ st }}
              <span class="chip-count">{{ count }}</span>
            </button>
          </div>
        </div>
      </section>

      <div v-if="groupedReadings.length" class="groups-stack">
        <section
          v-for="group in groupedReadings"
          :key="group.name"
          class="group-section"
        >
          <div class="group-header">
            <div class="group-title-wrap">
              <span class="group-dot" />
              <h2 class="group-title">{{ group.name }}</h2>
              <span v-if="group.exam" class="group-exam-badge">{{ group.exam }}</span>
            </div>
            <span class="group-meta">共 {{ group.items.length }} 篇</span>
          </div>

          <div class="passage-list">
            <div class="list-head">
              <span>篇目</span>
              <span>主题概览 &amp; 精读词汇</span>
              <span>批注统计</span>
              <span>状态</span>
              <span>进入</span>
            </div>

            <a
              v-for="(item, idx) in group.items"
              :key="item.url"
              :href="item.url"
              class="passage-row"
              :style="{ '--stagger': idx }"
            >
              <div class="col-id">
                <span class="text-pill">{{ item.id }}</span>
                <span v-if="item.questions" class="q-range">{{ item.questions }}</span>
              </div>

              <div class="col-main">
                <div class="row-title-line">
                  <span class="row-title">{{ item.title }}</span>
                  <span v-if="item.topic" class="row-topic">{{ item.topic }}</span>
                  <span v-if="item.passageWordCount" class="row-wordlen">
                    ~{{ item.passageWordCount }} words
                  </span>
                </div>

                <p v-if="item.summary" class="row-summary">{{ item.summary }}</p>

                <div class="row-meta-line">
                  <template v-if="(matchedWordsMap.get(item.url) || item.wordsPreview).length">
                    <span
                      v-for="word in matchedWordsMap.get(item.url) || item.wordsPreview"
                      :key="word"
                      class="word-chip"
                      :class="{ highlight: matchedWordsMap.has(item.url) }"
                    >
                      {{ word }}
                    </span>
                    <span
                      v-if="!matchedWordsMap.has(item.url) && item.vocabCount > item.wordsPreview.length"
                      class="more-words"
                    >
                      +{{ item.vocabCount - item.wordsPreview.length }}
                    </span>
                  </template>
                  <span v-else class="awaiting-hint">
                    原文与真题已就绪 · 待补充单词与句型批注
                  </span>
                </div>

                <div v-if="item.tags.length || item.date" class="row-tags-line">
                  <span v-for="tag in item.tags" :key="tag" class="tag-pill"># {{ tag }}</span>
                  <span v-if="item.date" class="row-date">{{ item.date }}</span>
                </div>
              </div>

              <div class="col-counts">
                <span class="metric-chip vocab">{{ item.vocabCount }} 词</span>
                <span class="metric-chip sent">{{ item.sentenceCount }} 句</span>
              </div>

              <div class="col-status">
                <span class="status-pill" :class="statusClass(item.status)">
                  {{ item.status }}
                </span>
              </div>

              <div class="col-action">
                <span class="enter-pill">双栏精读 →</span>
              </div>
            </a>
          </div>
        </section>
      </div>

      <section v-else class="empty-card">
        <div class="empty-icon">✦</div>
        <h3 class="empty-title">
          {{ allReadings.length ? '没有匹配当前筛选条件的精读篇章' : '还没有录入英语精读篇章' }}
        </h3>
        <p class="empty-desc">
          <template v-if="allReadings.length">
            试试清空关键词或切换其他试卷合集 / 题材标签。
          </template>
          <template v-else>
            在 <code>english/reading/</code> 下新建带有 <code>layout: reading</code> 的 Markdown 篇章即可自动归档。
          </template>
        </p>
        <button
          v-if="allReadings.length"
          type="button"
          class="reset-primary"
          @click="resetFilters"
        >
          查看全部篇章
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.reading-canvas {
  width: 100%;
  min-height: 100vh;
  padding: 46px clamp(24px, 4.4vw, 68px) 136px;
  box-sizing: border-box;
}

.reading-inner {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
}

.reading-header {
  margin-bottom: 26px;
  animation: readingFadeUp 440ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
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

.reading-top-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.reading-badge {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #7dd3fc;
  margin-bottom: 10px;
}

.reading-title {
  font-size: clamp(28px, 3.4vw, 42px);
  font-weight: 800;
  color: #f8fafc;
  margin: 0 0 10px;
  letter-spacing: -0.4px;
}

.reading-subtitle {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.7;
  color: rgba(203, 213, 225, 0.78);
  max-width: 660px;
}

.reading-stats {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.stat-box {
  min-width: 96px;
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
  margin-bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  animation: readingFadeUp 460ms cubic-bezier(0.22, 1, 0.36, 1) 60ms backwards;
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

.reading-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #f1f5f9;
  font-size: 13.5px;
}

.reading-search-input::placeholder {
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

.groups-stack {
  display: flex;
  flex-direction: column;
  gap: 26px;
}

.group-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 4px;
}

.group-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.group-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: linear-gradient(135deg, #38bdf8, #818cf8);
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.75);
}

.group-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #f8fafc;
}

.group-exam-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 999px;
  color: #bae6fd;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(125, 211, 252, 0.25);
}

.group-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: #64748b;
}

.passage-list {
  border-radius: 18px;
  overflow: hidden;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.34), rgba(8, 12, 24, 0.42));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.list-head,
.passage-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr) 128px 88px 116px;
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

.passage-row {
  position: relative;
  padding-top: 17px;
  padding-bottom: 17px;
  text-decoration: none;
  color: inherit;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  animation: readingFadeUp 460ms cubic-bezier(0.22, 1, 0.36, 1) calc(80ms + var(--stagger, 0) * 45ms) backwards;
  transition: background 0.24s ease;
}

.passage-row:last-child {
  border-bottom: none;
}

.passage-row::before {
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

.passage-row:hover {
  background: rgba(56, 189, 248, 0.075);
}

.passage-row:hover::before {
  opacity: 1;
  transform: scaleY(1);
}

.col-id {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
}

.text-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  border-radius: 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12.5px;
  font-weight: 700;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.13);
  border: 1px solid rgba(125, 211, 252, 0.3);
}

.q-range {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: #64748b;
  padding-left: 2px;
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
  gap: 9px;
  flex-wrap: wrap;
}

.row-title {
  font-size: 15.5px;
  font-weight: 650;
  color: #f8fafc;
}

.row-topic {
  font-size: 11.5px;
  padding: 1px 8px;
  border-radius: 6px;
  color: #c7d2fe;
  background: rgba(99, 102, 241, 0.14);
  border: 1px solid rgba(129, 140, 248, 0.26);
}

.row-wordlen {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: #64748b;
}

.row-summary {
  margin: 0;
  font-size: 13px;
  color: rgba(203, 213, 225, 0.78);
  line-height: 1.55;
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
  background: rgba(30, 41, 59, 0.62);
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

.awaiting-hint {
  font-size: 12px;
  color: rgba(148, 163, 184, 0.72);
  font-style: italic;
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

.col-counts {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.metric-chip {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 999px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  font-weight: 600;
}

.metric-chip.vocab {
  color: #a5f3fc;
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(34, 211, 238, 0.26);
}

.metric-chip.sent {
  color: #c7d2fe;
  background: rgba(99, 102, 241, 0.14);
  border: 1px solid rgba(129, 140, 248, 0.28);
}

.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.status-pill.status-done {
  color: #86efac;
  background: rgba(34, 197, 94, 0.14);
  border: 1px solid rgba(74, 222, 128, 0.32);
}

.status-pill.status-progress {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(251, 191, 36, 0.34);
}

.status-pill.status-pending {
  color: #94a3b8;
  background: rgba(148, 163, 184, 0.12);
  border: 1px solid rgba(148, 163, 184, 0.24);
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
  white-space: nowrap;
  transition: all 0.2s ease;
}

.passage-row:hover .enter-pill {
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

@keyframes readingFadeUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 900px) {
  .list-head {
    display: none;
  }

  .passage-row {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .col-id {
    flex-direction: row;
    align-items: center;
  }

  .col-action {
    justify-self: start;
  }
}
</style>
