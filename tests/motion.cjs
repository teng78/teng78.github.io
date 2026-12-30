// Exercise real transitions as well as interruptions. Never assert a frame rate
// against a shared runner. Timeouts here detect stuck states, not slow devices.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const url = process.argv[2] || 'http://127.0.0.1:55125/'
const local = new URL(url).hostname === '127.0.0.1'
const sections = ['works','courses','album','posts','about','home']

async function checkNavDot(p,active) {
  const nav = p.locator('#navigation')
  const preview = async hash => {
    assert.equal(await nav.locator('a:has(.nav-dot)').getAttribute('href'),hash)
    assert.equal(await nav.locator('[aria-current]').getAttribute('href'),active)
  }
  await p.mouse.move(0,0)
  await preview(active)
  // Sample a jump at a known point so the check does not depend on frame rate.
  const flight = await nav.evaluate(el=>{
    const dot = el.querySelector('.nav-dot')
    const center = () => {
      const b = dot.firstElementChild.getBoundingClientRect()
      return [b.x+b.width/2,b.y+b.height/2]
    }
    const move = hash => el.querySelector('a[href="'+hash+'"]').dispatchEvent(
      new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse'}))
    const start = center()
    move('#about')
    for (const a of dot.getAnimations({subtree:true})) {
      a.pause()
      a.currentTime = a.effect.getTiming().duration*.4
    }
    const mid = center()
    move('#works')
    return {start,mid,redirected:center()}
  })
  assert(flight.mid[0]>flight.start[0] && flight.mid[1]<flight.start[1],'the dot should rise as it travels')
  assert(flight.mid.every((v,i)=>Math.abs(v-flight.redirected[i])<1),'a second jump must not snap to a label')
  await nav.locator('[href="#album"]').hover()
  await preview('#album')
  await nav.locator('[href="#about"]').hover()
  await p.mouse.move(0,0)
  await preview(active)
  await p.locator('.logo').focus()
  await p.keyboard.press('Tab')
  await preview('#home')
  await p.keyboard.press('Tab')
  await preview('#works')
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.waitForFunction(()=>!document.querySelector('.nav-dot').getAnimations({subtree:true}).length)
  await p.locator('#main').focus()
  await preview(active)
  await p.emulateMedia({reducedMotion:'no-preference'})
}

async function checkAgent(p) {
  const agent=p.locator('.agent')
  const read=await agent.evaluate(el=>{
    const code=el.querySelector('code')
    const [animation]=code.getAnimations()
    const position=time=>{
      animation.currentTime=time
      return getComputedStyle(code).backgroundPositionX
    }
    animation.pause()
    return {duration:animation.effect.getTiming().duration, start:position(0),mid:position(760),
      end:position(2016),hold:position(4600),repeat:position(4800)}
  })
  assert.equal(read.duration,4800)
  assert.notEqual(read.start,read.mid)
  assert.notEqual(read.mid,read.end)
  assert.equal(read.hold,read.end)
  assert.equal(read.start,read.repeat)
  assert.equal(await agent.evaluate(el=>el.getAnimations({subtree:true}).length),3)
  await p.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await agent.evaluate(el=>el.getAnimations({subtree:true}).length),0)
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.locator('.logo').click()
  assert.equal(await agent.evaluate(el=>el.getAnimations({subtree:true}).every(a=>a.playState==='running')),true)
}

