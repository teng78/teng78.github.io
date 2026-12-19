// Direct links and project walkthroughs, including owner fields left blank at launch.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'http://127.0.0.1:55125/'
const examples = {
  ics: ['.interrupt-trace','proc.c','#courses/ics-lab'],
  graph: ['.weighted-path','paths.py','#courses/graph-lab'],
  submitready: ['.report-diff','style.ts','https://submitready.onrender.com/']
}

;(async()=>{
  const browser = await chromium.launch({channel:'chrome'})
  const errors = []
  try {
    for (const width of [320,390,768,1440]) {
      const page = await browser.newPage({viewport:{width,height:900}, reducedMotion:'reduce'})
      page.setDefaultTimeout(6500)
      page.on('pageerror', error => errors.push(error.message))
      page.on('response', response => { if (response.status()>=400) errors.push(response.status()+' '+response.url()) })
      const fit = async () => {
        await page.evaluate(()=>document.fonts.ready)
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url()+' overflows at '+width)
      }
      await page.goto(base+'#works')
      const detail = page.locator('.project-detail')
      for (const [id,[diagram,file,destination]] of Object.entries(examples)) {
        const hash = '#work/'+id
        const heading = page.locator('h2 a[href="'+hash+'"]')
        const title = await heading.textContent()
        const actions = await page.locator('.repository article').filter({has:heading}).locator('.actions a')
          .evaluateAll(links=>links.map(a=>a.getAttribute('href')))
        assert.equal(new Set(actions).size,actions.length)
        await fit()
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
        await fit()
        if(width===390) {
          await page.reload()
          await detail.locator(diagram).waitFor()
          await fit()
        }
        await detail.locator('.project-back').click()
        await heading.waitFor()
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
