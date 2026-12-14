<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const props = defineProps<{ snowEnabled: boolean }>()

const query = ref('')
const isFocused = ref(false)
const dockRef = ref<HTMLElement | null>(null)
const snowCapRef = ref<HTMLCanvasElement | null>(null)

interface MiniFlake {
  x: number
  y: number
  vy: number
  vx: number
  r: number
  alpha: number
  puff?: boolean
}

let puffTrigger: (() => void) | null = null

const openNativeSearch = (initialText = '') => {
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

  const trimmed = initialText.trim()
  if (trimmed) {
    let tries = 0
    const timer = window.setInterval(() => {
      tries++
      const modalInput = document.querySelector<HTMLInputElement>(
        '.VPLocalSearchBox input#localsearch-input, .VPLocalSearchBox input[type="search"], .VPLocalSearchBox input'
      )
      if (modalInput) {
        modalInput.value = trimmed
        modalInput.dispatchEvent(new Event('input', { bubbles: true }))
        modalInput.focus()
        window.clearInterval(timer)
      } else if (tries > 18) {
        window.clearInterval(timer)
      }
    }, 35)
  }
}

const handleSubmit = () => {
  const text = query.value
  puffTrigger?.()
  openNativeSearch(text)
  query.value = ''
}

const handleHoverOrFocus = () => {
  puffTrigger?.()
}

