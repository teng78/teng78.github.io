// Run with node --test tests/publish.test.mjs. No credentials or GitHub access.
import test from 'node:test'
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { PassThrough } from 'node:stream'
import { loadLibrary, publish, tokenRequest, postPage, postFeed } from '../docs/manage/store.js'
import { desktopLink, parseLaunch, selectionFrom } from '../docs/manage/entry.js'
import { photoInfo } from '../docs/manage/exif.js'

const tip = 'a'.repeat(40)
const baseTree = 'b'.repeat(40)
const nextTree = 'c'.repeat(40)
const nextTip = 'd'.repeat(40)
const file = fileURLToPath(import.meta.url)
const repo = 'repos/teng78/teng78.github.io'
const post = { title: '第一篇', date: '2026-12-14', intro: '开头', body: '海上有一艘船。' }
// Two solid-colour 2×2 WebP fixtures, independent of what is currently on the site.
const green = 'UklGRhwAAABXRUJQVlA4TA8AAAAvAUAAAAdQwMz+ByKi/wEA'
const white = 'UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQ//73v/+BiOh/AAA='
const art = { title: '绿', album: ' 颜色 ', type: '照片', image: green, thumb: white }
const original = {
  gallery: [
    { id: 'a', title: '山', type: '照片', album: '甲', src: 'media/a.webp', thumb: 'media/a-sm.webp' },
    { id: 'b', title: '海', type: '照片', album: '乙', src: 'media/b.webp', thumb: 'media/b-sm.webp' }
  ],
  posts: [{ id: 'p', title: '旧随笔', date: '2025-05-01', file: 'posts/p.md' }]
}

function repository(library = original, covers = []) {
  let head = tip
  let tree, committed
  const writes = []
  async function request(method, path, data) {
    if (method !== 'GET') writes.push({ method, path, data })
    switch (method + ' ' + path) {
      case 'GET /git/ref/heads/main': return { object: { sha: head } }
      case 'GET /contents/docs/library.json?ref=' + head: {
        const raw = Buffer.from(JSON.stringify(library)).toString('base64')
        return { type: 'file', encoding: 'base64', content: raw.match(/.{1,72}/g).join('\n') }
      }
      case 'GET /git/commits/' + head: return { tree: { sha: baseTree } }
      case 'POST /git/blobs':
        assert.equal(data.encoding, 'base64')
        assert.ok([green, white, ...covers].includes(data.content))
        return { sha: (data.content === green ? 'e' : 'f').repeat(40) }
      case 'POST /git/trees':
        assert.equal(data.base_tree, baseTree)
        tree = data.tree
        return { sha: nextTree }
      case 'POST /git/commits':
        assert.deepEqual(data.parents, [head])
        assert.equal(data.tree, nextTree)
        assert.ok(tree)
        committed = JSON.parse(tree.find(entry => entry.path === 'docs/library.json').content)
        return { sha: nextTip }
      case 'PATCH /git/refs/heads/main':
        assert.deepEqual(data, { sha: nextTip, force: false })
        assert.ok(committed)
        head = nextTip
        library = committed
        return { object: { sha: head } }
      default: assert.fail('Unexpected GitHub call: ' + method + ' ' + path)
    }
  }
  return { request, writes, get tree() { return tree } }
}

