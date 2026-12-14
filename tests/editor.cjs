// Run against a local static server. No credentials, Git writes or external requests.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const docs = path.join(process.env.BLOG_DIR || path.resolve(__dirname,'..'), 'docs')
const origin = new URL(process.argv[2] || 'http://127.0.0.1:55125/').origin
assert.equal(new URL(origin).hostname, '127.0.0.1')
const key = 'X'.repeat(43)
const original = JSON.parse(fs.readFileSync(path.join(docs,'library.json'),'utf8'))

async function test(browser,width) {
  const page = await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'})
  page.setDefaultTimeout(7000)
  const library = structuredClone(original), updates = [], errors = []
  const version = () => updates.length.toString(16).padStart(40,'0')
  page.on('pageerror',e => errors.push(e.message))
  await page.route('**/*', async route => {
    const req = route.request()
    if (req.method()==='GET' && new URL(req.url()).origin===origin) {
      return route.continue()
    }
    if (req.resourceType()==='image') return route.fulfill({path:path.join(docs,'assets','sea.jpg')})
    errors.push('Blocked unexpected request ' + req.url())
    return route.abort()
  })
  await page.route('**/__owner/*', async route => {
    const req = route.request()
    try {
      assert.equal(req.method(),'POST')
      assert.equal(req.headers()['x-owner-key'],key)
      if (req.url()===origin+'/__owner/publish') {
        const {baseSha,change} = req.postDataJSON()
        assert.equal(baseSha,version())
        const {kind,add,remove,move} = change
        const kept = library[kind].filter(r=>!remove.includes(r.id))
        if (move) for (const r of kept) if (move.ids.includes(r.id)) r.album = move.album
        library[kind] = [...add.map((r,i)=>({...r,id:'mock-'+i})), ...kept]
        updates.push(change)
      } else assert.equal(req.url(),origin+'/__owner/load')
      await route.fulfill({json:{sha:version(), library}})
    } catch(e) {
      errors.push(e.message)
      await route.fulfill({status:400,json:{error:'Mock request failed'}})
    }
  })
  const click = s=>page.locator(s).click()
  const fit = async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  const rows = page.locator('#entries input')
  async function accept(n) {
    await page.locator('dialog[open]').waitFor()
    assert.equal(await page.locator('#checklist li').count(),n)
    await fit()
    const expected = updates.length + 1
    await click('#commit')
    await page.locator('#console[aria-busy=false] #list-panel').waitFor()
    assert.equal(updates.length,expected)
    return updates.at(-1)
  }
  async function remove(n) {
    assert.equal(await rows.count(),n)
    await click('#all')
    const count = updates.length
    await click('#remove')
    await click('#keep')
    assert.equal(updates.length,count)
    assert.equal(await page.locator('#entries input:checked').count(),n)
    await click('#remove')
    assert.equal((await accept(n)).remove.length,n)
  }
  await page.goto(origin+'/manage/#local='+key)
  await page.locator('#console:visible').waitFor()
  assert(!page.url().includes(key))
  await fit()
  await page.selectOption('#medium','gallery')
  await click('#all')
  assert.equal(await page.locator('#entries input:checked').count(),original.gallery.filter(x=>x.type==='摄影').length)
  await page.selectOption('#medium','personal')
  assert.equal(await page.locator('#entries input:checked').count(),0)
  await click('#add')
  assert.equal(await page.inputValue('.draft-type'),'个人精选')
  await page.fill('.draft-new input','试验相册')
  await page.setInputFiles('#draft input[type=file]',['sea','leaf'].map(n=>path.join(docs,'assets',n+'.jpg')))
  await page.locator('#save:enabled').waitFor()
  await fit()
  await click('#save')
  const photos = (await accept(2)).add
  assert(photos.every(r=>r.type==='个人精选' && r.album==='试验相册' && r.image && r.thumb))
  await click('#all')
  await click('#move')
  await page.fill('#target','新建相册')
  assert.deepEqual((await accept(2)).move,{ids:['mock-0','mock-1'],album:'新建相册'})
  assert.equal(await page.inputValue('#album'),'新建相册')
  await remove(2)
  await click('[data-kind=posts]')
  await click('#add')
  const bodies = ['  第一段\n\n第二段  \n','导入纯文本']
  await page.setInputFiles('#draft input[type=file]',bodies.map((text,i)=>({
    name:i?'样稿二.txt':'样稿一.md', mimeType:i?'text/plain':'text/markdown', buffer:Buffer.from(text)
  })))
  await page.locator('#save:enabled').waitFor()
  await click('.draft-write')
  await page.locator('.draft-title').last().fill('样稿三')
  await page.locator('#draft textarea').last().fill('手写内容')
  await click('#refresh')
  await page.getByText(/草稿已保留/).waitFor()
  assert.equal(await page.locator('#draft textarea').last().inputValue(),'手写内容')
  await fit()
  await click('#save')
  assert.deepEqual((await accept(3)).add.map(r=>r.body),[...bodies,'手写内容'])
  await page.fill('#find','样稿')
  await remove(3)
  assert.deepEqual(library,original)
  assert.equal(updates.length,5)
  assert.deepEqual(errors,[])
  // Preview a populated personal page with temporary local data only.
  const featured = ['旅行','日常'].map((album,i)=>({
    ...original.gallery[i],id:'test-'+i,type:'个人精选',album,title:'测试相片'+i
  }))
  await page.route('**/library.json', route=>route.fulfill({json:{...original,gallery:[...featured,...original.gallery]}}))
  await page.goto(origin+'/')
  await page.locator('.selection a').first().waitFor()
  assert.equal(await page.locator('.selection a').first().getAttribute('href'),'#photo/test-0')
  await page.goto(origin+'/#personal')
  await page.locator('.album-folder').first().waitFor()
  assert.equal(await page.locator('.album-folder').count(),2)
  await page.locator('.album-folder').first().click()
  await click('a.print')
  await page.locator('#viewer[open]').waitFor()
  await click('#viewer .close')
  await page.locator('.album-back').waitFor()
  await fit()
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Mocked editor passed at '+width+'px')
}
;(async()=>{
  const browser = await chromium.launch({channel:'chrome'})
  try { for(const width of [390,1440]) await test(browser,width) }
  finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
