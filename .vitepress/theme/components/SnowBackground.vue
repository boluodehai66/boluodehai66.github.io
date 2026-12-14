<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{ enabled: boolean }>()
const canvasRef = ref<HTMLCanvasElement | null>(null)

interface Flake {
  x: number
  y: number
  size: number
  speedY: number
  driftX: number
  opacity: number
  rot: number
  rotSpeed: number
  tumble: number
  tumbleSpeed: number
  flutterPhase: number
  flutterFreq: number
  flutterAmp: number
  depth: number
  spriteIdx: number
}

// 预渲染 4 种真实雪花纹理（枝状冰晶 / 星盘冰晶 / 软雪团 / 景深柔焦雪）
function buildSnowSprites(): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = []

  // 0: 经典六角枝状冰晶 (Stellar Dendrite)
  const makeDendrite = (variant: number) => {
    const size = 64
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d')!
    const cx = size / 2
    const cy = size / 2
    const R = 24

    ctx.translate(cx, cy)
    ctx.strokeStyle = 'rgba(244, 250, 255, 0.95)'
    ctx.lineCap = 'round'
    ctx.shadowColor = 'rgba(186, 230, 253, 0.55)'
    ctx.shadowBlur = 4

    for (let i = 0; i < 6; i++) {
      ctx.save()
      ctx.rotate((i * Math.PI) / 3)

      // 主枝
      ctx.lineWidth = variant === 0 ? 1.5 : 1.8
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0, -R)
      ctx.stroke()

      // 一级侧枝
      const branches = variant === 0 ? [0.38, 0.66, 0.84] : [0.45, 0.74]
      branches.forEach((pos, idx) => {
        const y = -R * pos
        const len = R * (variant === 0 ? 0.34 - idx * 0.08 : 0.3 - idx * 0.07)
        ctx.lineWidth = 1.15
        for (const side of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(side * len * Math.sin(Math.PI / 3), y - len * Math.cos(Math.PI / 3))
          ctx.stroke()
        }
      })

      ctx.restore()
    }

    // 冰晶核心微光
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, variant === 0 ? 5 : 8)
    core.addColorStop(0, 'rgba(255, 255, 255, 0.9)')
    core.addColorStop(1, 'rgba(224, 242, 254, 0)')
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.arc(0, 0, variant === 0 ? 5 : 8, 0, Math.PI * 2)
    ctx.fill()

    return c
  }

  // 2: 蓬松聚合软雪团（真实降雪中最常见的棉絮状颗粒）
  const makeClump = () => {
    const size = 40
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d')!
    const blobs = [
      { x: 20, y: 20, r: 9, a: 0.88 },
      { x: 15, y: 18, r: 6.5, a: 0.72 },
      { x: 24, y: 22, r: 6, a: 0.7 },
      { x: 21, y: 15, r: 5.5, a: 0.65 }
    ]
    for (const b of blobs) {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r)
      g.addColorStop(0, `rgba(248, 252, 255, ${b.a})`)
      g.addColorStop(0.55, `rgba(219, 238, 255, ${b.a * 0.45})`)
      g.addColorStop(1, 'rgba(219, 238, 255, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
      ctx.fill()
    }
    return c
  }

  // 3: 远景/近景柔焦虚化雪点 (Bokeh)
  const makeBokeh = () => {
    const size = 48
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22)
    g.addColorStop(0, 'rgba(240, 249, 255, 0.78)')
    g.addColorStop(0.45, 'rgba(206, 234, 255, 0.35)')
    g.addColorStop(1, 'rgba(186, 230, 253, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(24, 24, 22, 0, Math.PI * 2)
    ctx.fill()
    return c
  }

  sprites.push(makeDendrite(0), makeDendrite(1), makeClump(), makeBokeh())
  return sprites
}

let animationId = 0
let flakes: Flake[] = []
let mouseWind = 0
let targetWind = 0
let navGust = 0

