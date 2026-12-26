// Browser and local publishing use the same validation and atomic Git update.
const repo = 'https://api.github.com/repos/teng78/teng78.github.io'
const index = 'docs/library.json'
const owner = { name: 'teng78', email: '243075136+teng78@users.noreply.github.com' }
const conflict = '仓库已有新版本。请重新载入内容，核对后再提交。'
const stale = () => Object.assign(new Error(conflict), {status: 409})
const MB = 1024 * 1024
const encoder = new TextEncoder()
const shaPattern = /^[a-f0-9]{40}$/
const slug = /^[a-zA-Z0-9_-]{1,128}$/
const safePhoto = /^(?:media\/[a-zA-Z0-9_-]+\.webp|assets\/(?:sea|tokyo|leaf)\.jpg)$/
const safePost = /^posts\/[a-zA-Z0-9_-]+\.md$/

function check(condition, message) {
  if (!condition) throw new Error(message)
}

function objectWith(obj, names) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(key => names.includes(key)), '数据格式不正确，请重新选择内容。')
}

function validatePin(pin, type) {
  check(type === '个人精选', '只能给个人精选标记城市。')
  objectWith(pin, ['city','x','y'])
  check(line(pin.city, '城市名称', 40, true) === pin.city, '城市名称首尾不能有空格。')
  for (const coordinate of [pin.x, pin.y]) {
    check(Number.isFinite(coordinate) && coordinate >= 0 && coordinate <= 100 &&
      Number(coordinate.toFixed(2)) === coordinate, '地图位置无效，请重新标记。')
  }
}

function validateTaken(date, type) {
  check(type === '个人精选' || type === '摄影', '只能给个人精选和摄影设置拍摄日期。')
  check(typeof date === 'string' && /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date, '拍摄日期无效。')
}

function shaOf(obj) {
  check(typeof obj?.sha === 'string' && shaPattern.test(obj.sha), 'GitHub 未返回有效版本号，请重新载入内容。')
  return obj.sha
}

export function tokenRequest(token) {
  check(typeof token === 'string' && /^[\w-]{8,512}$/.test(token.trim()), '请填写有效的 GitHub 令牌。')
  const auth = 'Bearer ' + token.trim()
  async function send(method, path, data) {
    let res
    try {
      res = await fetch(repo + path, {
        method, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store',
        headers: {
          Authorization: auth, Accept: 'application/vnd.github+json',
          ...(data === undefined ? {} : { 'Content-Type': 'application/json' })
        },
        body: data === undefined ? undefined : JSON.stringify(data),
        signal: AbortSignal.timeout(90000)
      })
    } catch {
      throw new Error('未收到 GitHub 响应。请检查网络，重新载入确认发布结果后再试。')
    }
    if (!res.ok) {
      const messages = {
        401: '令牌无效或已过期，请重新登录。',
        403: 'GitHub 拒绝访问。请检查仓库的 Contents 读写权限或稍后再试。',
        404: '未找到仓库或内容文件，请检查令牌的仓库授权。',
        409: conflict, 422: 'GitHub 未接受更改，请重新载入并检查提交内容。',
        429: '请求过于频繁，请稍后再试。'
      }
      const error = new Error(messages[res.status] || 'GitHub 请求失败（' + res.status + '），请重新载入确认结果。')
      error.status = res.status
      throw error
    }
    return res.json()
  }
  let verified = false
  return async (method, path, data) => {
    check(typeof path === 'string' && /^\/(git|contents)\/[a-zA-Z0-9_.\/?=-]+$/.test(path) &&
      !path.includes('..') && ['GET', 'POST', 'PATCH'].includes(method), '不支持的仓库操作。')
    if (!verified) {
      const info = await send('GET', '')
      check(info.permissions?.push === true, '此账号无权管理本站，请使用具有仓库写权限的账号。')
      verified = true
    }
    return send(method, path, data)
  }
}

