import {loadLibrary, publish, tokenRequest} from './store.js'
import {createDraftPanel} from './import.js'

const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const el = (tag, text) => {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  return node
}
const local = location.hostname === '127.0.0.1'
let ownerKey = local && /^#local=[\w-]{43}$/.test(location.hash) ? location.hash.slice(7) : ''
if (ownerKey) history.replaceState(null,'',location.pathname)
const medium = $('#medium')
medium.value = ['#gallery','#paintings','#personal'].includes(location.hash) ? location.hash.slice(1) : ''
let kind = location.hash === '#posts' ? 'posts' : 'gallery'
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
  for (const el of $$('#console > :not(p), .online, #auth')) el.inert = value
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
    caption.append(el('b',item.title), el('small', photo ? item.album + ' · ' + item.type : item.date))
    line.append(caption)
    return line
  }))
  if (!visible.length) list.append(el('p',q ? '没有匹配的内容。' : photo ? '还没有影像，先添加一张吧。' : '还没有随笔，先写一篇吧。'))
  selection()
}
function renderView(album='') {
  const photo = kind === 'gallery'
  $('#list-panel').hidden = false
  $('#composer').hidden = true
  $('#find').value = ''
  medium.hidden = $('#album').hidden = $('#move').hidden = !photo
  $('#album').replaceChildren(new Option('全部相册',''),...names().map(n=>new Option(n,n)))
  if (album && names().includes(album)) $('#album').value = album
  $('#add').textContent = photo ? '添加影像' : '添加随笔'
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
  $('#login-error').textContent = '正在连接 GitHub…'
  lock(true)
  try {
    snapshot = ownerKey ? await localApi('load',{}) : await loadLibrary(request)
    signIn.hidden = true
    panel.hidden = $('.online').hidden = false
    $('#who').textContent = ownerKey ? '本机 · teng78' : 'GitHub 已连接'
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
  } finally { lock(false) }
}
$('#auth').onsubmit = e => {
  e.preventDefault()
  const input = $('#credential')
  try { request = tokenRequest(input.value) }
  catch(err){ $('#login-error').textContent=err.message; return }
  finally {input.value=''}
  load()
}
$('#signout').onclick = () => {
  if (!abandon()) return
  request=null
  snapshot=null
  ownerKey=''
  previews.clear()
  location.replace('./')
  location.reload()
}
$('#refresh').onclick = load
for(const b of $$('nav button')) b.onclick = () => {
  if (b.dataset.kind === kind || !abandon()) return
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
  hint()
  $('#list-panel').hidden = true
  $('#composer').hidden = false
  $('#composer h2').textContent = $('#add').textContent
  $('#save').disabled = true
  $('#save').textContent = '确认发布'
  const album = $('#album').value
  const type = snapshot.library.gallery.find(g=>inScope(g) && g.album===album)?.type ||
    ({paintings:'AI 油画', personal:'个人精选'}[medium.value] || '摄影')
  draft = createDraftPanel($('#draft'),{kind, library:snapshot.library, album, initialType:type,
    onChange(n,processing) {
      $('#save').disabled = !n || processing
      $('#save').textContent = n ? '发布 ' + n + ' ' + unit() : '确认发布'
    }
  })
  $('.draft-pick').focus()
}
$('#cancel').onclick = () => {
  if (!abandon()) return
  hint()
  renderView($('#album').value)
  $('#add').focus()
}
function ask(action, rows) {
  const move = action === 'move', del = action === 'delete'
  const label = move ? '移动' : del ? '删除' : '发布'
  $('#confirm-title').textContent = label + ' ' + rows.length + ' ' + unit() + (kind==='gallery' ? '影像' : '随笔')
  $('#warning').textContent = del
    ? '将从网站和仓库当前版本移除这些内容。原始文件和 Git 历史仍会保留。'
    : move ? '移动后，原来的作品链接仍然有效。移空的相册将自动隐藏。'
    : '这些内容将在网站和 GitHub 仓库公开。' + (kind==='gallery' ? '将放入「'+rows[0].album+'」。' : '')
  $('#destination').hidden = !move
  $('#target').value = ''
  $('#target').required = move
  const type = $('#target-type')
  type.value = ''
  type.onchange = () => {
    const albums = !type.value ? names() : [...new Set(snapshot.library.gallery.filter(g=>g.type===type.value).map(g=>g.album))]
    $('#options').replaceChildren(...albums.map(n => new Option(n,n)))
  }
  type.onchange()
  $('#checklist').replaceChildren(...rows.map(row=>el('li',row.title)))
  $('#commit').className = del ? 'danger' : 'primary'
  $('#commit').textContent = '确认'+label
  pending = {action,rows}
  dialog.showModal()
  if (del) $('#keep').focus()
  else if (move) $('#target').focus()
}
const targets = () => visible.filter(row=>selected.has(row.id))
$('#remove').onclick=()=>ask('delete',targets())
$('#move').onclick=()=>ask('move',targets())
$('#save').onclick=()=>{
  try {ask('add', draft.getAdditions())} catch(err){hint(err.message,true)}
}
$('#keep').onclick=()=>dialog.close()
$('#confirm').onsubmit = async e=>{
  e.preventDefault()
  if (busy || !pending) return
  const {action,rows} = pending
  const change = {kind,add:[],remove:[]}
  let album = $('#album').value
  if (action==='move') {
    album = $('#target').value.trim()
    if (!album) { $('#target').focus(); return }
    change.move = {ids:rows.map(r=>r.id),album}
    if ($('#target-type').value) change.move.type = $('#target-type').value
  } else if (action==='delete') change.remove = rows.map(r=>r.id)
  else {change.add=rows;album=rows[0]?.album}
  dialog.close()
  pending=null
  lock(true)
  hint('正在提交，请保持此页面打开…')
  try {
    const result = ownerKey ? await localApi('publish',{baseSha:snapshot.sha,change})
      : await publish(request,snapshot.sha,change,msg=>hint(msg))
    if (kind==='gallery') {
      if (change.add.length && medium.value) medium.value = category(change.add[0])
      if (change.move?.type) medium.value = category(change.move)
      change.add.forEach((row,i)=>previews.set(result.library.gallery[i].id,'data:image/webp;base64,'+row.thumb))
      for(const id of change.remove) previews.delete(id)
    }
    snapshot=result
    abandon(true)
    renderView(album)
    const verb = action==='move' ? '移动' : action==='delete' ? '删除' : '新增'
    hint('已'+verb+' '+rows.length+' '+unit()+'，GitHub 正在更新网站。')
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
}
