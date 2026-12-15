<script setup lang="ts">
interface PillarItem {
  num: string
  icon: string
  en: string
  title: string
  desc: string
  topics: string[]
  link: string
  featured?: boolean
}

const pillars: PillarItem[] = [
  {
    num: '01',
    icon: '⚡',
    en: 'COMPETITIVE PROGRAMMING',
    title: '算法复盘',
    desc: '记录 Codeforces 与洛谷刷题中的思维卡点、破局切入点与现代 C++ STL 模板库。',
    topics: ['Codeforces', '洛谷', '笔记整理'],
    link: '/algo/',
    featured: true
  },
  {
    num: '02',
    icon: '⌘',
    en: 'CS CORE · 408',
    title: '408 考研',
    desc: '系统梳理计算机专业基础综合四门核心课的知识框架、高频考点与底层原理。',
    topics: ['计组', '数据结构', '计网', '操作系统'],
    link: '/408/',
    featured: true
  },
  {
    num: '03',
    icon: '∑',
    en: 'MATHEMATICS',
    title: '考研数学',
    desc: '高数、线代与概率论的定理推演、解题模型与高频错题归因。',
    topics: ['笔记本', '错题本'],
    link: '/math/'
  },
  {
    num: '04',
    icon: '✦',
    en: 'ENGLISH',
    title: '考研英语',
    desc: '红宝书分单元词汇沉淀、长期语感精读、六级积累与历年真题长难句拆解。',
    topics: ['词汇本', '新概念', '六级', '真题'],
    link: '/english/'
  },
  {
    num: '05',
    icon: '⚙',
    en: 'ENGINEERING',
    title: '开发日志',
    desc: '深度学习模型实验、Linux 环境配置排错与机器学习实践笔记。',
    topics: ['深度学习', 'Linux', '机器学习'],
    link: '/dev/'
  }
]
</script>

<template>
  <div class="open-canvas">
    <div class="home-inner">
      <!-- 精简双栏 Hero：去掉冗杂标签，留白克制、重心平衡 -->
      <header class="hero-open">
        <div class="hero-copy">
          <div class="hero-eyebrow">
            <span class="eyebrow-dot" />
            <span>WINTER MIDNIGHT · DIGITAL GARDEN</span>
          </div>
          <h1 class="hero-title">
            个人博客，<span class="gradient-text">考研＋代码</span>
          </h1>
          <p class="hero-subtitle">
            这里是 <strong>菠萝鱼 (boluodehai66)</strong> 的个人知识空间，记录算法思维与考研沉淀。
          </p>
        </div>

        <div class="hero-actions">
          <a href="/algo/" class="btn-primary">
            <span>开始阅读复盘</span>
            <span class="btn-arrow">→</span>
          </a>
          <div class="hero-links">
            <a
              href="https://github.com/boluodehai66/CP-Solutions"
              target="_blank"
              rel="noreferrer"
              class="btn-ghost"
            >
              CP-Solutions ↗
            </a>
            <a
              href="https://github.com/boluodehai66"
              target="_blank"
              rel="noreferrer"
              class="btn-ghost"
            >
              GitHub ↗
            </a>
          </div>
        </div>
      </header>

      <div class="frost-divider" />

      <!-- 2 + 3 黄金对称 Bento（6列底层网格：上排 3+3 核心主卡，下排 2+2+2 零落单） -->
      <section class="bento-grid">
        <a
          v-for="(item, idx) in pillars"
          :key="item.link"
          :href="item.link"
          class="glass-tile"
          :class="{ featured: item.featured }"
          :style="{ '--stagger': idx }"
        >
          <div class="tile-top">
            <div class="tile-meta">
              <span class="tile-num">{{ item.num }}</span>
              <span class="tile-en">{{ item.en }}</span>
            </div>
            <span class="tile-icon">{{ item.icon }}</span>
          </div>

          <h2 class="tile-title">{{ item.title }}</h2>
          <p class="tile-desc">{{ item.desc }}</p>

          <div class="tile-footer">
            <div class="tile-topics">
              <template v-for="(topic, tIdx) in item.topics" :key="topic">
                <span>{{ topic }}</span>
                <span v-if="tIdx < item.topics.length - 1" class="topic-sep">·</span>
              </template>
            </div>
            <span class="tile-arrow">→</span>
          </div>
        </a>
      </section>
    </div>
  </div>