function createFlake(w: number, h: number, randomY = true): Flake {
  const layerRoll = Math.random()
  let depth: number
  let spriteIdx: number
  let size: number
  let opacity: number

  if (layerRoll < 0.36) {
    // 远景细雪
    depth = 0.2 + Math.random() * 0.25
    spriteIdx = Math.random() < 0.5 ? 2 : 3
    size = 5 + depth * 9
    opacity = 0.22 + depth * 0.45
  } else if (layerRoll < 0.86) {
    // 中景清晰六角晶体与雪团
    depth = 0.45 + Math.random() * 0.4
    const r = Math.random()
    spriteIdx = r < 0.42 ? 0 : r < 0.72 ? 1 : 2
    size = 11 + depth * 15
    opacity = 0.45 + depth * 0.45
  } else {
    // 近景大雪花（轻度柔焦或大晶体）
    depth = 0.85 + Math.random() * 0.3
    spriteIdx = Math.random() < 0.55 ? 0 : 3
    size = 20 + depth * 12
    opacity = 0.32 + Math.random() * 0.35
  }

  return {
    x: Math.random() * (w + 120) - 60,
    y: randomY ? Math.random() * h : -size - Math.random() * 40,
    size,
    speedY: 0.22 + depth * 0.55 + Math.random() * 0.12,
    driftX: (Math.random() - 0.5) * 0.16,
    opacity,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.012,
    tumble: Math.random() * Math.PI * 2,
    tumbleSpeed: 0.008 + Math.random() * 0.014,
    flutterPhase: Math.random() * Math.PI * 2,
    flutterFreq: 0.4 + Math.random() * 0.7,
    flutterAmp: 0.15 + depth * 0.32,
    depth,
    spriteIdx
  }
}

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const sprites = buildSnowSprites()
  let width = 0
  let height = 0

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const count = Math.min(115, Math.max(60, Math.floor((width * height) / 17000)))
    flakes = Array.from({ length: count }, () => createFlake(width, height, true))
  }

  resize()

  const handleMouseMove = (e: MouseEvent) => {
    targetWind = (e.clientX / width - 0.5) * 0.55
  }

  const handleNavGust = (e: Event) => {
    const dir = (e as CustomEvent<{ dir?: string }>).detail?.dir
    const impulse = dir === 'out' || dir === 'up' ? 0.72 : -0.72
    navGust = Math.max(-1.15, Math.min(1.15, navGust * 0.35 + impulse))
  }

  window.addEventListener('resize', resize)
  window.addEventListener('mousemove', handleMouseMove, { passive: true })
  window.addEventListener('winter:nav-gust', handleNavGust)

  let t = 0
  const render = () => {
    ctx.clearRect(0, 0, width, height)

    if (props.enabled) {
      t += 0.012
      mouseWind += (targetWind - mouseWind) * 0.02
      navGust *= 0.96
      if (Math.abs(navGust) < 0.004) navGust = 0
      // 模拟自然间歇性微风 + 切换页面时的轻柔拂风
      const gust = Math.sin(t * 0.25) * 0.22 + Math.sin(t * 0.63) * 0.12

      for (const f of flakes) {
        const flutter = Math.sin(t * f.flutterFreq + f.flutterPhase) * f.flutterAmp
        f.y += f.speedY
        f.x += f.driftX + flutter + (gust + mouseWind + navGust) * f.depth
        f.rot += f.rotSpeed
        f.tumble += f.tumbleSpeed

        if (f.y > height + f.size) {
          Object.assign(f, createFlake(width, height, false))
        }
        if (f.x > width + f.size + 40) f.x = -f.size - 20
        if (f.x < -f.size - 40) f.x = width + f.size + 20

        const sprite = sprites[f.spriteIdx]
        // 晶体带有轻微 3D 翻滚压缩感
        const scaleY = f.spriteIdx <= 1 ? 0.52 + 0.48 * Math.abs(Math.cos(f.tumble)) : 1

        ctx.save()
        ctx.globalAlpha = f.opacity
        ctx.translate(f.x, f.y)
        ctx.rotate(f.rot)
        ctx.scale(1, scaleY)
        ctx.drawImage(sprite, -f.size / 2, -f.size / 2, f.size, f.size)
        ctx.restore()
      }
    }

    animationId = requestAnimationFrame(render)
  }

  render()

  watch(
    () => props.enabled,
    (val) => {
      if (!val) ctx.clearRect(0, 0, width, height)
    }
  )

  onUnmounted(() => {
    cancelAnimationFrame(animationId)
    window.removeEventListener('resize', resize)
    window.removeEventListener('mousemove', handleMouseMove)
    window.removeEventListener('winter:nav-gust', handleNavGust)
  })
})
</script>

<template>
  <canvas ref="canvasRef" class="snow-canvas" aria-hidden="true" />
</template>

<style scoped>
.snow-canvas {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 1;
  pointer-events: none;
}
</style>