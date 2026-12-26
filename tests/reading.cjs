// Test only fixture articles on the local preview. No clipboard or library writes.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'http://127.0.0.1:55125/'
const post = {id:'notebook-one', title:'书页一', date:'2026-12-10', intro:'第一个段落的摘要。', file:'posts/one.md', share:'card', digest:'a'}
const legacy = {id:'notebook-two', title:'书页二', date:'2026-12-08', intro:'另一篇的摘要。', file:'posts/two.md'}
const essay = Array.from({length:36},(_,i) =>
  '第' + i + '段。**标注**和普通文字。' + '很长的段落也应该能接着读。'.repeat(11)
).join('\n\n')

;(async () => {
  const browser = await chromium.launch({channel:'chrome'})
  try {
    const p = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, reducedMotion:'reduce'})
    const errors = []
    p.on('pageerror',error => errors.push(error.message))
    p.setDefaultTimeout(6000)
    await p.route(base + 'library.json',route => route.fulfill({json:{gallery:[],posts:[post,legacy]}}))
    await p.route(base + 'posts/*.md',route => route.fulfill({contentType:'text/markdown; charset=utf-8',body:essay}))
    await p.addInitScript(() => Object.defineProperty(navigator,'clipboard',{value:{
      writeText(text) { if (window.blockCopy) throw Error('blocked'); window.lastCopy = text }
    }}))
    const spread = p.locator('.book-spread')
    const view = p.locator('.book-window')
    const click = s => p.locator(s).click()
    const page = async () => Number(await spread.getAttribute('data-page'))
    const ready = async () => {
      await view.waitFor()
      await p.evaluate(() => document.fonts.ready)
    }
    const key = 'L:bookmark:' + post.id
    const mark = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)),key)
    const visible = async position => {
      assert(position)
      await p.waitForFunction(({node,offset}) => {
        const columns = document.querySelector('.book-window > .book-columns')
        const walker = document.createTreeWalker(columns,NodeFilter.SHOW_TEXT)
        let index = 0
        while (walker.nextNode()) {
          const text = walker.currentNode
          if (!/\S/.test(text.data) || index++ !== node) continue
          const range = new Range()
          range.setStart(text,offset)
          range.setEnd(text,offset+1)
          const box = range.getBoundingClientRect()
          const frame = columns.parentElement.getBoundingClientRect()
          return box.left >= frame.left-1 && box.right <= frame.right+1 && box.bottom > frame.top && box.top < frame.bottom
        }
        return false
      },position)
    }
    const fits = async () => assert(await p.evaluate(() => {
      const root = document.documentElement
      const items = [...document.querySelectorAll('.book-controls a, .book-controls button, .toc-entry')]
      return root.scrollWidth <= innerWidth && root.scrollHeight <= innerHeight &&
        items.every(el => {
          const r = el.getBoundingClientRect()
          return r.left >= 0 && r.right <= innerWidth+1 && r.bottom <= innerHeight+1 && r.top >= 0
        })
    }), 'reader should fit ' + JSON.stringify(p.viewportSize()))

    await p.goto(base+'#posts')
    await p.locator('.toc-list a').first().waitFor()
    assert.deepEqual(await p.locator('.toc-extract').allTextContents(),[post.intro,legacy.intro])
    await click('.toc-list a[href="#post/notebook-one"]')
    await ready()
    await p.keyboard.press('ArrowRight')
    await click('.page-next')
    assert.equal(await page(),3)
    const original = await mark()
    await visible(original)
    await p.reload()
    await ready()
    assert.equal(await page(),3)
    await visible(original)
    await click('.copy-post')
    assert.equal(await p.evaluate(() => window.lastCopy),base+'posts/notebook-one/')
    await p.evaluate(() => { window.blockCopy = true })
    await click('.copy-post')
    assert.equal(await p.locator('.book-share input').inputValue(),base+'posts/notebook-one/')
    await p.keyboard.press('Escape')
    await click('.book-options')
    const typeSize = () => view.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
    const initialSize = await typeSize()
    await click('.book-larger')
    assert.equal(await typeSize(),initialSize+2)
    await visible(original)
    await fits()
    await click('.book-scroll')
    await visible(original)
    await p.keyboard.press('Escape')
    assert(await p.locator('#reading-settings').isHidden())
    await p.keyboard.press('PageDown')
    await p.waitForFunction(({key,original}) => {
      const pos = JSON.parse(localStorage.getItem(key))
      return pos && (original.node !== pos.node || original.offset !== pos.offset)
    },{key,original})
    const scrolled = await mark()
    await p.reload()
    await ready()
    assert(await spread.evaluate(el => el.classList.contains('is-scrolling')))
    assert.equal(await typeSize(),initialSize+2)
    await visible(scrolled)
    for (const [width,height] of [[320,568],[844,390],[1440,900]]) {
      await p.setViewportSize({width,height})
      await visible(scrolled)
      await fits()
    }
    await click('.book-options')
    await click('.book-smaller')
    await click('.book-scroll')
    await visible(scrolled)
    await p.keyboard.press('Escape')
    await click('nav a[href="#about"]')
    await click('nav a[href="#posts"]')
    await click('.toc-entry a:has-text("继续阅读")')
    await ready()
    await visible(scrolled)
    await p.keyboard.press('Escape')
    await click('.read-start')
    await ready()
    assert.equal(await mark(),null)
    assert.equal(await page(),1)
    await click('.page-next')
    post.digest = 'b'
    await p.reload()
    await ready()
    assert.equal(await page(),1, 'a new edition must not apply a stale position')
    await click('.book-index')
    await click('.toc-list a[href="#post/notebook-two"]')
    await ready()
    await click('.copy-post')
    assert.equal(await p.evaluate(() => window.lastCopy),base+'#post/notebook-two')
    await p.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}))
    await p.reload()
    await ready()
    await click('.page-next')
    assert(await page()>1)
    await fits()
    assert.deepEqual(errors,[])
    console.log('PASS reading')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
