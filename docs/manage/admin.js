import {desktopLink, selectionFrom} from './entry.js?v=beb3283177'
import {albumClient} from './album-api.js?v=a085106912'
import {loadLibrary, publish, tokenRequest, writingFields} from './store.js?v=8224bd21a2'
import {checkPhoto, createDraftPanel, photoAccept, postCovers} from './import.js?v=c47a9cf21d'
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
let kind = section === 'posts' ? 'posts' : 'gallery'
const labels = {album:'相册', posts:'随笔'}
// The local manager shuts down on sign-out, so return to the published site.
const siteRoot = ownerKey ? 'https://teng78.github.io/#' : '../#'
$('.brand').href = siteRoot + (section || 'home')
$('#section-name').textContent = initialCity ? '上传到' + initialCity : section ? labels[section] + '管理' : '内容管理'
$('#desktop').href = desktopLink({section,city:initialCity})
if (kind==='posts') {
  $('#desktop').textContent='打开本机随笔'
  $('#purpose').textContent='撰写、导入或删除随笔。只有站主可以更改网站。'
} else {
  $('#photo-pick').hidden=false
  if (!ownerKey) {
    $('#album-auth').hidden=false
    $('#album-auth').after($('#login-error'))
    if (section==='album'){
      $('#remote').hidden=true
      $('#launch').classList.add('album-only')
    } else $('#remote > summary').textContent='管理随笔和个人文字'
  }
  if (initialCity) $('#purpose').textContent='登录后会自动填入拍摄地点，发布前可以修改。'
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
  $('#pick-status').textContent = files.length ? '已选 ' + files.length + ' 张，尚未上传。输入相册密码后可继续编辑。' : ''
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
  $('#album-password').focus()
}
$('#clear-pick').onclick = () => {
  showPicked([])
  $('#pick').focus()
}