// Subscribe to ready at click time. Sampling after a fixed delay can miss a
// short animation entirely on a busy runner.
async function checkTransitions(p,width,settled) {
  const names = new Set(), effects = new Set()
  for (const section of sections) {
    if (await p.locator('.menu').isVisible()) await p.locator('.menu').click()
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
    assert.equal(await p.locator('nav [aria-current] .nav-dot').count(),1)
    assert.equal(await p.locator('body.theme-'+section+' #main > :visible').count(),1)
    // A leftover snapshot must not block the new page or the next navigation.
    await p.locator('#main :is(a,button):visible:not(.manage-link)').first().click({trial:true})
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
  assert.equal(await tabs.nth(1).getAttribute('aria-selected'),'true')
  assert.equal(await spread.evaluate(book=>book.offsetHeight),height,'a page turn must not shift the book')
  const map=p.locator('.lab-route')
  await map.locator('[data-node=T]').click()
  assert.equal(await map.getAttribute('data-path'),'S','there is no direct bridge from S to T')
  await map.locator('[data-node=B]').click()
  assert.equal(await map.getAttribute('data-path'),'SB')
  await p.locator('.route-back').click()
  assert.equal(await map.getAttribute('data-path'),'S')
  // A third destination can interrupt a turn without leaving an old leaf on top.
  await hit(0)
  await hit(2)
  await settled()
  assert.equal(await tabs.nth(2).getAttribute('aria-selected'),'true')
  assert.equal(await spread.locator('.course-book:visible').count(),1)
  assert.equal(await spread.locator('[style*="z-index"]').count(),0)
  assert.equal(await spread.evaluate(book=>book.offsetHeight),height)
  const adder=p.locator('#book-logic-lab')
  await adder.locator('.bit-key').last().click()
  assert.equal(await adder.locator('.adder-result b').textContent(),'1 + 1 = 10₂')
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
    await touch('touchStart',.85)
    for(let i=1;i<=10;i++) await touch('touchMove',.85-i*.06)
    await touch('touchEnd')
    await settled()
    assert.equal(new URL(p.url()).hash,'#courses/logic-lab')
    await adder.locator('.bit-key').first().tap()
    assert.equal(await adder.locator('.adder-result b').textContent(),'0 + 1 = 01₂')
    await cdp.detach()
  }
}

async function checkTransparentCorners(layers) {
  for (const layer of await layers.all()) {
    const alpha=await layer.evaluate(async el=>{
      if (el instanceof HTMLImageElement) await el.decode()
      const ctx=document.createElement('canvas').getContext('2d')
      ctx.drawImage(el,0,0)
      return ctx.getImageData(0,0,1,1).data[3]
    })
    assert.equal(alpha,0,'model background must let the page theme show through')
  }
}

