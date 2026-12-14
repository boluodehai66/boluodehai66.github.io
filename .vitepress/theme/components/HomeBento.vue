<script setup lang="ts">
const pillars = [
  {
    icon: '⚡',
    tag: 'Competitive Programming',
    title: '算法竞赛复盘',
    desc: 'Codeforces (bolosea) 与洛谷 (bolosa11) 卡点思维拆解、高频 Trick 与现代 C++ STL 模板沉淀。',
    link: '/algo/',
    wide: true
  },
  {
    icon: '⌘',
    tag: 'CS Core · 408',
    title: '408 考研专业课',
    desc: '数据结构、计算机组成原理、操作系统与计算机网络的核心知识框架与底层原理解构。',
    link: '/408/',
    wide: false
  },
  {
    icon: '∑',
    tag: 'Mathematics',
    title: '数学推导与题型',
    desc: '高等数学、线性代数与概率论的定理证明、LaTeX 公式推演与典型错题复盘。',
    link: '/math/',
    wide: false
  },
  {
    icon: '✦',
    tag: 'English Study',
    title: '英语精读与输出',
    desc: '经典课文与外刊长难句拆解、地道表达积累及阅读理解逻辑分析。',
    link: '/english/',
    wide: false
  },
  {
    icon: '⚙',
    tag: 'Engineering & AI',
    title: '开发与工程日志',
    desc: '深度学习模型实验调参、全栈项目架构实践以及 Linux 环境排错记录。',
    link: '/dev/',
    wide: false
  }
]
</script>

<template>
  <div class="open-canvas">
    <!-- 无边框平铺 Hero，直接悬浮在飘雪夜空之上 -->
    <section class="hero-open">
      <div class="hero-badge">❄️ WINTER MIDNIGHT · DIGITAL GARDEN</div>
      <h1 class="hero-title">
        夜深雪落，<span class="gradient-text">写代码也写思考</span>
      </h1>
      <p class="hero-subtitle">
        这里是 <strong>小钰 (boluodehai66)</strong> 的个人知识空间。记录算法竞赛里的思维破局、408 与数学的底层推导、英语精读以及工程开发折腾笔记。
      </p>

      <div class="hero-meta">
        <div class="hero-tags">
          <span>Modern C++</span>
          <span>Python / PyTorch</span>
          <span>CF: bolosea</span>
          <span>Luogu: bolosa11</span>
          <span>Linux</span>
        </div>

        <div class="hero-actions">
          <a href="/algo/" class="btn-primary">⚡ 开始阅读复盘</a>
          <a
            href="https://github.com/boluodehai66/CP-Solutions"
            target="_blank"
            rel="noreferrer"
            class="btn-ghost"
          >
            📂 访问 CP-Solutions 仓库
          </a>
        </div>
      </div>
    </section>

    <div class="frost-divider" />

    <!-- 高透薄雾平铺网格（不遮挡后方飘雪） -->
    <section class="bento-grid">
      <a
        v-for="item in pillars"
        :key="item.link"
        :href="item.link"
        class="glass-tile"
        :class="{ wide: item.wide }"
      >
        <div class="tile-top">
          <span class="tile-icon">{{ item.icon }}</span>
          <span class="tile-tag">{{ item.tag }}</span>
        </div>
        <h2 class="tile-title">{{ item.title }}</h2>
        <p class="tile-desc">{{ item.desc }}</p>
        <div class="tile-arrow">进入板块 →</div>
      </a>

      <a
        href="https://github.com/boluodehai66"
        target="_blank"
        rel="noreferrer"
        class="glass-tile"
      >
        <div class="tile-top">
          <span class="tile-icon">☾</span>
          <span class="tile-tag">GitHub Profile</span>
        </div>
        <h2 class="tile-title">代码开源与热力图</h2>
        <p class="tile-desc">
          查看完整仓库、日常刷题提交记录与项目源码。随时在底部积雪搜索栏直接检索全站笔记。
        </p>
        <div class="tile-arrow">前往 GitHub ↗</div>
      </a>
    </section>
  </div>
</template>

