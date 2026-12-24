<script setup lang="ts">
import { computed } from 'vue'

type SectionKey = 'algo' | '408' | 'math' | 'english' | 'dev'

const props = defineProps<{ section: SectionKey }>()

interface SubItem {
  num: string
  en: string
  title: string
  desc: string
  link: string
}

interface SectionConfig {
  badge: string
  title: string
  subtitle: string
  items: SubItem[]
}

const sections: Record<SectionKey, SectionConfig> = {
  algo: {
    badge: 'COMPETITIVE PROGRAMMING',
    title: '算法复盘',
    subtitle: '记录 Codeforces 与洛谷的思维卡点、破局切入点（Observation）及现代 C++ 模板。',
    items: [
      {
        num: '01',
        en: 'Codeforces',
        title: 'Codeforces',
        desc: '按场次与难度整理的赛后补题、思维盲区拆解与关键结论。',
        link: '/algo/cf/'
      },
      {
        num: '02',
        en: 'Luogu',
        title: '洛谷',
        desc: '经典题单刷题记录、专题强化与边界细节排雷。',
        link: '/algo/luogu/'
      },
      {
        num: '03',
        en: 'Notes & Templates',
        title: '笔记整理',
        desc: '跨模块高频 Trick 浓缩、证明思路与现代 C++（STL）板子库。',
        link: '/algo/notes/'
      }
    ]
  },
  '408': {
    badge: 'CS CORE · 408',
    title: '408 考研',
    subtitle: '计算机学科专业基础综合四门核心课程的知识框架、高频考点与底层原理拆解。',
    items: [
      {
        num: '01',
        en: 'Computer Organization',
        title: '计算机组成原理',
        desc: '数据表示与运算、多级存储体系、指令流水线、CPU 与总线。',
        link: '/408/co/'
      },
      {
        num: '02',
        en: 'Data Structures',
        title: '数据结构',
        desc: '线性表、树与二叉树、图论算法、查找结构与各类排序对比。',
        link: '/408/ds/'
      },
      {
        num: '03',
        en: 'Computer Networks',
        title: '计算机网络',
        desc: '分层协议栈、数据链路与路由转发、TCP 拥塞控制与应用层协议。',
        link: '/408/cn/'
      },
      {
        num: '04',
        en: 'Operating Systems',
        title: '操作系统',
        desc: '进程调度与同步互斥、虚拟内存分页管理、文件系统与 I/O 控制。',
        link: '/408/os/'
      }
    ]
  },
  math: {
    badge: 'KAOYAN MATHEMATICS',
    title: '考研数学',
    subtitle: '高等数学、线性代数与概率论的定理推演、解题模型与错题深度复盘。',
    items: [
      {
        num: '01',
        en: 'Knowledge Notes',
        title: '笔记本',
        desc: '核心概念梳理、重要定理推导与常考计算套路沉淀。',
        link: '/math/notes/'
      },
      {
        num: '02',
        en: 'Mistake Archive',
        title: '错题本',
        desc: '高频易错点、辅助函数构造技巧与思维盲区复盘。',
        link: '/math/mistakes/'
      }
    ]
  },
  english: {
    badge: 'KAOYAN ENGLISH',
    title: '考研英语',
    subtitle: '长期语感精读、核心词汇积累与历年真题命题逻辑拆解。',
    items: [
      {
        num: '01',
        en: 'Intensive Reading',
        title: '英语精读',
        desc: '按年份与篇章分类精读真题，左栏原文题目、右栏单词与长难句双栏精析。',
        link: '/english/reading/'
      },
      {
        num: '02',
        en: 'CET-6',
        title: '六级',
        desc: '六级阅读精析、高频核心词汇与刷题复盘。',
        link: '/english/cet6/'
      },
      {
        num: '03',
        en: 'Past Papers',
        title: '真题',
        desc: '考研历年真题长难句拆解、干扰项规律与写作积累。',
        link: '/english/past-papers/'
      },
      {
        num: '04',
        en: 'Vocabulary Units',
        title: '词汇本',
        desc: '按红宝书单元沉淀生词、音标释义、熟词僻义与高频搭配。',
        link: '/english/vocab/'
      }
    ]
  },
  dev: {
    badge: 'ENGINEERING & RESEARCH',
    title: '开发日志',
    subtitle: '科研实验调参、Linux 系统环境配置与机器学习工程实践记录。',
    items: [
      {
        num: '01',
        en: 'Deep Learning',
        title: '深度学习',
        desc: '网络架构理解、PyTorch 训练技巧与实验调参日志。',
        link: '/dev/dl/'
      },
      {
        num: '02',
        en: 'Linux OS',
        title: 'Linux 操作系统',
        desc: 'Ubuntu 环境配置、终端工具链、Docker 与排错实录。',
        link: '/dev/linux/'
      },
      {
        num: '03',
        en: 'Machine Learning',
        title: '机器学习',
        desc: '经典算法推导、特征工程与实战踩坑复盘。',
        link: '/dev/ml/'
      }
    ]
  }
}

const current = computed(() => sections[props.section])
</script>

