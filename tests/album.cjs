// Mock the catalog and images in the browser. No files are added to the public album.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'http://127.0.0.1:55125/'
assert(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname))
const sizes = [[3,4],[3,4],[4,3],[3,4],[4,3],[3,4],[16,9],[1,1],[3,2]]
const gallery = Array.from({length:67}, (_,i) => {
  const [width,height] = sizes[i%sizes.length]
  return {
    id:'pic-'+i, title:'照片 <'+i+'>', type:'照片', album:i<60?'行程':'河畔 / 夕阳 & 风',
    src:'media/pic-'+i+'.webp', thumb:'media/pic-'+i+'-sm.webp', width, height,
    ...(i<66 ? {taken:(2026-Math.floor(i/22))+'-07-'+String(28-i%22).padStart(2,'0')} : {}),
    ...(i<65 ? {camera:i%2 ? 'X II' : 'A & B'} : {})
  }
})
async function check(browser, width) {
  const p = await browser.newPage({viewport:{width,height:940},reducedMotion:'reduce'})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) })
  p.setDefaultTimeout(6000)
  await p.route('**/library.json', r=>r.fulfill({json:{gallery:[...gallery,{sample:true,id:'skip',type:'摄影'},{type:'油画',id:'art'}],posts:[]}}))
  await p.route('**/media/*', r=>{
    const [,index] = r.request().url().match(/pic-(\d+)/)
    const {width:w,height:h} = gallery[index]
    const body = '<svg xmlns="http://www.w3.org/2000/svg" width="'+w*100+'" height="'+h*100+'"><rect width="100%" height="100%" fill="#888"/></svg>'
    return r.fulfill({contentType:'image/svg+xml',body})
  })
  await p.goto(base+'#album')
  const count = p.locator('.frame-count b'), tiles = p.locator('.frame-grid a')
  const year = name=>p.locator('[data-year="'+name+'"]')
  const camera = p.locator('#frame-camera')
  const layout = name=>p.locator('[data-layout="'+name+'"]')
  const hrefs = ()=>tiles.evaluateAll(list=>list.map(a=>a.hash))
  async function geometry(masonry) {
    const frames = await tiles.evaluateAll(nodes=>nodes.map(node=>{
      const {x,y,width,height} = node.getBoundingClientRect()
      return {x,y,width,height}
    }))
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert(frames.length>6)
    const first = frames[0]
    if (masonry) {
      assert(frames.every(f=>Math.abs(f.width-first.width)<1))
      assert(frames.some(f=>Math.abs(f.height-first.height)>1))
    } else {
      const row = frames.filter(f=>Math.abs(f.y-first.y)<1)
      assert(row.length>=2)
      assert(row.every(f=>Math.abs(f.height-first.height)<1))
      if (width===936) {
        assert.equal(row.length,3)
        assert(Math.abs(row[0].height - 305)<2)
        assert(Math.abs(row[2].width - 406)<2)
        assert(Math.abs(row[1].x - row[0].x - row[0].width - 12)<1)
      }
    }
    for (const [i,a] of frames.entries()) {
      assert(Math.abs(a.width/a.height-gallery[i].width/gallery[i].height)<.01)
      for (const b of frames.slice(i+1)) {
        assert(a.x+a.width<=b.x || b.x+b.width<=a.x || a.y+a.height<=b.y || b.y+b.height<=a.y)
      }
    }
  }
  await tiles.first().waitFor()
  assert.equal(await p.title(),'摄影 · L')
  assert.equal(await count.textContent(),'067')
  assert.deepEqual(await p.locator('.frame-years button').allTextContents(),['全部','2026','2025','2024','未注明'])
  assert.deepEqual(await camera.locator('option').allTextContents(),['全部相机','A & B','X II','未注明'])
  await geometry(false)
  const showAlbums = p.locator('.album-link[href="#albums"]')
  const albums = p.locator('.album-directory a')
  await showAlbums.click()
  assert.equal(new URL(p.url()).hash,'#albums')
  assert.equal(await p.title(),'相册 · L')
  assert.equal(await p.locator('#navigation a[aria-current]').getAttribute('href'),'#album')
  assert.equal(await count.textContent(),'002')
  assert.deepEqual(await albums.locator('h2').allTextContents(),['行程','河畔 / 夕阳 & 风'])
  assert.deepEqual(await albums.locator('span').allTextContents(),['60 张','7 张'])
  assert.equal(await albums.locator('img').count(),6)
  assert(await p.locator('.album-tools').isHidden())
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.reload()
  await albums.last().click()
  assert.equal(decodeURIComponent(new URL(p.url()).hash),'#album/河畔 / 夕阳 & 风')
  assert.equal(await p.locator('#album-title').innerText(),'河畔 / 夕阳 & 风')
  assert.equal(await tiles.count(),7)
  assert.deepEqual(await p.locator('.frame-years button').allTextContents(),['全部','2024','未注明'])
  await p.route('**/media/pic-60.webp',r=>r.fulfill({contentType:'image/webp',body:'invalid image'}),{times:1})
  await tiles.first().click()
  await p.locator('#viewer .photo-status button').click()
  await p.locator('#viewer figure:not([aria-busy])').waitFor()
  assert(await p.locator('#viewer').evaluate(el=>el.contains(document.activeElement)))
  await p.keyboard.press('ArrowRight')
  assert.equal(new URL(p.url()).hash,'#photo/pic-61')
  await p.keyboard.press('ArrowLeft')
  await p.locator('#viewer figure:not([aria-busy])').waitFor()
  assert.equal(await p.locator('#viewer small').textContent(),'1 / 7')
  const zoom = p.locator('.photo-zoom')
  const full = p.locator('#viewer img')
  const normal = await full.boundingBox()
  await zoom.click()
  assert((await full.boundingBox()).width > normal.width*2)
  await p.keyboard.press('Escape')
  await p.locator('#viewer:not(.zoomed)[open]').waitFor()
  await full.click()
  await p.locator('#viewer.zoomed').waitFor()
  await p.keyboard.press('ArrowLeft')
  assert.equal(new URL(p.url()).hash,'#photo/pic-66')
  assert.equal(await p.locator('#viewer small').textContent(),'7 / 7')
  assert.equal(await p.locator('#viewer.zoomed').count(),0)
  await p.locator('#viewer .close').click()
  await p.locator('#viewer').waitFor({state:'hidden'})
  assert.equal(await tiles.count(),7)
  assert.equal(await p.title(),'河畔 / 夕阳 & 风 · L')
  await showAlbums.click()
  await p.locator('.album-link[href="#album"]').click()
  assert.equal(await tiles.count(),67)
  await layout('masonry').click()
  await geometry(true)
  await year('2025').click()
  assert.equal(await count.textContent(),'022')
  await camera.selectOption('A & B')
  assert.equal(await count.textContent(),'011')
  assert.equal((await hrefs())[0],'#photo/pic-22')
  await p.locator('.frame-sort').click()
  assert.equal((await hrefs())[0],'#photo/pic-42')
  await tiles.nth(2).click()
  await p.locator('#viewer[open]').waitFor()
  assert.equal(new URL(p.url()).hash,'#photo/pic-38')
  const caption = await p.locator('#viewer figcaption').innerText()
  assert.match(caption,/照片 <38>/)
  assert.match(caption,/A & B/)
  await p.keyboard.press('ArrowRight')
  assert.equal(new URL(p.url()).hash,'#photo/pic-36')
  await p.keyboard.press('Escape')
  await p.locator('#viewer').waitFor({state:'hidden'})
  assert.equal(new URL(p.url()).hash,'#album')
  assert.equal(await count.textContent(),'011')
  assert.equal(await layout('masonry').getAttribute('aria-pressed'),'true')
  assert.equal(await camera.inputValue(),'A & B')
  await year('未注明').click()
  assert.equal(await count.textContent(),'000')
  await p.getByRole('button',{name:'清除筛选'}).click()
  assert.equal(await count.textContent(),'067')
  await camera.selectOption('未注明')
  assert.equal(await count.textContent(),'002')
  assert.deepEqual(await hrefs(),['#photo/pic-65','#photo/pic-66'])
  await p.goto(base+'#photo/pic-10')
  await p.reload()
  await p.locator('#viewer[open]').waitFor()
  assert.equal(await p.locator('#viewer strong').textContent(),'照片 <10>')
  await p.locator('#viewer .close').click()
  await p.waitForURL('**/#album')
  assert.equal(await tiles.count(),67)
  await p.locator('.theme-toggle').click()
  await p.reload()
  assert.equal(await p.locator('.theme-toggle').getAttribute('aria-pressed'),'true')
  assert.deepEqual(errors,[])
  await p.close()
  console.log('PASS album',width)
}

