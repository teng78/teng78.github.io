// Optional offline regeneration for existing entries. The manager publishes
// pages and covers directly, so the deployed site needs no build step.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { postPage } from '../docs/manage/store.js'
import { postCovers } from '../docs/manage/import.js'

const docs = new URL('../docs/', import.meta.url)
const {posts} = JSON.parse(await readFile(new URL('library.json', docs),'utf8'))
const browser = await chromium.launch({channel:'chrome'})
try {
  const page = await browser.newPage()
  await page.route('**/*', route => {
    const {pathname} = new URL(route.request().url())
    if (pathname === '/manage/') return route.fulfill({contentType:'text/html', body:'<!doctype html>'})
    if (!['/assets/journal-etching.webp','/assets/reader.woff2'].includes(pathname)) return route.abort()
    return route.fulfill({path:fileURLToPath(new URL(pathname.slice(1), docs))})
  })
  await page.goto('http://localhost/manage/')
  for (const entry of posts) {
    if (!['page','card'].includes(entry.share)) continue
    if (!/^posts\/[a-zA-Z0-9_-]+\.md$/.test(entry.file)) throw Error('无效的文章文件名')
    const body = await readFile(new URL(entry.file, docs),'utf8')
    const html = postPage(entry,body)
    const folder = new URL('posts/' + entry.id + '/', docs)
    await mkdir(folder,{recursive:true})
    if (entry.share === 'card') {
      const [cover] = await page.evaluate(postCovers,[entry])
      if (!cover) throw Error('无法生成分享封面')
      await writeFile(new URL('cover.jpg',folder),Buffer.from(cover,'base64'))
    }
    await writeFile(new URL('index.html',folder),html)
    console.log('已生成随笔分享页',entry.id)
  }
} finally {
  await browser.close()
}
