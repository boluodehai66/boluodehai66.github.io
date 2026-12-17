#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const CF_DIR = path.join(ROOT_DIR, 'algo', 'cf')
const CP_SOLUTIONS_DIR = process.env.CP_SOLUTIONS_DIR || 'D:\\code\\CP-Solutions'
const CP_CF_DIR = path.join(CP_SOLUTIONS_DIR, 'Codeforces')
const CACHE_DIR = path.join(ROOT_DIR, '.vitepress', 'cache')
const PROBLEMSET_CACHE = path.join(CACHE_DIR, 'cf-problemset.json')
const CONTESTS_CACHE = path.join(CACHE_DIR, 'cf-contests.json')
const CACHE_TTL_MS = 24 * 60 * 60 * 1000

const TAG_MAP = {
  '2-sat': '2-SAT',
  'binary search': '二分',
  bitmasks: '位运算',
  'brute force': '暴力枚举',
  'chinese remainder theorem': '中国剩余定理',
  combinatorics: '组合数学',
  'constructive algorithms': '构造',
  'data structures': '数据结构',
  'dfs and similar': 'DFS / 搜索',
  'divide and conquer': '分治',
  dp: '动态规划',
  dsu: '并查集',
  'expression parsing': '表达式解析',
  fft: '多项式 / FFT',
  flows: '网络流',
  games: '博弈论',
  geometry: '计算几何',
  'graph matchings': '图匹配',
  graphs: '图论',
  greedy: '贪心',
  hashing: '哈希',
  implementation: '模拟',
  interactive: '交互题',
  math: '数学',
  matrices: '矩阵',
  'meet-in-the-middle': '折半搜索',
  'number theory': '数论',
  probabilities: '概率期望',
  schedules: '调度',
  'shortest paths': '最短路',
  sortings: '排序',
  'string suffix structures': '后缀结构',
  strings: '字符串',
  'ternary search': '三分',
  trees: '树论',
  'two pointers': '双指针',
  '*special': 'Special',
  special: 'Special'
}

function printUsage() {
  console.log(`
用法：
  npm run cf <题号或链接> [-- --tags 标签1,标签2] [-- --refresh] [-- --force] [-- --offline] [-- --no-cpp]

示例：
  npm run cf 1690D
  npm run cf 2050c
  npm run cf https://codeforces.com/problemset/problem/1690/D
  npm run cf 1690D -- --tags 滑动窗口,前缀和
  npm run cf 2050C -- --refresh   # 强制刷新本地 CF 题库缓存
  npm run cf 1690D -- --force     # 覆盖已存在的同名文件
  npm run cf 1690D -- --no-cpp    # 仅生成博客 .md，不在 CP-Solutions 生成 .cpp
`)
}

function parseProblemInput(raw) {
  const input = raw.trim()

  // 支持原题链接格式：/problemset/problem/1690/D 或 /contest/1690/problem/D
  const urlMatch =
    input.match(/problemset\/problem\/(\d+)\/([A-Za-z]\d?)/i) ||
    input.match(/contest\/(\d+)\/problem\/([A-Za-z]\d?)/i)
  if (urlMatch) {
    return {
      contestId: Number(urlMatch[1]),
      index: urlMatch[2].toUpperCase()
    }
  }

  // 支持 1690D / CF1690D / cf-1690d / 1690_D / 1690D1
  const idMatch = input.match(/^(?:cf[-_\s]?)?(\d+)[-_\s]?([A-Za-z]\d?)$/i)
  if (idMatch) {
    return {
      contestId: Number(idMatch[1]),
      index: idMatch[2].toUpperCase()
    }
  }

  return null
}

function readValidCache(cachePath) {
  try {
    if (!fs.existsSync(cachePath)) return null
    const stat = fs.statSync(cachePath)
    if (Date.now() - stat.mtimeMs > CACHE_TTL_MS) return null
    return JSON.parse(fs.readFileSync(cachePath, 'utf8'))
  } catch {
    return null
  }
}

function writeCache(cachePath, data) {
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true })
    fs.writeFileSync(cachePath, JSON.stringify(data), 'utf8')
  } catch {
    // 缓存写入失败不影响主流程
  }
}

async function fetchJsonWithTimeout(url, timeoutMs = 12000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'boluodehai66-blog-cf-fetcher/1.0' }
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    const json = await res.json()
    if (json.status !== 'OK') {
      throw new Error(json.comment || 'Codeforces API returned non-OK status')
    }
    return json.result
  } finally {
    clearTimeout(timer)
  }
}

