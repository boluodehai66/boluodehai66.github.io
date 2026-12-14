<script setup lang="ts">
import { computed, ref } from 'vue'
import { data as allProblems } from '../data/problems.data.mts'
import { getDifficultyBadge } from '../utils/difficulty'

const props = defineProps<{
  platform: 'cf' | 'luogu'
}>()

const meta = computed(() =>
  props.platform === 'cf'
    ? {
        badge: 'CODEFORCES PROBLEM ARCHIVE',
        title: 'Codeforces 复盘题库',
        subtitle: '按算法标签与难度分类沉淀赛后补题；点击任意题目即可进入双栏 IDE 复盘工作台。',
        folder: 'algo/cf/',
        exampleFile: 'CF1690D.md'
      }
    : {
        badge: 'LUOGU PROBLEM ARCHIVE',
        title: '洛谷刷题题库',
        subtitle: '专题刷题记录与边界排雷；点进题目即可双开对照题面、复盘与 AC 代码。',
        folder: 'algo/luogu/',
        exampleFile: 'P1001.md'
      }
)

const platformProblems = computed(() =>
  allProblems.filter((p) => p.section === props.platform)
)

const keyword = ref('')
const selectedTag = ref('')
const selectedDiff = ref('')

const tagStats = computed(() => {
  const map = new Map<string, number>()
  for (const p of platformProblems.value) {
    for (const t of p.tags) {
      map.set(t, (map.get(t) || 0) + 1)
    }
  }
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
})

const diffOptions = computed(() => {
  const set = new Set<string>()
  for (const p of platformProblems.value) {
    const label = getDifficultyBadge(p.rating, p.difficulty).label
    if (label && label !== '未评级') set.add(label)
  }
  return Array.from(set)
})

