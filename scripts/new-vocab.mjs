#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const VOCAB_DIR = path.join(ROOT_DIR, 'english', 'vocab')
const DICT_CACHE_DIR = path.join(ROOT_DIR, '.vitepress', 'cache', 'vocab-dicts')
const POLYSEMY_PATH = path.join(__dirname, 'kaoyan-polysemy.json')
const NETEM_CACHE_FILE = 'netem_full_list.json'
const NETEM_CDN_URL =
  'https://cdn.jsdelivr.net/gh/exam-data/NETEMVocabulary@master/netem_full_list.json'

const DICT_SOURCES = [
  { file: 'KaoYan_3_T.json', label: '考研' },
  { file: 'CET6_T.json', label: '六级' },
  { file: 'CET4_T.json', label: '四级' },
  { file: 'IELTS_3_T.json', label: '雅思' },
  { file: 'TOEFL_3_T.json', label: '托福' },
  { file: 'GRE_3_T.json', label: 'GRE' }
]

const DICT_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/RealKai42/qwerty-learner@master/public/dicts/'

function printUsage() {
  console.log(`
用法：
  npm run vocab -- <单元号> <单词1> <单词2> ...
  npm run vocab -- --unit <单元号> --words "word1, word2, ..." [选项]
  npm run vocab -- --unit <单元号> --file <words.txt|words.csv> [选项]
  npm run vocab -- --sync-dicts

常用示例：
  npm run vocab -- 1 mitigate harbor ubiquitous
  npm run vocab -- --unit 1 --words "mitigate, harbor, pragmatic"
  npm run vocab -- --unit 3 --file my-words.txt --tags "高频词,熟词僻义"
  npm run vocab -- --unit 1 --book "红宝书 · 基础词" --words "abandon, abstract"
  npm run vocab -- --slug 2024-eng1-t1 --unit "2024 T1" --book "考研真题" --words "pragmatic, vulnerable"
  npm run vocab -- --sync-dicts     # 手动重新下载/更新本地开源词库缓存

选项：
  --unit, -u      单元编号或名称（如 1、03、Unit 5）
  --words, -w     逗号/空格分隔的英文单词列表
  --file, -f      从 TXT / CSV 文件批量导入单词
  --book, -b      词书来源（默认：红宝书 · 必考词）
  --title, -t     自定义文章标题（默认自动按词书与单元生成）
  --slug          自定义文件名（不含 .md，默认 unit-01 等）
  --tags          标签，逗号分隔（如：高频词,熟词僻义）
  --summary       单元摘要说明
  --force         覆盖已存在的同名单元文件（默认存在时自动去重追加新词）
  --offline       仅查本地离线词库，不请求在线词典兜底
  --sync-dicts    下载/刷新本地开源词库到 .vitepress/cache/vocab-dicts/
`)
}

