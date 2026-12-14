<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import SnowBackground from './components/SnowBackground.vue'
import LeftSidebar from './components/LeftSidebar.vue'
import BottomSearchBar from './components/BottomSearchBar.vue'

type NavDirection = 'in' | 'out' | 'down' | 'up'
type RoutePhase = 'idle' | 'leaving' | 'enter-from' | 'entering'

const { Layout } = DefaultTheme
const router = useRouter()
const snowEnabled = ref(true)
const beamState = ref<'idle' | 'loading' | 'finishing'>('idle')
const routePhase = ref<RoutePhase>('idle')
const navDirection = ref<NavDirection>('in')

const SECTION_ORDER = ['/', '/algo/', '/408/', '/math/', '/english/', '/dev/']
const LEAVE_MS = 135
const ENTER_MS = 380

function normalizePath(raw: string): string {
  try {
    const url = new URL(raw, 'http://a.com')
    let p = url.pathname.replace(/index\.html$/, '').replace(/\.html$/, '')
    if (!p.endsWith('/')) p += '/'
    return p
  } catch {
    return '/'
  }
}

function getDepth(path: string): number {
  if (path === '/') return 0
  return path.split('/').filter(Boolean).length
}

function getSectionIndex(path: string): number {
  if (path === '/') return 0
  const root = '/' + path.split('/').filter(Boolean)[0] + '/'
  const idx = SECTION_ORDER.indexOf(root)
  return idx === -1 ? 99 : idx
}

function resolveDirection(fromPath: string, toPath: string): NavDirection {
  const dFrom = getDepth(fromPath)
  const dTo = getDepth(toPath)
  if (dTo > dFrom) return 'in'
  if (dTo < dFrom) return 'out'
  const sFrom = getSectionIndex(fromPath)
  const sTo = getSectionIndex(toPath)
  if (sTo !== sFrom) return sTo > sFrom ? 'down' : 'up'
  return toPath > fromPath ? 'down' : 'up'
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

onMounted(() => {
  const prevBeforePageLoad = router.onBeforePageLoad
  const prevAfterPageLoad = router.onAfterPageLoad
  const prevAfterRouteChange = router.onAfterRouteChange

  let currentPath = normalizePath(router.route.path || window.location.pathname)
  let navSeq = 0
  let pendingSeq = 0
  let leaveStartedAt = 0
  let enterCleanupTimer = 0
  let safetyTimer = 0
  let beamResetTimer = 0

  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  router.onBeforePageLoad = async (to: string) => {
    const prevResult = await prevBeforePageLoad?.(to)
    if (prevResult === false) return false

    const targetPath = normalizePath(to)
    if (targetPath === currentPath) return

    const seq = ++navSeq
    pendingSeq = seq
    navDirection.value = resolveDirection(currentPath, targetPath)
    leaveStartedAt = performance.now()

    window.clearTimeout(enterCleanupTimer)
    window.clearTimeout(safetyTimer)
    window.clearTimeout(beamResetTimer)

    beamState.value = 'loading'

    if (!prefersReducedMotion()) {
      routePhase.value = 'leaving'

      window.dispatchEvent(
        new CustomEvent('winter:nav-gust', { detail: { dir: navDirection.value } })
      )

      // 兜底保护：若路由加载异常中断，绝不让内容停留在透明状态
      safetyTimer = window.setTimeout(() => {
        if (pendingSeq === seq) {
          routePhase.value = 'idle'
          beamState.value = 'idle'
          pendingSeq = 0
        }
      }, 1200)
    }
  }

  router.onAfterPageLoad = async (to: string) => {
    await prevAfterPageLoad?.(to)

    const seq = pendingSeq
    if (!seq || seq !== navSeq || prefersReducedMotion()) return

    const elapsed = performance.now() - leaveStartedAt
    const remaining = Math.max(0, LEAVE_MS - elapsed)
    if (remaining > 0) {
      await sleep(remaining)
    }
  }

  router.onAfterRouteChange = async (to: string) => {
    await prevAfterRouteChange?.(to)

    const nextPath = normalizePath(to)
    const seq = pendingSeq
    currentPath = nextPath
    pendingSeq = 0
    window.clearTimeout(safetyTimer)

    beamState.value = 'finishing'
    beamResetTimer = window.setTimeout(() => {
      beamState.value = 'idle'
    }, 340)

    if (!seq || seq !== navSeq) return

    if (prefersReducedMotion()) {
      routePhase.value = 'idle'
      return
    }

    routePhase.value = 'enter-from'
    await nextTick()
    if (seq !== navSeq) return

    const contentEl = document.getElementById('VPContent')
    if (contentEl) void contentEl.offsetHeight

    requestAnimationFrame(() => {
      if (seq !== navSeq) return
      routePhase.value = 'entering'

      enterCleanupTimer = window.setTimeout(() => {
        if (seq !== navSeq) return
        routePhase.value = 'idle'
      }, ENTER_MS + 30)
    })
  }

  onUnmounted(() => {
    window.clearTimeout(enterCleanupTimer)
    window.clearTimeout(safetyTimer)
    window.clearTimeout(beamResetTimer)
    router.onBeforePageLoad = prevBeforePageLoad
    router.onAfterPageLoad = prevAfterPageLoad
    router.onAfterRouteChange = prevAfterRouteChange
  })
})
</script>

<template>
  <div
    class="winter-shell"
    :class="`route-phase-${routePhase}`"
    :data-nav-dir="navDirection"
  >
    <div
      class="route-aurora-beam"
      :class="beamState"
      aria-hidden="true"
    />
    <SnowBackground :enabled="snowEnabled" />
    <LeftSidebar
      :snow-enabled="snowEnabled"
      @toggle-snow="snowEnabled = !snowEnabled"
    />
    <Layout />
    <BottomSearchBar :snow-enabled="snowEnabled" />
  </div>
</template>