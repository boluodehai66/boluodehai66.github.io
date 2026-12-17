#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const LUOGU_DIR = path.join(ROOT_DIR, 'algo', 'luogu')
const CP_SOLUTIONS_DIR = process.env.CP_SOLUTIONS_DIR || 'D:\\code\\CP-Solutions'
const CP_LUOGU_DIR = path.join(CP_SOLUTIONS_DIR, 'Luogu')

function printUsage() {
  console.log(`
用法：
  npm run luogu:sync                 # 同步所有已有对应 .cpp 的洛谷题解到博客 .md
  npm run luogu:sync <题号...>       # 同步指定的一道或多道题
  npm run luogu:sync -- --dry-run    # 预览变更，不写入文件
  npm run luogu:sync -- --keep-header # 保留 .cpp 顶部的 /** Problem: ... */ 注释头

示例：
  npm run luogu:sync P1048
  npm run luogu:sync 1048 B2002
  npm run luogu:sync
`)
}

function normalizePid(rawPid) {
  const pid = rawPid.trim().replace(/\.(?:md|cpp)$/i, '')
  if (/^\d+$/.test(pid)) return `P${pid}`
  if (/^at_/i.test(pid)) return 'AT_' + pid.slice(3)
  return pid.toUpperCase()
}

function parseProblemId(raw) {
  const input = raw.trim()
  const urlMatch = input.match(/luogu\.com\.cn\/problem\/([A-Za-z0-9_]+)/i)
  if (urlMatch) return normalizePid(urlMatch[1])

  const stripped = input.replace(/^luogu[-_\s]?/i, '').replace(/\.(?:md|cpp)$/i, '')
  if (/^\d+$/.test(stripped)) return `P${stripped}`
  if (/^[A-Za-z]{1,4}[_-]?[A-Za-z0-9_]+$/.test(stripped)) return normalizePid(stripped)
  return null
}

function findFileCaseInsensitive(dir, targetName) {
  if (!fs.existsSync(dir)) return null
  const lower = targetName.toLowerCase()
  const matched = fs.readdirSync(dir).find((f) => f.toLowerCase() === lower)
  return matched ? path.join(dir, matched) : null
}

function prepareCppCode(rawCpp, keepHeader) {
  let code = rawCpp.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  if (!keepHeader) {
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

  if (!fs.existsSync(CP_LUOGU_DIR)) {
    console.error(`❌ 未找到洛谷代码目录：${CP_LUOGU_DIR}`)
    console.error('   可先运行 npm run luogu P1048 自动创建，或通过环境变量 CP_SOLUTIONS_DIR 指定路径。')
    process.exit(1)
  }

  let ids = []
  if (rawTargets.length > 0) {
    for (const t of rawTargets) {
      const id = parseProblemId(t)
      if (!id) {
        console.error(`❌ 无法识别洛谷题号：${t}`)
        process.exit(1)
      }
      ids.push(id)
    }
  } else {
    if (!fs.existsSync(LUOGU_DIR)) {
      console.log('ℹ️ 博客 algo/luogu/ 目录为空。')
      process.exit(0)
    }
    ids = fs
      .readdirSync(LUOGU_DIR)
      .filter((f) => /\.md$/i.test(f) && f.toLowerCase() !== 'index.md')
      .map((f) => f.replace(/\.md$/i, ''))
      .sort()
  }

  if (!ids.length) {
    console.log('ℹ️ 没有找到需要同步的洛谷题解文件。')
    process.exit(0)
  }

  let syncedCount = 0
  let unchangedCount = 0
  let skippedCount = 0

  for (const id of ids) {
    const mdPath = findFileCaseInsensitive(LUOGU_DIR, `${id}.md`)
    if (!mdPath) {
      console.warn(`⚠️ 未找到博客文件：algo/luogu/${id}.md（可先运行 npm run luogu ${id}）`)
      skippedCount++
      continue
    }

    const cppPath = findFileCaseInsensitive(CP_LUOGU_DIR, `${id}.cpp`)
    if (!cppPath) {
      if (rawTargets.length > 0) {
        console.warn(`⚠️ 未在 ${CP_LUOGU_DIR} 中找到 ${id}.cpp`)
      } else {
        console.log(`⏭️ 跳过 ${id}：未找到对应 .cpp`)
      }
      skippedCount++
      continue
    }

    const rawCpp = fs.readFileSync(cppPath, 'utf8')
    const cleanCode = prepareCppCode(rawCpp, keepHeader)
    const mdContent = fs.readFileSync(mdPath, 'utf8')
    const { updated, changed } = replaceFirstCppBlockInCodeSection(mdContent, cleanCode)

    if (!changed) {
      console.log(`✅ ${id}：已是最新，无需更新`)
      unchangedCount++
      continue
    }

    if (dryRun) {
      console.log(`🔍 [dry-run] 将从 ${path.basename(cppPath)} 同步到 algo/luogu/${path.basename(mdPath)}`)
    } else {
      fs.writeFileSync(mdPath, updated, 'utf8')
      console.log(`✨ 已同步：${path.basename(cppPath)} → algo/luogu/${path.basename(mdPath)}`)
    }
    syncedCount++
  }

  console.log(
    `\n完成：同步 ${syncedCount} 篇，已是最新 ${unchangedCount} 篇，跳过 ${skippedCount} 篇。`
  )
}

main()