function getLocalDateString() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseArgs(argv) {
  const opts = {
    unit: '',
    words: [],
    file: '',
    book: '红宝书 · 必考词',
    title: '',
    slug: '',
    tags: [],
    summary: '',
    force: false,
    offline: false,
    syncDicts: false,
    help: false
  }

  const positional = []

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') {
      opts.help = true
    } else if (arg === '--force') {
      opts.force = true
    } else if (arg === '--offline') {
      opts.offline = true
    } else if (arg === '--sync-dicts') {
      opts.syncDicts = true
    } else if ((arg === '--unit' || arg === '-u') && argv[i + 1]) {
      opts.unit = argv[++i].trim()
    } else if ((arg === '--words' || arg === '-w') && argv[i + 1]) {
      const raw = argv[++i]
      opts.words.push(
        ...raw
          .split(/[,，;；\n]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    } else if ((arg === '--file' || arg === '-f') && argv[i + 1]) {
      opts.file = argv[++i].trim()
    } else if ((arg === '--book' || arg === '-b') && argv[i + 1]) {
      opts.book = argv[++i].trim()
    } else if ((arg === '--title' || arg === '-t') && argv[i + 1]) {
      opts.title = argv[++i].trim()
    } else if (arg === '--slug' && argv[i + 1]) {
      opts.slug = argv[++i].trim()
    } else if (arg === '--tags' && argv[i + 1]) {
      opts.tags.push(
        ...argv[++i]
          .split(/[,，、]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    } else if (arg === '--summary' && argv[i + 1]) {
      opts.summary = argv[++i].trim()
    } else if (!arg.startsWith('-')) {
      positional.push(arg)
    }
  }

  if (!opts.unit && positional.length > 0 && /^(?:unit[-_\s]*)?\d+$/i.test(positional[0])) {
    opts.unit = positional.shift()
  }

  for (const token of positional) {
    opts.words.push(
      ...token
        .split(/[,，;；]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  }

  return opts
}

function escapeCell(text) {
  return String(text || '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .trim()
}

function parseCsvLine(line) {
  const result = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim())
  return result
}

function parseWordFile(filePath) {
  const resolved = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(process.cwd(), filePath)

  if (!fs.existsSync(resolved)) {
    throw new Error(`找不到词表文件：${resolved}`)
  }

  const raw = fs.readFileSync(resolved, 'utf8').replace(/^\uFEFF/, '')
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const isCsv = resolved.toLowerCase().endsWith('.csv')
  const entries = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('#') || line.startsWith('//')) continue

    if (isCsv) {
      const cols = parseCsvLine(line)
      if (i === 0 && /^(word|单词|english)$/i.test(cols[0])) continue
      if (!cols[0]) continue
      entries.push({
        word: cols[0],
        meaning: cols[1] || '',
        note: cols[2] || ''
      })
      continue
    }

    // 支持 "word | meaning | note" 或 Tab 分隔
    if (line.includes('|') || line.includes('\t')) {
      const parts = line
        .split(line.includes('|') ? '|' : '\t')
        .map((s) => s.trim())
      if (!parts[0]) continue
      entries.push({
        word: parts[0],
        meaning: parts[1] || '',
        note: parts[2] || ''
      })
      continue
    }

    // 支持 "mitigate 缓和，减轻" 或纯英文单词（允许短语）
    const zhMatch = line.match(/^([A-Za-z][A-Za-z\s'-]*?)\s+([^\x00-\x7F].*)$/)
    if (zhMatch) {
      entries.push({
        word: zhMatch[1].trim(),
        meaning: zhMatch[2].trim(),
        note: ''
      })
    } else {
      entries.push({ word: line, meaning: '', note: '' })
    }
  }

  return entries
}

async function syncDictionaries(force = false) {
  fs.mkdirSync(DICT_CACHE_DIR, { recursive: true })
  let downloaded = 0
  for (const src of DICT_SOURCES) {
    const dest = path.join(DICT_CACHE_DIR, src.file)
    if (!force && fs.existsSync(dest)) continue
    const url = DICT_CDN_BASE + src.file
    console.log(`[vocab] 正在下载开源词库 ${src.file} (${src.label})...`)
    const res = await fetch(url)
    if (!res.ok) {
      console.warn(`[vocab] 下载 ${src.file} 失败: HTTP ${res.status}`)
      continue
    }
    const text = await res.text()
    JSON.parse(text)
    fs.writeFileSync(dest, text, 'utf8')
    downloaded++
  }

  const netemDest = path.join(DICT_CACHE_DIR, NETEM_CACHE_FILE)
  if (force || !fs.existsSync(netemDest)) {
    console.log(`[vocab] 正在下载考研真题例句词库 ${NETEM_CACHE_FILE}...`)
    const res = await fetch(NETEM_CDN_URL)
    if (res.ok) {
      const text = await res.text()
      JSON.parse(text)
      fs.writeFileSync(netemDest, text, 'utf8')
      downloaded++
    } else {
      console.warn(`[vocab] 下载 ${NETEM_CACHE_FILE} 失败: HTTP ${res.status}`)
    }
  }
  return downloaded
}

function loadPolysemyMap() {
  const map = new Map()
  if (!fs.existsSync(POLYSEMY_PATH)) return map
  try {
    const raw = JSON.parse(fs.readFileSync(POLYSEMY_PATH, 'utf8'))
    for (const [word, info] of Object.entries(raw)) {
      map.set(word.toLowerCase(), info)
    }
  } catch (err) {
    console.warn(`[vocab] 读取熟词生义词典失败: ${err.message}`)
  }
  return map
}

function loadNetemMap() {
  const map = new Map()
  const p = path.join(DICT_CACHE_DIR, NETEM_CACHE_FILE)
  if (!fs.existsSync(p)) return map
  try {
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'))
    const list = Array.isArray(raw) ? raw : Object.values(raw)[0] || []
    for (const item of list) {
      const word = String(item['单词'] || '').trim().toLowerCase()
      if (!word) continue
      const record = {
        phonetic: String(item['英式音标'] || '').split(';')[0].trim(),
        def: String(item['释义'] || '').trim(),
        examCount: Number(item['真题次数'] || 0),
        example: String(item['例句'] || '').trim(),
        exampleTrans: String(item['例句翻译'] || '').trim(),
        exampleSource: String(item['例句来源'] || '').trim()
      }
      if (!map.has(word)) map.set(word, record)
      const alt = String(item['其他拼写'] || '').trim()
      if (alt) {
        for (const a of alt.split(/[,，;；/\s]+/)) {
          const k = a.trim().toLowerCase()
          if (k && !map.has(k)) map.set(k, record)
        }
      }
    }
  } catch (err) {
    console.warn(`[vocab] 读取考研真题例句词库失败: ${err.message}`)
  }
  return map
}

function shortenExamSource(raw) {
  if (!raw) return ''
  return raw
    .replace(/^真题\s*/, '')
    .replace(/英语一/g, '英一')
    .replace(/英语二/g, '英二')
    .replace(/·第\d+题.*$/, '')
    .replace(/·完形原句.*$/, '·完形')
    .replace(/·cloze.*/i, '·完形')
    .trim()
}

async function loadLocalDictionary(offline) {
  const hasAnyCache = DICT_SOURCES.some((s) =>
    fs.existsSync(path.join(DICT_CACHE_DIR, s.file))
  )

  if (!hasAnyCache && !offline) {
    await syncDictionaries(false)
  }

  const dictMap = new Map()
  for (const src of DICT_SOURCES) {
    const p = path.join(DICT_CACHE_DIR, src.file)
    if (!fs.existsSync(p)) continue
    try {
      const arr = JSON.parse(fs.readFileSync(p, 'utf8'))
      for (const item of arr) {
        const key = String(item.name || '').trim().toLowerCase()
        if (!key) continue
        if (!dictMap.has(key)) {
          dictMap.set(key, {
            word: String(item.name || '').trim(),
            usphone: String(item.usphone || '').trim(),
            ukphone: String(item.ukphone || '').trim(),
            trans: Array.isArray(item.trans)
              ? item.trans.map((t) => String(t).trim()).filter(Boolean)
              : [],
            source: src.label
          })
        }
      }
    } catch (err) {
      console.warn(`[vocab] 读取本地词库 ${src.file} 失败: ${err.message}`)
    }
  }

  return dictMap
}

function formatPhonetic(raw) {
  const clean = String(raw || '').trim().replace(/^\/|\/$/g, '')
  return clean ? `/${clean}/` : ''
}

function formatMeaning(transList) {
  if (!transList || !transList.length) return ''
  const cleaned = transList
    .map((t) =>
      String(t || '')
        .replace(/\s*[<>]\s*/g, '')
        .replace(/\s+[A-Z](?=[；;，,]|$)/g, '')
        .replace(/\s*[,，;；、]+$/, '')
        .trim()
    )
    .filter(Boolean)

  const uniqueParts = []
  const seen = new Set()
  for (const seg of cleaned.join('；').split('；')) {
    const s = seg.trim()
    if (s && !seen.has(s)) {
      seen.add(s)
      uniqueParts.push(s)
    }
  }
  return uniqueParts.join('；')
}

async function lookupOnlineFallback(word) {
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal: AbortSignal.timeout(4000) }
    )
    if (!res.ok) return null
    const data = await res.json()
    const first = Array.isArray(data) ? data[0] : null
    if (!first) return null

    const phonetic =
      first.phonetic ||
      (Array.isArray(first.phonetics)
        ? first.phonetics.find((p) => p.text)?.text || ''
        : '')

    const meanings = []
    if (Array.isArray(first.meanings)) {
      for (const m of first.meanings.slice(0, 2)) {
        const pos = m.partOfSpeech ? `\`${m.partOfSpeech}\`` : ''
        const def = m.definitions?.[0]?.definition || ''
        if (def) meanings.push(`${pos} ${def}`.trim())
      }
    }

    return {
      phonetic: formatPhonetic(phonetic),
      meaning: meanings.join('；')
    }
  } catch {
    return null
  }
}

async function resolveEntries(rawEntries, dictMap, polysemyMap, netemMap, offline) {
  const seen = new Set()
  const resolved = []
  let polysemyHits = 0

  for (const entry of rawEntries) {
    const cleanWord = entry.word.trim()
    if (!cleanWord) continue
    const key = cleanWord.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    const local = dictMap.get(key)
    const poly = polysemyMap.get(key)
    const netem = netemMap.get(key)

    let phonetic = ''
    let meaning = entry.meaning.trim()
    const noteParts = []

    if (entry.note.trim()) {
      noteParts.push(entry.note.trim())
    }

    if (local) {
      phonetic = formatPhonetic(local.usphone || local.ukphone)
      if (!meaning) {
        meaning = formatMeaning(local.trans)
      }
    }

    if (netem) {
      if (!phonetic && netem.phonetic) {
        phonetic = formatPhonetic(netem.phonetic)
      }
      if (!meaning && netem.def) {
        meaning = netem.def
      }
    }

    if (!local && !netem && !offline) {
      const online = await lookupOnlineFallback(cleanWord)
      if (online) {
        phonetic = online.phonetic
        if (!meaning) meaning = online.meaning
      }
    }

    if (poly) {
      polysemyHits++
      const coll = poly.collocation ? `；\`${poly.collocation}\`` : ''
      noteParts.push(`⚠️ **熟词生义**：${poly.rare}（熟义：${poly.familiar}）${coll}`)
    }

    if (netem) {
      const freqTag = netem.examCount > 0 ? `真题×${netem.examCount}` : ''
      const srcTag = shortenExamSource(netem.exampleSource)
      const metaLabel = [freqTag, srcTag].filter(Boolean).join(' · ')
      if (netem.example) {
        let snippet = netem.example
        if (snippet.length > 130) {
          snippet = snippet.slice(0, 128).replace(/\s+\S*$/, '').trim() + '...'
        }
        noteParts.push(
          metaLabel ? `📖 *${metaLabel}*：${snippet}` : `📖 ${snippet}`
        )
      } else if (metaLabel) {
        noteParts.push(`📌 ${metaLabel}`)
      }
    } else if (local && !poly && !entry.note.trim()) {
      const level = ['考研', '六级', '四级'].includes(local.source)
        ? `${local.source}词汇`
        : `超纲（${local.source}）`
      noteParts.push(`🏷️ ${level}`)
    }

    resolved.push({
      word: cleanWord,
      phonetic: phonetic || '—',
      meaning: meaning || '待补充释义',
      note: noteParts.length ? noteParts.join('<br>') : '—'
    })
  }

  return { resolved, polysemyHits }
}

function buildUnitMeta(opts) {
  const unitRaw = opts.unit.trim()
  const numMatch = unitRaw.match(/^(?:unit[-_\s]*)?(\d+)$/i)
  const unitNum = numMatch ? Number(numMatch[1]) : null
  const unitLabel = unitNum !== null ? `Unit ${unitNum}` : unitRaw || 'Unit 1'
  const padded = unitNum !== null ? String(unitNum).padStart(2, '0') : ''

  let slug = opts.slug.trim()
  if (!slug) {
    if (unitNum !== null) {
      const prefix = opts.book.includes('基础')
        ? 'basic-unit-'
        : opts.book.includes('超纲')
          ? 'extra-unit-'
          : opts.book.includes('真题')
            ? 'paper-unit-'
            : 'unit-'
      slug = `${prefix}${padded}`
    } else {
      slug = unitLabel
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
        .replace(/^-+|-+$/g, '')
    }
  }

  const title = opts.title.trim() || `${opts.book} ${unitLabel}`
  return { unitNum, unitLabel, slug, title }
}

function formatTableRow(item) {
  const phoneticCell = item.phonetic === '—' ? '—' : `\`${escapeCell(item.phonetic)}\``
  return `| **${escapeCell(item.word)}** | ${phoneticCell} | ${escapeCell(item.meaning)} | ${escapeCell(item.note)} |`
}

function extractExistingWords(markdown) {
  const set = new Set()
  const lines = markdown.split(/\r?\n/)
  for (const line of lines) {
    const m = line.trim().match(/^\|\s*\*\*([^|*]+)\*\*\s*\|/)
    if (m) set.add(m[1].trim().toLowerCase())
  }
  return set
}

function appendWordsToMarkdown(existingContent, items) {
  const existingSet = extractExistingWords(existingContent)
  const toAdd = items.filter((item) => !existingSet.has(item.word.toLowerCase()))
  if (!toAdd.length) {
    return { content: existingContent, addedCount: 0, skippedCount: items.length }
  }

  const newRows = toAdd.map(formatTableRow).join('\n')
  const lines = existingContent.split(/\r?\n/)
  let lastTableLine = -1
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith('|')) {
      lastTableLine = i
    }
  }

  if (lastTableLine >= 0) {
    lines.splice(lastTableLine + 1, 0, newRows)
    return {
      content: lines.join('\n'),
      addedCount: toAdd.length,
      skippedCount: items.length - toAdd.length
    }
  }

  const suffix = `\n${newRows}\n`
  return {
    content: existingContent.trimEnd() + suffix,
    addedCount: toAdd.length,
    skippedCount: items.length - toAdd.length
  }
}

