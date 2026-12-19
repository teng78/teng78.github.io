import {desktopLink, selectionFrom} from './entry.js?v=e5ecd9984e'
import {loadLibrary, publish, tokenRequest, writingFields} from './store.js?v=703da6ab25'
import {checkPhoto, createDraftPanel, photoAccept, postCovers} from './import.js?v=837adbcc88'
import {createPinPicker} from './pin.js?v=d8b4095baf'

const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const el = (tag, text) => {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  return node
}
const local = location.hostname === '127.0.0.1'
const [route, query] = location.hash.slice(1).split('?')
const session = new URLSearchParams(route)
let ownerKey = local && /^[\w-]{43}$/.test(session.get('local')) ? session.get('local') : ''
const {section,city:initialCity} = ownerKey
  ? selectionFrom(session.get('section'),session.get('city'))
  : selectionFrom(route,new URLSearchParams(query).get('city'))
session.delete('local')
if (ownerKey) history.replaceState(null,'',location.pathname)
const medium = $('#medium')
medium.value = ['gallery','paintings','personal'].includes(section) ? section : ''
let kind = section === 'posts' ? 'posts' : 'gallery'
const labels = {personal:'个人精选',gallery:'摄影',paintings:'油画',posts:'随笔'}
$('#section-name').textContent = initialCity ? '上传到' + initialCity : section ? labels[section] + '管理' : '内容管理'
$('#desktop').href = desktopLink({section,city:initialCity})
if (kind==='posts') {
  $('#desktop').textContent='打开本机随笔'
  $('#purpose').textContent='撰写、导入或删除随笔。只有站主可以更改网站。'
} else {
  $('#photo-pick').hidden=false
  if (initialCity) $('#purpose').textContent='已选好城市。选图后，站主登录并确认发布就能点亮地图。'
}

// Keep files in this tab until sign-in succeeds. The desktop manager runs in a separate session.
let pickedFiles = []
const photos = $('#photos')
photos.accept = photoAccept
$('#pick').onclick = () => photos.click()
function showPicked(files) {
  pickedFiles = files
  for (const img of $$('#picked img')) URL.revokeObjectURL(img.src)
  $('#picked').replaceChildren(...files.slice(0,4).map(file=>{
    const img = el('img')
    img.alt = file.name
    img.src = URL.createObjectURL(file)
    return img
  }))
  if (files.length > 4) $('#picked').append(el('span','+'+(files.length-4)))
  $('#formats').hidden = !!files.length
  $('#pick').textContent = files.length ? '重新选图' : '打开本机相册'
  $('#local-repick').hidden = $('#clear-pick').hidden = !files.length
  $('#pick-error').textContent = ''
  $('#pick-status').textContent = files.length ? '已选 ' + files.length + ' 张，尚未上传。在线登录后可继续编辑。' : ''
}
photos.onchange = () => {
  const files = [...photos.files]
  photos.value = ''
  if (!files.length) return
  try {
    if (files.length > 30) throw new Error('每批最多 30 张，请减少选择后重试。')
    files.forEach(checkPhoto)
  } catch (err) {
    $('#pick-error').textContent = err.message
    return
  }
  showPicked(files)
  $('#remote').open = true
}
$('#clear-pick').onclick = () => {
  showPicked([])
  $('#pick').focus()
}

