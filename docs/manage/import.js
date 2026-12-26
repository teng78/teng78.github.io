import {photoInfo} from './exif.js?v=839a05c1ea'

const MB = 1024 * 1024
const encoder = new TextEncoder()
const extensions = ['.jpg','.jpeg','.png','.webp','.avif']
export const photoAccept = extensions.join(',')

export function checkPhoto(file) {
  const name = file.name.toLowerCase()
  if (!extensions.some(ext=>name.endsWith(ext))) {
    throw new Error('请选择 JPG、PNG、WebP 或 AVIF 图片。')
  }
}

function today() {
  const d = new Date()
  return [d.getFullYear(), d.getMonth()+1, d.getDate()].map(s => String(s).padStart(2, '0')).join('-')
}

async function scale(bitmap, longest, quality) {
  const ratio = Math.min(1, longest / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality))
  canvas.width = 0
  if (blob?.type !== 'image/webp') throw new Error('当前浏览器无法导出 WebP，请换用新版浏览器。')
  if (blob.size > (longest === 600 ? MB : 8*MB)) throw new Error('转换后仍过大，请先缩小图片。')
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = () => reject(new Error('读取图片失败，请重新选择。'))
    reader.readAsDataURL(blob)
  })
  return {base64, size:blob.size}
}

async function photoData(file) {
  checkPhoto(file)
  let bitmap
  try { bitmap = await createImageBitmap(file) }
  catch { throw new Error('无法解码该图片，请检查文件。') }
  try {
    const info = await photoInfo(file)
    const full = await scale(bitmap, 2400, .91)
    const small = await scale(bitmap, 600, .82)
    return {image:full.base64, thumb:small.base64, size:full.size + small.size,
      width:bitmap.width, height:bitmap.height, info}
  } finally { bitmap.close() }
}

async function postData(file) {
  if (!/\.(md|txt)$/i.test(file.name)) throw new Error('请选择 Markdown 或 TXT 文件。')
  if (file.size > MB / 2) throw new Error('每篇不能超过 512 KiB。')
  let body
  try { body = new TextDecoder('utf-8', {fatal:true}).decode(await file.arrayBuffer()) }
  catch { throw new Error('请将文件另存为 UTF-8 编码后重试。') }
  if (body.includes('\0')) throw new Error('无法识别正文，请核对文本格式。')
  return {body}
}

// The manager and the offline backfill tool render the same share cards.
// No text or image leaves the browser until the owner confirms publishing.
export async function postCovers(posts) {
  const bridge = new Image()
  bridge.src = '../assets/journal-etching.webp'
  const font = new FontFace('Notebook', 'url(../assets/reader.woff2)')
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const ctx = canvas.getContext('2d')
  await Promise.all([bridge.decode(), font.load().catch(() => {})])
  document.fonts.add(font)
  const face = 'Notebook, "Songti SC", SimSun, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  try {
    return posts.map(({title,date}) => {
      ctx.fillStyle = '#fff4dc'
      ctx.fillRect(0,0,1200,630)
      ctx.save()
      ctx.globalCompositeOperation = 'multiply'
      ctx.filter = 'brightness(1.015)'
      ctx.drawImage(bridge,204,205,792,396)
      ctx.restore()
      ctx.fillStyle = '#b49161'
      ctx.fillRect(304,65,120,2)
      ctx.fillRect(776,65,120,2)
      ctx.fillStyle = '#72431e'
      ctx.font = '30px ' + face
      ctx.fillText('L 的随笔  ·  ' + date.replaceAll('-','.'),600,68,330)
      ctx.fillStyle = '#422613'
      ctx.font = 'bold 88px ' + face
      if (ctx.measureText(title).width > 1060) ctx.font = 'bold 60px ' + face
      const letters = Array.from(title)
      if (ctx.measureText(title).width > 1060) {
        while (letters.length && ctx.measureText(letters.join('') + '…').width > 1060) letters.pop()
        letters.push('…')
      }
      ctx.fillText(letters.join(''),600,158)
      const data = canvas.toDataURL('image/jpeg',.91)
      if (data.startsWith('data:image/jpeg;base64,')) return data.split(',')[1]
    })
  } finally {
    document.fonts.delete(font)
    canvas.width = 0
  }
}

