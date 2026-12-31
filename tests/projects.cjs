// Direct links and project walkthroughs, including owner fields left blank at launch.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'http://127.0.0.1:55125/'
const examples = {
  fpga: ['.fire-demo','lab_model.h','https://github.com/teng78/marsh-station/blob/main/docs/TOUR.md'],
  ics: ['.interrupt-trace','proc.c','#courses/ics-lab'],
  graph: ['.weighted-path','paths.py','#courses/graph-lab'],
  submitready: ['.report-diff','style.ts','https://submitready.onrender.com/'],
  repnote: ['.training-demo','training.js','https://lianjian-repnote.netlify.app/']
}

;(async()=>{
  const browser = await chromium.launch({channel:'chrome'})
  const errors = []
  try {
    for (const width of [320,390,768,1024,1440]) {
      const page = await browser.newPage({viewport:{width,height:900}, reducedMotion:'reduce'})
      page.setDefaultTimeout(6500)
      page.on('pageerror', error => errors.push(error.message))
      page.on('response', response => { if (response.status()>=400) errors.push(response.status()+' '+response.url()) })
      const fit = async () => {
        await page.evaluate(()=>document.fonts.ready)
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url()+' overflows at '+width)
      }
      await page.goto(base+'#works')
      await page.locator('.repo-grid').waitFor()
      await fit()
      const grid=await page.locator('.repo-grid > article').evaluateAll(cards=>cards.map(card=>{
        const {x,y,width,height}=card.getBoundingClientRect()
        const title=card.querySelector('h2 a')
        const rect=title.getBoundingClientRect()
        const view=card.querySelector('.model-view').getBoundingClientRect()
        return {x,y,width,height,href:title.hash,overlap:rect.x<view.right && view.left<rect.right &&
          rect.y<view.bottom && view.top<rect.bottom}
      }))
      assert.deepEqual(grid.map(c=>c.href),Object.keys(examples).map(id=>'#work/'+id))
      const [a,b,c,d,repnote]=grid
      assert(a.x===c.x && b.x===d.x && a.y===b.y && c.y===d.y && a.x<b.x && a.y<c.y)
      assert(repnote.x===a.x && repnote.y===c.y+c.height,'RepNote starts the next row')
      for(const card of grid){
        assert(Math.abs(card.width-a.width)<1 && Math.abs(card.height-a.height)<1)
        assert(!card.overlap,'model covers heading at '+width)
      }
      const detail = page.locator('.project-detail')
      for (const [id,[diagram,file,destination]] of Object.entries(examples)) {
        const hash = '#work/'+id
        const heading = page.locator('h2 a[href="'+hash+'"]')
        const title = await heading.textContent()
        const actions = await page.locator('.repository article').filter({has:heading}).locator('.actions a')
          .evaluateAll(links=>links.map(a=>a.getAttribute('href')))
        assert.equal(new Set(actions).size,actions.length)
        if(id==='ics'){
          const book = page.locator('.repo-grid article').filter({has:heading}).getByRole('link',{name:'原教材'})
          assert(await book.isVisible())
          assert.equal(await book.getAttribute('href'),'https://nju-projectn.github.io/ics-pa-gitbook/ics2026/')
        }
        await fit()
        if(id==='repnote'){
          assert.deepEqual(actions,[destination,'https://github.com/teng78/lianjian'])
          await page.mouse.wheel(0,1100)
          await page.waitForFunction(()=>scrollY>0)
          assert(await heading.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight))
        }
        const scroll=await page.evaluate(()=>scrollY)
        await heading.click()
        await detail.locator(diagram).waitFor()
        assert.equal(new URL(page.url()).hash,hash)
        assert.equal(await detail.locator('h1').textContent(),title)
        assert((await page.title()).includes(title))
        assert.equal(await page.locator('.mast nav [aria-current="page"]').getAttribute('href'),'#works')
        assert.deepEqual(await detail.locator('.detail-intro .actions a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),actions)
        assert(await detail.locator('a[href$="/'+file+'"]').isVisible())
        assert(await detail.locator('a[href="'+destination+'"]').isVisible())
        await detail.locator('.detail-intro img').evaluate(image=>image.decode())
        if(id==='repnote'){
          assert.equal(await page.evaluate(()=>scrollY),0)
          const demo=detail.locator(diagram)
          const rest=demo.getByRole('button')
          assert.match(await demo.locator('output').innerText(),/2,295 kg/)
          await rest.click()
          assert.equal(await rest.getAttribute('aria-pressed'),'true')
          assert.match(await demo.locator('output').innerText(),/^0 kg$/)
          await rest.press('Space')
          assert.equal(await rest.getAttribute('aria-pressed'),'false')
          assert.match(await demo.locator('output').innerText(),/2,295 kg/)
        }
        if(id==='fpga'){
          const fire=detail.locator('.fire-demo')
          const pixels=()=>fire.locator('canvas').evaluate(canvas=>canvas.toDataURL())
          let last=await pixels()
          for(const wind of [-1,1,0]){
            await fire.locator('[data-wind="'+wind+'"]').click()
            assert.equal(await fire.locator('[aria-pressed=true]').getAttribute('data-wind'),String(wind))
            const current=await pixels()
            assert(last!==current)
            last=current
          }
        }
        await fit()
        if(width===390) {
          await page.reload()
          await detail.locator(diagram).waitFor()
          await fit()
        }
        await detail.locator('.project-back').click()
        await heading.waitFor()
        if(id==='repnote' && width!==390){
          assert(Math.abs(await page.evaluate(()=>scrollY)-scroll)<=1,'return to the same project after reading')
        }
      }
      if (width===390 && ['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname)) {
        // Only intercept local reads. No editor calls or writes to the real library.
        const note = '<i>文字</i>\n下一行'
        await page.route(new URL('library.json',base).href,route=>route.fulfill({
          json:{gallery:[],posts:[],writing:{graph:note}}
        }))
        await page.goto(base+'#work/graph')
        await page.reload()
        const record = detail.locator('.project-note')
        assert.equal(await record.locator('p').textContent(),note)
        assert.equal(await record.locator('i').count(),0)
        await page.evaluate(()=>{
          const project = id=>site.projects.find(p=>p.id===id)
          project('graph').screenshot = 'assets/nodes.webp'
          project('ics').note = ' '
          project('ics').screenshot = '//example.com/picture.png'
        })
        await page.goto(base+'#work/ics')
        await detail.locator('.interrupt-trace').waitFor()
        assert.equal(await record.count(),0)
        await page.goto(base+'#work/graph')
        assert.equal(await record.locator('img').getAttribute('src'),'assets/nodes.webp')
        await fit()
      }
      await page.close()
      console.log('PASS projects',width)
    }
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
