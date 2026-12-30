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
original.gallery = [{id:'initial',title:'封面',album:'旧相册',type:'照片',src:'media/initial.webp'}]

async function test(browser,width) {
  const page = await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'})
  page.setDefaultTimeout(7000)
  const library = structuredClone(original), updates = [], errors = []
  const version = () => updates.length.toString(16).padStart(40,'0')
  page.on('pageerror',e => errors.push(e.message))
  await page.route('**/*', async route => {
    const req = route.request()
    if (new URL(req.url()).pathname === '/media/initial.webp') return route.fulfill({path:path.join(docs,'assets','desk.webp')})
    if (req.method()==='GET' && new URL(req.url()).origin===origin) {
      return route.continue()
    }
    if (req.resourceType()==='image') return route.fulfill({path:path.join(docs,'assets','avatar.jpg')})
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
        const {kind,add,remove,move,edit} = change
        if (kind==='writing') {
          library.writing ??= {}
          for (const {key,value} of change.edits) {
            if (value) library.writing[key]=value
            else delete library.writing[key]
          }
          updates.push(change)
          return route.fulfill({json:{sha:version(),library}})
        }
        const kept = library[kind].filter(r=>!remove.includes(r.id))
        if (move) for (const r of kept) if (move.ids.includes(r.id)) r.album = move.album
        if (edit) for (const r of kept) if (edit.ids.includes(r.id)) {
          for (const [key,value] of Object.entries(edit)) {
            if (key==='ids') continue
            if (value===null) delete r[key]
            else r[key] = value
          }
        }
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
  await click('#writing')
  await page.locator('.owner-writing').waitFor()
  await fit()
  assert(await page.isDisabled('#save'))
  await page.fill('[name="bio"]','一段介绍')
  await page.fill('[name="ics"]','一段项目记录')
  await page.fill('[name="fpga"]','开发板记录')
  await page.fill('[name="repnote"]','训练日历记录')
  await page.fill('[name="相册/旧相册"]','一组照片')
  await click('#save')
  await click('#keep')
  assert.equal(updates.length,0)
  await click('#save')
  assert.equal((await accept(5)).kind,'writing')
  await click('#writing')
  assert.equal(await page.inputValue('[name="bio"]'),'一段介绍')
  assert.equal(await page.inputValue('[name="fpga"]'),'开发板记录')
  assert.equal(await page.inputValue('[name="repnote"]'),'训练日历记录')
  await page.fill('[name="bio"]','')
  await click('#save')
  const clear=await accept(1)
  assert.deepEqual(clear.edits,[{key:'bio',before:'一段介绍',value:''}])
  await click('nav [data-kind="posts"]')
  await click('#add')
  await click('.draft-story')
  assert.equal(await page.inputValue('.draft-title'),'')
  assert.equal(await page.inputValue('.draft-rows textarea'),'')
  page.once('dialog',d=>d.accept())
  await click('#cancel')
  await click('nav [data-kind="gallery"]')
  const writingUpdates=updates.length
  const expectedLibrary=structuredClone(library)
  assert.deepEqual(expectedLibrary.writing,{ics:'一段项目记录',fpga:'开发板记录',repnote:'训练日历记录','相册/旧相册':'一组照片'})
  assert.equal(await page.innerText('.title h1'),'相册管理')
  assert.equal(await page.locator('#medium,.draft-type').count(),0)
  const picture=path.join(docs,'assets','avatar.jpg'), other=path.join(docs,'assets','desk.webp')
  await click('#add')
  await page.fill('.draft-new input','试验相册')
  await page.setInputFiles('#draft input[type=file]',[picture,other])
  await page.locator('#save:enabled').waitFor()
  await click('.batch summary')
  await page.fill('.batch [name=place]','苏州')
  await page.fill('.batch [name=taken]','2024-02-29')
  await page.fill('.batch [name=camera]','A')
  await click('.apply-info')
  await page.locator('.photo-camera').last().fill('B')
  await fit()
  await click('#save')
  assert.match(await page.locator('#checklist').innerText(),/2024-02-29.*A.*苏州/)
  const photos = (await accept(2)).add
  assert(photos.every(r=>r.type==='照片' && r.album==='试验相册' && r.image && r.thumb && r.width && r.height))
  assert(photos.every(r=>r.taken==='2024-02-29' && r.place==='苏州'))
  assert.deepEqual(photos.map(r=>r.camera),['A','B'])
  await page.fill('#find','2024-02')
  assert.equal(await rows.count(),2)
  await page.fill('#find','B')
  assert.equal(await rows.count(),1)
  await page.fill('#find','苏州')
  await click('#all')
  await click('#move')
  await page.fill('#target','新建相册')
  assert.deepEqual((await accept(2)).move,{ids:['mock-0','mock-1'],album:'新建相册'})
  assert.equal(await page.inputValue('#album'),'新建相册')
  await click('#all')
  await click('#edit')
  assert(await page.isDisabled('#commit'))
  assert.equal(await page.inputValue('#photo-edit [name=camera]'),'')
  assert.equal(await page.inputValue('#photo-edit [name=taken]'),'2024-02-29')
  await page.fill('#photo-edit [name=place]','杭州')
  assert.deepEqual((await accept(2)).edit,{ids:['mock-0','mock-1'],place:'杭州'})
  assert.deepEqual(library.gallery.slice(0,2).map(r=>r.camera),['A','B'])
  await rows.first().check()
  await click('#edit')
  await page.fill('#photo-edit [name=title]','更名')
  await page.fill('#photo-edit [name=alt]','新的说明')
  assert.deepEqual((await accept(1)).edit,{ids:['mock-0'],title:'更名',alt:'新的说明'})
  await click('#all')
  await click('#edit')
  await click('#photo-edit [aria-label="清空拍摄地点"]')
  await click('#photo-edit [aria-label="清空拍摄日期"]')
  await click('#photo-edit [aria-label="清空相机"]')
  assert.deepEqual((await accept(2)).edit,{ids:['mock-0','mock-1'],place:null,taken:null,camera:null})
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
  const articles = (await accept(3)).add
  assert.deepEqual(articles.map(r=>r.body),[...bodies,'手写内容'])
  assert(articles.every(r=>r.cover?.startsWith('/9j/')))
  assert.equal(new Set(articles.map(r=>r.cover)).size,articles.length)
  await page.fill('#find','样稿')
  await remove(3)
  assert.deepEqual(library,expectedLibrary)
  assert.equal(updates.length,8+writingUpdates)
  assert.deepEqual(errors,[])
  // The launcher can take an owner straight to a city draft. Only mock images are removed.
  await page.goto(origin+'/manage/#local='+key+'&section=album&city='+encodeURIComponent('杭州'))
  await page.reload()
  await page.locator('#composer:visible').waitFor()
  assert(!page.url().includes(key))
  assert.equal(await page.inputValue('.draft-new input'),'杭州')
  await page.setInputFiles('#draft input[type=file]',picture)
  await page.locator('#save:enabled').waitFor()
  await click('#save')
  const upload=(await accept(1)).add[0]
  assert.equal(upload.album,'杭州')
  assert.equal(upload.place,'杭州')
  await page.locator('.delete-photo').first().click()
  await click('#keep')
  assert.equal(updates.length,9+writingUpdates)
  await page.locator('.delete-photo').first().click()
  assert.deepEqual((await accept(1)).remove,['mock-0'])
  assert.deepEqual(library,expectedLibrary)
  await page.locator('#list-panel').evaluate(async el=>{
    const image=await (await fetch('../assets/avatar.jpg')).blob()
    const transfer=new DataTransfer()
    transfer.items.add(new File([image],'临时照片.jpg',{type:'image/jpeg'}))
    el.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}))
  })
  await page.locator('#save:enabled').waitFor()
  await click('#save')
  assert.equal((await accept(1)).add[0].album,'日常')
  await page.locator('.delete-photo').first().click()
  await accept(1)
  assert.deepEqual(library,expectedLibrary)
  // The public picker must open a real file chooser before any login or upload.
  let reads = 0
  const previousUpdates = updates.length
  let signedOut=false, expired=true
  const albumUpdates=[]
  const albumService='https://teng78-album.netlify.app/album/'
  await page.route(albumService+'**',async route=>{
    const req=route.request(), action=req.url().slice(albumService.length)
    const json={sha:'a'.repeat(40),library:original}
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type'}
    if(req.method()==='OPTIONS') return route.fulfill({status:204,headers})
    try{
      assert.equal(req.method(),'POST')
      const data=req.postDataJSON()
      if(action==='login'){
        assert.equal(req.headers().authorization,undefined)
        if(data.password!=='album_fixture') return route.fulfill({status:401,headers,json:{error:'相册密码不正确，请重新输入。'}})
        return route.fulfill({headers,json:{...json,session:'mock-session'}})
      }
      assert.equal(req.headers().authorization,'Bearer mock-session')
      if(action==='exit'){
        signedOut=true
        return route.fulfill({headers,json:{ok:true}})
      }
      if(action==='publish'){
        assert.equal(data.baseSha,json.sha)
        assert.equal(data.change.kind,'gallery')
        if(expired){
          expired=false
          return route.fulfill({status:401,headers,json:{error:'已过期'}})
        }
        albumUpdates.push(data.change)
        json.library={...original,gallery:[...data.change.add.map((a,i)=>({...a,id:'new-'+i})),...original.gallery]}
      }else assert.equal(action,'load')
      return route.fulfill({headers,json})
    }catch(e){
      errors.push(e.message)
      return route.fulfill({status:400,headers,json:{error:'Mock error'}})
    }
  })
  await page.route('https://api.github.com/repos/teng78/teng78.github.io**',route=>{
    const req = route.request()
    assert.equal(req.method(),'GET')
    reads++
    const url = new URL(req.url())
    const json = url.pathname.includes('/contents/') ? {type:'file',encoding:'base64',content:Buffer.from(JSON.stringify(original)).toString('base64')}
      : url.pathname.includes('/git/ref/') ? {object:{sha:'a'.repeat(40)}} : {permissions:{push:true}}
    return route.fulfill({json})
  })
  async function choose(files,name='打开本机相册') {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button',{name,exact:true}).click()
    ])
    assert(chooser.isMultiple())
    await chooser.setFiles(files)
  }
  await page.goto(origin+'/manage/#album')
  await page.reload()
  assert.equal(await page.innerText('#section-name'),'相册管理')
  assert.equal(await page.getAttribute('#desktop','href'),'teng78-blog://manage/album')
  await choose([])
  assert(await page.locator('#credential').isHidden())
  await choose([{name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from('test')}])
  assert.match(await page.innerText('#pick-error'),/请选择 JPG/)
  await choose([picture])
  await choose([],'重新选图')
  assert.equal(await page.locator('#picked img').count(),1)
  await click('#clear-pick')
  assert.equal(await page.locator('#picked img').count(),0)
  await choose([picture,other])
  await page.locator('#album-password').waitFor()
  assert(await page.locator('#remote').isHidden())
  assert.equal(await page.locator('#picked img').count(),2)
  await page.locator('#picked img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())))
  assert(await page.locator('#console').isHidden())
  assert.equal(reads,0)
  await fit()
  await page.fill('#album-password','bad')
  await click('#album-auth button')
  await page.locator('#login-error:not([data-loading])').filter({hasText:'密码'}).waitFor()
  assert.equal(await page.inputValue('#album-password'),'')
  assert.equal(await page.locator('#picked img').count(),2)
  await page.fill('#album-password','album_fixture')
  await page.locator('#album-password').press('Enter')
  await page.locator('#save:enabled').waitFor()
  assert(await page.locator('#console nav').isHidden())
  assert.equal(await page.inputValue('#album-password'),'')
  assert(!await page.evaluate(()=>[localStorage,sessionStorage].some(store=>JSON.stringify(store).includes('mock-session'))))
  assert.equal(await page.locator('.photo-date').count(),2)
  await page.locator('.photo-location').first().fill('杭州')
  await page.locator('.photo-date').first().fill('2025-04-28')
  await click('#save')
  assert.match(await page.locator('#checklist').innerText(),/2025-04-28.*杭州/)
  await click('#keep')
  assert.deepEqual(await page.locator('.draft-title').evaluateAll(fields=>fields.map(f=>f.value)),['avatar','desk'])
  assert.equal(await page.locator('#picked img').count(),0)
  assert.equal(updates.length,previousUpdates)
  await fit()
  await click('#save')
  await click('#commit')
  await page.locator('#album-password').waitFor()
  assert.match(await page.innerText('#login-error'),/草稿已保留/)
  assert.equal(albumUpdates.length,0)
  await page.fill('#album-password','album_fixture')
  await click('#album-auth button')
  await page.locator('#save:enabled').waitFor()
  assert.equal(await page.locator('.photo-location').first().inputValue(),'杭州')
  await click('#save')
  await click('#commit')
  await page.locator('#list-panel').waitFor()
  assert.equal(albumUpdates.length,1)
  assert.equal(albumUpdates[0].add.length,2)
  assert.equal(reads,0)
  await click('#signout')
  await page.waitForURL(origin+'/#album')
  assert(signedOut)
  await page.goto(origin+'/manage/#posts')
  await page.reload()
  await page.locator('#desktop').waitFor()
  assert.equal(await page.innerText('#desktop'),'打开本机随笔')
  assert(await page.locator('#pick').isHidden())
  assert(await page.locator('#album-password').isHidden())
  await click('#remote > summary')
  await page.fill('#credential','fixture_ONLY')
  await click('#auth button')
  await page.locator('#console nav').waitFor()
  assert.equal(reads,3)
  // City deep links only prefill a draft after a normal sign-in (mock network).
  await page.goto(origin+'/manage/#personal?city='+encodeURIComponent('南京'))
  await page.reload()
  await page.locator('#desktop').waitFor()
  assert.equal(decodeURIComponent(await page.locator('#desktop').getAttribute('href')),'teng78-blog://manage/album?city=南京')
  assert(await page.locator('#credential').isHidden())
  await page.locator('#album-password').waitFor()
  assert(await page.locator('#console').isHidden())
  await page.fill('#album-password','album_fixture')
  await click('#album-auth button')
  await page.locator('#composer:visible').waitFor()
  assert.equal(await page.inputValue('.draft-new input'),'南京')
  await fit()
  // Preview a populated album with temporary local data only.
  const featured = ['旅行','日常'].map((album,i)=>({
    ...original.gallery[0],id:'test-'+i,album,title:'测试相片'+i
  }))
  await page.route('**/library.json', route=>route.fulfill({json:{...original,writing:{...expectedLibrary.writing,learning:'<i>图论</i>'},gallery:[...featured,...original.gallery]}}))
  await page.goto(origin+'/#featured-works')
  await page.locator('.selection a').first().waitFor()
  assert.equal(await page.locator('.selection a').first().getAttribute('href'),'#photo/test-0')
  await page.goto(origin+'/#about')
  assert.equal(await page.locator('#updates dd').innerText(),'<i>图论</i>')
  assert.equal(await page.locator('#updates i').count(),0)
  await page.goto(origin+'/#album')
  await page.locator('.frame-grid a').first().waitFor()
  await click('.album-link[href="#albums"]')
  await page.locator('.album-directory a').filter({hasText:'旧相册'}).click()
  assert.equal(await page.locator('.album-note').innerText(),'一组照片')
  assert.equal(await page.locator('.frame-grid a').count(),1)
  await click('.frame-grid a')
  await page.locator('#viewer[open]').waitFor()
  await click('#viewer .close')
  await page.locator('#viewer').waitFor({state:'hidden'})
  assert.equal(decodeURIComponent(new URL(page.url()).hash),'#album/旧相册')
  assert.equal(await page.locator('#album-title').textContent(),'旧相册')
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
