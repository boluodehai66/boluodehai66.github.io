#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const LUOGU_DIR = path.join(ROOT_DIR, 'algo', 'luogu')
const CP_SOLUTIONS_DIR = process.env.CP_SOLUTIONS_DIR || 'D:\\code\\CP-Solutions'
const CP_LUOGU_DIR = path.join(CP_SOLUTIONS_DIR, 'Luogu')

// 与 .vitepress/theme/utils/difficulty.ts 完全对齐的洛谷难度表
const DIFFICULTY_BY_NUM = {
  0: '暂无评定',
  1: '入门',
  2: '普及-',
  3: '普及/提高-',
  4: '普及+/提高',
  5: '提高+/省选-',
  6: '省选/NOI-',
  7: 'NOI/NOI+/CTSC'
}

const DIFFICULTY_ALIASES = {
  '0': '暂无评定',
  '灰': '暂无评定',
  '暂无评定': '暂无评定',
  '1': '入门',
  '红': '入门',
  '入门': '入门',
  '2': '普及-',
  '橙': '普及-',
  '普及-': '普及-',
  '3': '普及/提高-',
  '黄': '普及/提高-',
  '普及/提高-': '普及/提高-',
  '4': '普及+/提高',
  '绿': '普及+/提高',
  '普及+/提高': '普及+/提高',
  '5': '提高+/省选-',
  '蓝': '提高+/省选-',
  '提高+/省选-': '提高+/省选-',
  '6': '省选/NOI-',
  '紫': '省选/NOI-',
  '省选/NOI-': '省选/NOI-',
  '7': 'NOI/NOI+/CTSC',
  '黑': 'NOI/NOI+/CTSC',
  'noi': 'NOI/NOI+/CTSC',
  'NOI/NOI+/CTSC': 'NOI/NOI+/CTSC'
}

function printUsage() {
  console.log(`
用法：
  npm run luogu <题号或链接> [-- --title 题名] [-- --diff 难度] [-- --tags 标签1,标签2] [-- --force] [-- --offline] [-- --no-cpp]

难度快捷写法（--diff）：
  灰 / 红 / 橙 / 黄 / 绿 / 蓝 / 紫 / 黑  或  1~7  或  入门 / 普及- / 普及/提高- / 普及+/提高 / 提高+/省选- / 省选/NOI- / NOI/NOI+/CTSC

示例：
  npm run luogu P1048
  npm run luogu 1048 -- --title 采药 --diff 橙 --tags 背包,DP
  npm run luogu https://www.luogu.com.cn/problem/P1048
  npm run luogu B2002 -- --diff 红 --tags 模拟
  npm run luogu P1048 -- --force    # 覆盖已存在的同名文件
  npm run luogu P1048 -- --no-cpp   # 仅生成博客 .md，不在 CP-Solutions 生成 .cpp
`)
}

function parseProblemInput(raw) {
  const input = raw.trim()

  // 支持完整链接：https://www.luogu.com.cn/problem/P1048
  const urlMatch = input.match(/luogu\.com\.cn\/problem\/([A-Za-z0-9_]+)/i)
  if (urlMatch) {
    return normalizePid(urlMatch[1])
  }

  // 支持纯数字默认补 P，如 1048 -> P1048
  if (/^\d+$/.test(input)) {
    return `P${input}`
  }

  // 支持 P1048 / B2002 / CF1690D / AT_abc100_a / SP1 / UVA100 / U12345 / T12345
  const idMatch = input.match(/^(?:luogu[-_\s]?)?([A-Za-z]{1,4}[_-]?[A-Za-z0-9_]+)$/i)
  if (idMatch) {
    return normalizePid(idMatch[1])
  }

  return null
}

function normalizePid(rawPid) {
  const pid = rawPid.trim()
  // AT_xxx 保留下划线后的原始大小写习惯，仅前缀大写；其余常见题号全大写
  if (/^at_/i.test(pid)) {
    return 'AT_' + pid.slice(3)
  }
  return pid.toUpperCase()
}