function validateLibrary(library) {
  const invalid = '内容清单不完整或含有不安全的路径。请检查 docs/library.json。'
  for (const kind of ['gallery', 'posts']) {
    check(Array.isArray(library?.[kind]), invalid)
    const ids = new Set()
    for (const item of library[kind]) {
      check(typeof item?.id === 'string' && slug.test(item.id) && !ids.has(item.id), invalid)
      ids.add(item.id)
      check(typeof item.title === 'string' && item.title.trim(), invalid)
      if (kind === 'gallery') {
        check(typeof item.src === 'string' && safePhoto.test(item.src) && typeof item.type === 'string', invalid)
        if (item.thumb != null) check(typeof item.thumb === 'string' && safePhoto.test(item.thumb), invalid)
        if (item.pin !== undefined) validatePin(item.pin, item.type)
        if (item.taken !== undefined) validateTaken(item.taken, item.type)
        if (item.place !== undefined) check(item.type==='摄影' && line(item.place,'拍摄地点',40,true)===item.place,invalid)
      } else {
        check(typeof item.file === 'string' && safePost.test(item.file), invalid)
        if (item.share !== undefined) check(['page','card'].includes(item.share), invalid)
      }
      if (item.url != null) check(typeof item.url === 'string' && /^https?:\/\//i.test(item.url), invalid)
    }
  }
}

export async function loadLibrary(request) {
  const head = await request('GET', '/git/ref/heads/main')
  const sha = shaOf(head.object)
  const file = await request('GET', '/contents/' + index + '?ref=' + sha)
  check(file?.type === 'file' && file.encoding === 'base64' && typeof file.content === 'string',
    '无法读取内容清单，请确认 docs/library.json 存在且小于 1 MiB。')
  let library
  try {
    const bytes = Uint8Array.from(atob(file.content), c => c.charCodeAt(0))
    library = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new Error('内容清单解析失败，请检查 docs/library.json 的编码和 JSON 格式。')
  }
  validateLibrary(library)
  return { sha, library }
}

function line(value, name, max, required = false) {
  if (value == null && !required) return ''
  check(typeof value === 'string' && !/[\u0000-\u001f\u007f]/.test(value), name + '必须是单行文字。')
  const result = value.trim()
  check(!required || result, '请填写' + name + '。')
  check(result.length <= max, name + '不能超过 ' + max + ' 个字符。')
  return result
}

// The editor exports still images as WebP. Check the RIFF boundaries and the image header.
function imageBytes(base64, max) {
  const invalid = '图片格式无效或文件不完整，请重新选图。'
  check(typeof base64 === 'string' && base64.length % 4 === 0, invalid)
  check(base64.length <= 4 * Math.ceil(max / 3), max === MB ? '缩略图不能超过 1 MiB。' : '单张图片不能超过 8 MiB。')
  let data
  try { data = atob(base64) } catch { throw new Error(invalid) }
  check(data.length <= max && btoa(data) === base64 && data.startsWith('RIFF') && data.slice(8,12) === 'WEBP', invalid)
  const bytes = Uint8Array.from(data, c => c.charCodeAt(0))
  const view = new DataView(bytes.buffer)
  check(view.getUint32(4, true) === bytes.length - 8, invalid)
  let found = false
  for (let offset = 12; offset < bytes.length;) {
    check(offset + 8 <= bytes.length, invalid)
    const tag = data.slice(offset, offset + 4)
    const length = view.getUint32(offset + 4, true)
    const pos = offset + 8
    offset = pos + length + (length % 2)
    check(offset <= bytes.length && !found, invalid)
    if (tag === 'VP8 ') {
      check(length > 10 && data.slice(pos + 3,pos + 6) === '\x9d\x01\x2a', invalid)
      found = true
    } else if (tag === 'VP8L') {
      check(length > 5 && bytes[pos] === 0x2f, invalid)
      found = true
    } else {
      check(['VP8X', 'ALPH', 'ICCP'].includes(tag), invalid)
    }
  }
  check(found, invalid)
  return bytes
}

async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('')
}

