// Anchor the reader to text, not pixels. Two leading text nodes (title and date)
// were included by the previous reader, so existing bookmarks still resolve.
function connectReading(root, post, icon, position, save, signal) {
  const $ = selector => root.querySelector(selector)
  const body = $('.note-text')
  const tools = $('.note-tools')
  const mast = document.querySelector('.mast')
  const mobile = matchMedia('(max-width:1239px), (max-height:540px)')
  const sections = [...body.querySelectorAll('h2')]
  tools.innerHTML = `<div class="note-outline"></div>
    <a class="all-notes" href="#posts" aria-label="全部手记">${icon('arrow')}手记</a>
    <button class="note-percent" type="button" title="回到开头" aria-label="回到开头">
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><circle cx="10" cy="10" r="8" pathLength="100"/></svg>
      <span>0%</span>
    </button>
    <button class="note-type" type="button" aria-label="阅读设置" title="阅读设置" aria-expanded="false" aria-controls="reading-settings">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 19 8 4l6 15M4 14h8m2-5h8m-4 0v10"/></svg>
      <span></span>
    </button>
    <div id="reading-settings" role="group" aria-label="阅读设置" hidden>
      <div><button type="button" class="smaller" aria-label="减小字号">A−</button><output aria-label="字号"></output><button type="button" class="larger" aria-label="增大字号">A+</button></div>
      <div><button type="button" data-face="serif">宋体</button><button type="button" data-face="sans">黑体</button></div>
    </div>
    <button type="button" class="copy-post" aria-label="复制文章链接" title="复制文章链接">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 15 6-6m-7 1-3 3a4.25 4.25 0 0 0 6 6l3-3m-4-8 3-3a4.25 4.25 0 0 1 6 6l-3 3"/></svg>
      <span>复制链接</span>
    </button>
    <div class="note-share" hidden><span role="status"></span><input type="text" aria-label="文章链接" readonly hidden></div>`
  const outline = $('.note-outline')
  if (sections.length > 1) {
    for (const title of sections) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = button.title = title.textContent
      button.onclick = () => title.scrollIntoView({block:'start'})
      outline.append(button)
    }
  }
  const percent = $('.note-percent span')
  const circle = $('.note-percent circle:last-child')
  const type = $('.note-type')
  const panel = $('#reading-settings')
  const share = $('.note-share')
  const input = $('.note-share input')
  const copy = $('.copy-post')
  let prefs
  try { prefs = JSON.parse(localStorage.getItem('L:reading')) } catch {}
  let size = [-2,0,2,4,6].includes(prefs?.size) ? prefs.size : 0
  let face = prefs?.face === 'sans' ? 'sans' : 'serif'
  let shareTimer, saveTimer, lastY = 0, anchor, active = -1
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
  const texts = []
  while (walker.nextNode()) {
    if (/\S/.test(walker.currentNode.data)) texts.push(walker.currentNode)
  }
  function character(index, offset) {
    const range = new Range()
    range.setStart(texts[index],offset)
    range.setEnd(texts[index],offset+1)
    return range
  }
  if (position && position.offset < texts[position.node-2]?.length) {
    anchor = character(position.node-2,position.offset)
  }
  const topEdge = () => mast.getBoundingClientRect().bottom + 12
  function first(length, after) {
    let lo = 0, hi = length-1
    while (lo < hi) {
      const mid = Math.floor((lo+hi)/2)
      if (after(mid)) hi = mid
      else lo = mid+1
    }
    return lo
  }
  function remember() {
    clearTimeout(saveTimer)
    if (signal.aborted || scrollY === lastY) return
    lastY = scrollY
    const edge = topEdge()
    if (scrollY <= 0 || !texts.length || body.getBoundingClientRect().top >= edge) {
      anchor = null
      save(null)
      return
    }
    const visible = (index,offset) => character(index,offset).getBoundingClientRect().bottom > edge
    const index = first(texts.length, i => visible(i,texts[i].length-1))
    const offset = first(texts[index].length, j => visible(index,j))
    anchor = character(index,offset)
    save({node:index+2,offset})
  }
  function progress() {
    const limit = innerHeight - (mobile.matches ? tools.offsetHeight + 20 : 0)
    const distance = scrollY + body.getBoundingClientRect().bottom - limit
    const n = Math.round(100 * (distance > 0 ? Math.max(0,Math.min(1,scrollY/distance)) : 1))
    percent.textContent = n + '%'
    percent.parentElement.setAttribute('aria-label', '已读 ' + n + '%，回到开头')
    circle.setAttribute('stroke-dasharray', n + ' 100')
    if (!outline.childElementCount || mobile.matches) return
    const edge = topEdge()+16
    const next = n === 100 ? sections.length-1 : sections.findLastIndex(h => h.getBoundingClientRect().top <= edge)
    if (next === active) return
    outline.children[active]?.removeAttribute('aria-current')
    active = next
    const current = outline.children[active]
    if (current) {
      current.setAttribute('aria-current','location')
      outline.scrollTop = current.offsetTop - outline.clientHeight/2
    }
  }
  function restore() {
    if (signal.aborted) return
    // A first ResizeObserver callback can land after the first user scroll.
    // Only suppress a scroll that we actually performed to restore a bookmark.
    if (anchor) {
      window.scrollBy({top:anchor.getBoundingClientRect().top-topEdge(),behavior:'instant'})
      lastY = scrollY
    }
    $('output').textContent = Math.round(parseFloat(getComputedStyle(body).fontSize))+' px'
    progress()
  }
  function typeset() {
    body.style.setProperty('--larger',size+'px')
    body.classList.toggle('sans',face==='sans')
    $('.smaller').disabled = size <= -2
    $('.larger').disabled = size >= 6
    for (const option of panel.querySelectorAll('[data-face]')) {
      option.setAttribute('aria-pressed',String(option.dataset.face === face))
      if (option.dataset.face === face) $('.note-type span').textContent = option.textContent
    }
    restore()
  }
  typeset()
  panel.onclick = event => {
    const button = event.target.closest('button')
    if (!button) return
    remember()
    if (button.dataset.face) face = button.dataset.face
    else size += button.classList.contains('larger') ? 2 : -2
    typeset()
    try { localStorage.setItem('L:reading',JSON.stringify({size,face})) } catch {}
  }
  const observer = new ResizeObserver(restore)
  observer.observe(body)
  window.addEventListener('resize',restore,{signal})
  document.fonts.addEventListener('loadingdone',restore,{signal})
  window.addEventListener('scroll', () => {
    progress()
    if (lastY === scrollY) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(remember,120)
  },{passive:true,signal})
  window.addEventListener('pagehide',remember,{signal})
  document.addEventListener('visibilitychange',() => { if (document.hidden) remember() },{signal})

  function dismiss() {
    clearTimeout(shareTimer)
    share.hidden = panel.hidden = true
    type.setAttribute('aria-expanded','false')
  }
  $('.note-percent').onclick = () => {
    dismiss()
    window.scrollTo({top:0,behavior:'instant'})
    remember()
  }
  type.onclick = () => {
    const open = panel.hidden
    dismiss()
    panel.hidden = !open
    type.setAttribute('aria-expanded',String(open))
  }
  copy.onclick = async () => {
    dismiss()
    const id = encodeURIComponent(post.id)
    const url = new URL(post.share ? 'posts/'+id+'/' : '#post/'+id, document.baseURI).href
    try {
      await navigator.clipboard.writeText(url)
      if (signal.aborted) return
      input.hidden = true
      share.hidden = false
      share.firstElementChild.textContent = '链接已复制'
      shareTimer = setTimeout(dismiss,2000)
    } catch {
      if (signal.aborted) return
      input.value = url
      input.hidden = share.hidden = false
      share.firstElementChild.textContent = '请手动复制链接'
      input.select()
    }
  }
  function outside(event) { if (!tools.contains(event.target)) dismiss() }
  document.addEventListener('pointerdown',outside,{signal})
  document.addEventListener('focusin',outside,{signal})
  document.addEventListener('keydown',event => {
    if (event.defaultPrevented || event.key !== 'Escape' || mast.classList.contains('expanded')) return
    event.preventDefault()
    if (panel.hidden && share.hidden) $('.all-notes').click()
    else {
      const button = panel.hidden ? copy : type
      dismiss()
      button.focus({preventScroll:true})
    }
  },{signal})
  return () => {
    remember()
    dismiss()
    observer.disconnect()
  }
}