</template>

<style scoped>
.open-canvas {
  width: 100%;
  min-height: 100vh;
  padding: 36px clamp(28px, 4.4vw, 68px) 118px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.home-inner {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
}

.hero-open {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 28px;
  padding: 4px 2px 24px;
  animation: homeHeroRise 460ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.hero-copy {
  min-width: 0;
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 2px;
  color: rgba(125, 211, 252, 0.88);
  margin-bottom: 12px;
}

.eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.85);
}

.hero-title {
  font-size: clamp(30px, 3.6vw, 46px);
  font-weight: 800;
  line-height: 1.16;
  color: #f8fafc;
  margin: 0 0 12px;
  letter-spacing: -0.6px;
  text-shadow: 0 4px 28px rgba(0, 0, 0, 0.45);
}

.gradient-text {
  background: linear-gradient(95deg, #7dd3fc 0%, #c7d2fe 52%, #f0f9ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.hero-subtitle {
  max-width: 620px;
  font-size: 14.5px;
  line-height: 1.7;
  color: rgba(203, 213, 225, 0.78);
  margin: 0;
}

.hero-subtitle strong {
  color: #f8fafc;
  font-weight: 600;
}

.hero-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  flex-shrink: 0;
}

.hero-links {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 22px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.9), rgba(99, 102, 241, 0.88));
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 8px 26px rgba(14, 165, 233, 0.28);
  transition:
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(56, 189, 248, 0.42);
}

.btn-primary:hover .btn-arrow {
  transform: translateX(3px);
}

.btn-primary:active {
  transform: translateY(0) scale(0.975);
  transition-duration: 0.1s;
}

.btn-arrow {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.btn-ghost {
  padding: 6px 13px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.24);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: rgba(203, 213, 225, 0.86);
  font-size: 12.5px;
  font-weight: 500;
  text-decoration: none;
  transition:
    transform 0.26s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.24s ease,
    color 0.24s ease,
    background 0.24s ease;
}

.btn-ghost:hover {
  transform: translateY(-1px);
  color: #f8fafc;
  border-color: rgba(125, 211, 252, 0.42);
  background: rgba(30, 41, 59, 0.42);
}

.btn-ghost:active {
  transform: translateY(0) scale(0.975);
  transition-duration: 0.1s;
}

.frost-divider {
  height: 1px;
  width: 100%;
  margin: 0 0 24px;
  transform-origin: left center;
  background: linear-gradient(
    90deg,
    rgba(125, 211, 252, 0.32),
    rgba(255, 255, 255, 0.08) 55%,
    transparent
  );
  animation: frostSweep 520ms cubic-bezier(0.22, 1, 0.36, 1) 55ms backwards;
}

.bento-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 18px;
}

.glass-tile {
  grid-column: span 2;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 22px 24px 20px;
  border-radius: 18px;
  background: linear-gradient(
    145deg,
    rgba(255, 255, 255, 0.05) 0%,
    rgba(15, 23, 42, 0.18) 100%
  );
  backdrop-filter: blur(10px) saturate(140%);
  -webkit-backdrop-filter: blur(10px) saturate(140%);
  border: 1px solid rgba(255, 255, 255, 0.09);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.11);
  text-decoration: none;
  animation: homeTileRise 480ms cubic-bezier(0.22, 1, 0.36, 1) calc(70ms + var(--stagger, 0) * 45ms) backwards;
  transition:
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.28s ease,
    background 0.28s ease,
    box-shadow 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.glass-tile.featured {
  grid-column: span 3;
  padding: 24px 26px 21px;
  background: linear-gradient(
    140deg,
    rgba(56, 189, 248, 0.065) 0%,
    rgba(15, 23, 42, 0.22) 100%
  );
  border-color: rgba(125, 211, 252, 0.15);
}