function postBody(input) {
  check(typeof input === 'string' && input.trim() && !input.includes('\0'), '随笔正文不能为空或含有无效字符。')
  const body = input.replace(/\r\n?/g, '\n')
  check(encoder.encode(body).length <= MB / 2, '每篇随笔不能超过 512 KiB。')
  return body
}

// The editor generates JPEG cards. Validate the dimensions in the frame header
// before accepting the binary, independently of the editor's canvas.
function coverSize(data) {
  const invalid = '随笔分享封面无效，请刷新管理页后重试。'
  check(typeof data === 'string' && data.length <= 4 * Math.ceil(MB / 3), invalid)
  let bytes
  try { bytes = atob(data) } catch { throw new Error(invalid) }
  check(bytes.length <= MB && btoa(bytes) === data &&
    bytes.startsWith('\xff\xd8') && bytes.endsWith('\xff\xd9'), invalid)
  const word = i => (bytes.charCodeAt(i) << 8) + bytes.charCodeAt(i+1)
  let frame = false
  for (let i = 2; i+4 < bytes.length;) {
    const marker = word(i), length = word(i+2)
    check(marker >= 0xff00 && length >= 2 && i+2+length < bytes.length-2, invalid)
    if (marker === 0xffc0 || marker === 0xffc2) {
      check(length >= 11 && word(i+5) === 630 && word(i+7) === 1200, invalid)
      frame = true
    }
    if (marker === 0xffda && frame) return bytes.length
    i += 2 + length
  }
  throw new Error(invalid)
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c])

