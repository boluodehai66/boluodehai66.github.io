<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, useRoute } from 'vitepress'
import { data as allProblems } from '../data/problems.data.mts'
import { data as allVocabUnits } from '../data/vocab.data.mts'
import { data as allReadings } from '../data/reading.data.mts'

const props = defineProps<{ snowEnabled: boolean }>()
const emit = defineEmits<{ (e: 'toggle-snow'): void }>()

const { theme } = useData()
const route = useRoute()
const mobileOpen = ref(false)

const navItems = [
  { text: '首页', link: '/', icon: '◈', desc: '概览' },
  { text: '算法复盘', link: '/algo/', icon: '⚡', desc: 'CF / 洛谷 / 笔记' },
  { text: '408', link: '/408/', icon: '⌘', desc: '计组 / DS / 计网 / OS' },
  { text: '考研数学', link: '/math/', icon: '∑', desc: '笔记 / 错题' },
  { text: '考研英语', link: '/english/', icon: '✦', desc: '真题 / 精读 / 六级' },
  { text: '开发日志', link: '/dev/', icon: '⚙', desc: 'DL / Linux / ML' }
]

const isActive = (link: string) => {
  if (link === '/') return route.path === '/' || route.path === '/index.html'
  return route.path.startsWith(link)
}

const isDocActive = (link: string) => {
  const cur = route.path.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '')
  const target = link.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '')
  return cur === target
}

const activeNavIndex = computed(() =>
  navItems.findIndex((item) => isActive(item.link))
)

const currentSectionKey = computed(() => {
  const sidebar = theme.value.sidebar
  if (!sidebar || Array.isArray(sidebar)) return ''
  return Object.keys(sidebar).find((key) => route.path.startsWith(key)) || ''
})

interface TreeLeaf {
  text: string
  link: string
  title?: string
}

interface TreeFolder {
  key: string
  text: string
  count: number
  items: TreeLeaf[]
}

interface TreeGroup {
  text: string
  items?: TreeLeaf[]
  folders?: TreeFolder[]
}

const expandedFolders = ref<Record<string, boolean>>({})

const toggleFolder = (key: string) => {
  expandedFolders.value[key] = !expandedFolders.value[key]
}

const isFolderExpanded = (key: string) => Boolean(expandedFolders.value[key])

const hasFolderActiveDoc = (folder: TreeFolder) =>
  folder.items.some((doc) => isDocActive(doc.link))

const currentSectionGroups = computed<TreeGroup[]>(() => {
  const sidebar = theme.value.sidebar
  if (!sidebar || Array.isArray(sidebar) || !currentSectionKey.value) return []
  const baseGroups = (sidebar[currentSectionKey.value] || []) as TreeGroup[]

  // 在考研英语板块下自动折叠收录词汇本各单元，并按年份合集折叠收录英语精读篇章
  if (currentSectionKey.value === '/english/') {
    const vocabItems: TreeLeaf[] = allVocabUnits.map((u) => ({
      text: `${u.unit} · ${u.wordCount}词`,
      link: u.url,
      title: u.title
    }))

    const readingByGroup = new Map<string, TreeLeaf[]>()
    for (const r of allReadings) {
      const label = r.shortGroup || r.group
      const list = readingByGroup.get(label) || []
      list.push({
        text: `${r.id} · ${r.title}`,
        link: r.url,
        title: `${label} · ${r.id} ${r.title}`
      })
      readingByGroup.set(label, list)
    }

    const readingFolders: TreeFolder[] = Array.from(readingByGroup.entries()).map(
      ([label, items]) => ({
        key: `english-reading-${label}`,
        text: label,
        count: items.length,
        items
      })
    )

    return baseGroups.map((group) => {
      const items = [...(group.items || [])]
      if (group.text === '词汇本' && vocabItems.length) {
        return {
          ...group,
          items,
          folders: [
            {
              key: 'english-vocab-all',
              text: '全部单元',
              count: vocabItems.length,
              items: vocabItems
            }
          ]
        }
      }
      if (group.text === '英语精读' && readingFolders.length) {
        return {
          ...group,
          items,
          folders: readingFolders
        }
      }
      return group
    })
  }

  // 在算法复盘板块下自动注入 Codeforces 与洛谷题库中的所有题目，无需手动维护 config.mts
  if (currentSectionKey.value !== '/algo/') return baseGroups

  const cfItems = allProblems
    .filter((p) => p.section === 'cf')
    .map((p) => ({ text: `${p.id} · ${p.title}`, link: p.url }))
  const luoguItems = allProblems
    .filter((p) => p.section === 'luogu')
    .map((p) => ({ text: `${p.id} · ${p.title}`, link: p.url }))

  return baseGroups.map((group) => {
    const items = [...(group.items || [])]
    if (group.text === 'Codeforces' && cfItems.length) {
      return { ...group, items: [...items, ...cfItems] }
    }
    if (group.text === '洛谷' && luoguItems.length) {
      return { ...group, items: [...items, ...luoguItems] }
    }
    return group
  })
})