async function checkRecovery(browser) {
  const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  p.setDefaultTimeout(8000)
  const requests=[], blocked=new Set(), errors=[]
  const sample=gallery.slice(0,6)
  const urls=sample.map(g=>'/'+g.thumb)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/library.json',r=>r.fulfill({json:{gallery:sample,posts:[]}}))
  await p.route('**/media/*',r=>{
    const url=new URL(r.request().url()).pathname
    requests.push(url)
    if(blocked.has(url))return r.abort('connectionreset')
    return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40"/>'})
  })
  const retry=p.locator('.frame-retry')
  const ready=selector=>p.waitForFunction(selector=>{
    const imgs=[...document.querySelectorAll(selector)]
    return imgs.length>0 && imgs.every(i=>i.complete && i.naturalWidth>0 && getComputedStyle(i).visibility==='visible')
  },selector)
  // A brief outage must not replace every thumbnail with a large download.
  for(const url of urls)blocked.add(url)
  await p.goto(base+'#album',{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>document.querySelectorAll('.frame-grid img').length===6 &&
    [...document.querySelectorAll('.frame-grid img')].every(i=>i.complete))
  blocked.clear()
  await ready('.frame-grid img')
  assert(requests.every(path=>path.endsWith('-sm.webp')))
  assert(await retry.isHidden())
  // Only failed images should be retried on reconnection.
  blocked.add(urls[0])
  blocked.add(urls[1])
  await p.context().setOffline(true)
  await p.locator('.frame-sort').click()
  await retry.waitFor()
  blocked.clear()
  await p.context().setOffline(false)
  await ready('.frame-grid img')
  assert(await retry.isHidden())
  // Directory covers use the same recovery path. Keep the good image cached.
  blocked.add(urls[0])
  blocked.add(urls[1])
  await p.locator('.album-link[href="#albums"]').click()
  await retry.waitFor()
  const start=requests.length
  blocked.clear()
  await retry.click()
  await ready('.album-cover img')
  assert(await retry.isHidden())
  assert.deepEqual([...new Set(requests.slice(start))].sort(),urls.slice(0,2))
  // An individual missing thumbnail still falls back to its own original.
  blocked.add(urls[0])
  await p.locator('.album-directory a').first().click()
  await ready('.frame-grid img')
  assert.deepEqual(requests.filter(path=>!path.endsWith('-sm.webp')),['/'+sample[0].src])
  assert(await retry.isHidden())
  assert.deepEqual(errors,[])
  await p.close()
  console.log('PASS thumbnail recovery')
}

;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try {
    await checkRecovery(browser)
    for (const width of [320,390,936,1440]) await check(browser,width)
  }
  finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
