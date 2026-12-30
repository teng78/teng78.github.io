// The desktop manager, browser and album service share the same validation.
const repo = 'https://api.github.com/repos/teng78/teng78.github.io'
const index = 'docs/library.json'
const owner = { name: 'teng78', email: '243075136+teng78@users.noreply.github.com' }
const conflict = '仓库已有新版本。请重新载入内容，核对后再提交。'
const stale = () => Object.assign(new Error(conflict), {status: 409})
const MB = 1024 * 1024
const encoder = new TextEncoder()
const shaPattern = /^[a-f0-9]{40}$/
const slug = /^[a-zA-Z0-9_-]{1,128}$/
const safePhoto = /^media\/[a-zA-Z0-9_-]+\.webp$/
const safePost = /^posts\/[a-zA-Z0-9_-]+\.md$/

function check(condition, message) {
  if (!condition) throw new Error(message)
}

// A large WebP should not need an intermediate array of millions of strings.
function binaryBytes(data) {
  const bytes = new Uint8Array(data.length)
  for (let i=0; i<data.length; i++) bytes[i] = data.charCodeAt(i)
  return bytes
}

function objectWith(obj, names) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(key => names.includes(key)), '数据格式不正确，请重新选择内容。')
}

function validateTaken(date, type) {
  check(type === '照片', '只能给照片设置拍摄日期。')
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
        check(typeof item.src === 'string' && safePhoto.test(item.src) && item.type === '照片', invalid)
        if (item.thumb != null) check(typeof item.thumb === 'string' && safePhoto.test(item.thumb), invalid)
        if (item.taken !== undefined) validateTaken(item.taken, item.type)
        for (const [key, max] of [['place',40], ['camera',80]]) {
          if (item[key] !== undefined) check(line(item[key], '拍摄信息', max, true) === item[key], invalid)
        }
        validateDimensions(item)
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
  let bytes
  try { bytes = binaryBytes(atob(file.content)) }
  catch { throw new Error('内容清单解析失败，请检查 docs/library.json 的编码和 JSON 格式。') }
  return { sha, library: parseLibrary(bytes) }
}