function normalizeDifficulty(raw) {
  if (raw === undefined || raw === null || raw === '') return ''
  const key = String(raw).trim()
  return DIFFICULTY_ALIASES[key] || DIFFICULTY_ALIASES[key.toLowerCase()] || key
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

async function fetchLuoguProblem(pid, timeoutMs = 6000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`https://www.luogu.com.cn/problem/${encodeURIComponent(pid)}?_contentOnly=1`, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'boluodehai66-blog-luogu-fetcher/1.0',
        Accept: 'application/json'
      }
    })
    if (!res.ok) return null
    const contentType = res.headers.get('content-type') || ''
    if (!contentType.includes('json')) return null
    const json = await res.json()
    if (json?.code !== 200 || !json?.currentData?.problem) return null
    const p = json.currentData.problem
    return {
      title: typeof p.title === 'string' ? p.title.trim() : '',
      difficulty: typeof p.difficulty === 'number' ? DIFFICULTY_BY_NUM[p.difficulty] || '' : '',
      description: typeof p.description === 'string' ? p.description.trim() : '',
      inputFormat: typeof p.inputFormat === 'string' ? p.inputFormat.trim() : '',
      outputFormat: typeof p.outputFormat === 'string' ? p.outputFormat.trim() : '',
      samples: Array.isArray(p.samples) ? p.samples : [],
      hint: typeof p.hint === 'string' ? p.hint.trim() : ''
    }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function buildMarkdown({ pid, title, difficulty, tags, link, fetched }) {
  const lines = [
    '---',
    'layout: problem',
    `id: ${pid}`,
    `title: ${yamlQuoteIfNeeded(title)}`,
    'platform: Luogu'
  ]

  if (difficulty) lines.push(`difficulty: ${yamlQuoteIfNeeded(difficulty)}`)
  lines.push(`tags: [${tags.join(', ')}]`)
  lines.push('status: AC')
  lines.push(`link: ${link}`)
  lines.push(`date: ${todayStr()}`)
  lines.push('summary: TODO：一句话概括本题核心思路')
  lines.push('---', '')

  lines.push(`# ${pid} ${title}`, '', '## 题目描述', '')
  if (fetched?.description) {
    lines.push(fetched.description, '')
  } else {
    lines.push('<!-- 在这里简述题意、数据范围与样例，可直接写 LaTeX 公式如 $1 \\le n \\le 10^5$ -->', '')
  }

  if (fetched?.inputFormat) {
    lines.push('## 输入格式', '', fetched.inputFormat, '')
  }
  if (fetched?.outputFormat) {
    lines.push('## 输出格式', '', fetched.outputFormat, '')
  }

  if (fetched?.samples?.length) {
    fetched.samples.forEach((pair, idx) => {
      const inp = String(pair?.[0] ?? '').trimEnd()
      const out = String(pair?.[1] ?? '').trimEnd()
      lines.push(
        `### 样例输入 #${idx + 1}`,
        '',
        '```text',
        inp || 'TODO',
        '```',
        '',
        `### 样例输出 #${idx + 1}`,
        '',
        '```text',
        out || 'TODO',
        '```',
        ''
      )
    })
  } else {
    lines.push(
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
      ''
    )
  }

  if (fetched?.hint) {
    lines.push('## 说明/提示', '', fetched.hint, '')
  }

  lines.push(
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
    '    // TODO: 写完 AC 后运行 npm run luogu:sync 自动同步代码',
    '    return 0;',
    '}',
    '```',
    ''
  )

  return lines.join('\n')
}

function buildCppTemplate({ pid, title, difficulty, tags, link }) {
  const levelStr = difficulty || '待评级'
  const tagsStr = tags.length ? tags.join(' / ') : '待补充'

  return [
    '/**',
    ` * Problem: Luogu ${pid} - ${title}`,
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
    '    // cin >> t;',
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
  let cliTitle = ''
  let cliDiff = ''
  let forceOverwrite = false
  let offline = false
  let noCpp = false
  const extraTags = []

  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a === '--force') {
      forceOverwrite = true
    } else if (a === '--offline') {
      offline = true
    } else if (a === '--no-cpp') {
      noCpp = true
    } else if ((a === '--title' || a === '-t') && args[i + 1]) {
      cliTitle = args[++i].trim()
    } else if ((a === '--diff' || a === '--difficulty' || a === '-d') && args[i + 1]) {
      cliDiff = args[++i].trim()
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

  const pid = parseProblemInput(rawTarget)
  if (!pid) {
    console.error(`❌ 无法识别洛谷题号或链接：${rawTarget}`)
    printUsage()
    process.exit(1)
  }

  const fileName = `${pid}.md`
  const filePath = path.join(LUOGU_DIR, fileName)
  const link = `https://www.luogu.com.cn/problem/${pid}`

  if (fs.existsSync(filePath) && !forceOverwrite) {
    console.error(`⚠️ 文件已存在：algo/luogu/${fileName}`)
    console.error('   如需覆盖请加上 -- --force 参数。')
    process.exit(1)
  }

  let fetched = null
  if (!offline && !cliTitle) {
    fetched = await fetchLuoguProblem(pid)
    if (fetched?.title) {
      console.log(`✅ 已获取洛谷题目信息：${pid} - ${fetched.title}`)
      if (fetched.difficulty) console.log(`   难度：${fetched.difficulty}`)
    } else {
      console.log(`ℹ️ 洛谷未直接返回公开 JSON，已按标准模板生成（也可用 -- --title 题名 --diff 橙 指定）。`)
    }
  }

  const title = cliTitle || fetched?.title || pid
  const difficulty = normalizeDifficulty(cliDiff) || fetched?.difficulty || ''
  const tags = Array.from(new Set(extraTags))

  const content = buildMarkdown({
    pid,
    title,
    difficulty,
    tags,
    link,
    fetched
  })

  fs.mkdirSync(LUOGU_DIR, { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')

  let cppCreatedPath = ''
  let cppStatus = ''
  if (!noCpp) {
    if (fs.existsSync(CP_SOLUTIONS_DIR)) {
      const cppFileName = `${pid}.cpp`
      const cppFilePath = path.join(CP_LUOGU_DIR, cppFileName)
      if (!fs.existsSync(cppFilePath) || forceOverwrite) {
        fs.mkdirSync(CP_LUOGU_DIR, { recursive: true })
        const cppContent = buildCppTemplate({
          pid,
          title,
          difficulty,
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

  console.log(`\n🎉 已生成复盘模板：algo/luogu/${fileName}`)
  if (cppCreatedPath) {
    console.log(`💻 已生成代码模板：${cppCreatedPath}`)
  } else if (cppStatus) {
    console.log(cppStatus)
  }
  console.log(`   难度：${difficulty || '待补充'}`)
  console.log(`   标签：[${tags.join(', ') || '待补充'}]`)
  console.log(`   原题：${link}`)
  console.log(`   刷完 AC 后运行：npm run luogu:sync ${pid}  （自动把代码同步进博客 .md）`)
}

main()
