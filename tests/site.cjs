// Chrome smoke tests, with either a local server or a deployed origin.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const url = process.argv[2] || 'http://127.0.0.1:55125/'
;(async()=>{
  const browser = await chromium.launch({channel:'chrome'})
  const errors = []
  try {
    for (const width of [390, 1440]) {
      const p=await browser.newPage({viewport:{width,height:920},reducedMotion:'reduce'})
      p.setDefaultTimeout(6500)
      p.on('pageerror',err=>errors.push(err.message))
      p.on('response',r=>{ if(r.status()>=400)errors.push(r.url()+' '+r.status()) })
      await p.goto(url,{waitUntil:'networkidle'})
      assert.equal(await p.locator('nav a').count(),8)
      assert.equal(await p.locator('.logo img').evaluate(img=>img.naturalWidth),1080)
      const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+p.url()+' '+width)
      const headers = {}
      const nav = async name=>{
        if(width<761) await p.locator('.menu').click()
        await p.locator('nav a[href="#'+name+'"]').click()
        await p.locator('body.theme-'+name).waitFor()
        assert.equal(await p.locator('.mast nav [aria-current="page"]').getAttribute('href'),'#'+name)
        headers[name] = await p.locator('.mast').evaluate(async mast=>{
          await document.fonts.ready
          const box = el=>{
            const {x,y,width,height} = el.getBoundingClientRect()
            return [x,y,width,height].map(Math.round)
          }
          const controls = [...mast.querySelectorAll('.logo img,.logo svg,.menu,nav a,.git svg')]
          return {
            bar:box(mast), background:getComputedStyle(mast).backgroundColor,
            controls:controls.filter(el=>el.getClientRects().length).map(box)
          }
        })
        await fit()
      }
      await fit()
      assert.equal(await p.locator('#posts:visible,#about:visible,#gallery:visible').count(),0)
      assert.equal(await p.locator('#featured .project').count(),3)
      assert(await p.locator('#featured').getByText('ICS PA 2026').count())
      const checkCodeShift = async selector=>{
        const card = p.locator(selector).filter({has:p.getByRole('heading',{name:'CodeShift',exact:true})})
        assert.equal(await card.count(),1)
        assert.match(await card.innerText(),/XeLaTeX.*PDF.*实验报告/)
        assert.deepEqual(await card.locator('a').evaluateAll(links=>links.map(a=>a.href)),
          ['https://github.com/teng78/SubmitReady','https://submitready.onrender.com/'])
      }
      await checkCodeShift('#featured article')
      assert(!((await p.locator('body').innerText()).includes('照片配色')))
      await nav('works')
      await checkCodeShift('.repository article')
      assert(await p.locator('#page a[href$="/PA-ICS2026"]').count())
      assert(await p.locator('#page a[href$="/PA_REVIEW.md"]').count())
      await p.locator('.repository img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())))
      const computer=p.locator('.machine')
      await computer.press('Enter')
      assert.equal(await computer.locator('.monitor.terminal').count(),1)
      await computer.press('Space')
      assert.equal(await computer.locator('.monitor.terminal').count(),0)
      await nav('courses')
      const courses = p.locator('.course-book')
      const tabs = p.locator('.course-tabs button[role="tab"]')
      assert.equal(await courses.count(),2)
      assert.equal(await tabs.count(),2)
      const selectedCourse = async index=>{
        await courses.nth(index).waitFor()
        assert(await courses.nth(1-index).isHidden())
        assert.equal(await tabs.nth(index).getAttribute('aria-selected'),'true')
        assert.equal(await tabs.nth(1-index).getAttribute('aria-selected'),'false')
        await fit()
      }
      const checkCourse = async (index,title,base,lab)=>{
        await selectedCourse(index)
        const book = courses.nth(index)
        assert(await book.getByRole('heading',{name:title,exact:true}).isVisible())
        const art = book.locator('.course-art')
        await art.scrollIntoViewIfNeeded()
        await art.evaluate(img=>img.decode())
        assert(await art.getAttribute('alt'))
        const links = book.locator('a[href]')
        const destinations = await links.evaluateAll(els=>els.map(a=>a.href))
        assert.deepEqual([...new Set(destinations)].sort(),[base,lab].sort())
        // The illustration and each text link remain clickable beside the lab.
        for(const el of [art,...await links.all()]){
          await el.scrollIntoViewIfNeeded()
          const target = await el.evaluate(el=>{
            const {left,top,width,height} = el.getBoundingClientRect()
            const a = document.elementFromPoint(left+width/2,top+height/2)?.closest('a')
            return [a?.href,a?.target]
          })
          assert.deepEqual(target,[await el.getAttribute('href') || base,'_blank'])
        }
      }
      await checkCourse(0,'计算机系统实验室','https://teng78.github.io/ics-lab/','https://teng78.github.io/ics-lab/#/unit/u-9-5-1')
      const ics = courses.first(), graph = courses.last()
      const board = ics.locator('.lab-board')
      assert.equal(await board.getAttribute('data-step'),'0')
      await ics.locator('.enter-key').click()
      assert.equal(await board.getAttribute('data-step'),'1')
      const steps = ics.locator('.lab-step[data-step]')
      assert.deepEqual(await steps.evaluateAll(els=>els.map(el=>el.dataset.step)),['1','2','3','4'])
      await steps.last().click()
      assert.equal(await board.getAttribute('data-step'),'4')
      assert.match(await ics.locator('.lab-display').innerText(),/Hello\s+world!/)

      await tabs.last().click()
      await checkCourse(1,'图论实验室','https://teng78.github.io/graph-lab/','https://teng78.github.io/graph-lab/#/sec-2-3#lab-2-3-bfs')
      const route = graph.locator('.lab-route')
      assert.deepEqual(await graph.locator('[data-node]').evaluateAll(els=>els.map(el=>el.dataset.node)),[...'SABCDEFT'])
      assert.equal(await route.getAttribute('data-path'),'S')
      for(const path of ['SA','SAD','SADT']){
        await graph.locator('[data-node="'+path.at(-1)+'"]').click()
        assert.equal(await route.getAttribute('data-path'),path)
      }
      // Keyboard navigation should retain both experiments in place.
      await tabs.last().press('ArrowLeft')
      await selectedCourse(0)
      assert.equal(await board.getAttribute('data-step'),'4')
      await tabs.first().press('ArrowRight')
      await selectedCourse(1)
      assert.equal(await route.getAttribute('data-path'),'SADT')
      await graph.locator('.route-reset').click()
      assert.equal(await route.getAttribute('data-path'),'S')
      await graph.locator('.route-solve').click()
      assert.match(await route.getAttribute('data-path'),/^S[A-F]{2}T$/)
      await nav('gallery')
      const roll = p.locator('.film-roll:has(.negatives)').first()
      if(width>=761) assert(await p.locator('#gallery').evaluate(el=>{
        const {left,right} = el.getBoundingClientRect()
        return Math.abs(left+right-document.documentElement.clientWidth)<=2
      }),'photography section should be horizontally centered')
      if(await roll.count()){
        const frame = roll.locator('.negatives [data-frame]').nth(1)
        const preview = roll.locator('.viewfinder a.print')
        const first = await preview.getAttribute('href')
        await frame.click()
        const selected = await preview.getAttribute('href')
        assert.notEqual(selected,first)
        await preview.click()
        await p.locator('#viewer[open]').waitFor()
        assert.equal(new URL(p.url()).hash,selected)
        await p.keyboard.press('Escape')
        await p.locator('#viewer').waitFor({state:'hidden'})
        assert.equal(new URL(p.url()).hash,'#gallery')
        assert.equal(await frame.getAttribute('aria-pressed'),'true')
        assert.equal(await preview.getAttribute('href'),selected)
      }
      if(await p.locator('.album-folder').count()){
        await p.locator('.album-folder').first().click()
        await p.locator('.album-grid a.print').first().waitFor()
        await fit()
        await p.locator('.album-back').click()
      }
      await nav('paintings')
      assert.equal(await p.locator('.salon .album-folder[data-album="AI 油画示例"]').count(),0)
      await p.locator('.album-folder').filter({hasText:'九景'}).click()
      await p.locator('.album-back').waitFor()
      assert.equal(await p.locator('.album-grid img').count(),9)
      await fit()
      await p.locator('.album-grid a.print').first().click()
      await p.waitForSelector('dialog[open]')
      await p.keyboard.press('ArrowRight')
      assert(p.url().endsWith('photo/green-02'))
      await p.keyboard.press('Escape')
      await p.locator('#viewer').waitFor({state:'hidden'})
      await p.locator('.album-back').click()
      await nav('personal')
      await p.waitForSelector('.travel-board .pin-map img')
      assert.deepEqual((await p.locator('.atlas-links a').allTextContents()).map(text=>text.trim()),['地图','时间轴','城市'])
      assert.equal(await p.locator('#gallery .manage-link').getAttribute('href'),'manage/#personal')
      assert(await p.locator('.atlas-edit[href="manage/#personal"]').isVisible())
      assert.equal(await p.locator('#about video').count(),0)
      await nav('posts')
      const reader = p.locator('#posts .notebook-reader')
      const spread = p.locator('#posts .notebook-reader > .book-spread')
      const toc = spread.locator('.toc-list')
      const columns = spread.locator('.book-window > .book-columns')
      const controls = reader.locator('.book-controls')
      const prev = controls.locator('.page-prev')
      const next = controls.locator('.page-next')
      const index = controls.locator('a.book-index[href="#posts"]')
      const bookFits = async()=>{
        await fit()
        assert(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight),'vertical overflow '+p.url()+' '+width)
      }
      await toc.waitFor()
      await bookFits()
      const indexBox = await spread.boundingBox()
      await toc.locator('a[href="#post/language-curse"]').click()
      await columns.locator('.prose p').first().waitFor()
      await reader.locator('.book-spread[data-page="1"][data-pages]:not([data-pages="1"])').waitFor()
      assert.equal(await columns.locator('h1').innerText(),'语言的诅咒')
      assert.deepEqual(await spread.boundingBox(),indexBox,'opening an essay should keep the book in place')
      assert.equal(await columns.locator('.prose p').count(),26)
      assert.equal(await controls.count(),1)
      assert.equal(await controls.locator('.page-count').count(),1)
      assert(Number(await spread.getAttribute('data-pages'))>1)
      assert(await prev.isDisabled())
      await bookFits()
      await next.click()
      await reader.locator('.book-spread[data-page]:not([data-page="1"])').waitFor()
      assert(Number(await spread.getAttribute('data-page'))>1)
      await bookFits()
      await prev.click()
      await reader.locator('.book-spread[data-page="1"]').waitFor()
      assert(await prev.isDisabled())
      const pageCount = Number(await spread.getAttribute('data-pages'))
      for(let i=0;i<pageCount && !await next.isDisabled();i++) await p.keyboard.press('ArrowRight')
      assert(await next.isDisabled())
      const endingFits = await columns.evaluate(el=>{
        const viewport = el.parentElement.getBoundingClientRect()
        const text = el.querySelector('.prose p:last-of-type')
        const last = Array.from(text.getClientRects()).at(-1)
        return last.left >= viewport.left-1 && last.right <= viewport.right+1 && last.bottom <= viewport.bottom+1
      })
      assert(endingFits,'last paragraph must be fully reachable')
      await bookFits()
      await index.click()
      await toc.waitFor()
      await bookFits()
      await nav('about')
      const sky = p.locator('.night-sky canvas')
      const toggle = p.locator('.sky-toggle')
      await sky.waitFor()
      assert.equal(await p.locator('#about video').count(),0)
      await p.waitForFunction(()=>{
        const canvas = document.querySelector('.night-sky canvas')
        if(!canvas.width || !canvas.height) return false
        const pixels = new Uint32Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.buffer)
        return pixels.some(pixel=>pixel!==pixels[0])
      })
      const checkSky = async playing=>{
        assert.equal(await toggle.evaluate(el=>el.classList.contains('playing')),playing)
        assert.equal(await toggle.getAttribute('aria-label'),playing?'暂停星轨动画':'播放星轨动画')
        const changed = await sky.evaluate(async (canvas,playing)=>{
          const ctx = canvas.getContext('2d')
          const pixels = ()=>new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer)
          const start = pixels()
          const end = performance.now()+(playing?2500:450)
          do {
            await new Promise(resolve=>setTimeout(resolve,150))
            if(pixels().some((pixel,i)=>pixel!==start[i])) return true
          } while(performance.now()<end)
          return false
        },playing)
        assert.equal(changed,playing,playing?'star trails should move':'star trails should stay still')
      }
      await checkSky(false) // Reduced motion starts on a still frame.
      await toggle.click()
      await checkSky(true)
      await toggle.click()
      await checkSky(false)
      assert.equal(await p.locator('#about .portrait').evaluate(img=>img.naturalWidth),1080)
      assert.equal(await p.locator('a[href="mailto:17852058303@163.com"]').count(),2)
      assert.match(await p.locator('#about .qq').textContent(),/3514049871/)
      await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText(v){window.copiedValue=v}}}))
      await p.locator('#about .qq').click()
      assert.equal(await p.evaluate(()=>window.copiedValue),'3514049871')
      await nav('home')
      assert.equal(headers.personal.background,'rgb(11, 25, 44)')
      assert.equal(headers.personal.bar[2],await p.evaluate(()=>document.documentElement.clientWidth))
      for(const [name,header] of Object.entries(headers)){
        assert.deepEqual(header,headers.personal,'header differs from #personal on #'+name+' at '+width+'px')
      }
      await p.goto(url+'#photo/green-04'); await p.reload()
      await p.waitForSelector('dialog[open]')
      assert((await p.locator('#viewer strong').textContent()).includes('流星与雪峰'))
      await p.locator('#viewer .close').click()
      await p.goto(url+'manage/')
      await p.waitForSelector('#desktop')
      assert(await p.locator('#credential').isHidden())
      assert(await p.locator('#console').isHidden())
      await p.waitForFunction(()=>typeof document.querySelector('#auth').onsubmit === 'function')
      await fit()
      if(['127.0.0.1','localhost','[::1]'].includes(new URL(url).hostname)){
        const gallery = [
          ['sea','南京','旅行',70,40], ['tokyo','杭州','旅行',73,47], ['leaf','南京','日常',70,40]
        ].map(([key,city,album,x,y])=>({
          id:'map-'+key,title:key,type:'个人精选',src:'assets/'+key+'.jpg',album,pin:{x,y,city}
        }))
        gallery[0].taken = '2025-01-01'
        gallery[2].taken = '2023-01-01'
        const posts = ['春雨','夏夜','秋风'].map((title,i)=>({
          id:'journal-'+i,title,date:'2026-11-0'+(3-i),file:'posts/journal-'+i+'.md'
        }))
        for(const post of posts){
          await p.route(new URL(post.file,url).href,route=>route.fulfill({
            contentType:'text/markdown; charset=utf-8',body:post.title+'的正文'
          }))
        }
        await p.route(new URL('library.json',url).href,route=>route.fulfill({json:{gallery,posts}}))
        const openShortPost = async post=>{
          await toc.waitFor()
          assert.equal(new URL(p.url()).hash,'#posts')
          assert.equal(await toc.locator('a').count(),posts.length)
          await bookFits()
          await toc.locator('a[href="#post/'+post.id+'"]').click()
          await columns.locator('.prose p').filter({hasText:post.title+'的正文'}).first().waitFor()
          await reader.locator('.book-spread[data-page="1"][data-pages]').waitFor()
          assert.equal(await columns.locator('h1').innerText(),post.title)
          assert.equal(new URL(p.url()).hash,'#post/'+post.id)
          assert(await prev.isDisabled())
          assert(await next.isDisabled())
          await bookFits()
        }
        await p.goto(url+'#posts')
        await openShortPost(posts[1])
        await index.click()
        await openShortPost(posts[2])
        const collection = Array.from({length:32},(_,i)=>({...posts[0],title:'随笔 '+(i+1),id:'essay-'+i}))
        await p.route(new URL('library.json',url).href,route=>route.fulfill({json:{gallery,posts:collection}}))
        await p.goto(url+'#posts')
        await p.reload()
        await toc.waitFor()
        const firstPage = await toc.locator('a').count()
        assert(firstPage > 0 && firstPage < collection.length)
        await next.click()
        const target = '#post/essay-'+firstPage
        await toc.locator('a[href="'+target+'"]').click()
        await index.waitFor()
        await p.keyboard.press('Escape')
        await toc.locator('a[href="'+target+'"][aria-current]').waitFor()
        await bookFits()
        await p.goto(url+'#personal')
        await p.locator('.city-pin[data-city="南京"]').waitFor()
        assert.equal(await p.locator('.city-pin').count(),2)
        assert.equal(await p.locator('.city-preview img').count(),2)
        await fit()
        for(const control of ['.city-pin','.city-preview']){
          await p.locator(control+'[data-city="南京"]').click()
          await p.locator('#viewer[open]').waitFor()
          assert.equal(new URL(p.url()).hash,'#photo/map-sea')
          await p.keyboard.press('ArrowRight')
          assert.equal(new URL(p.url()).hash,'#photo/map-leaf')
          await p.keyboard.press('Escape')
          await p.locator('#viewer').waitFor({state:'hidden'})
          assert.equal(new URL(p.url()).hash,'#personal')
        }
        const travelTab = name=>p.locator('.atlas-links a[href="#personal?view='+name+'"]')
        await travelTab('cities').click()
        await fit()
        assert.equal(await p.locator('.city-card').count(),2)
        await p.locator('.city-card[data-city="南京"]').click()
        await p.locator('#viewer[open]').waitFor()
        assert.match(await p.locator('#viewer small').textContent(),/1 \/ 2/)
        await p.keyboard.press('Escape')
        await p.locator('#viewer').waitFor({state:'hidden'})
        assert.equal(new URL(p.url()).hash,'#personal?view=cities')
        await travelTab('timeline').click()
        assert.deepEqual(await p.locator('.atlas-year h2').allTextContents(),['2025','2023','未标日期'])
        await p.locator('[data-year="2023"] .city-card').click()
        await p.locator('#viewer[open]').waitFor()
        assert.equal(new URL(p.url()).hash,'#photo/map-leaf')
        assert.match(await p.locator('#viewer small').textContent(),/1 \/ 1/)
        await p.keyboard.press('Escape')
        await p.locator('#viewer').waitFor({state:'hidden'})
        await travelTab('cities').click()
        await p.locator('.city-card[data-city="南京"]').waitFor()
        await p.locator('.add-city').click()
        const search = p.locator('.city-search input')
        await search.fill('北京市')
        await search.press('Enter')
        await p.locator('.trial-pin').waitFor()
        assert.equal(await p.locator('.city-pin').count(),2)
        assert.equal(decodeURIComponent(await p.locator('.city-results a').getAttribute('href')),'manage/#personal?city=北京')
        await fit()
        await search.fill('南京')
        await p.locator('.city-results [data-place="南京"]').click()
        await p.locator('#viewer[open]').waitFor()
        assert.equal(new URL(p.url()).hash,'#photo/map-sea')
      }
      console.log('PASS',width)
      await p.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