function createMarkdown(meta, opts, items, polysemyHits = 0) {
  const date = getLocalDateString()
  const defaultTags = polysemyHits > 0 ? ['红宝书', '考研核心', '熟词生义'] : ['红宝书', '考研核心']
  const tags = opts.tags.length ? opts.tags : defaultTags
  const yamlTags = `[${tags.map((t) => `"${t.replace(/"/g, '\\"')}"`).join(', ')}]`
  const rows = items.map(formatTableRow).join('\n')

  const frontmatterLines = [
    '---',
    `title: ${meta.title}`,
    `unit: ${meta.unitLabel}`,
    meta.unitNum !== null ? `order: ${meta.unitNum}` : null,
    `book: ${opts.book}`,
    `date: ${date}`,
    `tags: ${yamlTags}`,
    opts.summary ? `summary: ${opts.summary}` : null,
    '---'
  ].filter(Boolean)

  return `${frontmatterLines.join('\n')}

# ${meta.title}

> 来源：${opts.book} · 更新于 ${date}

| 单词 | 音标 | 词性 & 释义 | 熟词生义 / 真题例句 / 备注 |
| :--- | :--- | :--- | :--- |
${rows}

## 复盘备注

- 易混词 / 熟词生义补充：
`
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))

  if (opts.help) {
    printUsage()
    return
  }

  if (opts.syncDicts) {
    const count = await syncDictionaries(true)
    const dictMap = await loadLocalDictionary(true)
    console.log(`[vocab] 同步完成：更新 ${count} 个词库文件，本地共收录 ${dictMap.size} 个离线词条。`)
    if (!opts.words.length && !opts.file) return
  }

  const rawEntries = []
  if (opts.file) {
    rawEntries.push(...parseWordFile(opts.file))
  }
  for (const w of opts.words) {
    rawEntries.push({ word: w, meaning: '', note: '' })
  }

  if (!rawEntries.length) {
    printUsage()
    process.exitCode = 1
    return
  }

  if (!opts.unit && !opts.slug) {
    console.error('[vocab] 请指定单元号（例如：npm run vocab -- 1 mitigate harbor）或 --slug。')
    process.exitCode = 1
    return
  }

  const dictMap = await loadLocalDictionary(opts.offline)
  const polysemyMap = loadPolysemyMap()
  const netemMap = loadNetemMap()
  console.log(
    `[vocab] 已加载本地词库：${dictMap.size} 词条 | 熟词生义：${polysemyMap.size} 条 | 真题例句库：${netemMap.size} 条`
  )

  const { resolved: items, polysemyHits } = await resolveEntries(
    rawEntries,
    dictMap,
    polysemyMap,
    netemMap,
    opts.offline
  )
  const meta = buildUnitMeta(opts)

  fs.mkdirSync(VOCAB_DIR, { recursive: true })
  const outPath = path.join(VOCAB_DIR, `${meta.slug}.md`)

  if (fs.existsSync(outPath) && !opts.force) {
    const existing = fs.readFileSync(outPath, 'utf8')
    const { content, addedCount, skippedCount } = appendWordsToMarkdown(existing, items)
    fs.writeFileSync(outPath, content, 'utf8')
    console.log(
      `[vocab] 已追加到现有单元：english/vocab/${meta.slug}.md（新增 ${addedCount} 词，跳过重复 ${skippedCount} 词，命中熟词生义 ${polysemyHits} 词）`
    )
  } else {
    const content = createMarkdown(meta, opts, items, polysemyHits)
    fs.writeFileSync(outPath, content, 'utf8')
    console.log(
      `[vocab] 已生成单元词表：english/vocab/${meta.slug}.md（共 ${items.length} 词，命中熟词生义 ${polysemyHits} 词）`
    )
  }
}

main().catch((err) => {
  console.error('[vocab] 执行失败：', err.message || err)
  process.exitCode = 1
})