const autoExpandActiveFolders = () => {
  for (const group of currentSectionGroups.value) {
    for (const folder of group.folders || []) {
      if (hasFolderActiveDoc(folder)) {
        expandedFolders.value[folder.key] = true
      }
    }
  }
}

// 侧边栏主导航丝滑滑动指示条
const navListRef = ref<HTMLElement | null>(null)
const navItemRefs = ref<(HTMLElement | null)[]>([])
const pillTop = ref(0)
const pillHeight = ref(0)
const pillVisible = ref(false)
const pillAnimated = ref(false)

const setNavItemRef = (el: unknown, idx: number) => {
  navItemRefs.value[idx] = el instanceof HTMLElement ? el : null
}

const syncActivePill = () => {
  const idx = activeNavIndex.value
  const el = idx >= 0 ? navItemRefs.value[idx] : null
  if (!el) {
    pillVisible.value = false
    return
  }
  pillTop.value = el.offsetTop
  pillHeight.value = el.offsetHeight
  pillVisible.value = true
}

const pillStyle = computed(() => ({
  transform: `translate3d(0, ${pillTop.value}px, 0)`,
  height: `${pillHeight.value}px`,
  opacity: pillVisible.value ? 1 : 0
}))

let navRo: ResizeObserver | null = null

onMounted(() => {
  autoExpandActiveFolders()
  syncActivePill()
  requestAnimationFrame(() => {
    pillAnimated.value = true
  })
  if (navListRef.value && typeof ResizeObserver !== 'undefined') {
    navRo = new ResizeObserver(syncActivePill)
    navRo.observe(navListRef.value)
  }
})

onUnmounted(() => {
  navRo?.disconnect()
})

watch(
  () => route.path,
  async () => {
    mobileOpen.value = false
    autoExpandActiveFolders()
    await nextTick()
    syncActivePill()
  }
)
</script>

<template>
  <!-- 手机端左上角浮窗按钮 -->
  <button
    class="mobile-menu-btn"
    :aria-label="mobileOpen ? '关闭菜单' : '打开菜单'"
    @click="mobileOpen = !mobileOpen"
  >
    <span v-if="!mobileOpen">☰</span>
    <span v-else>✕</span>
  </button>

  <Transition name="backdrop-fade">
    <div v-if="mobileOpen" class="mobile-backdrop" @click="mobileOpen = false" />
  </Transition>

  <aside class="left-sidebar" :class="{ open: mobileOpen }">
    <!-- 顶部个人信息 -->
    <a href="/" class="brand-card">
      <img
        class="avatar"
        src="https://github.com/boluodehai66.png"
        alt="avatar"
        @error="($event.target as HTMLImageElement).style.display = 'none'"
      />
      <div class="brand-info">
        <div class="brand-name">菠萝鱼</div>
        <div class="brand-status">
          <span class="pulse-dot" />
          <span>Digital Garden</span>
        </div>
      </div>
    </a>

    <!-- 主导航栏 -->
    <nav class="nav-section">
      <div class="section-label">NAVIGATION</div>
      <div ref="navListRef" class="nav-list" :class="{ 'pill-ready': pillVisible }">
        <div
          class="nav-active-pill"
          :class="{ animated: pillAnimated }"
          :style="pillStyle"
          aria-hidden="true"
        />
        <a
          v-for="(item, idx) in navItems"
          :key="item.link"
          :ref="(el) => setNavItemRef(el, idx)"
          :href="item.link"
          class="nav-item"
          :class="{ active: isActive(item.link) }"
        >
          <span class="nav-icon">{{ item.icon }}</span>
          <span class="nav-text">{{ item.text }}</span>
          <span class="nav-desc">{{ item.desc }}</span>
        </a>
      </div>
    </nav>

    <!-- 当前板块的文章列表（进入具体板块时平滑淡入展开） -->
    <Transition name="tree-reveal" mode="out-in">
      <div
        v-if="currentSectionGroups.length"
        :key="currentSectionKey"
        class="doc-tree"
      >
        <div class="section-label">当前板块目录</div>
        <div v-for="group in currentSectionGroups" :key="group.text" class="tree-group">
          <div class="tree-group-title">{{ group.text }}</div>
          <a
            v-for="doc in group.items"
            :key="doc.link"
            :href="doc.link"
            class="tree-link"
            :class="{ active: isDocActive(doc.link) }"
            :title="doc.title || doc.text"
          >
            {{ doc.text }}
          </a>

          <div
            v-for="folder in group.folders"
            :key="folder.key"
            class="tree-folder"
            :class="{
              open: isFolderExpanded(folder.key),
              'has-active': hasFolderActiveDoc(folder)
            }"
          >
            <button
              type="button"
              class="tree-folder-btn"
              :aria-expanded="isFolderExpanded(folder.key)"
              @click="toggleFolder(folder.key)"
            >
              <span class="folder-arrow" aria-hidden="true">▸</span>
              <span class="folder-name">{{ folder.text }}</span>
              <span class="folder-count">{{ folder.count }}</span>
            </button>
            <div class="tree-folder-body">
              <div class="tree-folder-inner">
                <a
                  v-for="doc in folder.items"
                  :key="doc.link"
                  :href="doc.link"
                  class="tree-link tree-sublink"
                  :class="{ active: isDocActive(doc.link) }"
                  :title="doc.title || doc.text"
                >
                  {{ doc.text }}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 底部外链与飘雪开关 -->
    <div class="sidebar-footer">
      <div class="quick-links">
        <a href="https://github.com/boluodehai66" target="_blank" rel="noreferrer">GitHub</a>
        <a href="https://github.com/boluodehai66/CP-Solutions" target="_blank" rel="noreferrer">CP库</a>
        <a href="https://codeforces.com/profile/bolosea" target="_blank" rel="noreferrer">CF</a>
      </div>
      <button class="snow-toggle" @click="emit('toggle-snow')">
        <span>❄️ 飘雪特效</span>
        <span class="toggle-pill" :class="{ on: props.snowEnabled }">
          {{ props.snowEnabled ? 'ON' : 'OFF' }}
        </span>
      </button>
    </div>
  </aside>