export function createDraftPanel(container, {kind, library, album, initialCity = '', onChange = () => {}}) {
  const photo = kind === 'gallery'
  const unit = photo ? '张' : '篇'
  const rows = []
  let busy = false, closed = false
  const root = document.createElement('div')
  root.className = 'draft-panel'
  root.innerHTML = `
    <div class="draft-drop">
      <div class="draft-tools">
        ${photo ? '' : '<button type="button" class="draft-write">写一篇</button>'}
        <button type="button" class="draft-pick">${photo ? '选择图片' : '导入随笔'}</button>
        ${photo ? '' : '<button type="button" class="draft-story">写建站故事</button>'}
        <input type="file" hidden multiple accept="${photo ? photoAccept : '.md,.txt'}">
      </div>
      <p>${photo ? '拖放 JPG、PNG、WebP 或 AVIF，自动生成缩略图。' : '拖放 UTF-8 编码的 .md 或 .txt 文件。'}<span>每批最多 30 ${unit}。</span></p>
    </div>
    ${photo ? `<div class="draft-settings">
      <label>相册<select class="draft-album"></select></label>
      <label class="draft-new">新相册名称<input maxlength="60" placeholder="默认归入日常"></label>
      <label>署名<input class="draft-credit" value="L" maxlength="80"></label>
    </div>
    <p class="photo-hint">拍摄日期和相机会从可读取的照片信息中自动填入，可逐张修改或清空。地点需手动填写。</p>
    <details class="batch" hidden>
      <summary>批量填写拍摄信息</summary>
      <div class="photo-fields">
        <label>拍摄日期<input type="date" min="0001-01-01" max="9999-12-31" name="taken"></label>
        <label>相机<input name="camera" maxlength="80" list="cameras"></label>
        <label>拍摄地点<input name="place" maxlength="40"></label>
      </div>
      <button type="button" class="apply-info">应用到全部</button>
      <span role="status">空白项保留原值。</span>
    </details>
    <datalist id="cameras"></datalist>` : ''}
    <p class="draft-state" role="status"></p>
    <p class="draft-error" role="alert"></p>
    <div class="draft-rows"></div>`
  container.replaceChildren(root)
  const $ = s => root.querySelector(s)
  const pick = $('.draft-pick'), input = $('input[type=file]'), write = $('.draft-write')
  const list = $('.draft-rows'), notice = $('.draft-state'), error = $('.draft-error')
  const select = $('.draft-album'), newAlbum = $('.draft-new input')
  const drop = $('.draft-drop')
  if (photo) {
    const names = new Set(library.gallery.map(g=>g.album))
    select.replaceChildren(new Option('新建相册',''), ...[...names].map(n=>new Option(n,n)))
    if (names.has(album)) select.value = album
    $('.draft-new').hidden = !!select.value
    if (initialCity) newAlbum.value = initialCity
    const cameras = new Set(library.gallery.map(g=>g.camera).filter(Boolean))
    $('#cameras').replaceChildren(...[...cameras].map(name => new Option(name, name)))
    $('.apply-info').onclick = () => {
      const fields = [...root.querySelectorAll('.batch input')]
      if (!fields.every(field => field.reportValidity())) return
      const filled = fields.filter(field => field.value.trim())
      for (const {item} of rows) {
        for (const field of filled) item.querySelector('[name='+field.name+']').value = field.value.trim()
      }
      $('.batch span').textContent = filled.length ? '已更新 '+rows.length+' 张，空白项保留原值。' : '请至少填写一项。'
    }
    select.onchange = () => {
      $('.draft-new').hidden = !!select.value
      if (!select.value) newAlbum.focus()
    }
  }

  function changed() {
    const n = rows.length
    if (photo) $('.batch').hidden = n < 2
    if (!busy) notice.textContent = n ? '待发布 ' + n + ' ' + unit : ''
    pick.disabled = input.disabled = busy || n >= 30
    if (write) write.disabled = $('.draft-story').disabled = pick.disabled
    onChange(n, busy)
  }

  function append(title, data) {
    const item = document.createElement('div')
    item.className = photo ? 'draft-image' : 'draft-post'
    const remove = '<button class="draft-remove" type="button">移除</button>'
    const titleField = '<label>标题<input class="draft-title" maxlength="120" required placeholder="输入标题"></label>'
    if (photo) {
      item.innerHTML = `<img alt=""><div>${titleField}
        <label>图片说明<input class="draft-alt" maxlength="500" placeholder="选填，描述画面内容"></label>
        <div class="photo-fields">
          <label>拍摄日期<input name="taken" class="photo-date" type="date" min="0001-01-01" max="9999-12-31"></label>
          <label>相机<input name="camera" class="photo-camera" list="cameras" maxlength="80" placeholder="选填"></label>
          <label>拍摄地点<input name="place" class="photo-location" maxlength="40" placeholder="选填"></label>
        </div></div>${remove}`
      const img = item.querySelector('img')
      img.src = 'data:image/webp;base64,' + data.thumb
      img.alt = title
      item.querySelector('.photo-date').value = data.info.taken || ''
      item.querySelector('.photo-camera').value = data.info.camera || ''
      item.querySelector('.photo-location').value = initialCity
    } else {
      item.innerHTML = `<details><summary></summary>
        <div class="draft-fields">
          ${titleField}
          <label>日期<input class="draft-date" type="date" required></label>
          <label>摘要<input class="draft-intro" maxlength="500" placeholder="选填，一句话介绍这篇随笔"></label>
          <label>正文<textarea required rows="7" placeholder="从这里开始写…"></textarea></label>
          <details class="draft-preview"><summary>预览正文</summary><div></div></details>
        </div></details>${remove}`
      const details = item.querySelector('details')
      details.open = !title || !rows.length
      item.querySelector('.draft-date').value = today()
      const body = item.querySelector('textarea')
      body.value = data.body
      const preview = item.querySelector('.draft-preview')
      function renderPreview() {
        const text = preview.querySelector('div')
        text.textContent = body.value || '正文为空'
      }
      preview.ontoggle = renderPreview
      body.oninput = () => {
        data.body = body.value
        if (preview.open) renderPreview()
      }
    }
    const row = {item, data}
    const field = item.querySelector('.draft-title')
    const del = item.querySelector('.draft-remove')
    field.value = title
    field.oninput = () => {
      const name = field.value.trim() || (photo ? '未命名图片' : '未命名随笔')
      del.setAttribute('aria-label','移除「' + name + '」')
      if (!photo) item.querySelector('summary').textContent = name
    }
    field.oninput()
    del.onclick = () => {
      rows.splice(rows.indexOf(row), 1)
      item.remove()
      changed()
      pick.focus({preventScroll:true})
    }
    list.append(item)
    rows.push(row)
    return field
  }

  async function addFiles(files) {
    if (closed || busy || !files.length) return
    error.textContent = ''
    if (rows.length + files.length > 30) {
      error.textContent = '本批还可添加 ' + (30 - rows.length) + ' ' + unit + '，请减少选择后重试。'
      return
    }
    busy = true
    changed()
    const errors = []
    for (const [i,file] of files.entries()) {
      if (closed) return
      notice.textContent = '正在处理 ' + (i+1) + ' / ' + files.length
      try {
        const data = await (photo ? photoData(file) : postData(file))
        if (closed) return
        if (photo && rows.some(r => r.data.image === data.image)) throw new Error('本批已经包含这张图片。')
        if (photo && rows.reduce((size,row) => size + row.data.size,data.size) > 32 * MB)
          throw new Error('处理后超过 32 MiB，请分批发布。')
        const name = file.name.replace(/\.[^.]+$/, '').trim().slice(0,120)
        append(name, data)
      } catch (e) {
        errors.push(file.name + '　' + e.message)
      }
    }
    if (closed) return
    error.textContent = errors.join('\n')
    busy = false
    changed()
  }
  pick.onclick = () => input.click()
  input.onchange = () => {
    const files = [...input.files]
    input.value = ''
    addFiles(files)
  }
  if (write) write.onclick = () => {
    error.textContent = ''
    const field = append('', {body:''})
    changed()
    field.focus()
  }
  if (!photo) $('.draft-story').onclick=()=>{
    write.click()
    const item=list.lastElementChild
    item.querySelector('.draft-title').placeholder='例如《我为什么给自己建了一座灯塔》'
    item.querySelector('textarea').placeholder='可以从最初的设计稿写起。为什么选海岸和灯塔？复古电脑和翻页效果是怎么做的？'
  }
  drop.ondragover = e => {
    e.preventDefault()
    drop.classList.toggle('draft-hover', !busy)
  }
  drop.ondragleave = e => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('draft-hover') }
  drop.ondrop = e => {
    e.preventDefault()
    drop.classList.remove('draft-hover')
    addFiles([...e.dataTransfer.files])
  }

  function fail(field, message) {
    const details = field.closest('details')
    if (details) details.open = true
    field.focus()
    throw new Error(message)
  }
  function getAdditions() {
    if (busy) throw new Error('文件还在处理中，请稍候。')
    if (!rows.length) return []
    const destination = photo && (select.value || newAlbum.value.trim() || '日常')
    const seen = new Set()
    return rows.map(({item,data},i) => {
      const field = item.querySelector('.draft-title')
      const title = field.value.trim()
      if (!title) fail(field, '请填写第 ' + (i + 1) + ' ' + unit + '的标题。')
      if (photo) {
        const info = {}
        for (const input of item.querySelectorAll('.photo-fields input')) {
          if (!input.validity.valid) fail(input, '请检查拍摄日期。')
          if (input.value.trim()) info[input.name] = input.value.trim()
        }
        return {
          title, type:'照片', credit:$('.draft-credit').value.trim() || 'L', album:destination,
          alt:item.querySelector('.draft-alt').value.trim() || title, image:data.image, thumb:data.thumb,
          width:data.width, height:data.height, ...info
        }
      }
      const date = item.querySelector('.draft-date')
      if (!date.value || !date.validity.valid) fail(date, '请填写「' + title + '」的日期。')
      const fieldBody = item.querySelector('textarea')
      const body = data.body
      if (!body.trim()) fail(fieldBody, '请填写「' + title + '」的正文。')
      if (body.includes('\0') || encoder.encode(body).length > MB / 2)
        fail(fieldBody, '请检查「' + title + '」的正文，单篇上限为 512 KiB。')
      if (seen.has(body)) fail(fieldBody, '「' + title + '」的正文与本批其他随笔重复。')
      seen.add(body)
      return {title, date:date.value, intro:item.querySelector('.draft-intro').value.trim(), body}
    })
  }
  return {
    addFiles,
    getAdditions,
    hasDrafts: () => busy || rows.length > 0,
    destroy() {
      closed = true
      rows.length = 0
      root.replaceChildren()
      root.remove()
    }
  }
}