onMounted(() => {
  const canvas = snowCapRef.value
  const dock = dockRef.value
  if (!canvas || !dock) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const SEGMENTS = 76
  const BASE_Y = 26 // 搜索框上边缘在 Canvas 里的纵坐标
  const CANVAS_H = 38 // 留出上方 26px 堆雪 + 下方 12px 柔滑雪檐
  const MAX_SNOW = 16.5

  let width = 0
  let heights = new Float32Array(SEGMENTS)
  let lipDepth = new Float32Array(SEGMENTS)
  let particles: MiniFlake[] = []
  let rafId = 0

  // 初始化自然起伏的初始积雪层（左右两端顺着圆角渐薄）
  const initDrift = () => {
    for (let i = 0; i < SEGMENTS; i++) {
      const u = i / (SEGMENTS - 1)
      const edgeTaper = Math.pow(Math.sin(u * Math.PI), 0.58)
      const hills =
        6.8 +
        2.9 * Math.sin(u * Math.PI * 3.1 + 0.4) +
        1.7 * Math.cos(u * Math.PI * 6.5 - 0.8) +
        0.9 * Math.sin(u * Math.PI * 11.2)
      heights[i] = Math.max(0.5, hills * edgeTaper)
      // 偶尔垂落一点柔软的雪檐，挂在玻璃框顶边上
      const lipWave = Math.sin(u * Math.PI * 5.2 + 0.3) * Math.sin(u * Math.PI * 2.4)
      lipDepth[i] = Math.max(0, (1.4 + lipWave * 2.4) * edgeTaper)
    }
  }

  initDrift()

  const resize = () => {
    const rect = dock.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = Math.max(200, rect.width - 28)
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(CANVAS_H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  resize()
  const ro = new ResizeObserver(resize)
  ro.observe(dock)

  // 悬停或聚焦时，从雪堆表面轻扬几颗浮雪
  puffTrigger = () => {
    for (let k = 0; k < 10; k++) {
      const idx = 6 + Math.floor(Math.random() * (SEGMENTS - 12))
      const px = (idx / (SEGMENTS - 1)) * width
      const py = BASE_Y - heights[idx]
      particles.push({
        x: px,
        y: py,
        vx: (Math.random() - 0.5) * 1.1,
        vy: -(0.35 + Math.random() * 0.7),
        r: 1 + Math.random() * 1.6,
        alpha: 0.75 + Math.random() * 0.25,
        puff: true
      })
    }
  }

  let tick = 0
  const render = () => {
    tick += 0.02
    ctx.clearRect(0, 0, width, CANVAS_H)

    // 缓慢生成落到搜索框顶部的微雪粒，持续堆积
    if (props.snowEnabled && Math.random() < 0.26) {
      particles.push({
        x: 12 + Math.random() * (width - 24),
        y: -2,
        vx: (Math.random() - 0.5) * 0.22,
        vy: 0.35 + Math.random() * 0.45,
        r: 1.1 + Math.random() * 1.6,
        alpha: 0.6 + Math.random() * 0.35
      })
    }

    // 更新粒子并检测落雪堆积
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.x += p.vx
      p.y += p.vy

      if (p.puff) {
        p.vy += 0.022
        p.alpha -= 0.018
        if (p.alpha <= 0) {
          particles.splice(i, 1)
          continue
        }
      } else {
        const segIdx = Math.min(
          SEGMENTS - 1,
          Math.max(0, Math.round((p.x / width) * (SEGMENTS - 1)))
        )
        const surfaceY = BASE_Y - heights[segIdx]
        if (p.y >= surfaceY) {
          // 在落点平滑增厚一点积雪（带邻域扩散保持丝滑弧线）
          const u = segIdx / (SEGMENTS - 1)
          const cap = MAX_SNOW * Math.pow(Math.sin(u * Math.PI), 0.55)
          for (let d = -2; d <= 2; d++) {
            const j = segIdx + d
            if (j >= 0 && j < SEGMENTS) {
              const weight = d === 0 ? 0.24 : Math.abs(d) === 1 ? 0.14 : 0.06
              heights[j] = Math.min(cap, heights[j] + weight)
            }
          }
          particles.splice(i, 1)
          continue
        }
      }

      ctx.beginPath()
      ctx.fillStyle = `rgba(240, 249, 255, ${p.alpha})`
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fill()
    }

    // 绘制顺滑的积雪轮廓（上弧面 + 下雪檐）
    const step = width / (SEGMENTS - 1)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(0, BASE_Y + 0.5)

    // 上边缘贝塞尔平滑曲线
    for (let i = 0; i < SEGMENTS - 1; i++) {
      const x0 = i * step
      const y0 = BASE_Y - heights[i]
      const x1 = (i + 1) * step
      const y1 = BASE_Y - heights[i + 1]
      const xc = (x0 + x1) / 2
      const yc = (y0 + y1) / 2
      ctx.quadraticCurveTo(x0, y0, xc, yc)
    }
    ctx.lineTo(width, BASE_Y + 0.5)

    // 下边缘柔滑雪檐（微垂在搜索框顶边上）
    for (let i = SEGMENTS - 1; i > 0; i--) {
      const x0 = i * step
      const y0 = BASE_Y + lipDepth[i]
      const x1 = (i - 1) * step
      const y1 = BASE_Y + lipDepth[i - 1]
      const xc = (x0 + x1) / 2
      const yc = (y0 + y1) / 2
      ctx.quadraticCurveTo(x0, y0, xc, yc)
    }
    ctx.closePath()

    // 真实雪堆光照渐变（顶面纯白反光 -> 底部冰蓝环境阴翳）
    const snowGrad = ctx.createLinearGradient(0, BASE_Y - MAX_SNOW, 0, BASE_Y + 6)
    snowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)')
    snowGrad.addColorStop(0.55, 'rgba(229, 243, 255, 0.9)')
    snowGrad.addColorStop(1, 'rgba(168, 206, 238, 0.78)')

    ctx.shadowColor = 'rgba(186, 230, 253, 0.42)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = -1
    ctx.fillStyle = snowGrad
    ctx.fill()
    ctx.restore()

    // 雪堆顶部星点微闪（霜晶高光）
    for (let s = 0; s < 5; s++) {
      const idx = Math.floor(((s * 0.19 + 0.12) % 0.85) * SEGMENTS)
      const sparkle = 0.2 + 0.65 * Math.pow(Math.sin(tick * 1.4 + s * 2.1), 2)
      const sx = idx * step
      const sy = BASE_Y - heights[idx] + 2
      ctx.fillStyle = `rgba(255, 255, 255, ${sparkle})`
      ctx.beginPath()
      ctx.arc(sx, sy, 1.15, 0, Math.PI * 2)
      ctx.fill()
    }

    rafId = requestAnimationFrame(render)
  }

  render()

  onUnmounted(() => {
    cancelAnimationFrame(rafId)
    ro.disconnect()
  })
})
</script>