async function checkMachine(p,width) {
  const machine = p.locator('.machine')
  const monitor = machine.locator('.monitor')
  const workers = () => p.workers().filter(w=>new URL(w.url()).pathname.endsWith('/workstation.js'))
  assert.equal(workers().length,0,'static poster should not require WebGL')
  // The terminal is a cropped screen overlay, not a full model.
  await checkTransparentCorners(p.locator('.model-view img:not(.monitor .alternate)'))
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
    assert.equal(await flat.count(),5)
    for(const button of await flat.all()){
      await button.tap()
      assert.equal(await button.locator('.alternate-on').count(),1)
      assert.equal(await button.locator('.alternate').evaluate(el=>getComputedStyle(el).opacity),'1')
      assert.equal(await button.locator('img:first-child').isVisible(),await button.evaluate(b=>b.dataset.model==='ics'))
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
  for(const id of ['fpga','graph','submitready','repnote']){
    const button=p.locator('[data-model="'+id+'"]')
    await button.press('ArrowRight')
    await button.locator('canvas').waitFor()
    await button.press('Space')
    assert.equal(await button.locator('.alternate-on').count(),1)
    await button.press('Home')
  }
  assert.equal(await p.locator('.project-model .alternate-on').count(),5)
  assert.equal(await p.locator('.model-view img:visible').count(),0,'posters must disappear behind live models')
  await checkTransparentCorners(p.locator('.model-view canvas'))
  assert.equal(workers().length,1)
}

async function check(browser,width) {
  const p = await browser.newPage({viewport:{width,height:844},hasTouch:width<761})
  const errors = []
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{ if (r.status()>=400) errors.push(r.status()+' '+r.url()) })
  const go = async section => {
    if (await p.locator('.menu').isVisible()) await p.locator('.menu').click()
    await p.locator('nav a[href="#'+section+'"]').click()
    await p.locator('body.theme-'+section).waitFor()
  }
  const settled = () => p.waitForFunction(()=>!document.activeViewTransition &&
    !document.querySelector('.capturing,:root[data-destination]') &&
    !document.getAnimations().some(a=>a.effect?.pseudoElement?.startsWith('::view-transition')))
  let release
  if (local) {
    const delay = new Promise(resolve=>{release=resolve})
    await p.route('**/library.json',async r=>{
      await delay
      const data=await (await r.fetch()).json()
      data.gallery=['avatar.jpg','desk.webp','network.webp'].map((src,i)=>({
        id:'photo-'+i, title:String(i), type:'照片', album:'旅行',src:'assets/'+src
      }))
      await r.fulfill({json:data})
    },{times:1})
  }
  await p.goto(url,{waitUntil:'domcontentloaded'})
  assert(await p.locator('#home').evaluate(e=>e.getBoundingClientRect().left===0))
  assert.equal(await p.evaluate(()=>document.getAnimations().some(a=>a.animationName==='place-book')),false)
  if (width<761) {
    await p.locator('.menu').tap()
    assert(await p.locator('nav .nav-dot').isHidden())
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('.menu').getAttribute('aria-expanded'),'false')
  }
  await checkAgent(p)
  if (width>760) await checkNavDot(p,'#home')
  await go('works') // Even if the album list is still in flight.
  release?.()
  await settled()
  if (width>760) await checkNavDot(p,'#works')
  assert.match(await p.title(),/GitHub/)
  await checkMachine(p,width)

  if (width>760) {
    // Browser snapshots must not intercept a second physical click.
    const box = await p.locator('nav a[href="#album"]').boundingBox()
    const x = box.x+box.width/2, y = box.y+box.height/2
    const hit = await p.evaluate(async ([x,y])=>{
      document.querySelector('nav a[href="#courses"]').click()
      await document.activeViewTransition?.ready
      return document.elementFromPoint(x,y).closest('a')?.hash
    },[x,y])
    assert.equal(hit,'#album')
    await p.mouse.click(x,y)
    await p.locator('body.theme-album').waitFor()
    await settled()
  }

  // A skipped ViewTransition can still call its update callback later.
  await p.evaluate(()=>{
    for (const key of ['about','posts','works','courses','album','home']) {
      document.querySelector('nav a[href="#'+key+'"]').click()
    }
  })
  await settled()
  await p.locator('body.theme-home').waitFor()
  assert.equal(await p.locator('nav [aria-current]').getAttribute('href'),'#home')
  assert.equal(await p.locator('.turning-sheet').count(),0)
  assert.equal(await p.locator('#main > :visible').count(),1)
  await checkTransitions(p,width,settled)
  await go('courses')
  await settled()
  await checkBook(p,width)
  await go('home')
  await settled()
  await go('works')
  await settled()
  await p.goto(url+'#featured-works')
  await p.locator('#featured-works').waitFor()
  await settled()
  if (local) await p.locator('.selection a').first().waitFor()
  if (await p.locator('.selection a').count()) {
    const highlight = p.locator('.selection a').first()
    await p.locator('#featured .lead img').evaluate(img=>img.decode())
    await highlight.scrollIntoViewIfNeeded()
    const box = await highlight.boundingBox()
    const y = await p.evaluate(()=>scrollY)
    await p.mouse.click(box.x+box.width/2,box.y+box.height/2)
    await p.locator('#viewer[open]').waitFor()
    await p.keyboard.press('Escape')
    await p.locator('#viewer').waitFor({state:'hidden'})
    assert.equal(new URL(p.url()).hash,'#featured-works')
    assert(Math.abs(await p.evaluate(()=>scrollY)-y)<2,'keep the selected thumbnail in place')
  }
  await go('album')
  await settled()
  if (local) {
    const preview = p.locator('.frame-grid a').nth(1)
    const selected = await preview.getAttribute('href')
    await preview.click()
    await p.locator('#viewer[open]').waitFor()
    for (const key of ['ArrowLeft','ArrowLeft','ArrowRight','ArrowRight']) await p.keyboard.press(key)
    await p.locator('#viewer figure:not([aria-busy])').waitFor()
    assert.equal(new URL(p.url()).hash,selected)
    assert.equal(await p.locator('#viewer img').getAttribute('src'),await preview.locator('img').getAttribute('src'))
    await p.keyboard.press('Escape')
    await p.locator('#viewer').waitFor({state:'hidden'})
    await p.locator('.departing').waitFor({state:'detached'})
    assert.equal(await preview.getAttribute('href'),selected)
  }
  await go('posts')
  await p.locator('.newest-note .note-open').click()
  await p.locator('.note-reader .note-text').waitFor()
  await p.keyboard.press('Escape')
  await p.locator('.newest-note .note-open[aria-current]').waitFor()
  assert.equal(await p.locator('.note-reader,.book-spread,.turning-sheet').count(),0)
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
