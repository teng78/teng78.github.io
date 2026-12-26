// Test only fixture articles on the local preview. No clipboard or library writes.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'http://127.0.0.1:55125/'
const post = {id:'notebook-one', title:'冬夜手记', date:'2026-12-10', intro:'第一个段落的摘要。', file:'posts/one.md', share:'card', digest:'a'}
const legacy = {id:'notebook-two', title:'夏夜手记', date:'2025-12-08', intro:'另一篇的摘要。', file:'posts/two.md'}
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
    const items = [legacy,post]
    await p.route(base + 'library.json',route => route.fulfill({json:{gallery:[],posts:items}}))
    await p.route(base + 'posts/notebook-one/cover.jpg',route => route.abort())
    await p.route(base + 'posts/*.md',route => route.fulfill({contentType:'text/markdown; charset=utf-8',body:essay}))
    await p.addInitScript(() => Object.defineProperty(navigator,'clipboard',{value:{
      writeText(text) { if (window.blockCopy) throw Error('blocked'); window.lastCopy = text }
    }}))
    const view = p.locator('.note-reader .note-text')
    const click = s => p.locator(s).click()
    const ready = async () => {
      await view.waitFor()
      await p.evaluate(() => document.fonts.ready)
    }
    const key = 'L:bookmark:' + post.id
    const mark = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)),key)
    const visible = async position => {
      assert(position)
      await p.waitForFunction(({node,offset}) => {
        const copy = document.querySelector('.note-reader .note-text')
        const walker = document.createTreeWalker(copy,NodeFilter.SHOW_TEXT)
        let index = 2 // the previous reader also counted the title and date
        while (walker.nextNode()) {
          const text = walker.currentNode
          if (!/\S/.test(text.data) || index++ !== node) continue
          const range = new Range()
          range.setStart(text,offset)
          range.setEnd(text,offset+1)
          const box = range.getBoundingClientRect()
          return box.left>=0 && box.right<=innerWidth+1 &&
            box.bottom>document.querySelector('.mast').getBoundingClientRect().bottom && box.top<innerHeight-66
        }
        return false
      },position)
    }
    const fits = async () => assert(await p.evaluate(() => {
      const items = [...document.querySelectorAll('.note-tools button, .note-tools a, .note-paper')]
      return document.documentElement.scrollWidth <= innerWidth+1 &&
        items.every(el => {
          const r = el.getBoundingClientRect()
          return r.left >= -1 && r.right <= innerWidth+1 &&
            (el.matches('.note-paper') || r.bottom <= innerHeight+1 && r.top >= -1)
        })
    }), 'reader should fit ' + JSON.stringify(p.viewportSize()))

    await p.goto(base+'#posts')
    await p.locator('.note-preview.faded').waitFor()
    assert.equal(await p.locator('.newest-note h1').innerText(),post.title)
    assert.equal(await p.locator('.older-note p').textContent(),legacy.intro)
    assert.equal(await p.locator('.year-label h2').textContent(),'Anno2025')
    assert.equal(await p.locator('.note-heading img').count(),0,'broken cover falls back to the text heading')
    assert.equal(await p.locator('.note-row time span').last().innerText(),'周一')
    await click('a[href="#post/notebook-one"]')
    await ready()
    assert.equal(await view.locator('strong').count(),36)
    await p.evaluate(()=>scrollTo(0,1800))
    await p.waitForFunction(k => localStorage.getItem(k)!==null,key)
    const original = await mark()
    await visible(original)
    await p.goBack()
    await p.locator('.newest-note .read-start').waitFor()
    assert.deepEqual(await mark(),original,'browser back must not overwrite the text position')
    await p.goForward()
    await ready()
    await visible(original)
    await p.reload()
    await ready()
    await visible(original)
    await click('.copy-post')
    assert.equal(await p.evaluate(() => window.lastCopy),base+'posts/notebook-one/')
    await p.evaluate(() => { window.blockCopy = true })
    await click('.copy-post')
    assert.equal(await p.locator('.note-share input').inputValue(),base+'posts/notebook-one/')
    await p.keyboard.press('Escape')
    await click('.note-type')
    const typeSize = () => view.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
    const initialSize = await typeSize()
    await click('.larger')
    assert.equal(await typeSize(),initialSize+2)
    await click('[data-face=sans]')
    assert(await view.evaluate(el=>el.classList.contains('sans')))
    await visible(original)
    await fits()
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
    assert(await view.evaluate(el=>el.classList.contains('sans')))
    assert.equal(await typeSize(),initialSize+2)
    await visible(scrolled)
    for (const [width,height] of [[320,568],[844,390],[1440,900]]) {
      await p.setViewportSize({width,height})
      await visible(scrolled)
      await click('.note-type')
      await fits()
      await p.keyboard.press('Escape')
    }
    await click('.note-type')
    await click('.smaller')
    await click('[data-face=serif]')
    await visible(scrolled)
    await p.keyboard.press('Escape')
    await click('nav a[href="#about"]')
    await click('nav a[href="#posts"]')
    await click('.newest-note a:has-text("继续阅读")')
    await ready()
    await visible(scrolled)
    await p.keyboard.press('Escape')
    await click('.read-start')
    await ready()
    assert.equal(await mark(),null)
    assert.equal(await p.evaluate(()=>scrollY),0)
    await p.evaluate(()=>scrollTo(0,1350))
    await p.waitForFunction(k=>localStorage.getItem(k)!==null,key)
    post.digest = 'b'
    await p.reload()
    await ready()
    assert.equal(await p.evaluate(()=>scrollY),0,'a new edition must not apply a stale position')
    await click('.note-siblings .all-notes')
    await click('a[href="#post/notebook-two"]')
    await ready()
    await click('.copy-post')
    assert.equal(await p.evaluate(() => window.lastCopy),base+'#post/notebook-two')
    await p.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}))
    await p.reload()
    await ready()
    await p.evaluate(()=>scrollTo(0,1600))
    await p.waitForFunction(()=>parseInt(document.querySelector('.note-percent span').textContent)>0)
    await click('.note-percent')
    await p.waitForFunction(()=>document.querySelector('.note-percent span').textContent==='0%')
    await fits()
    items.length = 0
    await p.goto(base+'#posts')
    await p.reload()
    await p.locator('.note-status:has-text("还没有公开的手记")').waitFor()
    await fits()
    assert.deepEqual(errors,[])
    console.log('PASS reading')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