export function parseLibrary(bytes) {
  let library
  try {
    library = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new Error('内容清单解析失败，请检查 docs/library.json 的编码和 JSON 格式。')
  }
  // Preserve existing photo links when opening a pre-album catalog.
  if (Array.isArray(library?.gallery)) {
    library.gallery = library.gallery.filter(g => !g?.sample && !['油画','AI 油画'].includes(g?.type))
    for (const row of library.gallery) {
      if (!['摄影','个人精选'].includes(row?.type)) continue
      const key = row.type + '/' + row.album
      if (library.writing?.[key]) {
        library.writing['相册/'+row.album] ??= library.writing[key]
        delete library.writing[key]
      }
      if (row.pin?.city) row.place = row.pin.city
      delete row.pin
      row.type = '照片'
    }
  }
  validateLibrary(library)
  return library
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
  const bytes = binaryBytes(data)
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

export function postFeed(posts) {
  const origin = 'https://teng78.github.io/'
  const items = [...posts].sort((a,b) => (b.date || '').localeCompare(a.date || '')).slice(0,30)
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>L 的随笔</title>
    <link>${origin}</link>
    <description>L 的近期笔墨</description>
    <language>zh-CN</language>
    <atom:link href="${origin}feed.xml" rel="self" type="application/rss+xml"/>
${items.map(post => {
    const link = origin + (post.share ? 'posts/' + post.id + '/' : '#post/' + post.id)
    const date = Date.parse(post.date)
    return `    <item>
      <title>${escapeHtml(post.title)}</title>
      <link>${link}</link>
      <guid>${link}</guid>${Number.isFinite(date) ? '\n      <pubDate>' + new Date(date).toUTCString() + '</pubDate>' : ''}
      <description>${escapeHtml(post.intro || post.title)}</description>
    </item>`
  }).join('\n')}
  </channel>
</rss>
`
}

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
  <meta property="og:image:alt" content="${post.share === 'card' ? title + ' · L 的随笔' : 'L · 作品、照片与随笔'}">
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
  <a href="../../#post/${id}">在手记页阅读</a>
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

function validateDimensions(item) {
  if (item.width === undefined && item.height === undefined) return
  check([item.width,item.height].every(n => Number.isInteger(n) && n >= 1 && n <= 65535), '图片尺寸无效。')
}

// An omitted field stays unchanged. Null explicitly clears an optional field.
function editPhotos(library, edit) {
  const fields = {title:['标题',120], alt:['图片说明',500], credit:['署名',80], place:['拍摄地点',40], camera:['相机',80]}
  objectWith(edit, ['ids','taken', ...Object.keys(fields)])
  const selected = selection(library.gallery, edit.ids)
  check(selected.size && selected.size <= 500, '请选择 1 到 500 张照片。')
  const updates = {}
  for (const [key, [label, max]] of Object.entries(fields)) {
    if (edit[key] === undefined) continue
    if (key === 'title' || key === 'alt') check(selected.size === 1, '请逐张编辑标题和图片说明。')
    updates[key] = key !== 'title' && edit[key] === null ? null : line(edit[key], label, max, true)
  }
  if (edit.taken !== undefined) {
    if (edit.taken !== null) validateTaken(edit.taken, '照片')
    updates.taken = edit.taken
  }
  let changed = false
  const gallery = library.gallery.map(item => {
    if (!selected.has(item.id)) return item
    check(item.type === '照片','只能编辑相册中的照片。')
    const row = {...item}
    for (const [key,value] of Object.entries(updates)) {
      if ((item[key] ?? null) === value) continue
      changed = true
      if (value === null) delete row[key]
      else row[key] = value
    }
    return row
  })
  check(changed, '所选照片的信息没有变化。')
  return {files:[], next:{...library,gallery}, message:'更新 '+selected.size+' 张照片的信息'}
}

function moveItems(library, move) {
  objectWith(move, ['ids', 'album'])
  const selected = selection(library.gallery, move.ids)
  check(selected.size > 0, '请选择要移动的照片。')
  const album = line(move.album, '相册名称', 60, true)
  let count = 0
  const gallery = library.gallery.map(item => {
    if (!selected.has(item.id) || item.album === album) return item
    count++
    return {...item, album}
  })
  check(count, '选中的照片已在这个相册中。')
  return { files: [], next: { ...library, gallery }, message: '移动 ' + count + ' 张照片到相册「' + album + '」' }
}

const albumKey = g => '相册/' + (g.album?.trim() || '日常')

// Only the owner can publish these optional fields. Empty strings never
// create public placeholder text, and no path or HTML is accepted as markup.
export function writingFields(library) {
  const fields = [
    ['bio','补充介绍',500], ['learning','在研究',100], ['finished','刚完成',100], ['reading','在读',100],
    ['graph','Python 图算法库',1200], ['submitready','CodeShift',1200], ['ics','ICS PA 2026',1200],
    ['fpga','Marsh Station',1200], ['repnote','练笺 RepNote',1200]
  ]
  const albums = new Set(library.gallery.map(albumKey))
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
  objectWith(change, ['kind', 'add', 'remove', 'move', 'edit'])
  const { kind, add = [], remove = [], move } = change
  check(['gallery', 'posts'].includes(kind) && Array.isArray(add) && Array.isArray(remove), '操作类型不正确。')
  if (change.edit !== undefined) {
    check(kind === 'gallery' && move === undefined && !add.length && !remove.length, '编辑照片信息时不能同时更改其他内容。')
    return editPhotos(library, change.edit)
  }
  if (move !== undefined) {
    check(kind === 'gallery' && add.length + remove.length === 0, '移动照片时不能同时添加或删除内容。')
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
    objectWith(entry, photo ? ['title','type','album','alt','credit','image','thumb','width','height','camera','taken','place'] : ['title','date','intro','body','cover'])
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
      const type = line(entry.type, '类型', 20, true)
      const album = line(entry.album, '相册名称', 60, true)
      check(type === '照片', '请选择照片。')
      validateDimensions(entry)
      if (entry.taken !== undefined) validateTaken(entry.taken, type)
      const camera=line(entry.camera,'相机',80)
      const place=line(entry.place,'拍摄地点',40)
      const src = 'media/' + id + '.webp'
      const thumb = 'media/' + id + '-sm.webp'
      additions.push({
        id, title, type, album, src, thumb, alt: line(entry.alt, '图片说明', 500) || title,
        credit: line(entry.credit, '署名', 80) || 'L', digest: hash,
        ...(entry.width ? {width:entry.width, height:entry.height} : {}),
        ...(camera ? {camera} : {}), ...(entry.taken ? {taken:entry.taken} : {}), ...(place ? {place} : {})
      })
      files.push({ path: src, data: entry.image }, { path: thumb, data: entry.thumb })
    } else {
      const date = line(entry.date, '日期', 10, true)
      check(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().slice(0,10) === date, '随笔日期无效。')
      const file = 'posts/' + id + '.md'
      const words = body.replace(/\s/g,'').length
      const post = { id, title, date, words, intro: line(entry.intro, '摘要', 500), file, digest: hash, share: entry.cover ? 'card' : 'page' }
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
  if (!photo) files.push({ path:'feed.xml', content:postFeed(next.posts) })
  const message = '更新' + (photo ? '照片' : '随笔') + '（新增 ' + add.length + ' 项，删除 ' + remove.length + ' 项）'
  return { files, next, message }
}

export async function prepareUpdate(library,change) {
  const { files, next, message } = await prepare(library, change)
  if (change.kind==='gallery') syncAlbumNotes(library,next)
  const content = JSON.stringify(next, null, 2) + '\n'
  check(encoder.encode(content).length < MB, '内容清单已达到 1 MiB，请先精简说明。')
  return {files,next,message,content}
}

export async function publish(request, baseSha, change, onProgress = () => {}) {
  check(typeof baseSha === 'string' && shaPattern.test(baseSha), conflict)
  onProgress('正在核对最新版本…')
  const { sha, library } = await loadLibrary(request)
  if (baseSha !== sha) throw stale()
  const { files, next, message, content } = await prepareUpdate(library,change)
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
