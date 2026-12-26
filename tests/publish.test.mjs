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
import { loadLibrary, publish, tokenRequest, postPage } from '../docs/manage/store.js'
import { desktopLink, parseLaunch, selectionFrom } from '../docs/manage/entry.js'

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
const art = { title: '绿', album: ' 颜色 ', type: 'AI 油画', image: green, thumb: white }
const original = {
  gallery: [
    { id: 'a', title: '山', type: 'AI 油画', album: '甲', src: 'media/a.webp', thumb: 'media/a-sm.webp' },
    { id: 'b', title: '海', type: '摄影', album: '乙', src: 'media/b.webp', thumb: 'media/b-sm.webp' }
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

test('photography accepts optional place and date without a travel pin',async()=>{
  const repo=repository()
  const photo={...art,type:'摄影',place:'杭州',taken:'2024-02-29'}
  const {library}=await publish(repo.request,tip,{kind:'gallery',add:[photo]})
  const first=library.gallery[0]
  assert.equal(first.place,'杭州')
  assert.equal(first.taken,photo.taken)
  assert(!first.pin)
  const move={ids:[first.id],album:'新相册'}
  const renamed=await publish(repo.request,nextTip,{kind:'gallery',move})
  assert.equal(renamed.library.gallery[0].place,photo.place)
  const moved=await publish(repo.request,nextTip,{kind:'gallery',move:{...move,type:'个人精选'}})
  assert(!moved.library.gallery[0].place && !moved.library.gallery[0].taken)
  await assert.rejects(publish(repository().request,tip,{kind:'gallery',add:[{...photo,place:'错误\n地点'}]}))
})
test('optional writing changes only public notes and follows album renames',async()=>{
  const repo=repository()
  const edits=[
    {key:'bio',before:'',value:'  两行\n介绍  '},
    {key:'油画/甲',before:'',value:'说明'},
    {key:'ics',before:'',value:'心得'}
  ]
  const saved=await publish(repo.request,tip,{kind:'writing',edits})
  assert.deepEqual(saved.library,{...original,writing:{bio:'两行\n介绍','油画/甲':'说明',ics:'心得'}})
  assert.deepEqual(repo.tree.map(entry=>entry.path),['docs/library.json'])
  const cleared=await publish(repo.request,nextTip,{kind:'writing',edits:[{key:'bio',before:'两行\n介绍',value:''}]})
  assert(!Object.hasOwn(cleared.library.writing,'bio'))
  const moved=await publish(repo.request,nextTip,{kind:'gallery',move:{ids:['a'],album:'新名'}})
  assert.deepEqual(moved.library.writing,{'油画/新名':'说明',ics:'心得'})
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
  for (const [key,before,value] of [['__proto__','','x'],['bio','已被修改','新内容'],['reading','','长'.repeat(101)],['摄影/未知','','a'],['bio','',{}]]) {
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
        assert.deepEqual(db.tree.map(f => f.path), ['docs/library.json', ...paths.map(f => 'docs/' + f)])
        if (kind === 'posts') {
          assert.deepEqual(db.tree.filter(f => f.path.endsWith('.md')).map(f => f.content), add.map(p => p.body))
          for (const [i,row] of created.entries()) {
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
        assert.deepEqual(deletion.tree.slice(1).map(f => f.path), paths.map(f => 'docs/' + f))
        assert.ok(deletion.tree.slice(1).every(row => row.sha === null))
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
    for (const entry of posts) {
      if (!entry.share) continue
      const body = await readFile(new URL(entry.file,docs),'utf8')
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
    assert.deepEqual(db.tree.slice(1).map(f=>f.path),paths)
    assert.equal(db.tree[3].sha,'f'.repeat(40))
    assert.ok(db.tree[2].content.includes(`https://teng78.github.io/posts/${entry.id}/cover.jpg`))
    assert.equal(db.writes.filter(w=>w.method==='PATCH').length,1)
    const removed = await publish(db.request,nextTip,{kind:'posts',remove:[entry.id]})
    assert.deepEqual(removed.library,original)
    assert.deepEqual(db.tree.slice(1).map(f=>f.path),paths)
    assert.ok(db.tree.slice(1).every(f=>f.sha===null))
    const legacy = repository()
    await publish(legacy.request,tip,{kind:'posts',remove:['p']})
    assert.deepEqual(legacy.tree.slice(1).map(f=>f.path),['docs/posts/p.md'])
    for (const cover of [green, {}, 'INVALID']) {
      const broken = repository()
      await assert.rejects(publish(broken.request,tip,{kind:'posts',add:[{...post,cover}]}),/封面/)
      assert.deepEqual(broken.writes,[])
    }
  })

  test('album moves retain IDs, types and files, including when moving across media types', async () => {
    const db = repository()
    const out = await publish(db.request, tip, { kind: 'gallery', move: { ids: ['a', 'b'], album: '合集' } })
    assert.deepEqual(out.library.gallery, original.gallery.map(row => ({ ...row, album: '合集' })))
    assert.deepEqual(db.tree.map(f => f.path), ['docs/library.json'])
  })

  test('personal albums accept uploads and preserve links on reclassification', async () => {
    const db = repository()
    const {library} = await publish(db.request, tip, {kind:'gallery',move:{ids:['b'], type:'个人精选',album:'旅行'}})
    assert.deepEqual(library.gallery[0], {...original.gallery[1], type:'个人精选',album:'旅行'})
    const added = await publish(repository().request, tip, {kind:'gallery',add:[{...art,type:'个人精选',album:'生活'}]})
    assert.equal(added.library.gallery[0].type,'个人精选')
    await assert.rejects(publish(repository().request,tip,{kind:'gallery',move:{ids:['a'],type:'无效',album:'旅行'}}))
  })

  test('travel pins can be added, shared, changed and removed independently of albums', async () => {
    const pin = {city:'南京', x:75.56, y:49.3}
    const photos = [{...art, type:'个人精选', album:'旅行', pin}, {...art, image:white, type:'个人精选', album:'生活'}]
    const {library} = await publish(repository().request, tip, {kind:'gallery', add:photos})
    assert.deepEqual(library.gallery[0].pin, pin)
    assert.equal('pin' in library.gallery[1], false)
    const ids = library.gallery.slice(0,2).map(g=>g.id)
    const update = async (snapshot, move) => {
      const db = repository(snapshot)
      const result = await publish(db.request,tip,{kind:'gallery', move})
      assert.deepEqual(db.tree.map(row=>row.path), ['docs/library.json'])
      assert.deepEqual(await loadLibrary(db.request), result)
      return result.library
    }
    const next = {city:'武汉',x:0,y:100}
    const placed = await update(library,{ids, pin:next})
    assert.deepEqual(placed.gallery,library.gallery.map((g,i)=>i<2 ? {...g,pin:next} : g))
    const unchanged = repository(placed)
    await assert.rejects(publish(unchanged.request,tip,{kind:'gallery',move:{ids,pin:next}}), /没有变化/)
    assert.deepEqual(unchanged.writes,[])
    const renamed = await update(placed,{ids,album:'旅途'})
    assert(renamed.gallery.slice(0,2).every(g=>g.album==='旅途' && g.pin.city==='武汉'))
    const cleared = await update(renamed,{ids:[ids[0]], pin:null})
    assert.equal('pin' in cleared.gallery[0],false)
    assert.deepEqual(cleared.gallery[1].pin,next)
    const moved = await update(cleared,{ids,album:'街景',type:'摄影'})
    assert(moved.gallery.slice(0,2).every(g=>g.type==='摄影' && !('pin' in g)))
  })

  test('invalid travel pins and mixed edits are rejected before any writes', async () => {
    const pin = {city:'杭州',x:70.15,y:49}
    const photo = {...art,type:'个人精选',pin}
    const invalid = [{...pin,x:-1},{...pin,y:101},{...pin,x:70.126},{...pin,x:'70'}, {...pin,y:NaN},
      {...pin,city:''},{...pin,city:'杭州\n西湖'}, {...pin,city:'x'.repeat(41)}, {...pin,lat:20}, {x:12,y:10}, null]
    for (const input of [
      ...invalid.map(pin=>({add:[{...photo,pin}]})),
      {add:[{...art,pin}]}, {move:{ids:['a'],pin}}, {move:{ids:['b'],pin:null}},
      {move:{ids:['a'],album:'混合修改',pin}}, {move:{ids:['a'],pin:{...pin,x:102}}}
    ]) {
      const db = repository()
      await assert.rejects(publish(db.request,tip,{kind:'gallery',...input}))
      assert.deepEqual(db.writes,[])
    }
    const db = repository({...original,gallery:[{...original.gallery[0],type:'个人精选',pin:{...pin,y:-1}}]})
    await assert.rejects(loadLibrary(db.request), /地图位置/)
  })

  test('travel dates are optional, independent of city and validated as real calendar days', async () => {
    const pin = {city:'杭州',x:70.15,y:49}
    const photo = {...art,type:'个人精选',taken:'2024-02-29',pin}
    const db = repository()
    const {library} = await publish(db.request,tip,{kind:'gallery',add:[photo,{...art,type:'个人精选',image:white}]})
    const ids = library.gallery.slice(0,2).map(row=>row.id)
    assert.equal(library.gallery[0].taken,'2024-02-29')
    assert.equal('taken' in library.gallery[1],false)
    const update = async move=>(await publish(db.request,nextTip,{kind:'gallery',move})).library.gallery
    const dated = await update({ids,taken:'2025-11-13'})
    assert.deepEqual(dated.slice(0,2),library.gallery.slice(0,2).map(row=>({...row,taken:'2025-11-13'})))
    const marked = await update({ids,pin})
    assert(marked.slice(0,2).every(row=>row.taken==='2025-11-13' && row.pin.city==='杭州'))
    const cleared = await update({ids:[ids[0]],taken:null})
    assert.equal('taken' in cleared[0],false)
    assert.deepEqual(cleared[0].pin,pin)
    const moved = await update({ids,type:'摄影',album:'静物'})
    assert(moved.slice(0,2).every(row=>!('pin' in row) && !('taken' in row)))
    for (const taken of ['2025-02-29','2024-04-31','2025-1-01','0000-01-01','2025-06-01 ','',2024,false]) {
      const bad = repository(library), upload = repository()
      await assert.rejects(publish(upload.request,tip,{kind:'gallery',add:[{...photo,taken}]}),/日期/)
      await assert.rejects(publish(bad.request,tip,{kind:'gallery',move:{ids,taken}}),/日期/)
      assert.deepEqual(upload.writes,[])
      assert.deepEqual(bad.writes,[])
    }
    await assert.rejects(publish(repository().request,tip,{kind:'gallery',add:[{...art,taken:'2025-01-10'}]}))
    await assert.rejects(loadLibrary(repository({...library, gallery:[{...library.gallery[0],taken:'2026-02-29'}]}).request),/日期/)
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
    for (const section of ['', 'personal','gallery','paintings','posts']) {
      const target=selectionFrom(section,'南京')
      assert.deepEqual(parseLaunch(desktopLink(target)),target)
      assert.equal(target.city, section==='personal'?'南京':'')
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
