#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const CF_DIR = path.join(ROOT_DIR, 'algo', 'cf')
const CP_SOLUTIONS_DIR = process.env.CP_SOLUTIONS_DIR || 'D:\\code\\CP-Solutions'
const CP_CF_DIR = path.join(CP_SOLUTIONS_DIR, 'Codeforces')

function printUsage() {
  console.log(`
用法：
  npm run cf:sync                 # 同步所有已有对应 .cpp 的 CF 题解到博客 .md
  npm run cf:sync <题号...>       # 同步指定的一道或多道题
  npm run cf:sync -- --dry-run    # 预览变更，不写入文件
  npm run cf:sync -- --keep-header # 保留 .cpp 顶部的 /** Problem: ... */ 注释头

示例：
  npm run cf:sync 1849B
  npm run cf:sync CF1849B 1744C
  npm run cf:sync
`)
}

function parseProblemId(raw) {
  const input = raw.trim()
  const urlMatch =
    input.match(/problemset\/problem\/(\d+)\/([A-Za-z]\d?)/i) ||
    input.match(/contest\/(\d+)\/problem\/([A-Za-z]\d?)/i)
  if (urlMatch) {
    return `${urlMatch[1]}${urlMatch[2].toUpperCase()}`
  }

  const idMatch = input.match(/^(?:cf[-_\s]?)?(\d+)[-_\s]?([A-Za-z]\d?)(?:\.(?:md|cpp))?$/i)
  if (idMatch) {
    return `${idMatch[1]}${idMatch[2].toUpperCase()}`
  }

  return null
}

function findCppFile(id) {
  if (!fs.existsSync(CP_CF_DIR)) return null
  const files = fs.readdirSync(CP_CF_DIR)
  const wanted = new Set([`cf${id.toLowerCase()}.cpp`, `${id.toLowerCase()}.cpp`])
  const matched = files.find((f) => wanted.has(f.toLowerCase()))
  return matched ? path.join(CP_CF_DIR, matched) : null
}

function prepareCppCode(rawCpp, keepHeader) {
  let code = rawCpp.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  if (!keepHeader) {
    // 仅剥离 TEMPLATE.cpp 生成的顶部 /** Problem: ... */ 块注释，保留代码内部注释
    code = code.replace(/^\/\*\*[\s\S]*?Problem:[\s\S]*?\*\/\s*\n+/, '')
  }
  return code.trimEnd()
}

function replaceFirstCppBlockInCodeSection(mdContent, newCode) {
  const eol = mdContent.includes('\r\n') ? '\r\n' : '\n'
  const normalized = mdContent.replace(/\r\n/g, '\n')
  const codeSectionIdx = normalized.search(/^##\s+代码实现(?:\s|$)/m)

  const newFence = `\`\`\`cpp\n${newCode}\n\`\`\``

  if (codeSectionIdx === -1) {
    const appended = `${normalized.trimEnd()}\n\n## 代码实现\n\n### solution.cpp\n\n${newFence}\n`
    return {
      updated: eol === '\r\n' ? appended.replace(/\n/g, '\r\n') : appended,
      changed: true
    }
  }

  const before = normalized.slice(0, codeSectionIdx)
  const section = normalized.slice(codeSectionIdx)
  const fenceRegex = /```(?:cpp|c\+\+)\n[\s\S]*?```/

  let nextSection
  if (fenceRegex.test(section)) {
    nextSection = section.replace(fenceRegex, () => newFence)
  } else {
    nextSection = `${section.trimEnd()}\n\n### solution.cpp\n\n${newFence}\n`
  }

  const nextNormalized = before + nextSection
  const changed = nextNormalized !== normalized
  const updated = eol === '\r\n' ? nextNormalized.replace(/\n/g, '\r\n') : nextNormalized
  return { updated, changed }
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('-h') || args.includes('--help')) {
    printUsage()
    process.exit(0)
  }

  const dryRun = args.includes('--dry-run')
  const keepHeader = args.includes('--keep-header')
  const rawTargets = args.filter((a) => !a.startsWith('-'))

  if (!fs.existsSync(CP_CF_DIR)) {
    console.error(`❌ 未找到代码目录：${CP_CF_DIR}`)
    console.error('   请确认 CP-Solutions 仓库已克隆，或通过环境变量 CP_SOLUTIONS_DIR 指定路径。')
    process.exit(1)
  }

  let ids = []
  if (rawTargets.length > 0) {
    for (const t of rawTargets) {
      const id = parseProblemId(t)
      if (!id) {
        console.error(`❌ 无法识别题号：${t}`)
        process.exit(1)
      }
      ids.push(id)
    }
  } else {
    if (!fs.existsSync(CF_DIR)) {
      console.log('ℹ️ 博客 algo/cf/ 目录为空。')
      process.exit(0)
    }
    ids = fs
      .readdirSync(CF_DIR)
      .map((f) => f.match(/^CF(\d+[A-Z]\d?)\.md$/i))
      .filter(Boolean)
      .map((m) => m[1].toUpperCase())
      .sort()
  }

  if (!ids.length) {
    console.log('ℹ️ 没有找到需要同步的 CF 题解文件。')
    process.exit(0)
  }

  let syncedCount = 0
  let unchangedCount = 0
  let skippedCount = 0

  for (const id of ids) {
    const mdPath = path.join(CF_DIR, `CF${id}.md`)
    if (!fs.existsSync(mdPath)) {
      console.warn(`⚠️ 未找到博客文件：algo/cf/CF${id}.md（可先运行 npm run cf ${id}）`)
      skippedCount++
      continue
    }

    const cppPath = findCppFile(id)
    if (!cppPath) {
      if (rawTargets.length > 0) {
        console.warn(`⚠️ 未在 ${CP_CF_DIR} 中找到 CF${id}.cpp 或 ${id}.cpp`)
      } else {
        console.log(`⏭️ 跳过 CF${id}：未找到对应 .cpp`)
      }
      skippedCount++
      continue
    }

    const rawCpp = fs.readFileSync(cppPath, 'utf8')
    const cleanCode = prepareCppCode(rawCpp, keepHeader)
    const mdContent = fs.readFileSync(mdPath, 'utf8')
    const { updated, changed } = replaceFirstCppBlockInCodeSection(mdContent, cleanCode)

    if (!changed) {
      console.log(`✅ CF${id}：已是最新，无需更新`)
      unchangedCount++
      continue
    }

    if (dryRun) {
      console.log(`🔍 [dry-run] 将从 ${path.basename(cppPath)} 同步到 algo/cf/CF${id}.md`)
    } else {
      fs.writeFileSync(mdPath, updated, 'utf8')
      console.log(`✨ 已同步：${path.basename(cppPath)} → algo/cf/CF${id}.md`)
    }
    syncedCount++
  }

  console.log(
    `\n完成：同步 ${syncedCount} 篇，已是最新 ${unchangedCount} 篇，跳过 ${skippedCount} 篇。`
  )
}

main()