/* 与 SectionHub 呼应的顶部冰蓝悬停流光条 */
.glass-tile::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 2px;
  background: linear-gradient(90deg, #38bdf8, #a5b4fc);
  box-shadow: 0 0 14px rgba(56, 189, 248, 0.72);
  transition: width 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.glass-tile:hover {
  transform: translateY(-4px);
  background: linear-gradient(
    145deg,
    rgba(56, 189, 248, 0.1) 0%,
    rgba(15, 23, 42, 0.32) 100%
  );
  border-color: rgba(125, 211, 252, 0.36);
  box-shadow:
    0 16px 38px rgba(0, 0, 0, 0.28),
    0 0 24px rgba(56, 189, 248, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
}

.glass-tile:hover::before {
  width: 100%;
}

.glass-tile:active {
  transform: translateY(-1px) scale(0.985);
  transition-duration: 0.1s;
}

.tile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.tile-meta {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.tile-num {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 20px;
  font-weight: 300;
  color: rgba(125, 211, 252, 0.48);
  line-height: 1;
  transition: color 0.25s ease;
}

.glass-tile:hover .tile-num {
  color: #7dd3fc;
}

.tile-en {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.9px;
  color: rgba(148, 163, 184, 0.65);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tile-icon {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  font-size: 16px;
  background: rgba(56, 189, 248, 0.09);
  border: 1px solid rgba(125, 211, 252, 0.2);
  color: #7dd3fc;
  transition:
    background 0.25s ease,
    border-color 0.25s ease,
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.glass-tile:hover .tile-icon {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(125, 211, 252, 0.42);
  transform: scale(1.06);
}

.tile-title {
  font-size: 19px;
  font-weight: 700;
  color: #f8fafc;
  margin: 0 0 8px;
  letter-spacing: 0.1px;
}

.glass-tile.featured .tile-title {
  font-size: 21px;
}

.tile-desc {
  font-size: 13.5px;
  line-height: 1.7;
  color: rgba(203, 213, 225, 0.78);
  margin: 0 0 18px;
  flex: 1;
}

.tile-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.tile-topics {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: rgba(148, 163, 184, 0.86);
  transition: color 0.24s ease;
}

.topic-sep {
  color: rgba(125, 211, 252, 0.42);
}

.glass-tile:hover .tile-topics {
  color: rgba(226, 232, 240, 0.92);
}

.tile-arrow {
  font-size: 14px;
  font-weight: 600;
  color: rgba(125, 211, 252, 0.8);
  flex-shrink: 0;
  transition:
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    color 0.24s ease;
}

.glass-tile:hover .tile-arrow {
  color: #7dd3fc;
  transform: translateX(4px);
}

@keyframes homeHeroRise {
  from {
    opacity: 0;
    transform: translate3d(0, 14px, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

@keyframes frostSweep {
  from {
    opacity: 0;
    transform: scaleX(0);
  }
  to {
    opacity: 1;
    transform: scaleX(1);
  }
}

@keyframes homeTileRise {
  from {
    opacity: 0;
    transform: translate3d(0, 18px, 0) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-open,
  .frost-divider,
  .glass-tile {
    animation: none !important;
  }
}

/* 中等宽度：上排首卡通栏 + 下排对称 2×2，绝不落单 */
@media (max-width: 1120px) {
  .hero-open {
    flex-direction: column;
    align-items: flex-start;
    gap: 18px;
  }

  .hero-actions {
    flex-direction: row;
    align-items: center;
    flex-wrap: wrap;
  }

  .bento-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .glass-tile,
  .glass-tile.featured {
    grid-column: span 1;
  }

  .glass-tile.featured:first-child {
    grid-column: span 2;
  }
}

@media (max-width: 959px) {
  .open-canvas {
    padding: 72px 20px 118px;
    justify-content: flex-start;
  }
}

@media (max-width: 680px) {
  .bento-grid {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .glass-tile,
  .glass-tile.featured,
  .glass-tile.featured:first-child {
    grid-column: span 1;
  }
}
</style>