async function getProblemInfo(contestId, index, forceRefresh) {
  let problems = forceRefresh ? null : readValidCache(PROBLEMSET_CACHE)
  if (!problems) {
    console.log('⏳ 正在从 Codeforces API 拉取题库数据（首次约 1–3 秒，之后 24 小时内走本地缓存）...')
    const result = await fetchJsonWithTimeout('https://codeforces.com/api/problemset.problems')
    problems = result.problems || []
    writeCache(PROBLEMSET_CACHE, problems)
  }

  let found = problems.find(
    (p) => Number(p.contestId) === contestId && String(p.index).toUpperCase() === index
  )

  // 若本地缓存未命中（可能是刚结束的新场次），自动联网刷新一次重试
  if (!found && !forceRefresh) {
    console.log('🔄 本地缓存未找到该题，正在刷新最新 Codeforces 题库...')
    const result = await fetchJsonWithTimeout('https://codeforces.com/api/problemset.problems')
    problems = result.problems || []
    writeCache(PROBLEMSET_CACHE, problems)
    found = problems.find(
      (p) => Number(p.contestId) === contestId && String(p.index).toUpperCase() === index
    )
  }

  let contestName = ''
  try {
    let contests = forceRefresh ? null : readValidCache(CONTESTS_CACHE)
    if (!contests) {
      contests = await fetchJsonWithTimeout('https://codeforces.com/api/contest.list?gym=false', 10000)
      writeCache(CONTESTS_CACHE, contests)
    }
    const c = contests.find((item) => Number(item.id) === contestId)
    if (c?.name) contestName = c.name
  } catch {
    // 场次名拉取失败可忽略
  }

  return { problem: found || null, contestName }
}

function mapTags(rawTags, extraTags) {
  const seen = new Set()
  const out = []
  const push = (t) => {
    const clean = String(t).trim()
    if (clean && !seen.has(clean)) {
      seen.add(clean)
      out.push(clean)
    }
  }
  for (const t of extraTags) push(t)
  for (const t of rawTags || []) {
    const key = String(t).toLowerCase().trim()
    push(TAG_MAP[key] || t)
  }
  return out
}