let request, snapshot, draft, pending, albumApi, expiry
let busy = false, visible = []
const selected = new Set()
const previews = new Map()
const signIn = $('#signin'), panel = $('#console'), dialog = $('dialog')
const unit = () => kind === 'gallery' ? '张' : '篇'
const names = () => [...new Set(snapshot.library.gallery.map(row => row.album))]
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
  return previews.get(item.id) || (ownerKey || albumApi
    ? 'https://raw.githubusercontent.com/teng78/teng78.github.io/' + snapshot.sha + '/docs/' + file
    : '../' + file + '?v=' + snapshot.sha)
}
function selection() {
  const n = selected.size
  $('#total').textContent = n ? '已选 ' + n + ' ' + unit() : '共 ' + visible.length + ' ' + unit()
  $('#remove').textContent = n ? '删除所选 (' + n + ')' : '删除'
  $('#remove').disabled = $('#move').disabled = !n
  $('#edit').hidden = kind !== 'gallery'
  $('#edit').disabled = !n
  $('#all').checked = n > 0 && n === visible.length
  $('#all').indeterminate = n > 0 && n !== visible.length
  $('#all').disabled = !visible.length
}
function renderRows() {
  selected.clear()
  const photo = kind === 'gallery', filter = $('#album').value, q = $('#find').value.trim().toLowerCase()
  const list = $('#entries')
  list.classList.toggle('photos',photo)
  visible = snapshot.library[kind].filter(row => {
    if (photo && filter && row.album !== filter) return false
    const fields = photo ? [row.title,row.album,row.place,row.taken,row.camera] : [row.title]
    return !q || fields.some(value=>value?.toLowerCase().includes(q))
  })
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
    const info = photo ? [item.album,item.taken,item.camera,item.place].filter(Boolean).join(' · ') : item.date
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
  if (!visible.length && (!photo || snapshot.library.gallery.length)) {
    list.append(el('p',q || photo ? '没有匹配的内容。' : '还没有随笔，先写一篇吧。'))
  }
  selection()
}
function renderView(album='') {
  const photo = kind === 'gallery'
  const current = photo ? 'album' : 'posts'
  $('.title h1').textContent = labels[current] + '管理'
  $('.brand').href = siteRoot + current
  $('#find').placeholder = photo ? '搜索标题、日期、相机或地点' : '搜索标题'
  $('#find').setAttribute('aria-label', photo ? '搜索照片' : '搜索随笔')
  $('#list-panel').hidden = false
  $('#composer').hidden = true
  $('#find').value = ''
  $('#album').hidden = $('#move').hidden = !photo
  $('#album').replaceChildren(new Option('全部相册',''),...names().map(n=>new Option(n,n)))
  if (album && names().includes(album)) $('#album').value = album
  $('#add').textContent = photo ? '上传照片' : '添加随笔'
  $('#add').classList.toggle('empty-drop', photo && !snapshot.library.gallery.length)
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
function expire(){
  if (!albumApi) return
  clearTimeout(expiry)
  if (busy) { expiry=setTimeout(expire,250);return }
  albumApi=null
  dialog.close()
  panel.hidden=$('.online').hidden=true
  $('#photo-pick').hidden=$('#remote').hidden=true
  signIn.hidden=false
  $('#login-error').textContent='登录已过期，请重新输入相册密码。'+(draft?'当前草稿已保留。':'')
  $('#album-password').focus()
}
async function load(password) {
  if (busy) return
  const opening = panel.hidden
  const login=typeof password==='string', first=!snapshot
  if (!opening) hint('正在读取最新内容…')
  $('#login-error').dataset.loading='true'
  $('#login-error').textContent = '正在载入最新内容…'
  lock(true)
  try {
    if (login) albumApi=albumClient()
    snapshot = ownerKey ? await localApi('load',{}) : login ? await albumApi.login(password)
      : albumApi ? await albumApi.load() : await loadLibrary(request)
    if (login) expiry=setTimeout(expire,60*60*1000)
    signIn.hidden = true
    panel.hidden = $('.online').hidden = false
    $('#console nav').hidden=!!albumApi
    $('#who').textContent = ownerKey ? '站主管理' : albumApi ? '站主' : '已登录'
    $('#login-error').textContent=''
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
      albumApi = null
      $('#login-error').textContent = msg
      if(ownerKey) {
        $('#auth').hidden=true
        const retry = el('button','重试连接')
        retry.onclick=load
        $('#login-error').append(' ',retry)
      }
    } else if (albumApi && e.status===401) expire()
    else hint(msg,true)
  } finally {
    delete $('#login-error').dataset.loading
    lock(false)
  }
  if (first && !panel.hidden && (initialCity || pickedFiles.length)) {
    openDraft(initialCity)
    if (pickedFiles.length) {
      draft.addFiles(pickedFiles)
      showPicked([])
    }
  }
}
$('#album-auth').onsubmit = e => {
  e.preventDefault()
  const input=$('#album-password')
  const password=input.value
  input.value=''
  load(password).then(()=>{ if(!signIn.hidden) input.focus() })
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
  clearTimeout(expiry)
  if (ownerKey || albumApi) {
    lock(true)
    try { if(albumApi) await albumApi.exit(); else await localApi('exit',{}) } catch {}
    busy=false
  }
  request=null
  albumApi=null
  snapshot=null
  ownerKey=''
  previews.clear()
  location.replace($('.brand').href)
}
$('#refresh').onclick = load
for(const b of $$('nav [data-kind]')) b.onclick = () => {
  if ((b.dataset.kind === kind && !draft?.writing) || !abandon()) return
  kind=b.dataset.kind
  history.replaceState(null,'',kind === 'posts' ? '#posts' : '#album')
  hint()
  renderView()
}
$('#album').onchange = $('#find').oninput = renderRows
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
  draft = createDraftPanel($('#draft'),{kind, library:snapshot.library, album, initialCity:city,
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
  $(albumApi ? '#add' : 'nav [aria-pressed="true"]').focus()
}
// A mixed field is blank until the owner explicitly replaces or clears it.
function photoEditor(rows) {
  const root = $('#photo-edit')
  const fields = [['taken','拍摄日期'],['camera','相机',80],['place','拍摄地点',40],['credit','署名',80]]
  if (rows.length === 1) fields.unshift(['title','标题',120],['alt','图片说明',500])
  const changes = {}
  $('#commit').disabled = true
  for (const [key, name, max] of fields) {
    const initial = rows[0][key] || ''
    const mixed = rows.some(row => (row[key] || '') !== initial)
    const line = el('div'), label = el('label', name + (mixed ? '（多种值）' : ''))
    const input = el('input')
    input.name = key
    input.required = key === 'title'
    input.value = mixed ? '' : initial
    if (key === 'taken') {
      input.type = 'date'
      input.min = '0001-01-01'
      input.max = '9999-12-31'
    } else {
      input.maxLength = max
      if (mixed) input.placeholder = '留空保持不变'
    }
    const clear = el('button','清空')
    clear.type = 'button'
    clear.hidden = input.required || (!mixed && !initial)
    clear.setAttribute('aria-label','清空'+name)
    function update() {
      const value = input.value.trim()
      input.setCustomValidity(input.required && !value ? '请填写照片标题。' : '')
      if (input.disabled) changes[key] = null
      else if (value === (mixed ? '' : initial)) delete changes[key]
      else changes[key] = value || null
      $('#commit').disabled = !Object.keys(changes).length
    }
    input.oninput = update
    clear.onclick = () => {
      input.disabled = !input.disabled
      clear.textContent = input.disabled ? '撤销' : '清空'
      clear.setAttribute('aria-label',clear.textContent+name)
      update()
    }
    label.append(input)
    line.append(label, clear)
    root.append(line)
  }
  return changes
}
function ask(action, rows) {
  const move = action === 'move', del = action === 'delete', editing = action === 'edit'
  const label = editing ? '修改' : move ? '移动' : del ? '删除' : '发布'
  $('#confirm-title').textContent = editing ? '编辑照片信息 · ' + rows.length + ' 张'
    : label + ' ' + rows.length + ' ' + unit() + (kind==='gallery' ? '照片' : '随笔')
  $('#warning').textContent = del
    ? '这些内容将从网站移除。电脑上的原件不会删除，公开仓库的历史版本仍可能保留副本。'
    : editing ? '修改会公开应用到所选照片，原有链接保持不变。'
    : move ? '可输入新名称。移走全部照片后，原相册会自动隐藏，照片链接不变。'
    : '这些内容将公开发布。' + (kind==='gallery' ? '将放入「'+rows[0].album+'」。' : '')
  if (action==='writing') {
    $('#confirm-title').textContent='发布个人文字 · '+rows.length+' 项'
    $('#warning').textContent='下列改动将公开显示在网站上。标注为清空的条目会从页面撤下。'
  }
  $('#commit').disabled = false
  $('#photo-edit').replaceChildren()
  $('#photo-edit').hidden = !editing
  const edit = editing ? photoEditor(rows) : null
  $('#destination').hidden = !move
  $('#target').value = ''
  $('#target').required = move
  if (move) $('#options').replaceChildren(...names().map(n => new Option(n,n)))
  $('#checklist').replaceChildren(...rows.map(row=>{
    const details = kind === 'gallery' && action !== 'writing' ? [row.taken,row.camera,row.place] : []
    return el('li',[row.title,...details].filter(Boolean).join(' · '))
  }))
  $('#commit').className = del ? 'danger' : 'primary'
  $('#commit').textContent = '确认'+label
  pending = {action,rows,edit}
  dialog.showModal()
  if (del) $('#keep').focus()
  else if (move) $('#target').focus()
  else if (editing) $('#photo-edit input').focus()
}
const targets = () => visible.filter(row=>selected.has(row.id))
$('#remove').onclick=()=>ask('delete',targets())
$('#move').onclick=()=>ask('move',targets())
$('#edit').onclick=()=>ask('edit',targets())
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
  if (action==='edit') {
    change.edit = {ids:rows.map(r=>r.id),...pending.edit}
  } else if (action==='move') {
    album = $('#target').value.trim()
    if (!album) { $('#target').focus(); return }
    change.move = {ids:rows.map(r=>r.id),album}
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
      : albumApi ? await albumApi.publish(snapshot.sha,change,msg=>hint(msg))
      : await publish(request,snapshot.sha,change,msg=>hint(msg))
    if (change.kind==='gallery') {
      change.add.forEach((row,i)=>previews.set(result.library.gallery[i].id,'data:image/webp;base64,'+row.thumb))
      for(const id of change.remove) previews.delete(id)
    }
    snapshot=result
    abandon(true)
    renderView(album)
    const verb = action==='move' ? '移动' : action==='delete' ? '删除' : '新增'
    const update = action==='writing' ? '已更新 '+rows.length+' 项个人文字' :
      action==='edit' ? '已更新 '+rows.length+' 张照片的信息' : '已'+verb+' '+rows.length+' '+unit()
    hint(update+'，网站正在同步。')
    $('#notice').scrollIntoView({block:'nearest'})
  } catch(err) {
    if (albumApi && err.status===401) expire()
    else hint(err instanceof TypeError ? '连接中断，请重新载入核对结果。' : err.message,true)
  } finally {lock(false)}
}
window.addEventListener('beforeunload',e=>{
  if (busy || draft?.hasDrafts()) {e.preventDefault();e.returnValue=''}
})
window.addEventListener('pageshow',e=>{
  if(e.persisted && albumApi) expire()
})
if (window.top !== window.self) {
  $('#auth').remove()
  $('#album-auth').remove()
  signIn.append($('#login-error'))
  $('#login-error').textContent='请在独立窗口中打开管理页面。'
} else if(ownerKey) {
  $('#auth').hidden=true
  load()
} else $('#launch').hidden = false
