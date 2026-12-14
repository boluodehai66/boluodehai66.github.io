<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useData, useRoute } from 'vitepress'

const props = defineProps<{ snowEnabled: boolean }>()
const emit = defineEmits<{ (e: 'toggle-snow'): void }>()

const isDocActive = (link: string) => {
  const cur = route.path.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '')
  const target = link.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '')
  return cur === target
}
const { theme } = useData()
const route = useRoute()
const mobileOpen = ref(false)

const navItems = [
  { text: '首页', link: '/', icon: '◈', desc: '概览' },
  { text: '算法复盘', link: '/algo/', icon: '⚡', desc: 'CF / 洛谷 / 笔记' },
  { text: '408', link: '/408/', icon: '⌘', desc: '计组 / DS / 计网 / OS' },
  { text: '考研数学', link: '/math/', icon: '∑', desc: '笔记 / 错题' },
  { text: '考研英语', link: '/english/', icon: '✦', desc: '新概念 / 六级 / 真题' },
  { text: '开发日志', link: '/dev/', icon: '⚙', desc: 'DL / Linux / ML' }
]

const isActive = (link: string) => {
  if (link === '/') return route.path === '/' || route.path === '/index.html'
  return route.path.startsWith(link)
}

const currentSectionGroups = computed(() => {
  const sidebar = theme.value.sidebar
  if (!sidebar || Array.isArray(sidebar)) return []
  const matchedKey = Object.keys(sidebar).find((key) => route.path.startsWith(key))
  return matchedKey ? sidebar[matchedKey] : []
})

const openSearch = () => {
  mobileOpen.value = false
  const nativeBtn = document.querySelector<HTMLButtonElement>(
    '.VPNavBarSearch button, #localsearch-button, .DocSearch-Button'
  )
  if (nativeBtn) {
    nativeBtn.click()
  } else {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })
    )
  }
}

watch(
  () => route.path,
  () => {
    mobileOpen.value = false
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

  <div v-if="mobileOpen" class="mobile-backdrop" @click="mobileOpen = false" />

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

    <!-- 搜索触发框 -->
    <button class="search-trigger" @click="openSearch">
      <span class="search-left">⌕ 搜索笔记...</span>
      <kbd>Ctrl K</kbd>
    </button>

    <!-- 主导航栏 -->
    <nav class="nav-section">
      <div class="section-label">NAVIGATION</div>
      <a
        v-for="item in navItems"
        :key="item.link"
        :href="item.link"
        class="nav-item"
        :class="{ active: isActive(item.link) }"
      >
        <span class="nav-icon">{{ item.icon }}</span>
        <span class="nav-text">{{ item.text }}</span>
        <span class="nav-desc">{{ item.desc }}</span>
      </a>
    </nav>

    <!-- 当前板块的文章列表（进入具体板块时自动显示） -->
    <div v-if="currentSectionGroups.length" class="doc-tree">
      <div class="section-label">当前板块目录</div>
      <div v-for="group in currentSectionGroups" :key="group.text" class="tree-group">
        <div class="tree-group-title">{{ group.text }}</div>
        <a
          v-for="doc in group.items"
          :key="doc.link"
          :href="doc.link"
          class="tree-link"
          :class="{ active: route.path === doc.link || route.path === doc.link + '.html' }"
        >
          {{ doc.text }}
        </a>
      </div>
    </div>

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
}

.brand-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 10px 14px;
  text-decoration: none;
  border-bottom: 1px solid rgba(148, 163, 184, 0.1);
  margin-bottom: 14px;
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

.search-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  margin-bottom: 18px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(15, 23, 42, 0.65);
  color: #94a3b8;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.search-trigger:hover {
  border-color: rgba(56, 189, 248, 0.45);
  color: #e2e8f0;
  background: rgba(30, 41, 59, 0.7);
}

.search-trigger kbd {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(148, 163, 184, 0.12);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #cbd5e1;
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
  gap: 4px;
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 10px;
  color: #cbd5e1;
  text-decoration: none;
  font-size: 14px;
  transition: all 0.2s ease;
  border: 1px solid transparent;
}

.nav-item:hover {
  background: rgba(56, 189, 248, 0.08);
  color: #f8fafc;
}

.nav-item.active {
  background: linear-gradient(90deg, rgba(56, 189, 248, 0.18), rgba(129, 140, 248, 0.06));
  border-color: rgba(56, 189, 248, 0.3);
  color: #7dd3fc;
  font-weight: 600;
}

.nav-item.active::before {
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

.nav-icon {
  width: 18px;
  text-align: center;
  font-size: 14px;
}

.nav-desc {
  margin-left: auto;
  font-size: 11px;
  color: #64748b;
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