test('the album stores dimensions and editable metadata independently of files',async()=>{
  const repo=repository()
  const photo={...art,place:'杭州',taken:'2024-02-29',camera:'Camera A',width:2,height:2}
  const {library}=await publish(repo.request,tip,{kind:'gallery',add:[photo]})
  const first=library.gallery[0]
  for (const key of ['camera','place','taken','width','height']) assert.equal(first[key],photo[key])
  const move={ids:[first.id],album:'新相册'}
  const renamed=await publish(repo.request,nextTip,{kind:'gallery',move})
  assert.deepEqual(renamed.library.gallery[0],{...first,album:'新相册'})
  const edit={ids:[first.id],title:'新标题',alt:'说明',credit:'署名',camera:'Camera B',place:null}
  const edited=await publish(repo.request,nextTip,{kind:'gallery',edit})
  const {place,...kept}=renamed.library.gallery[0]
  assert.deepEqual(edited.library.gallery[0],{...kept,title:'新标题',alt:'说明',credit:'署名',camera:'Camera B'})
  assert.deepEqual(repo.tree.map(row=>row.path),['docs/library.json'])
})
test('optional writing changes only public notes and follows album renames',async()=>{
  const repo=repository()
  const edits=[
    {key:'bio',before:'',value:'  两行\n介绍  '},
    {key:'相册/甲',before:'',value:'说明'},
    {key:'ics',before:'',value:'心得'}
  ]
  const saved=await publish(repo.request,tip,{kind:'writing',edits})
  assert.deepEqual(saved.library,{...original,writing:{bio:'两行\n介绍','相册/甲':'说明',ics:'心得'}})
  assert.deepEqual(repo.tree.map(entry=>entry.path),['docs/library.json'])
  const cleared=await publish(repo.request,nextTip,{kind:'writing',edits:[{key:'bio',before:'两行\n介绍',value:''}]})
  assert(!Object.hasOwn(cleared.library.writing,'bio'))
  const moved=await publish(repo.request,nextTip,{kind:'gallery',move:{ids:['a'],album:'新名'}})
  assert.deepEqual(moved.library.writing,{'相册/新名':'说明',ics:'心得'})
  const removed=await publish(repo.request,nextTip,{kind:'gallery',remove:['a']})
  assert.deepEqual(removed.library.writing,{ics:'心得'})
})
test('Marsh Station accepts a project note without changing other content',async()=>{
  const repo=repository()
  const edits=[{key:'fpga',before:'',value:'开发板记录'}]
  const saved=await publish(repo.request,tip,{kind:'writing',edits})
  assert.deepEqual(saved.library,{...original,writing:{fpga:'开发板记录'}})
  assert.deepEqual(repo.tree.map(entry=>entry.path),['docs/library.json'])
})
test('reject invalid, stale or unrelated writing changes before any write',async()=>{
  const repo=repository()
  for (const [key,before,value] of [['__proto__','','x'],['bio','已被修改','新内容'],['reading','','长'.repeat(101)],['相册/未知','','a'],['bio','',{}]]) {
    await assert.rejects(publish(repo.request,tip,{kind:'writing',edits:[{key,before,value}]}))
  }
  assert.deepEqual(repo.writes,[])
})

// Run the real server in a child process. Intercept execFile BEFORE importing
// manage.mjs. Only the gh CLI boundary is simulated, including stdin and errors.
async function isolatedServer(account) {
  const db = repository()
  childProcess.execFile = (name, args, options, done) => {
    assert.match(name, /^gh(?:\.exe)?$/)
    assert.deepEqual(args.slice(0, 4), ['api', '--hostname', 'github.com', '--method'])
    const [method, endpoint] = args.slice(4)
    assert.deepEqual(args.slice(6), method === 'GET' ? [] : ['--input', '-'])
    const stdin = new PassThrough()
    const buffers = []
    stdin.on('data', chunk => buffers.push(chunk))
    stdin.on('end', async () => {
      if (method === 'GET' && endpoint === 'user') {
        if (!account) return done(new Error(), '', 'Not authenticated (HTTP 401)')
        return done(null, JSON.stringify({ login: account }), '')
      }
      assert.equal(account, 'teng78')
      assert.ok(endpoint.startsWith(repo + '/'))
      const body = buffers.length ? JSON.parse(Buffer.concat(buffers).toString()) : undefined
      const result = await db.request(method, endpoint.slice(repo.length), body)
      done(null, JSON.stringify(result), '')
    })
    return { stdin }
  }
  childProcess.spawn = () => assert.fail('Unexpected subprocess')
  globalThis.fetch = () => assert.fail('Unexpected outbound HTTP request')
  syncBuiltinESMExports()
  await import('../manage.mjs')
}