const filteredProblems = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return platformProblems.value.filter((p) => {
    if (selectedTag.value && !p.tags.includes(selectedTag.value)) return false
    if (selectedDiff.value) {
      const label = getDifficultyBadge(p.rating, p.difficulty).label
      if (label !== selectedDiff.value) return false
    }
    if (q) {
      const hay = `${p.id} ${p.title} ${p.contest} ${p.summary} ${p.tags.join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const toggleTag = (tag: string) => {
  selectedTag.value = selectedTag.value === tag ? '' : tag
}

const toggleDiff = (diff: string) => {
  selectedDiff.value = selectedDiff.value === diff ? '' : diff
}

const resetFilters = () => {
  keyword.value = ''
  selectedTag.value = ''
  selectedDiff.value = ''
}
</script>

<template>
  <div class="bank-canvas">
    <div class="bank-inner">
      <header class="bank-header">
        <a href="/algo/" class="back-link">← 返回算法复盘</a>
        <div class="bank-top-row">
          <div>
            <div class="bank-badge">{{ meta.badge }}</div>
            <h1 class="bank-title">{{ meta.title }}</h1>
            <p class="bank-subtitle">{{ meta.subtitle }}</p>
          </div>
          <div class="bank-stats">
            <div class="stat-box">
              <span class="stat-val">{{ platformProblems.length }}</span>
              <span class="stat-lbl">已收录题目</span>
            </div>
            <div class="stat-box">
              <span class="stat-val">{{ tagStats.length }}</span>
              <span class="stat-lbl">算法标签</span>
            </div>
          </div>
        </div>
      </header>

      <!-- 洛谷风格筛选面板 -->
      <section class="filter-panel">
        <div class="filter-search-row">
          <div class="search-input-wrap">
            <span class="search-ico">⌕</span>
            <input
              v-model="keyword"
              type="text"
              class="bank-search-input"
              placeholder="按题号、标题、算法标签或场次筛选..."
            />
            <button
              v-if="keyword || selectedTag || selectedDiff"
              type="button"
              class="clear-btn"
              @click="resetFilters"
            >
              重置筛选
            </button>
          </div>
        </div>

        <div v-if="tagStats.length" class="filter-row">
          <span class="filter-label">算法标签</span>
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
              <span>{{ tag }}</span>
              <span class="chip-count">{{ count }}</span>
            </button>
          </div>
        </div>

        <div v-if="diffOptions.length" class="filter-row">
          <span class="filter-label">题目难度</span>
          <div class="chip-group">
            <button
              type="button"
              class="filter-chip"
              :class="{ active: !selectedDiff }"
              @click="selectedDiff = ''"
            >
              全部
            </button>
            <button
              v-for="diff in diffOptions"
              :key="diff"
              type="button"
              class="filter-chip"
              :class="{ active: selectedDiff === diff }"
              @click="toggleDiff(diff)"
            >
              {{ diff }}
            </button>
          </div>
        </div>
      </section>

      <!-- 题单表格列表 -->
      <section v-if="filteredProblems.length" class="problem-list">
        <div class="list-head">
          <span class="col-status">状态</span>
          <span class="col-id">题号</span>
          <span class="col-main">题目与算法标签</span>
          <span class="col-diff">难度</span>
          <span class="col-action">工作台</span>
        </div>

        <a
          v-for="(item, idx) in filteredProblems"
          :key="item.url"
          :href="item.url"
          class="problem-row"
          :style="{ '--stagger': idx }"
        >
          <span class="col-status">
            <span class="ac-badge" :title="item.status">✓</span>
          </span>

          <span class="col-id">{{ item.id }}</span>

          <div class="col-main">
            <div class="row-title-line">
              <span class="row-title">{{ item.title }}</span>
              <span v-if="item.contest" class="row-contest">{{ item.contest }}</span>
            </div>
            <p v-if="item.summary" class="row-summary">{{ item.summary }}</p>
            <div class="row-tags">
              <span
                v-for="tag in item.tags"
                :key="tag"
                class="algo-tag"
                @click.prevent.stop="toggleTag(tag)"
              >
                # {{ tag }}
              </span>
              <span v-if="item.date" class="row-date">{{ item.date }}</span>
            </div>
          </div>

          <span class="col-diff">
            <span
              class="diff-pill"
              :style="{
                color: getDifficultyBadge(item.rating, item.difficulty).color,
                background: getDifficultyBadge(item.rating, item.difficulty).bg,
                borderColor: getDifficultyBadge(item.rating, item.difficulty).border
              }"
            >
              {{ getDifficultyBadge(item.rating, item.difficulty).label }}
            </span>
          </span>

          <span class="col-action">
            <span class="ide-enter-pill">◫ IDE 双开 →</span>
          </span>
        </a>
      </section>

      <!-- 无匹配或空题库提示 -->
      <section v-else class="empty-card">
        <div class="empty-icon">⌘</div>
        <h3 class="empty-title">
          {{ platformProblems.length ? '没有匹配当前筛选条件的题目' : '该题库还没有录入题目' }}
        </h3>
        <p class="empty-desc">
          <template v-if="platformProblems.length">
            试试清空关键词或切换其他算法标签。
          </template>
          <template v-else>
            只需在 <code>{{ meta.folder }}</code> 下新建 <code>{{ meta.exampleFile }}</code> 并设置
            <code>layout: problem</code>，题库列表与双栏 IDE 视图会自动生成。
          </template>
        </p>
        <button
          v-if="platformProblems.length"
          type="button"
          class="reset-primary"
          @click="resetFilters"
        >
          查看全部题目
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.bank-canvas {
  width: 100%;
  min-height: 100vh;
  padding: 46px clamp(24px, 4.4vw, 68px) 136px;
  box-sizing: border-box;
}

.bank-inner {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
}

.bank-header {
  margin-bottom: 26px;
  animation: bankFadeUp 440ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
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

.bank-top-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.bank-badge {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #7dd3fc;
  margin-bottom: 10px;
}

.bank-title {
  font-size: clamp(28px, 3.4vw, 42px);
  font-weight: 800;
  color: #f8fafc;
  margin: 0 0 10px;
  letter-spacing: -0.4px;
}

.bank-subtitle {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.7;
  color: rgba(203, 213, 225, 0.78);
  max-width: 660px;
}

.bank-stats {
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

/* 筛选面板 */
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
  animation: bankFadeUp 460ms cubic-bezier(0.22, 1, 0.36, 1) 60ms backwards;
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

.bank-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #f1f5f9;
  font-size: 13.5px;
}

.bank-search-input::placeholder {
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

/* 题单列表 */
.problem-list {
  border-radius: 18px;
  overflow: hidden;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.32), rgba(8, 12, 24, 0.38));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.list-head,
.problem-row {
  display: grid;
  grid-template-columns: 52px 118px minmax(0, 1fr) 112px 128px;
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

.problem-row {
  position: relative;
  padding-top: 16px;
  padding-bottom: 16px;
  text-decoration: none;
  color: inherit;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  animation: bankFadeUp 460ms cubic-bezier(0.22, 1, 0.36, 1) calc(90ms + var(--stagger, 0) * 40ms) backwards;
  transition:
    background 0.24s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.problem-row:last-child {
  border-bottom: none;
}

.problem-row::before {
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

.problem-row:hover {
  background: rgba(56, 189, 248, 0.075);
}

.problem-row:hover::before {
  opacity: 1;
  transform: scaleY(1);
}

.col-status {
  display: flex;
  justify-content: center;
}

.ac-badge {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #4ade80;
  background: rgba(34, 197, 94, 0.14);
  border: 1px solid rgba(74, 222, 128, 0.32);
}

.col-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13.5px;
  font-weight: 700;
  color: #7dd3fc;
}

.row-title-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10px;
}

.row-title {
  font-size: 16px;
  font-weight: 700;
  color: #f8fafc;
}

.row-contest {
  font-size: 12px;
  color: #64748b;
}

.row-summary {
  margin: 5px 0 8px;
  font-size: 13px;
  line-height: 1.55;
  color: rgba(203, 213, 225, 0.76);
}

.row-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.algo-tag {
  font-size: 11.5px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(125, 211, 252, 0.22);
  color: #bae6fd;
  transition: all 0.2s ease;
}

.algo-tag:hover {
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(125, 211, 252, 0.5);
}

.row-date {
  margin-left: 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  color: #64748b;
}

.col-diff {
  display: flex;
  justify-content: flex-start;
}

.diff-pill {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 8px;
  border: 1px solid;
  white-space: nowrap;
}

.col-action {
  display: flex;
  justify-content: flex-end;
}

.ide-enter-pill {
  font-size: 12.5px;
  font-weight: 600;
  color: rgba(125, 211, 252, 0.85);
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(125, 211, 252, 0.22);
  white-space: nowrap;
  transition: all 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.problem-row:hover .ide-enter-pill {
  color: #f0f9ff;
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(125, 211, 252, 0.52);
  transform: translateX(2px);
}

.empty-card {
  padding: 54px 28px;
  text-align: center;
  border-radius: 18px;
  background: rgba(15, 23, 42, 0.28);
  backdrop-filter: blur(10px);
  border: 1px dashed rgba(148, 163, 184, 0.26);
}

.empty-icon {
  font-size: 28px;
  color: #7dd3fc;
  margin-bottom: 12px;
}

.empty-title {
  margin: 0 0 8px;
  font-size: 17px;
  color: #f8fafc;
}

.empty-desc {
  margin: 0 auto 18px;
  max-width: 520px;
  font-size: 13.5px;
  line-height: 1.7;
  color: #94a3b8;
}

.empty-desc code {
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.12);
  padding: 2px 6px;
  border-radius: 6px;
}

.reset-primary {
  padding: 8px 18px;
  border-radius: 999px;
  border: 1px solid rgba(125, 211, 252, 0.4);
  background: rgba(56, 189, 248, 0.16);
  color: #e0f2fe;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

@keyframes bankFadeUp {
  from {
    opacity: 0;
    transform: translate3d(0, 14px, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

@media (max-width: 959px) {
  .bank-canvas {
    padding: 72px 18px 124px;
  }

  .list-head {
    display: none;
  }

  .problem-row {
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 10px 12px;
  }

  .col-id {
    grid-column: 2;
  }

  .col-main {
    grid-column: 1 / -1;
  }

  .col-diff {
    grid-column: 1 / -1;
  }

  .col-action {
    grid-column: 1 / -1;
    justify-content: flex-start;
  }
}
</style>