// Keep the share URL useful to a preview crawler or a reader without scripts.
// Only the validated slug enters the redirect. User text is always escaped.
export function postPage(post, source) {
  check(typeof post.id === 'string' && slug.test(post.id), '随笔标识无效。')
  const id = encodeURIComponent(post.id)
  const canonical = 'https://teng78.github.io/posts/' + id + '/'
  const cover = post.share === 'card' ? canonical + 'cover.jpg' : 'https://teng78.github.io/assets/share.jpg'
  const title = escapeHtml(post.title), date = escapeHtml(post.date)
  const blocks = postBody(source).trim().split(/\n\s*\n/)
  const excerpt = blocks[0].replace(/^#{1,3}\s+/,'').replace(/\s+/g,' ')
  const intro = escapeHtml(post.intro || Array.from(excerpt).slice(0,160).join(''))
  const article = blocks.map(block => {
    const tag = /^#{1,3}\s/.test(block) ? 'h2' : 'p'
    const text = escapeHtml(block.replace(/^#{1,3}\s+/,''))
      .replace(/\x60([^\x60\n]+)\x60|\*\*([^*\n]+)\*\*|\[([^\[\]\n]+)\]\((https?:\/\/[^\s()]+)\)/g,
        (_,code,bold,label,url) => code ? '<code>'+code+'</code>' : bold ? '<strong>'+bold+'</strong>'
          : '<a rel="noreferrer" href="'+url+'">'+label+'</a>')
      .replaceAll('\n','<br>')
    return '<'+tag+'>'+text+'</'+tag+'>'
  }).join('\n    ')
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · L</title>
  <meta name="description" content="${intro}">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="../../assets/mark.svg" type="image/svg+xml">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="L 的随笔">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${intro}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${cover}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${post.share === 'card' ? title + ' · L 的随笔' : 'L · 作品、影像与随笔'}">
  <meta property="article:published_time" content="${date}">
  <meta name="twitter:card" content="summary_large_image">
  <script>location.replace("../../#post/${id}")</script>
  <style>
    body{max-width:36em;margin:4vw auto;padding:1em;color:#382013;background:#fffaf1;font:clamp(18px,1.4vw,21px)/1.9 "Songti SC",SimSun,serif;overflow-wrap:anywhere}
    h1,h2{line-height:1.4}a,time{color:#75461d}
  </style>
</head>
<body>
  <a href="../../#posts">L 的随笔</a>
  <article>
    <h1>${title}</h1>
    <time datetime="${date}">${date}</time>
    ${article}
  </article>
  <a href="../../#post/${id}">在随笔本中阅读</a>
</body>
</html>
`
}

// Older entries predate share pages. Never ask Git to delete nonexistent files.
function postPaths({id, file, share}) {
  const paths = [file]
  if (share) paths.push('posts/' + id + '/index.html')
  if (share === 'card') paths.push('posts/' + id + '/cover.jpg')
  return paths
}

function selection(items, ids) {
  check(Array.isArray(ids) && ids.length <= 500, '每次最多可选择 500 项。')
  const selected = new Set(ids)
  const known = new Set(items.map(item => item.id))
  check(selected.size === ids.length && ids.every(id => known.has(id)),
    '所选内容重复或已失效，请重新选择。')
  return selected
}

const imageTypes = ['摄影','AI 油画','油画','个人精选']
function moveItems(library, move) {
  const marking = move?.pin !== undefined || move?.taken !== undefined
  objectWith(move, marking ? ['ids', 'pin', 'taken'] : ['ids', 'album', 'type'])
  if (move.type !== undefined) check(imageTypes.includes(move.type), '请选择有效的影像类型。')
  const selected = selection(library.gallery, move.ids)
  check(selected.size > 0, '请选择要移动的影像。')
  // Omitted fields are preserved. Only an explicit null removes a pin or date.
  if (marking) {
    const {pin, taken} = move
    if (pin != null) validatePin(pin, '个人精选')
    if (taken != null) validateTaken(taken, '个人精选')
    let changed = false
    const gallery = library.gallery.map(item => {
      if (!selected.has(item.id)) return item
      check(item.type === '个人精选', '只能给个人精选设置城市与日期。')
      const samePin = pin === undefined || (item.pin?.city === pin?.city && item.pin?.x === pin?.x && item.pin?.y === pin?.y)
      const sameDate = taken === undefined || item.taken === (taken ?? undefined)
      if (samePin && sameDate) return item
      changed = true
      const updated = {...item}
      if (pin === null) delete updated.pin
      else if (pin) updated.pin = pin
      if (taken === null) delete updated.taken
      else if (taken) updated.taken = taken
      return updated
    })
    check(changed, '所选照片的城市与日期没有变化。')
    return {files: [], next: {...library, gallery}, message:'更新个人精选的城市与日期'}
  }
  const album = line(move.album, '相册名称', 60, true)
  let count = 0
  const gallery = library.gallery.map(item => {
    const type = move.type ?? item.type
    if (!selected.has(item.id) || (item.album === album && item.type === type)) return item
    count++
    const updated = { ...item, type, album }
    if (type !== item.type) {
      delete updated.pin
      delete updated.taken
      delete updated.place
    }
    return updated
  })
  check(count, '选中的影像已在这个相册中。')
  if (move.type === '个人精选') gallery.sort((a,b) => Number(selected.has(b.id)) - Number(selected.has(a.id)))
  return { files: [], next: { ...library, gallery }, message: '移动 ' + count + ' 张影像到相册「' + album + '」' }
}

const albumKey = g => (g.type.includes('油画') ? '油画' : g.type) + '/' + (g.album?.trim() || g.type)

// Only the owner can publish these optional fields. Empty strings never
// create public placeholder text, and no path or HTML is accepted as markup.
export function writingFields(library) {
  const fields = [
    ['bio','补充介绍',500], ['learning','在研究',100], ['finished','刚完成',100], ['reading','在读',100],
    ['graph','Python 图算法库',1200], ['submitready','CodeShift',1200], ['ics','ICS PA 2026',1200],
    ['fpga','Marsh Station',1200]
  ]
  const albums = new Set(library.gallery.filter(g=>!g.sample).map(albumKey))
  for (const key of albums) fields.push([key,key.replace('/', ' · '),500])
  return fields.map(([key,label,max])=>({key,label,max,value:library.writing?.[key] || ''}))
}
function editWriting(library,change) {
  objectWith(change,['kind','edits'])
  const fields = new Map(writingFields(library).map(f=>[f.key,f]))
  const edits = change.edits
  check(Array.isArray(edits) && edits.length && edits.length<=fields.size,'请先填写要发布的文字。')
  const writing = {...library.writing}
  for (const edit of edits) {
    objectWith(edit,['key','before','value'])
    const field = fields.get(edit.key)
    check(field && field.value===edit.before,'原文已更改或相册不存在，请核对后重新编辑。')
    fields.delete(edit.key)
    check(typeof edit.value==='string' && !/[\u0000-\u0009\u000b-\u001f\u007f]/.test(edit.value) &&
      edit.value.length<=field.max && (field.max>100 || !edit.value.includes('\n')),'请检查「'+field.label+'」的字数与格式。')
    const value = edit.value.trim()
    check(value!==field.value, '内容没有变化。')
    if (value) writing[field.key]=value
    else delete writing[field.key]
  }
  return {files:[],next:{...library,writing},message:'更新个人文字（'+edits.length+' 项）'}
}

// A note follows a whole-album rename. An emptied album must not leave
// orphaned public text or overwrite the note on an existing destination.
function syncAlbumNotes(before,next) {
  if (!before.writing) return
  const writing = {...before.writing}
  const remaining = new Map(next.gallery.map(g=>[g.id,albumKey(g)]))
  const albums = new Set(remaining.values())
  for (const key of Object.keys(writing)) {
    if (!key.includes('/') || albums.has(key)) continue
    const group=before.gallery.filter(g=>albumKey(g)===key)
    const target=remaining.get(group[0]?.id)
    if (target && group.every(g=>remaining.get(g.id)===target) && !before.gallery.some(g=>albumKey(g)===target)) {
      writing[target]=writing[key]
    }
    delete writing[key]
  }
  next.writing=writing
}

async function prepare(library, change) {
  if (change?.kind==='writing') return editWriting(library,change)
  objectWith(change, ['kind', 'add', 'remove', 'move'])
  const { kind, add = [], remove = [], move } = change
  check(['gallery', 'posts'].includes(kind) && Array.isArray(add) && Array.isArray(remove), '操作类型不正确。')
  if (move !== undefined) {
    check(kind === 'gallery' && add.length + remove.length === 0, '移动影像时不能同时添加或删除内容。')
    return moveItems(library, move)
  }
  check(add.length + remove.length > 0, '请选择要添加或删除的内容。')
  check(add.length <= 30 && remove.length <= 500, '每次最多新增 30 项、删除 500 项。')
  const photo = kind === 'gallery'
  const previous = library[kind]
  const deleted = selection(previous, remove)
  const kept = previous.filter(item => !deleted.has(item.id))
  const hashes = new Set(previous.map(item => item.digest).filter(Boolean))
  const ids = new Set(previous.map(item => item.id))
  const additions = []
  const files = []
  let total = 0
  for (const entry of add) {
    objectWith(entry, photo ? ['title','type','album','alt','credit','image','thumb','pin','taken','place'] : ['title','date','intro','body','cover'])
    const title = line(entry.title, '标题', 120, true)
    let bytes, body
    if (photo) {
      bytes = imageBytes(entry.image, 8 * MB)
      total += imageBytes(entry.thumb, MB).length
    } else {
      body = postBody(entry.body)
      bytes = encoder.encode(body)
      if (entry.cover !== undefined) total += coverSize(entry.cover)
    }
    total += bytes.length
    check(total <= 32 * MB, '处理后的文件合计超过 32 MiB，请分批发布。')
    const hash = await digest(bytes)
    const id = (photo ? 'img-' : 'post-') + hash.slice(0, 24)
    check(!hashes.has(hash) && !ids.has(id), '「' + title + '」与已有内容重复，请检查后再发布。')
    ids.add(id)
    hashes.add(hash)
    if (photo) {
      const type = line(entry.type, '影像分类', 20, true)
      const album = line(entry.album, '相册名称', 60, true)
      check(imageTypes.includes(type), '请选择有效的影像类型。')
      if (entry.pin !== undefined) validatePin(entry.pin, type)
      if (entry.taken !== undefined) validateTaken(entry.taken, type)
      if (entry.place !== undefined) check(type==='摄影','只有摄影可以填写拍摄地点。')
      const place=line(entry.place,'拍摄地点',40)
      const src = 'media/' + id + '.webp'
      const thumb = 'media/' + id + '-sm.webp'
      additions.push({
        id, title, type, album, src, thumb, alt: line(entry.alt, '图片说明', 500) || title,
        credit: line(entry.credit, '署名', 80) || 'L', digest: hash,
        ...(entry.pin ? {pin:entry.pin} : {}), ...(entry.taken ? {taken:entry.taken} : {}), ...(place ? {place} : {})
      })
      files.push({ path: src, data: entry.image }, { path: thumb, data: entry.thumb })
    } else {
      const date = line(entry.date, '日期', 10, true)
      check(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().slice(0,10) === date, '随笔日期无效。')
      const file = 'posts/' + id + '.md'
      const post = { id, title, date, intro: line(entry.intro, '摘要', 500), file, digest: hash, share: entry.cover ? 'card' : 'page' }
      const [,page,cover] = postPaths(post)
      const content = postPage(post, body)
      total += encoder.encode(content).length
      check(total <= 32 * MB, '处理后的文件合计超过 32 MiB，请分批发布。')
      additions.push(post)
      files.push({ path: file, content: body }, { path: page, content })
      if (cover) files.push({ path: cover, data: entry.cover })
    }
  }
  const paths = photo ? row => [row.src, row.thumb].filter(Boolean) : postPaths
  const originals = new Set(previous.flatMap(paths))
  const next = { ...library, [kind]: [...additions, ...kept] }
  const retained = new Set(next[kind].flatMap(paths))
  for (const f of files) check(!originals.has(f.path), '目标文件已存在，请重新载入内容。')
  for (const path of originals) if (!retained.has(path)) files.push({ path, sha: null })
  const message = '更新' + (photo ? '影像' : '随笔') + '（新增 ' + add.length + ' 项，删除 ' + remove.length + ' 项）'
  return { files, next, message }
}

export async function publish(request, baseSha, change, onProgress = () => {}) {
  check(typeof baseSha === 'string' && shaPattern.test(baseSha), conflict)
  onProgress('正在核对最新版本…')
  const { sha, library } = await loadLibrary(request)
  if (baseSha !== sha) throw stale()
  const { files, next, message } = await prepare(library, change)
  if (change.kind==='gallery') syncAlbumNotes(library,next)
  const content = JSON.stringify(next, null, 2) + '\n'
  check(encoder.encode(content).length < MB, '内容清单已达到 1 MiB，请先精简说明。')
  const base = await request('GET', '/git/commits/' + sha)
  const baseTree = shaOf(base.tree)
  const blob = { mode: '100644', type: 'blob' }
  const tree = [{ ...blob, path: index, content }]
  for (const [i, file] of files.entries()) {
    const row = { ...blob, path: 'docs/' + file.path }
    if (file.data) {
      onProgress('正在传输文件 ' + (i + 1) + ' / ' + files.length)
      row.sha = shaOf(await request('POST', '/git/blobs', { content: file.data, encoding: 'base64' }))
    } else if (file.content !== undefined) {
      row.content = file.content
    } else {
      row.sha = null
    }
    tree.push(row)
  }
  onProgress('正在提交到 GitHub…')
  const snapshot = await request('POST', '/git/trees', { base_tree: baseTree, tree })
  const commit = await request('POST', '/git/commits', {
    message, tree: shaOf(snapshot), parents: [sha], author: owner, committer: owner
  })
  const newSha = shaOf(commit)
  // Only the final, non-forced fast-forward exposes the new index and all its files.
  try {
    await request('PATCH', '/git/refs/heads/main', { sha: newSha, force: false })
  } catch (error) {
    if ([409, 422].includes(error.status)) throw stale()
    throw error
  }
  return { sha: newSha, library: next }
}
