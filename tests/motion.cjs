// Exercise real transitions as well as interruptions. Never assert a frame rate
// against a shared runner. Timeouts here detect stuck states, not slow devices.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const url = process.argv[2] || 'http://127.0.0.1:55125/'
const local = new URL(url).hostname === '127.0.0.1'
const sections = ['works','courses','gallery','paintings','personal','posts','about','home']

// Subscribe to ready at click time. Sampling after a fixed delay can miss a
// short animation entirely on a busy runner.
async function checkTransitions(p,width,settled) {
  const names = new Set(), effects = new Set()
  for (const section of sections) {
    if (width<761) await p.locator('.menu').tap()
    const sample = await p.locator('nav a[href="#'+section+'"]').evaluate(async link=>{
      link.click()
      const transition = document.activeViewTransition
      if (!transition) return
      await transition.ready
      const animation = document.getAnimations().find(a=>a.effect?.pseudoElement==='::view-transition-old(root)')
      if (!animation) return
      const frames = animation.effect.getKeyframes().map(({offset,computedOffset,easing,composite,...frame})=>frame)
      return {target:document.documentElement.dataset.destination,name:animation.animationName,
        duration:animation.effect.getTiming().duration,frames}
    })
    assert(sample?.name && sample.duration>0,'missing transition for #'+section)
    assert.equal(sample.target,section)
    assert(new Set(sample.frames.map(f=>JSON.stringify(f))).size>1,'static keyframes for #'+section)
    names.add(sample.name)
    effects.add(JSON.stringify(sample.frames))
    await settled()
    assert.equal(await p.locator('nav [aria-current="page"]').getAttribute('href'),'#'+section)
    assert.equal(await p.locator('body.theme-'+section+' #main > :visible').count(),1)
    // A leftover snapshot must not block the new page or the next navigation.
    await p.locator('#main a:visible:not(.manage-link)').first().click({trial:true})
    await p.locator(width<761 ? '.menu' : 'nav [aria-current]').click({trial:true})
  }
  assert.equal(names.size,sections.length,'each destination has its own animation')
  assert.equal(effects.size,sections.length,'different names must not mask duplicate keyframes')
}

// Reduced motion renders synchronously. Without View Transitions the latest
// destination also renders immediately, with at most one main-content fade.
async function checkDirectRoutes(p,fade) {
  const states = await p.evaluate(keys=>keys.map(key=>{
    document.querySelector('nav a[href="#'+key+'"]').click()
    return {
      active:document.querySelector('nav [aria-current]').hash,
      rendered:document.body.classList.contains('theme-'+key),
      capturing:!!(document.activeViewTransition || document.querySelector('.capturing,:root[data-destination]')),
      animations:document.querySelector('#main').getAnimations().length
    }
  }),sections)
  assert.deepEqual(states,sections.map(key=>({active:'#'+key,rendered:true,capturing:false,animations:fade ? 1 : 0})))
  await p.waitForFunction(()=>!document.querySelector('#main').getAnimations().length)
}

async function checkBook(p,width) {
  const tabs=p.locator('.course-tabs button')
  const spread=p.locator('.course-spread')
  const settled=()=>p.waitForFunction(()=>!document.querySelector('.course-book.turning'))
  const points=await tabs.evaluateAll(nodes=>nodes.map(tab=>{
    const b=tab.getBoundingClientRect()
    return [b.left+b.width/2,b.top+b.height/2]
  }))
  const hit=i=>width<761 ? p.touchscreen.tap(...points[i]) : p.mouse.click(...points[i])
  const height=await spread.evaluate(book=>book.offsetHeight)
  await hit(1)
  await p.waitForTimeout(90)
  await hit(0)
  await settled()
  assert.equal(await tabs.first().getAttribute('aria-selected'),'true','turning leaf must not intercept a return tap')
  await hit(1)
  await settled()
  assert.equal(await tabs.last().getAttribute('aria-selected'),'true')
  assert.equal(await spread.evaluate(book=>book.offsetHeight),height,'a page turn must not shift the book')
  const map=p.locator('.lab-route')
  await map.locator('[data-node=T]').click()
  assert.equal(await map.getAttribute('data-path'),'S','there is no direct bridge from S to T')
  await map.locator('[data-node=B]').click()
  assert.equal(await map.getAttribute('data-path'),'SB')
  await p.locator('.route-back').click()
  assert.equal(await map.getAttribute('data-path'),'S')
  await hit(0)
  await p.emulateMedia({reducedMotion:'reduce'})
  await settled()
  assert.equal(await spread.locator('[style*="z-index"]').count(),0)
  assert.equal(await tabs.first().getAttribute('aria-selected'),'true')
  await p.emulateMedia({reducedMotion:'no-preference'})
  if(width<761){
    const cdp=await p.context().newCDPSession(p)
    const {x,y,width:w,height:h}=await p.locator('.lab-board').boundingBox()
    const touch=(type,k)=>cdp.send('Input.dispatchTouchEvent',{
      type,touchPoints:k===undefined?[]:[{x:x+w*k,y:y+h/2}]
    })
    await touch('touchStart',.85)
    for(let i=1;i<=10;i++) await touch('touchMove',.85-i*.06)
    await touch('touchEnd')
    await settled()
    await map.locator('[data-node=A]').tap()
    assert.equal(await map.getAttribute('data-path'),'SA','first tap after swiping should cross a bridge')
    await cdp.detach()
  }
}

