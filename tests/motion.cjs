// Exercise real transitions as well as interruptions. Never assert a frame rate
// against a shared runner. Timeouts here detect stuck states, not slow devices.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const url = process.argv[2] || 'http://127.0.0.1:55125/'
const local = new URL(url).hostname === '127.0.0.1'

async function check(browser,width) {
  const p = await browser.newPage({viewport:{width,height:844},hasTouch:width<761})
  const errors = []
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{ if (r.status()>=400) errors.push(r.status()+' '+r.url()) })
  const go = async section => {
    if (width<761) await p.locator('.menu').tap()
    await p.locator('nav a[href="#'+section+'"]').click()
    await p.locator('body.theme-'+section).waitFor()
  }
  const settled = () => p.waitForFunction(()=>!document.activeViewTransition && !document.querySelector('.capturing'))
  let release
  if (local) {
    const delay = new Promise(resolve=>{release=resolve})
    await p.route('**/library.json',async r=>{await delay;await r.continue()},{times:1})
  }
  await p.goto(url,{waitUntil:'domcontentloaded'})
  assert(await p.locator('#home').evaluate(e=>e.getBoundingClientRect().left===0))
  assert.equal(await p.evaluate(()=>document.getAnimations().some(a=>a.animationName==='place-book')),false)
  if (width<761) {
    await p.locator('.menu').tap()
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('.menu').getAttribute('aria-expanded'),'false')
  }
  await go('works') // Even if the album list is still in flight.
  release?.()
  await settled()
  await p.locator('.selection a').first().waitFor({state:'attached'})
  assert.match(await p.title(),/GitHub/)

  if (width>760) {
    // Browser snapshots must not intercept a second physical click.
    const box = await p.locator('nav a[href="#gallery"]').boundingBox()
    const x = box.x+box.width/2, y = box.y+box.height/2
    const hit = await p.evaluate(async ([x,y])=>{
      document.querySelector('nav a[href="#courses"]').click()
      await document.activeViewTransition?.ready
      return document.elementFromPoint(x,y).closest('a')?.hash
    },[x,y])
    assert.equal(hit,'#gallery')
    await p.mouse.click(x,y)
    await p.locator('body.theme-gallery').waitFor()
    await settled()
  }

  // A skipped ViewTransition can still call its update callback later.
  await p.evaluate(()=>{
    for (const key of ['about','posts','courses','paintings','personal','home']) {
      document.querySelector('nav a[href="#'+key+'"]').click()
    }
  })
  await settled()
  await p.locator('body.theme-home').waitFor()
  assert.equal(await p.locator('nav [aria-current]').getAttribute('href'),'#home')
  assert.equal(await p.locator('#home.opening,.turning-sheet').count(),0)
  assert.equal(await p.locator('#main > :visible').count(),1)
  const highlight = p.locator('.selection a').first()
  await p.locator('#featured .lead img').evaluate(img=>img.decode())
  await highlight.scrollIntoViewIfNeeded()
  const box = await highlight.boundingBox()
  const y = await p.evaluate(()=>scrollY)
  // Use viewport coordinates to avoid Playwright scrolling the link again.
  await p.mouse.click(box.x+box.width/2,box.y+box.height/2)
  await p.locator('#viewer[open]').waitFor()
  await p.keyboard.press('Escape')
  await p.locator('#viewer').waitFor({state:'hidden'})
  assert.equal(new URL(p.url()).hash,'#home')
  assert(Math.abs(await p.evaluate(()=>scrollY)-y)<2,'keep the selected thumbnail in place')

  await go('gallery')
  await settled()
  const roll = p.locator('.film-roll:has([data-frame="2"])').first()
  if (await roll.count()) {
    const preview = roll.locator('.viewfinder')
    await roll.evaluate(el=>{
      for (const i of [1,0,1,2]) el.querySelector('[data-frame="'+i+'"]').click()
    })
    await roll.locator('.viewfinder:not([aria-busy])').waitFor()
    const selected = await preview.locator('a.print').getAttribute('href')
    assert.equal(await roll.locator('[aria-pressed="true"]').getAttribute('data-frame'),'2')
    await preview.locator('a.print').click()
    await p.locator('#viewer[open]').waitFor()
    for (const key of ['ArrowLeft','ArrowLeft','ArrowRight','ArrowRight']) await p.keyboard.press(key)
    await p.locator('#viewer figure:not([aria-busy])').waitFor()
    assert.equal(new URL(p.url()).hash,selected)
    assert.equal(await p.locator('#viewer img').getAttribute('src'),await preview.locator('img').getAttribute('src'))
    await p.keyboard.press('Escape')
    await p.locator('#viewer').waitFor({state:'hidden'})
    await p.locator('.departing').waitFor({state:'detached'})
    assert.equal(await preview.locator('a.print').getAttribute('href'),selected)
  }

  await go('personal')
  await settled()
  const rail = await p.locator('.atlas-links').elementHandle()
  for (const mode of ['timeline','cities','map']) {
    await p.locator('.atlas-links [data-view="'+mode+'"]').click()
    assert(await rail.evaluate(e=>e.isConnected && e.querySelector('[aria-current]')===document.activeElement))
  }
  await go('posts')
  await p.locator('.book-spread:not(.book-opening) .toc-list a').first().click()
  await p.locator('.book-spread[data-pages] .prose').first().waitFor()
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('ArrowLeft')
  await p.locator('.turning-sheet,.resting-sheet').first().waitFor({state:'detached'})
  assert.equal(await p.locator('.book-spread > .book-surface:not([inert])').count(),1)
  await go('about')
  await p.waitForFunction(()=>document.querySelector('.night-sky canvas').width>0)
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.locator('.sky-toggle:not(.playing)').waitFor()
  await go('home')
  assert.equal(await p.evaluate(()=>document.getAnimations().length),0)
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.evaluate(()=>{document.startViewTransition=undefined})
  await go('courses')
  await p.locator('.course-art').first().evaluate(img=>img.decode())
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(errors,[])
  console.log('Motion PASS',width)
  await p.close()
}

;(async()=>{
  const browser = await chromium.launch({channel:'chrome'})
  try {
    for (const width of [1440,390]) await check(browser,width)
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