<template>
  <div class="bottom-search-wrapper">
    <form
      ref="dockRef"
      class="search-dock"
      :class="{ focused: isFocused }"
      @submit.prevent="handleSubmit"
      @mouseenter="handleHoverOrFocus"
    >
      <!-- 顶部动态积雪 Canvas -->
      <canvas ref="snowCapRef" class="snow-cap-canvas" aria-hidden="true" />

      <span class="dock-icon" aria-hidden="true">⌕</span>

      <input
        v-model="query"
        type="text"
        class="dock-input"
        placeholder="搜索算法复盘、408 考点、考研数学或考研英语..."
        aria-label="搜索全站笔记"
        @focus="isFocused = true; handleHoverOrFocus()"
        @blur="isFocused = false"
      />

      <div class="dock-actions">
        <button
          type="button"
          class="kbd-chip"
          title="打开快捷键搜索面板"
          @click="openNativeSearch(query)"
        >
          Ctrl K
        </button>
        <button type="submit" class="submit-btn" aria-label="开始搜索">
          ↑
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.bottom-search-wrapper {
  position: fixed;
  bottom: 24px;
  left: 260px;
  right: 0;
  z-index: 40;
  display: flex;
  justify-content: center;
  padding: 0 28px;
  pointer-events: none;
  transition:
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.25s ease;
}

.search-dock {
  position: relative;
  pointer-events: auto;
  width: min(680px, 74%);
  min-width: 320px;
  height: 54px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 10px 0 20px;
  border-radius: 999px;
  background: linear-gradient(
    180deg,
    rgba(22, 32, 54, 0.56) 0%,
    rgba(10, 15, 29, 0.68) 100%
  );
  backdrop-filter: blur(26px) saturate(185%);
  -webkit-backdrop-filter: blur(26px) saturate(185%);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow:
    0 18px 46px rgba(0, 0, 0, 0.52),
    0 0 28px rgba(56, 189, 248, 0.08),
    inset 0 1px 1px rgba(255, 255, 255, 0.24);
  transition:
    border-color 0.25s ease,
    box-shadow 0.25s ease,
    transform 0.25s ease,
    background 0.25s ease;
}

.search-dock:hover {
  border-color: rgba(186, 230, 253, 0.34);
  box-shadow:
    0 22px 54px rgba(0, 0, 0, 0.58),
    0 0 34px rgba(56, 189, 248, 0.16),
    inset 0 1px 1px rgba(255, 255, 255, 0.3);
}

.search-dock.focused {
  border-color: rgba(125, 211, 252, 0.52);
  background: linear-gradient(
    180deg,
    rgba(24, 36, 62, 0.68) 0%,
    rgba(10, 16, 32, 0.78) 100%
  );
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.62),
    0 0 42px rgba(56, 189, 248, 0.22),
    inset 0 1px 1px rgba(255, 255, 255, 0.34);
  transform: translateY(-2px);
}

.snow-cap-canvas {
  position: absolute;
  top: -26px;
  left: 14px;
  right: 14px;
  width: calc(100% - 28px);
  height: 38px;
  pointer-events: none;
  z-index: 3;
}

.dock-icon {
  font-size: 18px;
  color: #7dd3fc;
  opacity: 0.88;
  user-select: none;
}

.dock-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  background: transparent;
  border: none;
  outline: none;
  color: #f1f5f9;
  font-size: 14.5px;
  letter-spacing: 0.2px;
}

.dock-input::placeholder {
  color: rgba(148, 163, 184, 0.85);
}

.dock-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.kbd-chip {
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #94a3b8;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.kbd-chip:hover {
  color: #e2e8f0;
  border-color: rgba(125, 211, 252, 0.4);
  background: rgba(56, 189, 248, 0.14);
}

.submit-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid rgba(186, 230, 253, 0.3);
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.85), rgba(99, 102, 241, 0.85));
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(56, 189, 248, 0.32);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.submit-btn:hover {
  transform: scale(1.06);
  box-shadow: 0 6px 20px rgba(56, 189, 248, 0.5);
}

@media (max-width: 959px) {
  .bottom-search-wrapper {
    left: 0;
    bottom: 16px;
    padding: 0 14px;
  }

  .search-dock {
    width: min(560px, 92%);
    min-width: 0;
    height: 50px;
  }

  .kbd-chip {
    display: none;
  }
}
</style>