async function checkMachine(p,width) {
  const machine = p.locator('.machine')
  const monitor = machine.locator('.monitor')
  const workers = () => p.workers().filter(w=>new URL(w.url()).pathname.endsWith('/workstation.js'))
  assert.equal(workers().length,0,'static poster should not require WebGL')
  if (width<761) {
    await machine.tap()
    assert(await monitor.evaluate(e=>e.classList.contains('terminal')))
    await machine.tap()
    const board=p.locator('[data-model=fpga]')
    const cdp=await p.context().newCDPSession(p)
    const box=await board.boundingBox()
    const touch=(type,k)=>cdp.send('Input.dispatchTouchEvent',{
      type,touchPoints:k===undefined?[]:[{x:box.x+box.width*k,y:box.y+box.height/2}]
    })
    await touch('touchStart',.2)
    for(let i=1;i<=8;i++) await touch('touchMove',.2+.07*i)
    await touch('touchEnd')
    await cdp.detach()
    await board.locator('canvas').waitFor()
    assert.equal(await board.locator('.alternate-on').count(),0,'dragging should not switch the LEDs')
    await board.tap()
    assert.equal(await board.locator('.alternate-on').count(),1)
    // Simulate an older browser and keep the screen switch available.
    await p.evaluate(()=>{ window.savedCanvas=window.OffscreenCanvas;window.OffscreenCanvas=undefined })
    await p.locator('nav a[href="#courses"]').evaluate(a=>a.click())
    await p.waitForFunction(()=>!document.activeViewTransition)
    await p.locator('nav a[href="#works"]').evaluate(a=>a.click())
    await p.waitForFunction(()=>!document.activeViewTransition)
    const flat=p.locator('.project-model.flat')
    assert.equal(await flat.count(),4)
    for(const button of await flat.all()){
      await button.tap()
      assert.equal(await button.locator('.alternate-on').count(),1)
      assert.equal(await button.locator('.alternate').evaluate(el=>getComputedStyle(el).opacity),'1')
      await button.tap()
      assert.equal(await button.locator('.alternate-on').count(),0)
    }
    assert.equal(await p.locator('.project-model canvas').count(),0)
    await p.evaluate(()=>{window.OffscreenCanvas=window.savedCanvas;delete window.savedCanvas})
    return
  }
  await p.evaluate(()=>{
    const proto=ImageBitmapRenderingContext.prototype
    window.paintCount=0
    window.transferFrame=proto.transferFromImageBitmap
    proto.transferFromImageBitmap=function(image){
      window.paintCount++
      return window.transferFrame.call(this,image)
    }
  })
  await machine.press('ArrowRight')
  await machine.locator('canvas').waitFor()
  const {x,y,width:w,height:h}=await monitor.boundingBox()
  await p.mouse.move(x+w*.37,y+h*.5)
  await p.mouse.down()
  const first=await p.evaluate(()=>window.paintCount)
  await p.mouse.move(x+w*.8,y+h*.5,{steps:10})
  await p.mouse.up()
  assert.equal(await machine.locator('.monitor.terminal').count(),0,'drag must not register as click')
  await p.waitForFunction(n=>window.paintCount>n,first)
  const rotated=await monitor.screenshot()
  const beforeReset=await p.evaluate(()=>window.paintCount)
  await machine.press('Home')
  await p.waitForFunction(n=>window.paintCount>n+2,beforeReset)
  assert(!rotated.equals(await monitor.screenshot()))
  await p.evaluate(()=>{
    ImageBitmapRenderingContext.prototype.transferFromImageBitmap=window.transferFrame
    delete window.transferFrame
    delete window.paintCount
  })
  await machine.click()
  assert.equal(await machine.locator('.monitor.terminal').count(),1)
  for(const id of ['fpga','graph','submitready']){
    const button=p.locator('[data-model="'+id+'"]')
    await button.press('ArrowRight')
    await button.locator('canvas').waitFor()
    await button.press('Space')
    assert.equal(await button.locator('.alternate-on').count(),1)
    await button.press('Home')
  }
  assert.equal(await p.locator('.project-model .alternate-on').count(),4)
  assert.equal(workers().length,1)
}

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
  const settled = () => p.waitForFunction(()=>!document.activeViewTransition &&
    !document.querySelector('.capturing,:root[data-destination]') &&
    !document.getAnimations().some(a=>a.effect?.pseudoElement?.startsWith('::view-transition')))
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
  await checkMachine(p,width)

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
    for (const key of ['about','posts','works','courses','paintings','gallery','personal','home']) {
      document.querySelector('nav a[href="#'+key+'"]').click()
    }
  })
  await settled()
  await p.locator('body.theme-home').waitFor()
  assert.equal(await p.locator('nav [aria-current]').getAttribute('href'),'#home')
  assert.equal(await p.locator('#home.opening,.turning-sheet').count(),0)
  assert.equal(await p.locator('#main > :visible').count(),1)
  await checkTransitions(p,width,settled)
  await go('courses')
  await settled()
  await checkBook(p,width)
  await go('home')
  await settled()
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
  if (await p.locator('.atlas-links').count()) {
    const rail = await p.locator('.atlas-links').elementHandle()
    for (const mode of ['timeline','cities','map']) {
      await p.locator('.atlas-links [data-view="'+mode+'"]').click()
      assert(await rail.evaluate(e=>e.isConnected && e.querySelector('[aria-current]')===document.activeElement))
    }
  } else assert(await p.locator('.first-view .pin-map').isVisible())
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
  await checkDirectRoutes(p,false)
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.evaluate(()=>{document.startViewTransition=undefined})
  await checkDirectRoutes(p,true)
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