</template>

<style scoped>
.left-sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: 260px;
  z-index: 50;
  display: flex;
  flex-direction: column;
  padding: 22px 16px 18px;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.46), rgba(8, 12, 24, 0.56));
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  border-right: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 8px 0 36px rgba(0, 0, 0, 0.4), inset -1px 0 0 rgba(255, 255, 255, 0.08);
  overflow-y: auto;
  transition:
    transform 0.34s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.28s ease;
}

.brand-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 10px 14px;
  text-decoration: none;
  border-bottom: 1px solid rgba(148, 163, 184, 0.1);
  margin-bottom: 18px;
}

.avatar {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  box-shadow: 0 0 18px rgba(56, 189, 248, 0.2);
  object-fit: cover;
}

.brand-name {
  font-size: 16px;
  font-weight: 700;
  color: #f8fafc;
  letter-spacing: 0.5px;
}

.brand-status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #94a3b8;
  margin-top: 2px;
}

.pulse-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 8px #38bdf8;
  animation: pulse 2.2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.85); }
}

.section-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.2px;
  color: #64748b;
  padding: 0 10px;
  margin-bottom: 8px;
}

.nav-section {
  display: flex;
  flex-direction: column;
}

.nav-list {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-active-pill {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  border-radius: 10px;
  pointer-events: none;
  z-index: 0;
  background: linear-gradient(90deg, rgba(56, 189, 248, 0.2), rgba(129, 140, 248, 0.08));
  border: 1px solid rgba(56, 189, 248, 0.34);
  box-shadow: 0 4px 16px rgba(14, 165, 233, 0.12);
  opacity: 0;
}

.nav-active-pill.animated {
  transition:
    transform 0.38s cubic-bezier(0.22, 1, 0.36, 1),
    height 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.22s ease;
}

.nav-active-pill::before {
  content: '';
  position: absolute;
  left: 0;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: #38bdf8;
  box-shadow: 0 0 10px #38bdf8;
}

.nav-item {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 10px;
  color: #cbd5e1;
  text-decoration: none;
  font-size: 14px;
  transition:
    color 0.22s ease,
    background 0.22s ease,
    transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
  border: 1px solid transparent;
}

.nav-item:hover {
  background: rgba(56, 189, 248, 0.08);
  color: #f8fafc;
}

.nav-item:active {
  transform: scale(0.98);
}

.nav-item.active {
  color: #7dd3fc;
  font-weight: 600;
}

/* 首屏 SSR 未水合前保持高亮兜底，水合后无缝交给滑动指示条 */
.nav-list:not(.pill-ready) .nav-item.active {
  background: linear-gradient(90deg, rgba(56, 189, 248, 0.2), rgba(129, 140, 248, 0.08));
  border-color: rgba(56, 189, 248, 0.34);
}

.nav-list:not(.pill-ready) .nav-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: #38bdf8;
  box-shadow: 0 0 10px #38bdf8;
}