async function connect(t, account) {
  const child = childProcess.spawn(process.execPath, [file, '--isolated-server', account, '--no-open'], {
    // Never inherit GH_TOKEN, GITHUB_TOKEN, NODE_OPTIONS, or a real CLI path.
    env: { PATH: '' }, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit']
  })
  t.after(async () => {
    if (child.exitCode !== null || child.signalCode !== null) return
    const stopped = once(child, 'exit')
    child.kill()
    await stopped
  })
  const lines = createInterface({ input: child.stdout })
  for await (const line of lines) {
    if (!line.startsWith('http://127.0.0.1:')) continue
    const { origin, hash } = new URL(line)
    assert.ok(hash.startsWith('#local='))
    const headers = { origin, 'x-owner-key': hash.slice(7), 'content-type': 'application/json' }
    return (action, body = {}, overrides = {}) => fetch(origin + '/__owner/' + action, {
      method: 'POST', redirect: 'error', headers: { ...headers, ...overrides }, body: JSON.stringify(body)
    })
  }
  assert.fail('Local management server did not start')
}

if (process.argv[2] === '--isolated-server') {
  await isolatedServer(process.argv[3])
} else {
  test('photo imports read the camera and local capture date and tolerate missing or malformed EXIF',async()=>{
    function metadata(little, date) {
      const tiff = Buffer.alloc(101)
      const short = (little ? tiff.writeUInt16LE : tiff.writeUInt16BE).bind(tiff)
      const long = (little ? tiff.writeUInt32LE : tiff.writeUInt32BE).bind(tiff)
      const entry = (pos, tag, type, length, offset) => {
        short(tag,pos)
        short(type,pos+2)
        long(length,pos+4)
        long(offset,pos+8)
      }
      tiff.write(little ? 'II' : 'MM')
      short(42,2)
      long(8,4)
      short(3,8)
      entry(10,0x010f,2,6,68)
      entry(22,0x0110,2,7,74)
      entry(34,0x8769,4,1,50)
      short(1,50)
      entry(52,0x9003,2,20,81)
      tiff.write('Canon\0EOS R5\0'+date+' 08:30:00\0',68)
      return tiff
    }
    const jpeg = data => new Blob([Buffer.from([255,216,255,225,0,109]),'Exif\0\0',data])
    const info = {taken:'2024-02-29',camera:'Canon EOS R5'}
    for (const little of [true,false]) {
      const data = metadata(little,'2024:02:29')
      assert.deepEqual(await photoInfo(jpeg(data)),info)
      const png = new Blob([Buffer.from([137,80,78,71,13,10,26,10,0,0,0,101]),'eXIf',data,Buffer.alloc(4)])
      assert.deepEqual(await photoInfo(png),info)
      const webp = new Blob(['RIFF',Buffer.from([114,0,0,0]),'WEBPEXIF',Buffer.from([101,0,0,0]),data,Buffer.alloc(1)])
      assert.deepEqual(await photoInfo(webp),info)
      assert.deepEqual(await photoInfo(jpeg(metadata(little,'2025:02:29'))),{camera:info.camera})
      assert.deepEqual(await photoInfo(jpeg(data.subarray(0,70))),{})
    }
    assert.deepEqual(await photoInfo(new Blob()),{})
  })

  for (const kind of ['posts', 'gallery']) {
    for (const count of [1, 2]) {
      test(kind + ' publishes and removes ' + count + ' item(s) in one commit each', async () => {
        const db = repository()
        const add = (kind === 'posts'
          ? [post, { ...post, title: '第二篇', body: '第二篇正文' }]
          : [art, { ...art, title: '白', image: white }]).slice(0, count)
        const after = await publish(db.request, tip, { kind, add })
        const created = after.library[kind].slice(0, count)
        assert.deepEqual(created.map(row => row.title), add.map(row => row.title))
        assert.deepEqual(await loadLibrary(db.request), after)
        assert.equal(db.writes.filter(w => w.method === 'PATCH').length, 1)
        assert.equal(db.writes.filter(w => w.path === '/git/commits').length, 1)
        const paths = created.flatMap(row => kind === 'posts' ? [row.file, `posts/${row.id}/index.html`] : [row.src, row.thumb])
        const changes = paths.map(f => 'docs/' + f)
        if (kind === 'posts') changes.push('docs/feed.xml')
        assert.deepEqual(db.tree.map(f => f.path), ['docs/library.json', ...changes])
        if (kind === 'posts') {
          assert.deepEqual(db.tree.filter(f => f.path.endsWith('.md')).map(f => f.content), add.map(p => p.body))
          for (const [i,row] of created.entries()) {
            assert.equal(row.words,add[i].body.replace(/\s/g,'').length)
            assert.ok(db.tree.at(-1).content.includes('<title>'+row.title+'</title>'))
            const page = db.tree.find(f => f.path === 'docs/posts/' + row.id + '/index.html').content
            assert.ok(page.includes(`<title>${row.title} · L</title>`))
            assert.ok(page.includes(`<p>${add[i].body}</p>`))
            assert.ok(page.includes(`location.replace("../../#post/${row.id}")`))
            assert.ok(page.includes(`<meta property="og:url" content="https://teng78.github.io/posts/${row.id}/">`))
            assert.ok(page.includes('<meta property="og:image" content="https://teng78.github.io/assets/share.jpg">'))
          }
        }
        else assert.ok(created.every(g => g.album === '颜色'))
        const deletion = repository(after.library)
        const result = await publish(deletion.request, tip, { kind, remove: created.map(x => x.id) })
        assert.deepEqual(result.library, original)
        assert.deepEqual(deletion.tree.slice(1).map(f => f.path), changes)
        assert.ok(deletion.tree.slice(1,1 + paths.length).every(row => row.sha === null))
        if (kind === 'posts') {
          assert.ok(deletion.tree.at(-1).content.includes('旧随笔'))
          for (const row of created) assert.ok(!deletion.tree.at(-1).content.includes(row.title))
        }
        assert.equal(deletion.writes.filter(w => w.method === 'PATCH').length, 1)
      })
    }
  }

  test('share pages escape metadata, preserve simple Markdown and only link to HTTP(S)', async () => {
    const db = repository()
    const entry = {...post, title:'海边 </title> & "岸"', intro:'"><script>alert(1)</script>',
      body:'## 海\n\n**第一行**\n第二行\n\n[链接](https://example.org/a?b=1&c=2)\n\n`<br>`\n\n[危险](javascript:alert(1)) <img src=x>'}
    await publish(db.request, tip, {kind:'posts', add:[entry]})
    const html = db.tree.find(f => f.path.endsWith('.html')).content
    const feed = db.tree.find(f => f.path === 'docs/feed.xml').content
    assert.ok(feed.includes('&lt;/title&gt; &amp; &quot;岸&quot;'))
    assert.ok(!feed.includes('<script>'))
    assert.ok(html.includes('<title>海边 &lt;/title&gt; &amp; &quot;岸&quot; · L</title>'))
    assert.ok(html.includes('content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"'))
    assert.ok(html.includes('<h2>海</h2>'))
    assert.ok(html.includes('<strong>第一行</strong><br>第二行'))
    assert.ok(html.includes('href="https://example.org/a?b=1&amp;c=2"'))
    assert.ok(html.includes('<code>&lt;br&gt;</code>'))
    assert.equal(html.match(/<script>/g).length,1)
    assert.doesNotMatch(html, /<img src=x>|href="javascript:/)
    assert.throws(() => postPage({...entry, id:'../../oops'},entry.body))
    const fallback = postPage({...post,id:'p',intro:''},'雨后的河堤。\n\n老街')
    assert.ok(fallback.includes('property="og:description" content="雨后的河堤。'))
  })

  test('the checked-in share page matches its original Markdown and has its own cover', async () => {
    const docs = new URL('../docs/',import.meta.url)
    const {posts} = JSON.parse(await readFile(new URL('library.json', docs),'utf8'))
    assert.equal((await readFile(new URL('feed.xml',docs),'utf8')).replaceAll('\r\n','\n'),postFeed(posts))
    for (const entry of posts) {
      if (!entry.share) continue
      const body = await readFile(new URL(entry.file,docs),'utf8')
      assert.equal(entry.words,body.replace(/\s/g,'').length)
      const page = await readFile(new URL(`posts/${entry.id}/index.html`,docs),'utf8')
      assert.equal(page.replaceAll('\r\n','\n'), postPage(entry,body))
      if (entry.share === 'card') {
        assert.ok(page.includes(`property="og:image" content="https://teng78.github.io/posts/${entry.id}/cover.jpg"`))
        const image = await readFile(new URL(`posts/${entry.id}/cover.jpg`,docs))
        assert.equal(image.readUInt16BE(0),0xffd8)
      }
    }
  })

  test('custom sharing cards follow mock additions and removals in the same atomic commits', async () => {
    const cover = await readFile(new URL('../docs/assets/share.jpg',import.meta.url),'base64')
    const db = repository(original,[cover])
    const added = await publish(db.request,tip,{kind:'posts',add:[{...post,cover}]})
    const entry = added.library.posts[0]
    const paths = [entry.file,`posts/${entry.id}/index.html`,`posts/${entry.id}/cover.jpg`].map(f=>'docs/'+f)
    assert.deepEqual(db.tree.slice(1).map(f=>f.path),[...paths,'docs/feed.xml'])
    assert.equal(db.tree[3].sha,'f'.repeat(40))
    assert.ok(db.tree[2].content.includes(`https://teng78.github.io/posts/${entry.id}/cover.jpg`))
    assert.equal(db.writes.filter(w=>w.method==='PATCH').length,1)
    const removed = await publish(db.request,nextTip,{kind:'posts',remove:[entry.id]})
    assert.deepEqual(removed.library,original)
    assert.deepEqual(db.tree.slice(1).map(f=>f.path),[...paths,'docs/feed.xml'])
    assert.ok(db.tree.slice(1,-1).every(f=>f.sha===null))
    const legacy = repository()
    await publish(legacy.request,tip,{kind:'posts',remove:['p']})
    assert.deepEqual(legacy.tree.slice(1).map(f=>f.path),['docs/posts/p.md','docs/feed.xml'])
    for (const cover of [green, {}, 'INVALID']) {
      const broken = repository()
      await assert.rejects(publish(broken.request,tip,{kind:'posts',add:[{...post,cover}]}),/封面/)
      assert.deepEqual(broken.writes,[])
    }
  })

  test('album moves retain IDs and files', async () => {
    const db = repository()
    const out = await publish(db.request, tip, { kind: 'gallery', move: { ids: ['a', 'b'], album: '合集' } })
    assert.deepEqual(out.library.gallery, original.gallery.map(row => ({ ...row, album: '合集' })))
    assert.deepEqual(db.tree.map(f => f.path), ['docs/library.json'])
  })

  test('legacy albums retain photo IDs, places, dates and notes but no sample images or art', async () => {
    const before={...original,gallery:[
      {...original.gallery[0],type:'个人精选',pin:{city:'南京',x:1,y:3},taken:'2025-01-02'},
      {...original.gallery[1],type:'摄影'},
      {id:'example',sample:true,type:'摄影',src:'assets/sea.jpg'},
      {id:'art',type:'AI 油画',src:'media/art.webp'}
    ],writing:{'个人精选/甲':'第一组'}}
    const db=repository(before)
    const {library}=await loadLibrary(db.request)
    assert.deepEqual(library.gallery,[{...original.gallery[0],place:'南京',taken:'2025-01-02'},original.gallery[1]])
    assert.deepEqual(library.writing,{'相册/甲':'第一组'})
    assert.deepEqual(db.writes,[])
  })

  test('bulk edits preserve per-photo data and distinguish clearing a field from keeping it',async()=>{
    const db = repository(original)
    const ids = ['a','b']
    const apply = async (sha,edit)=>(await publish(db.request,sha,{kind:'gallery',edit})).library.gallery
    await apply(tip,{ids:['b'],camera:'B',place:'乙地'})
    const dated=await apply(nextTip,{ids,taken:'2024-02-29'})
    assert.equal(dated[0].camera,undefined)
    assert.equal(dated[1].camera,'B')
    assert(dated.every(row=>row.taken==='2024-02-29'))
    const changed=await apply(nextTip,{ids,camera:'A',taken:null})
    assert(changed.every(row=>!('taken' in row) && row.camera==='A'))
    assert.equal(changed[1].place,'乙地')
    assert.deepEqual((await loadLibrary(db.request)).library.gallery,changed)
    assert.deepEqual(db.tree.map(row=>row.path),['docs/library.json'])
  })

  test('invalid metadata, impossible dates and mixed operations never write',async()=>{
    const ids=['a','b']
    const invalid=[
      {camera:'x'.repeat(81)},{place:'错误\n地点'},{title:' '},{camera:{}},
      ...['2025-02-29','2024-04-31','2025-1-01','0000-01-01','2025-06-01 ','',2024,false].map(taken=>({taken}))
    ]
    for (const input of [
      ...invalid.map(fields=>({add:[{...art,...fields}]})),
      ...invalid.map(fields=>({edit:{ids,...fields}})),
      ...[{width:2},{width:0,height:2},{width:3.5,height:2},{width:1,height:Infinity},{type:'油画'}].map(fields=>({add:[{...art,...fields}]})),
      {edit:{ids,title:'同一标题'}},{edit:{ids,taken:null}},{edit:{ids,camera:'A'},move:{ids,album:'新'}},
      {edit:{ids,camera:'A'},remove:['b']},{edit:{ids,src:'media/other.webp'}},{edit:{ids:[],camera:'A'}}
    ]) {
      const db = repository()
      await assert.rejects(publish(db.request,tip,{kind:'gallery',...input}))
      assert.deepEqual(db.writes,[])
    }
    await assert.rejects(loadLibrary(repository({...original,gallery:[{...original.gallery[0],taken:'2026-02-29'}]}).request),/日期/)
  })

  test('deleting an item keeps shared photos and thumbnails', async () => {
    const db = repository({ ...original, gallery: [original.gallery[0], { ...original.gallery[0], id: 'copy' }] })
    await publish(db.request, tip, { kind: 'gallery', remove: ['copy'] })
    assert.deepEqual(db.tree.map(f => f.path), ['docs/library.json'])
  })

  test('unsafe paths, bad entries and empty selections never cause writes', async () => {
    for (const change of [
      { kind: 'posts', add: [post, { ...post, file: 'docs/index.html' }] },
      { kind: 'posts', add: [post, post] },
      { kind: 'posts', add: [{ ...post, date: '2026-02-29' }] },
      { kind: 'gallery', add: [{ ...art, thumb: 'AAAA' }] },
      { kind: 'gallery', add: [{ ...art, album: ' ' }] },
      { kind: 'gallery', remove: ['missing'] },
      { kind: 'gallery', remove: ['a', 'a'] },
      { kind: 'gallery', remove: ['a'], move: { ids: ['b'], album: '丙' } },
      { kind: 'gallery', move: { ids: [], album: '甲' } }
    ]) {
      const db = repository()
      await assert.rejects(publish(db.request, tip, change))
      assert.deepEqual(db.writes, [])
    }
    for (const row of [{ src: 'media/../index.html' }, { thumb: 'assets/coast.webp' }]) {
      const db = repository({ ...original, gallery: [{ ...original.gallery[0], ...row }] })
      await assert.rejects(publish(db.request, tip, { kind: 'gallery', remove: ['a'] }))
      assert.deepEqual(db.writes, [])
    }
  })

  test('rejects stale versions and failed uploads without changing main', async () => {
    const db = repository()
    const change = { kind: 'gallery', add: [art] }
    await assert.rejects(publish(db.request, nextTip, change), /新版本/)
    assert.deepEqual(db.writes, [])
    for (const fail of ['/git/blobs', '/git/refs/heads/main']) {
      const request = async (method, path, data) => {
        if (path === fail) throw Object.assign(new Error('mock failure'), { status: 422 })
        return db.request(method, path, data)
      }
      await assert.rejects(publish(request, tip, change), fail.includes('refs') ? /新版本/ : /mock failure/)
      assert.deepEqual(await loadLibrary(db.request), { sha: tip, library: original })
    }
  })

  test('desktop links carry only a category and an optional city, never write instructions', () => {
    for (const section of ['', 'album','personal','gallery','posts']) {
      const target=selectionFrom(section,'南京')
      assert.deepEqual(parseLaunch(desktopLink(target)),target)
      assert.equal(target.city, target.section==='album'?'南京':'')
    }
    for (const url of ['https://example.org/','teng78-blog://other/personal','teng78-blog://manage/publish',
      'teng78-blog://manage/gallery?remove=abc','teng78-blog://manage/#local=x',
      'teng78-blog://manage/personal?city=%0A','teng78-blog://manage/posts?city=abc']) {
      assert.throws(()=>parseLaunch(url))
    }
  })

  test('browser access requires repository write permission', async t => {
    const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, 'https://api.github.com/' + repo)
      assert.equal(options.redirect, 'error')
      return Response.json({ permissions: { push: false } })
    })
    await assert.rejects(loadLibrary(tokenRequest('fixture-only')), /无权/)
    assert.equal(mock.mock.callCount(), 1)
  })

  test('loopback service authenticates each request, reads and publishes through the simulated CLI',
    { timeout: 15000 }, async t => {
      const call = await connect(t, 'teng78')
      assert.equal((await call('load', {}, { origin: 'https://outside.invalid' })).status, 403)
      assert.equal((await call('load', {}, { 'x-owner-key': 'wrong' })).status, 403)
      assert.equal((await call('load', {}, { 'content-type': 'text/plain' })).status, 415)
      const loaded = await call('load')
      assert.equal(loaded.status, 200)
      assert.deepEqual(await loaded.json(), { sha: tip, library: original })
      const body = { baseSha: tip, change: { kind: 'posts', add: [post], remove: ['p'] } }
      assert.equal((await call('publish', body, { 'x-owner-key': '' })).status, 403)
      const result = await call('publish', body)
      assert.equal(result.status, 200)
      const saved = await result.json()
      assert.equal(saved.sha, nextTip)
      assert.equal(saved.library.posts[0].title, post.title)
      assert.deepEqual(await (await call('load')).json(), saved)
      assert.ok([400, 409].includes((await call('publish', body)).status))
      const note=await call('publish',{baseSha:saved.sha,change:{kind:'writing',edits:[{key:'learning',before:'',value:'图论'}]}})
      assert.equal(note.status,200)
      assert.equal((await note.json()).library.writing.learning,'图论')
    })

  for (const [account, status] of [['', 401], ['other-user', 403]]) {
    test('loopback blocks ' + (account || 'signed-out CLI') + ' on read and write', { timeout: 15000 }, async t => {
      const call = await connect(t, account)
      assert.equal((await call('load')).status, status)
      assert.equal((await call('publish', { baseSha: tip, change: { kind: 'posts', remove: ['p'] } })).status, status)
    })
  }
}