<style scoped>
.open-canvas {
  width: 100%;
  min-height: 100vh;
  padding: 58px clamp(28px, 4.8vw, 72px) 138px;
  box-sizing: border-box;
}

.hero-open {
  padding: 8px 4px 36px;
}

.hero-badge {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.8px;
  color: #7dd3fc;
  padding: 5px 13px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(125, 211, 252, 0.22);
  backdrop-filter: blur(8px);
  margin-bottom: 20px;
}

.hero-title {
  font-size: clamp(32px, 4.4vw, 52px);
  font-weight: 800;
  line-height: 1.18;
  color: #f8fafc;
  margin: 0 0 18px;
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
  max-width: 760px;
  font-size: 15.5px;
  line-height: 1.8;
  color: rgba(203, 213, 225, 0.88);
  margin: 0 0 26px;
}

.hero-subtitle strong {
  color: #f8fafc;
}

.hero-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}

.hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hero-tags span {
  font-size: 12px;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.28);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.btn-primary {
  padding: 10px 22px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.88), rgba(99, 102, 241, 0.88));
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 8px 26px rgba(14, 165, 233, 0.28);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(56, 189, 248, 0.42);
}

.btn-ghost {
  padding: 10px 22px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.26);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #e2e8f0;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition: all 0.2s ease;
}

.btn-ghost:hover {
  border-color: rgba(125, 211, 252, 0.45);
  background: rgba(30, 41, 59, 0.42);
}

.frost-divider {
  height: 1px;
  width: 100%;
  margin: 8px 0 32px;
  background: linear-gradient(
    90deg,
    rgba(125, 211, 252, 0.28),
    rgba(255, 255, 255, 0.08) 55%,
    transparent
  );
}

.bento-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.glass-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 26px 28px;
  border-radius: 20px;
  /* 高透明度薄雾玻璃，清楚透出后方飘雪 */
  background: linear-gradient(
    145deg,
    rgba(255, 255, 255, 0.055) 0%,
    rgba(15, 23, 42, 0.18) 100%
  );
  backdrop-filter: blur(10px) saturate(140%);
  -webkit-backdrop-filter: blur(10px) saturate(140%);
  border: 1px solid rgba(255, 255, 255, 0.09);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
  text-decoration: none;
  transition:
    transform 0.24s ease,
    border-color 0.24s ease,
    background 0.24s ease,
    box-shadow 0.24s ease;
}

.glass-tile.wide {
  grid-column: span 2;
}

.glass-tile:hover {
  transform: translateY(-4px);
  background: linear-gradient(
    145deg,
    rgba(56, 189, 248, 0.09) 0%,
    rgba(15, 23, 42, 0.3) 100%
  );
  border-color: rgba(125, 211, 252, 0.36);
  box-shadow:
    0 16px 38px rgba(0, 0, 0, 0.28),
    0 0 24px rgba(56, 189, 248, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.tile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.tile-icon {
  width: 38px;
  height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  font-size: 18px;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(125, 211, 252, 0.22);
  color: #7dd3fc;
}

.tile-tag {
  font-size: 11px;
  font-weight: 600;
  color: rgba(148, 163, 184, 0.85);
  letter-spacing: 0.6px;
}

.tile-title {
  font-size: 19px;
  font-weight: 700;
  color: #f8fafc;
  margin: 0 0 10px;
}

.tile-desc {
  font-size: 14px;
  line-height: 1.75;
  color: rgba(203, 213, 225, 0.82);
  margin: 0 0 18px;
  flex: 1;
}

.tile-arrow {
  font-size: 13px;
  font-weight: 600;
  color: #7dd3fc;
  transition: transform 0.2s ease;
}

.glass-tile:hover .tile-arrow {
  transform: translateX(5px);
}

@media (max-width: 1120px) {
  .bento-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .glass-tile.wide {
    grid-column: span 2;
  }
}

@media (max-width: 959px) {
  .open-canvas {
    padding: 72px 20px 120px;
  }
  .bento-grid {
    grid-template-columns: 1fr;
  }
  .glass-tile.wide {
    grid-column: span 1;
  }
}
</style>