.nav-item.active:hover {
  background: transparent;
}

.nav-icon {
  flex-shrink: 0;
  width: 18px;
  text-align: center;
  font-size: 14px;
}

.nav-text {
  white-space: nowrap;
  flex-shrink: 0;
}

.nav-desc {
  margin-left: auto;
  font-size: 11px;
  color: #64748b;
  white-space: nowrap;
}

.nav-item.active .nav-desc {
  color: #38bdf8;
}

.doc-tree {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
}

.tree-group-title {
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
  padding: 4px 10px;
}

.tree-link {
  display: block;
  padding: 6px 10px 6px 18px;
  font-size: 13px;
  color: #94a3b8;
  text-decoration: none;
  border-radius: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: all 0.18s;
}

.tree-link:hover {
  color: #f1f5f9;
  background: rgba(148, 163, 184, 0.08);
}

.tree-link.active {
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.1);
}

.tree-folder {
  margin-top: 2px;
}

.tree-folder-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px 6px 16px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #94a3b8;
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: color 0.18s ease, background 0.18s ease;
}

.tree-folder-btn:hover {
  color: #f1f5f9;
  background: rgba(148, 163, 184, 0.08);
}

.tree-folder.has-active > .tree-folder-btn {
  color: #7dd3fc;
}

.folder-arrow {
  flex-shrink: 0;
  font-size: 11px;
  color: #64748b;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), color 0.18s ease;
}

.tree-folder.open > .tree-folder-btn .folder-arrow {
  transform: rotate(90deg);
  color: #38bdf8;
}

.folder-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.folder-count {
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  padding: 0 6px;
  border-radius: 999px;
  color: #64748b;
  background: rgba(148, 163, 184, 0.12);
}

.tree-folder.open > .tree-folder-btn .folder-count,
.tree-folder.has-active > .tree-folder-btn .folder-count {
  color: #bae6fd;
  background: rgba(56, 189, 248, 0.16);
}

.tree-folder-body {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 0.26s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.tree-folder.open > .tree-folder-body {
  grid-template-rows: 1fr;
  opacity: 1;
}

.tree-folder-inner {
  overflow: hidden;
  padding: 2px 0 2px 8px;
  margin-left: 20px;
  border-left: 1px solid rgba(148, 163, 184, 0.16);
}

.tree-sublink {
  padding: 5px 10px;
  font-size: 12.5px;
}

.tree-reveal-enter-active,
.tree-reveal-leave-active {
  transition:
    opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.tree-reveal-enter-from {
  opacity: 0;
  transform: translate3d(0, 10px, 0);
}

.tree-reveal-leave-to {
  opacity: 0;
  transform: translate3d(0, -6px, 0);
}

.backdrop-fade-enter-active,
.backdrop-fade-leave-active {
  transition: opacity 0.24s ease;
}

.backdrop-fade-enter-from,
.backdrop-fade-leave-to {
  opacity: 0;
}

.sidebar-footer {
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.quick-links {
  display: flex;
  justify-content: space-between;
  gap: 6px;
}

.quick-links a {
  flex: 1;
  text-align: center;
  font-size: 12px;
  padding: 6px 0;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.12);
  color: #94a3b8;
  text-decoration: none;
  transition: all 0.2s;
}

.quick-links a:hover {
  color: #f8fafc;
  border-color: rgba(56, 189, 248, 0.4);
}

.snow-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.2s;
}

.snow-toggle:hover {
  border-color: rgba(56, 189, 248, 0.4);
}

.toggle-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(100, 116, 139, 0.3);
  color: #94a3b8;
}

.toggle-pill.on {
  background: rgba(56, 189, 248, 0.22);
  color: #7dd3fc;
}

.mobile-menu-btn {
  display: none;
}

.mobile-backdrop {
  display: none;
}

@media (max-width: 959px) {
  .left-sidebar {
    transform: translateX(-100%);
    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .left-sidebar.open {
    transform: translateX(0);
  }

  .mobile-menu-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    position: fixed;
    top: 14px;
    left: 14px;
    z-index: 60;
    width: 40px;
    height: 40px;
    border-radius: 12px;
    border: 1px solid rgba(148, 163, 184, 0.25);
    background: rgba(10, 15, 30, 0.85);
    backdrop-filter: blur(12px);
    color: #f8fafc;
    font-size: 18px;
    cursor: pointer;
  }

  .mobile-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 45;
    background: rgba(2, 6, 23, 0.65);
    backdrop-filter: blur(4px);
  }
}
</style>