function todayStr() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function yamlQuoteIfNeeded(str) {
  if (!str) return '""'
  if (/[:#\[\]{},&*!|>'"%@`]/.test(str)) {
    return JSON.stringify(str)
  }
  return str
}

function buildMarkdown({
  contestId,
  index,
  title,
  contestName,
  rating,
  tags,
  link
}) {
  const id = `CF ${contestId}${index}`
  const lines = [
    '---',
    'layout: problem',
    `id: ${id}`,
    `title: ${yamlQuoteIfNeeded(title)}`,
    'platform: Codeforces'
  ]

  if (contestName) lines.push(`contest: ${yamlQuoteIfNeeded(contestName)}`)
  if (typeof rating === 'number') lines.push(`rating: ${rating}`)
  lines.push(`tags: [${tags.join(', ')}]`)
  lines.push('status: AC')
  lines.push(`link: ${link}`)
  lines.push(`date: ${todayStr()}`)
  lines.push('summary: TODO：一句话概括本题核心思路')
  lines.push('---', '')

  lines.push(
    '## 题目描述',
    '',
    '<!-- 在这里简述题意、数据范围与样例，可直接写 LaTeX 公式如 $1 \\le n \\le 2 \\cdot 10^5$ -->',
    '',
    '### 样例输入',
    '',
    '```text',
    'TODO',
    '```',
    '',
    '### 样例输出',
    '',
    '```text',
    'TODO',
    '```',
    '',
    '## 思路复盘',
    '',
    '### 核心转化（Observation）',
    '',
    '<!-- 记录当时的思维卡点、关键性质与推导过程 -->',
    '',
    '### 复杂度分析',
    '',
    '- **时间复杂度**：$O(\\dots)$',
    '- **空间复杂度**：$O(\\dots)$',
    '',
    '## 代码实现',
    '',
    '### solution.cpp',
    '',
    '```cpp',
    '#include <bits/stdc++.h>',
    'using namespace std;',
    '',
    'int main() {',
    '    ios::sync_with_stdio(false);',
    '    cin.tie(nullptr);',
    '',
    '    // TODO: 粘贴你的 AC 代码',
    '    return 0;',
    '}',
    '```',
    ''
  )

  return lines.join('\n')
}

function buildCppTemplate({ contestId, index, title, rating, tags, link }) {
  const id = `${contestId}${index}`
  const levelStr = typeof rating === 'number' ? String(rating) : 'Unrated'
  const tagsStr = tags.length ? tags.join(' / ') : '待补充'

  return [
    '/**',
    ` * Problem: Codeforces ${id} - ${title}`,
    ` * Link:    ${link}`,
    ` * Level:   ${levelStr}`,
    ` * Tags:    ${tagsStr}`,
    ' *',
    ' * Trap:    ',
    ' * Idea:    ',
    ' */',
    '#include <bits/stdc++.h>',
    'using namespace std;',
    'using i64 = long long;',
    '',
    'void solve() {',
    '    ',
    '}',
    '',
    'int main() {',
    '    ios::sync_with_stdio(false);',
    '    cin.tie(nullptr);',
    '',
    '    int t = 1;',
    '    cin >> t;',
    '    while (t--) {',
    '        solve();',
    '    }',
    '    return 0;',
    '}',
    ''
  ].join('\n')
}

async function main() {
  const args = process.argv.slice(2)
  if (!args.length || args.includes('-h') || args.includes('--help')) {
    printUsage()
    process.exit(0)
  }

  let rawTarget = ''
  let forceRefresh = false
  let forceOverwrite = false
  let offline = false
  let noCpp = false
  const extraTags = []

  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a === '--refresh') {
      forceRefresh = true
    } else if (a === '--force') {
      forceOverwrite = true
    } else if (a === '--offline') {
      offline = true
    } else if (a === '--no-cpp') {
      noCpp = true
    } else if (a === '--tags' && args[i + 1]) {
      extraTags.push(
        ...args[++i]
          .split(/[,，、]/)
          .map((t) => t.trim())
          .filter(Boolean)
      )
    } else if (!a.startsWith('-') && !rawTarget) {
      rawTarget = a
    }
  }

  const parsed = parseProblemInput(rawTarget)
  if (!parsed) {
    console.error(`❌ 无法识别题号或链接：${rawTarget}`)
    printUsage()
    process.exit(1)
  }

  const { contestId, index } = parsed
  const fileName = `CF${contestId}${index}.md`
  const filePath = path.join(CF_DIR, fileName)
  const link = `https://codeforces.com/problemset/problem/${contestId}/${index}`

  if (fs.existsSync(filePath) && !forceOverwrite) {
    console.error(`⚠️ 文件已存在：algo/cf/${fileName}`)
    console.error('   如需覆盖请加上 -- --force 参数。')
    process.exit(1)
  }

  let title = `Problem ${contestId}${index}`
  let rating = undefined
  let contestName = ''
  let rawTags = []

  if (!offline) {
    try {
      const { problem, contestName: cName } = await getProblemInfo(
        contestId,
        index,
        forceRefresh
      )
      contestName = cName
      if (problem) {
        title = problem.name || title
        if (typeof problem.rating === 'number') rating = problem.rating
        rawTags = problem.tags || []
        console.log(`✅ 已获取官方信息：CF ${contestId}${index} - ${title}`)
        if (contestName) console.log(`   场次：${contestName}`)
        console.log(`   Rating：${rating ?? '暂无官方评级'}`)
      } else {
        console.warn(`⚠️ Codeforces API 中未找到 CF ${contestId}${index}，已按默认模板生成。`)
      }
    } catch (err) {
      console.warn(`⚠️ 无法连接 Codeforces API（${err.message}），已降级为离线模板生成。`)
    }
  }

  const tags = mapTags(rawTags, extraTags)
  const content = buildMarkdown({
    contestId,
    index,
    title,
    contestName,
    rating,
    tags,
    link
  })

  fs.mkdirSync(CF_DIR, { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')

  let cppCreatedPath = ''
  let cppStatus = ''
  if (!noCpp) {
    if (fs.existsSync(CP_SOLUTIONS_DIR)) {
      const cppFileName = `CF${contestId}${index}.cpp`
      const cppFilePath = path.join(CP_CF_DIR, cppFileName)
      if (!fs.existsSync(cppFilePath) || forceOverwrite) {
        fs.mkdirSync(CP_CF_DIR, { recursive: true })
        const cppContent = buildCppTemplate({
          contestId,
          index,
          title,
          rating,
          tags,
          link
        })
        fs.writeFileSync(cppFilePath, cppContent, 'utf8')
        cppCreatedPath = cppFilePath
      } else {
        cppStatus = `ℹ️ 代码文件已存在，已保留：${cppFilePath}`
      }
    } else {
      cppStatus = `⚠️ 未找到 CP-Solutions 仓库目录（${CP_SOLUTIONS_DIR}），跳过 .cpp 生成。`
    }
  }

  console.log(`\n🎉 已生成复盘模板：algo/cf/${fileName}`)
  if (cppCreatedPath) {
    console.log(`💻 已生成代码模板：${cppCreatedPath}`)
  } else if (cppStatus) {
    console.log(cppStatus)
  }
  console.log(`   标签：[${tags.join(', ') || '待补充'}]`)
  console.log(`   原题：${link}`)
  console.log(`   刷完 AC 后运行：npm run cf:sync ${contestId}${index}  （自动把代码同步进博客 .md）`)
}

main()