<template>
  <div :key="props.section" class="hub-canvas">
    <header class="hub-header">
      <a href="/" class="back-link">← 返回首页</a>
      <div class="hub-badge">{{ current.badge }}</div>
      <h1 class="hub-title">{{ current.title }}</h1>
      <p class="hub-subtitle">{{ current.subtitle }}</p>
    </header>

    <!-- 根据子项数量自动单行均分，绝不出现 3+1 折行 -->
    <section
      class="hub-columns"
      :class="`cols-${current.items.length}`"
    >
      <a
        v-for="(item, idx) in current.items"
        :key="item.link"
        :href="item.link"
        class="pillar-col"
        :style="{ '--stagger': idx }"
      >
        <div class="col-head">
          <span class="col-num">{{ item.num }}</span>
          <span class="col-en">{{ item.en }}</span>
        </div>

        <h2 class="col-title">{{ item.title }}</h2>
        <p class="col-desc">{{ item.desc }}</p>

        <div class="col-footer">
          <span>进入专栏</span>
          <span class="col-arrow">→</span>
        </div>
      </a>
    </section>
  </div>
</template>

<style scoped>
.hub-canvas {
  width: 100%;
  min-height: 100vh;
  padding: 56px clamp(28px, 4.8vw, 72px) 140px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.hub-header {
  margin-bottom: 44px;
  animation: hubHeaderIn 460ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.back-link {
  display: inline-block;
  font-size: 13px;
  color: rgba(148, 163, 184, 0.78);
  text-decoration: none;
  margin-bottom: 18px;
  transition: color 0.2s ease, transform 0.2s ease;
}

.back-link:hover {
  color: #7dd3fc;
  transform: translateX(-3px);
}

.hub-badge {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #7dd3fc;
  margin-bottom: 12px;
  opacity: 0.9;
}

.hub-title {
  font-size: clamp(32px, 4vw, 48px);
  font-weight: 800;
  color: #f8fafc;
  margin: 0 0 14px;
  letter-spacing: -0.5px;
  text-shadow: 0 4px 28px rgba(0, 0, 0, 0.45);
}

.hub-subtitle {
  max-width: 720px;
  font-size: 15px;
  line-height: 1.75;
  color: rgba(203, 213, 225, 0.78);
  margin: 0;
}

/* 单行等宽排布：2/3/4 项全部严格一行齐平 */
.hub-columns {
  display: grid;
  gap: 24px;
  width: 100%;
}

.hub-columns.cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.hub-columns.cols-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.hub-columns.cols-4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

/* 去框化设计：无四周边框，仅保留顶部微光线 + 极高透明薄雾 */
.pillar-col {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 250px;
  padding: 28px 24px 24px;
  border-radius: 0 0 18px 18px;
  border-top: 1px solid rgba(255, 255, 255, 0.16);
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.035) 0%,
    rgba(15, 23, 42, 0.04) 65%,
    transparent 100%
  );
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  text-decoration: none;
  animation: hubColIn 500ms cubic-bezier(0.22, 1, 0.36, 1) calc(70ms + var(--stagger, 0) * 55ms) backwards;
  transition:
    background 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.28s ease;
}

/* 悬停时顶部滑出冰蓝流光线条 */
.pillar-col::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 0;
  width: 0;
  height: 2px;
  background: linear-gradient(90deg, #38bdf8, #a5b4fc);
  box-shadow: 0 0 14px rgba(56, 189, 248, 0.75);
  transition: width 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.pillar-col:hover {
  transform: translateY(-4px);
  background: linear-gradient(
    180deg,
    rgba(56, 189, 248, 0.09) 0%,
    rgba(15, 23, 42, 0.22) 100%
  );
  backdrop-filter: blur(12px);
}

.pillar-col:active {
  transform: translateY(-1px) scale(0.985);
  transition-duration: 0.1s;
}

.pillar-col:hover::before {
  width: 100%;
}

.col-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 24px;
}

.col-num {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 28px;
  font-weight: 300;
  color: rgba(125, 211, 252, 0.42);
  line-height: 1;
  transition: color 0.25s ease;
}

.pillar-col:hover .col-num {
  color: #7dd3fc;
}

.col-en {
  font-size: 11px;
  letter-spacing: 0.6px;
  color: rgba(148, 163, 184, 0.6);
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.col-title {
  font-size: 21px;
  font-weight: 700;
  color: #f8fafc;
  margin: 0 0 12px;
  letter-spacing: 0.2px;
}

.col-desc {
  font-size: 13.5px;
  line-height: 1.75;
  color: rgba(203, 213, 225, 0.76);
  margin: 0 0 28px;
  flex: 1;
}

.col-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: rgba(125, 211, 252, 0.78);
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.col-arrow {
  transition: transform 0.22s ease;
}

.pillar-col:hover .col-footer {
  color: #7dd3fc;
}

.pillar-col:hover .col-arrow {
  transform: translateX(5px);
}

@keyframes hubHeaderIn {
  from {
    opacity: 0;
    transform: translate3d(0, 14px, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

@keyframes hubColIn {
  from {
    opacity: 0;
    transform: translate3d(0, 20px, 0) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hub-header,
  .pillar-col {
    animation: none !important;
  }
}

/* 小屏自适应：4 栏自动退化为对称的 2×2，绝不落单 */
@media (max-width: 1080px) {
  .hub-columns.cols-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 959px) {
  .hub-canvas {
    padding: 76px 20px 124px;
    justify-content: flex-start;
  }

  .hub-columns.cols-2,
  .hub-columns.cols-3,
  .hub-columns.cols-4 {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .pillar-col {
    min-height: auto;
  }
}
</style>