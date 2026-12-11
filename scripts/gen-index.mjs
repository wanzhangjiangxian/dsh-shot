#!/usr/bin/env node
// Generates index.json — the plugin market index DSH reads.
//
//   node scripts/gen-index.mjs [--commit <sha>]
//
// The index pins the plugin to one exact commit, because a branch moves and a
// commit does not. Run it after committing plugin changes, then commit the
// regenerated index.json.
//
// Publish by pushing: the index is served from
//   https://raw.githubusercontent.com/<owner>/<repo>/main/index.json
// which colleagues paste into 插件 → 发现 → 插件索引.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => readFileSync(resolve(root, file), 'utf8')
const json = (file) => JSON.parse(read(file))

const argv = process.argv.slice(2)
const commitFlag = argv.indexOf('--commit')
const commit =
  commitFlag === -1
    ? execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
    : argv[commitFlag + 1]

if (!/^[0-9a-f]{40}$/.test(commit)) {
  console.error(`not a 40-hex commit: ${commit}`)
  process.exit(1)
}

const pkg = json('package.json')
const repo = (() => {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' }).trim()
    return url.replace(/\.git$/, '').replace(/^git@github\.com:/, 'https://github.com/')
  } catch {
    return ''
  }
})()

const icon = read('icon.svg').trim()
const iconUrl = `data:image/svg+xml;base64,${Buffer.from(icon, 'utf8').toString('base64')}`

const index = {
  format: 1,
  title: { zh: '智开插件市场', en: 'Zhikai Plugin Market' },
  description: {
    zh: '智开体系自用的 DSH 插件清单：装一次，之后在「插件市场 → 发现」里点安装。',
    en: 'Plugins maintained for the Zhikai setup. Add this index once, then install from Discover.',
  },
  metadata: {
    categories: {
      productivity: { title: { zh: '效率', en: 'Productivity' } },
    },
    labels: {},
    sortKeys: {},
  },
  plugins: [
    {
      name: pkg.name,
      title: { zh: '截图工作台', en: 'Screenshot Studio' },
      description: {
        zh: '区域/窗口/全屏截图，进编辑台加矩形、箭头、直线、画笔、文字、马赛克、裁剪，一键复制贴回对话，或固定在屏幕上做参考。',
        en: 'Region, window and full-screen capture with an annotation workbench (rect, arrow, line, pen, text, mosaic, crop), clipboard handoff and an always-on-top pin.',
      },
      icon: iconUrl,
      author: '江贤',
      ...(repo ? { homepage: `${repo}#readme`, repository: { url: repo } } : {}),
      metadata: {
        category: 'productivity',
        keywords: ['screenshot', 'capture', 'annotate', 'macos', 'clipboard'],
        labels: [],
        sortKeys: {},
      },
      versions: [
        {
          version: pkg.version,
          publishTimestamp: Math.floor(Date.now() / 1000),
          source: { type: 'git', url: `${repo}.git`, commit },
          engines: { dsh: pkg.dsh?.engines?.dsh ?? '>=0.2.2-rc.1' },
        },
      ],
    },
  ],
}

writeFileSync(resolve(root, 'index.json'), `${JSON.stringify(index, null, 2)}\n`)
console.log(`wrote index.json for ${pkg.name}@${pkg.version} at ${commit.slice(0, 7)}`)