let request, snapshot, draft, pending
let busy = false, visible = []
const selected = new Set()
const previews = new Map()
const signIn = $('#signin'), panel = $('#console'), dialog = $('dialog')
const unit = () => kind === 'gallery' ? '张' : '篇'
const category = row => row.type === '摄影' ? 'gallery' : row.type === '个人精选' ? 'personal' : 'paintings'
const inScope = row => !medium.value || category(row) === medium.value
const names = () => [...new Set(snapshot.library.gallery.filter(inScope).map(row => row.album))]
const hint = (msg='', error=false) => {
  $('#issue').textContent = error ? msg : ''
  $('#notice').textContent = error ? '' : msg
  if (msg) $('#'+(error ? 'issue' : 'notice')).scrollIntoView({block:'nearest'})
}
const localApi = async (action, data) => {
  const res = await fetch('/__owner/' + action,{
    method:'POST', credentials:'omit', redirect:'error', cache:'no-store',
    headers:{'Content-Type':'application/json','X-Owner-Key':ownerKey},
    body:JSON.stringify(data)
  })
  const result = await res.json()
  if (!res.ok) throw new Error(result.error || '本机服务未能完成操作。')
  return result
}
function lock(value) {
  busy = value
  for (const el of $$('#console > :not(p), .online, #launch')) el.inert = value
  panel.setAttribute('aria-busy', String(value))
}
function imageSrc(item) {
  const file = item.thumb || item.src
  return previews.get(item.id) || (ownerKey
    ? 'https://raw.githubusercontent.com/teng78/teng78.github.io/' + snapshot.sha + '/docs/' + file
    : '../' + file + '?v=' + snapshot.sha)
}
function selection() {
  const n = selected.size
  $('#total').textContent = n ? '已选 ' + n + ' ' + unit() : '共 ' + visible.length + ' ' + unit()
  $('#remove').textContent = n ? '删除所选 (' + n + ')' : '删除'
  $('#remove').disabled = $('#move').disabled = !n
  $('#locate').hidden = kind !== 'gallery' || (n ? !targets().every(row=>row.type==='个人精选') : medium.value !== 'personal')
  $('#locate').disabled = !n
  $('#all').checked = n > 0 && n === visible.length
  $('#all').indeterminate = n > 0 && n !== visible.length
  $('#all').disabled = !visible.length
}
function renderRows() {
  selected.clear()
  const photo = kind === 'gallery', filter = $('#album').value, q = $('#find').value.trim().toLowerCase()
  const list = $('#entries')
  list.classList.toggle('photos',photo)
  visible = snapshot.library[kind].filter(row =>
    (!photo || (inScope(row) && (!filter || row.album === filter))) && row.title.toLowerCase().includes(q))
  list.replaceChildren(...visible.map(item => {
    const line = el('label'), checkbox = el('input')
    checkbox.type = 'checkbox'
    checkbox.value = item.id
    checkbox.setAttribute('aria-label','选中「'+item.title+'」')
    checkbox.onchange = () => {
      if (checkbox.checked) selected.add(item.id)
      else selected.delete(item.id)
      selection()
    }
    line.append(checkbox)
    if (photo) {
      const img = el('img')
      img.alt = item.alt || item.title
      img.loading = 'lazy'
      img.src = imageSrc(item)
      img.onerror = () => {
        img.onerror = null
        img.src = 'https://teng78.github.io/'+(item.thumb||item.src)
      }
      line.append(img)
    }
    const caption = el('span')
    const info = photo ? [item.album,item.type,item.pin?.city || item.place,item.taken].filter(Boolean).join(' · ') : item.date
    caption.append(el('b',item.title), el('small',info))
    line.append(caption)
    if (!photo) return line
    const card = el('div'), del = el('button','删除')
    card.className = 'photo-row'
    del.className = 'danger delete-photo'
    del.type = 'button'
    del.setAttribute('aria-label','删除「'+item.title+'」')
    del.onclick = () => ask('delete',[item])
    card.append(line,del)
    return card
  }))
  if (!visible.length && photo && !q) {
    const upload = el('button','选择照片，或拖到这里上传')
    upload.type = 'button'
    upload.className = 'empty-drop'
    upload.onclick = () => $('#add').click()
    list.append(upload)
  } else if (!visible.length) list.append(el('p',q ? '没有匹配的内容。' : '还没有随笔，先写一篇吧。'))
  selection()
}
function renderView(album='') {
  const photo = kind === 'gallery'
  const current = photo ? medium.value : 'posts'
  $('.title h1').textContent = labels[current] || '我的相册'
  $('.brand').href = 'https://teng78.github.io/#' + (current || 'home')
  $('#list-panel').hidden = false
  $('#composer').hidden = true
  $('#find').value = ''
  medium.hidden = $('#album').hidden = $('#move').hidden = !photo
  $('#album').replaceChildren(new Option('全部相册',''),...names().map(n=>new Option(n,n)))
  if (album && names().includes(album)) $('#album').value = album
  $('#add').textContent = photo ? '上传图片' : '添加随笔'
  for(const b of $$('nav button')) b.setAttribute('aria-pressed', b.dataset.kind === kind)
  renderRows()
}
function abandon(force=false) {
  if (!force && draft?.hasDrafts() && !confirm('放弃还没有发布的草稿？')) return false
  draft?.destroy()
  draft = null
  pending = null
  return true
}
async function load() {
  if (busy) return
  const opening = panel.hidden
  if (!opening) hint('正在读取最新内容…')
  $('#login-error').dataset.loading='true'
  $('#login-error').textContent = '正在载入最新内容…'
  lock(true)
  try {
    snapshot = ownerKey ? await localApi('load',{}) : await loadLibrary(request)
    signIn.hidden = true
    panel.hidden = $('.online').hidden = false
    $('#who').textContent = ownerKey ? '站主管理' : '已登录'
    if (draft) {
      hint('已载入最新版本，草稿已保留。请核对相册或正文后再次确认发布。')
    } else {
      renderView($('#album').value)
      hint()
    }
  } catch (e) {
    const msg = e instanceof TypeError ? '无法连接，请检查网络或重新启动本机管理。' : e.message
    if (opening) {
      request = null
      $('#login-error').textContent = msg
      if(ownerKey) {
        $('#auth').hidden=true
        const retry = el('button','重试连接')
        retry.onclick=load
        $('#login-error').append(' ',retry)
      }
    } else hint(msg,true)
  } finally {
    delete $('#login-error').dataset.loading
    lock(false)
  }
  if (opening && !panel.hidden && (initialCity || pickedFiles.length)) {
    openDraft(initialCity)
    if (pickedFiles.length) {
      draft.addFiles(pickedFiles)
      showPicked([])
    }
  }
}
$('#auth').onsubmit = e => {
  e.preventDefault()
  const input = $('#credential')
  try { request = tokenRequest(input.value) }
  catch(err){ $('#login-error').textContent=err.message; return }
  finally {input.value=''}
  load()
}
$('#signout').onclick = async () => {
  if (!abandon()) return
  if (ownerKey) {
    lock(true)
    try { await localApi('exit',{}) } catch {}
    busy=false
  }
  request=null
  snapshot=null
  ownerKey=''
  previews.clear()
  location.replace($('.brand').href)
}
$('#refresh').onclick = load
for(const b of $$('nav [data-kind]')) b.onclick = () => {
  if ((b.dataset.kind === kind && !draft?.writing) || !abandon()) return
  kind=b.dataset.kind
  history.replaceState(null,'',kind === 'posts' ? '#posts' : medium.value ? '#'+medium.value : location.pathname)
  hint()
  renderView()
}
$('#album').onchange = $('#find').oninput = renderRows
medium.onchange = () => {
  history.replaceState(null,'',medium.value ? '#'+medium.value : location.pathname)
  renderView()
}
$('#all').onchange = e => {
  selected.clear()
  for(const cb of $$('#entries input')) {
    cb.checked = e.target.checked
    if (cb.checked) selected.add(cb.value)
  }
  selection()
}
$('#add').onclick = () => {
  openDraft()
  if (kind==='gallery') $('.draft-pick').click()
}
const list = $('#list-panel')
list.ondragover = event => {
  if (kind!=='gallery' || busy || !event.dataTransfer.types.includes('Files')) return
  event.preventDefault()
  list.classList.add('drag-photos')
}
list.ondragleave = event => {
  if (!list.contains(event.relatedTarget)) list.classList.remove('drag-photos')
}
list.ondrop = event => {
  list.classList.remove('drag-photos')
  event.preventDefault()
  if (kind!=='gallery' || busy || !event.dataTransfer.files.length) return
  openDraft()
  draft.addFiles([...event.dataTransfer.files])
}
function openDraft(city = '') {
  hint()
  $('#list-panel').hidden = true
  $('#composer').hidden = false
  $('#composer h2').textContent = $('#add').textContent
  $('#save').disabled = true
  $('#save').textContent = '确认发布'
  const album = $('#album').value
  const type = snapshot.library.gallery.find(g=>inScope(g) && g.album===album)?.type ||
    ({paintings:'AI 油画', personal:'个人精选'}[medium.value] || '摄影')
  draft = createDraftPanel($('#draft'),{kind, library:snapshot.library, album, initialType:type, initialCity:city,
    onChange(n,processing) {
      $('#save').disabled = !n || processing
      $('#save').textContent = n ? '发布 ' + n + ' ' + unit() : '确认发布'
    }
  })
  $('.draft-pick').focus()
}
$('#writing').onclick = () => {
  if (draft?.writing || !abandon()) return
  hint()
  for (const button of $$('nav button')) button.setAttribute('aria-pressed', button.id==='writing')
  $('#list-panel').hidden=true
  $('#composer').hidden=false
  $('#composer h2').textContent='个人文字'
  const root=$('#draft')
  const form=el('div')
  form.className='owner-writing'
  form.append(el('p','只填想公开的内容。空白项不会显示，清空已发布的文字可以将其撤下。'))
  const fields=writingFields(snapshot.library)
  let firstAlbum=true
  for (const field of fields) {
    if (field.key==='bio') form.append(el('h3','关于与近况'))
    if (field.key==='graph') form.append(el('h3','项目心得'))
    if (firstAlbum && field.key.includes('/')) {
      form.append(el('h3','相册说明'),el('p','可以写下拍摄时间、地点或创作时的想法。'))
      firstAlbum=false
    }
    const label=el('label',field.label)
    const input=el(field.max===100 ? 'input' : 'textarea')
    input.value=field.value
    input.maxLength=field.max
    if (input.tagName==='TEXTAREA') input.rows=3
    input.name=field.key
    field.input=input
    label.append(input)
    form.append(label)
  }
  const edits=()=>fields.filter(f=>f.value!==f.input.value.trim()).map(f=>({
    key:f.key,before:f.value,value:f.input.value.trim(),title:f.label+' · '+(f.input.value.trim() || '清空')
  }))
  draft={writing:true,hasDrafts:()=>!!edits().length,getAdditions:edits,destroy:()=>form.remove()}
  root.replaceChildren(form)
  $('#save').textContent='核对改动'
  $('#save').disabled=true
  form.oninput=()=>{ $('#save').disabled=!draft.hasDrafts() }
  fields[0].input.focus()
}
$('#cancel').onclick = () => {
  if (!abandon()) return
  hint()
  renderView($('#album').value)
  $('nav [aria-pressed="true"]').focus()
}
function ask(action, rows) {
  const move = action === 'move', del = action === 'delete', marking = action === 'locate'
  const label = marking ? '更改' : move ? '移动' : del ? '删除' : '发布'
  $('#confirm-title').textContent = marking ? '城市与日期 · ' + rows.length + ' 张'
    : label + ' ' + rows.length + ' ' + unit() + (kind==='gallery' ? '影像' : '随笔')
  $('#warning').textContent = del
    ? '这些内容将从网站移除。电脑上的原件不会删除，公开仓库的历史版本仍可能保留副本。'
    : marking ? '所选照片的相册和链接会保留。'
    : '这些内容将公开发布。' + (kind==='gallery' ? '将放入「'+rows[0].album+'」。' : '')
      + (rows[0]?.pin ? '地图将标记「' + rows[0].pin.city + '」。' : '')
      + (rows[0]?.place ? '拍摄地点为「' + rows[0].place + '」。' : '')
      + (rows[0]?.taken ? '拍摄日期为 ' + rows[0].taken + '。' : '')
  if (action==='writing') {
    $('#confirm-title').textContent='发布个人文字 · '+rows.length+' 项'
    $('#warning').textContent='下列改动将公开显示在网站上。标注为清空的条目会从页面撤下。'
  }
  const location = $('#location')
  location.replaceChildren()
  location.hidden = !marking
  const readTravel = marking ? createPinPicker(location, snapshot.library.gallery, rows) : null
  $('#destination').hidden = !move
  $('#target').value = ''
  $('#target').required = move
  const type = $('#target-type')
  type.value = ''
  type.onchange = () => {
    if (move) $('#warning').textContent = '移动后，原来的作品链接仍然有效。移空的相册将自动隐藏。'
      + (type.value && rows.some(row=>row.type!==type.value && (row.pin || row.place || row.taken)) ? '更改分类会清除原有地点与拍摄日期。' : '')
    const albums = !type.value ? names() : [...new Set(snapshot.library.gallery.filter(g=>g.type===type.value).map(g=>g.album))]
    $('#options').replaceChildren(...albums.map(n => new Option(n,n)))
  }
  type.onchange()
  $('#checklist').replaceChildren(...rows.map(row=>{
    const prior = marking ? [row.pin?.city,row.taken].filter(Boolean).join(' · ') : ''
    return el('li',row.title + (prior ? ' · 原为' + prior : ''))
  }))
  $('#commit').className = del ? 'danger' : 'primary'
  $('#commit').textContent = '确认'+label
  pending = {action,rows,readTravel}
  dialog.showModal()
  if (del) $('#keep').focus()
  else if (move) $('#target').focus()
  else if (marking) $('#location .pin-city').focus()
}
const targets = () => visible.filter(row=>selected.has(row.id))
$('#remove').onclick=()=>ask('delete',targets())
$('#move').onclick=()=>ask('move',targets())
$('#locate').onclick=()=>ask('locate',targets())
$('#save').onclick=()=>{
  try {ask(draft.writing ? 'writing' : 'add', draft.getAdditions())} catch(err){hint(err.message,true)}
}
$('#keep').onclick=()=>dialog.close()
$('#confirm').onsubmit = async e=>{
  e.preventDefault()
  if (busy || !pending) return
  const {action,rows} = pending
  const change = action==='writing' ? {kind:'writing',edits:rows.map(({key,before,value})=>({key,before,value}))} : {kind,add:[],remove:[]}
  let album = $('#album').value
  if (action==='locate') {
    try { change.move = {ids:rows.map(r=>r.id),...pending.readTravel()} } catch { return }
  } else if (action==='move') {
    album = $('#target').value.trim()
    if (!album) { $('#target').focus(); return }
    change.move = {ids:rows.map(r=>r.id),album}
    if ($('#target-type').value) change.move.type = $('#target-type').value
  } else if (action==='delete') change.remove = rows.map(r=>r.id)
  else if (action==='add') {change.add=rows;album=rows[0]?.album}
  dialog.close()
  pending=null
  lock(true)
  hint('正在提交，请保持此页面打开…')
  try {
    if (change.kind==='posts' && change.add.length) {
      // A missing illustration or unsupported canvas must not prevent a post.
      const covers = await postCovers(change.add).catch(()=>[])
      change.add.forEach((row,i)=>{ if (covers[i]) row.cover = covers[i] })
    }
    const result = ownerKey ? await localApi('publish',{baseSha:snapshot.sha,change})
      : await publish(request,snapshot.sha,change,msg=>hint(msg))
    if (change.kind==='gallery') {
      if (change.add.length && medium.value) medium.value = category(change.add[0])
      if (change.move?.type) medium.value = category(change.move)
      change.add.forEach((row,i)=>previews.set(result.library.gallery[i].id,'data:image/webp;base64,'+row.thumb))
      for(const id of change.remove) previews.delete(id)
    }
    snapshot=result
    abandon(true)
    renderView(album)
    const verb = action==='move' ? '移动' : action==='delete' ? '删除' : '新增'
    const update = action==='writing' ? '已更新 '+rows.length+' 项个人文字' :
      action==='locate' ? '已更新 '+rows.length+' 张照片的旅行信息' : '已'+verb+' '+rows.length+' '+unit()
    hint(update+'，网站正在同步。')
    $('#notice').scrollIntoView({block:'nearest'})
  } catch(err) {
    hint(err instanceof TypeError ? '连接中断，请重新载入核对结果。' : err.message,true)
  } finally {lock(false)}
}
window.addEventListener('beforeunload',e=>{
  if (busy || draft?.hasDrafts()) {e.preventDefault();e.returnValue=''}
})
if (window.top !== window.self) {
  $('#auth').remove()
  $('#login-error').textContent='请在独立窗口中打开管理页面。'
} else if(ownerKey) {
  $('#auth').hidden=true
  load()
} else $('#launch').hidden = false
