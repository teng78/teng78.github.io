// The first spread is the index. Its rows, like the article's columns, fit the paper.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const signature = '<svg aria-hidden="true" viewBox="0 0 132 54"><use href="#wave"/></svg>'
  const arrow = '<svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>'
  let dispose

  const preferences = 'L:reading'
  const key = post => 'L:bookmark:' + post.id
  function load(name) {
    try { return JSON.parse(localStorage.getItem(name)) } catch { return null }
  }
  function store(name, value) {
    try {
      if (value) localStorage.setItem(name, JSON.stringify(value))
      else localStorage.removeItem(name)
    } catch { /* Reading still works when the browser blocks storage. */ }
  }
  function bookmark(post) {
    const mark = load(key(post))
    return mark && mark.digest === post.digest && Number.isInteger(mark.node) && Number.isInteger(mark.offset)
      ? mark : null
  }

  function contents(surface, posts, selected = -1, onChange) {
    surface.innerHTML = `<div class="toc-cover">
      <h1>随笔</h1>
      <img src="assets/journal-etching.webp" width="960" height="480" alt="布拉格的查理大桥">
      ${signature}
    </div>
    <section class="toc-index">
      <h2>目录</h2>
      <div class="toc-list"></div>
      <p class="toc-total">共 ${posts.length} 篇</p>
    </section>`
    const list = surface.querySelector('.toc-list')
    const marks = posts.map(bookmark)
    list.classList.toggle('with-notes', posts.some((post,i) => post.intro || marks[i]))
    list.classList.toggle('several', posts.length > 1)
    let start = Math.max(0,selected), size
    function jump(page) {
      const pages = Math.max(1,Math.ceil(posts.length / size))
      page = Math.min(pages-1, Math.max(0,page))
      start = size * page
      list.replaceChildren()
      for (const [i, post] of posts.slice(start,start+size).entries()) {
        const marked = marks[start+i]
        const entry = document.createElement('div')
        entry.className = 'toc-entry'
        const link = document.createElement('a')
        link.href = '#post/' + encodeURIComponent(post.id)
        if (start+i === selected) link.setAttribute('aria-current','page')
        link.innerHTML = '<span class="toc-heading"><small></small><strong></strong><i></i><time></time></span>'
        link.querySelector('small').textContent = String(start+i+1).padStart(2,'0')
        link.querySelector('strong').textContent = post.title
        link.querySelector('time').textContent = post.date.replaceAll('-','.')
        if (post.intro) {
          const extract = document.createElement('span')
          extract.className = 'toc-extract'
          extract.textContent = post.intro
          link.append(extract)
        }
        entry.append(link)
        if (list.classList.contains('with-notes')) {
          link.insertAdjacentHTML('beforeend', '<span class="read-essay">' + (marked ? '继续阅读' : '翻开此篇') + arrow + '</span>')
        }
        if (marked) {
          const restart = document.createElement('button')
          restart.className = 'read-start'
          restart.type = 'button'
          restart.textContent = '从头读'
          restart.setAttribute('aria-label', '从头读《' + post.title + '》')
          restart.onclick = () => {
            store(key(post), null)
            link.click()
          }
          entry.append(restart)
        }
        list.append(entry)
      }
      if (!posts.length) list.textContent = '还没有公开的随笔。'
      onChange({page,pages,visible:1})
    }
    function fit() {
      const row = parseFloat(getComputedStyle(list).lineHeight)
      const capacity = Math.max(1,Math.floor(list.clientHeight / row))
      if (size === capacity) return
      const anchor = selected >= start && selected < start+size ? selected : start
      size = capacity
      jump(Math.floor(anchor / size))
    }
    const observer = new ResizeObserver(fit)
    observer.observe(list)
    fit()
    return {jump, destroy:() => observer.disconnect()}
  }

  // During a turn the real spread already holds the destination. Clip copies to the
  // resting half and the two faces of a single leaf, then discard them together.
  function animate(spread, old, forward, done) {
    const paper = spread.firstElementChild
    const single = getComputedStyle(spread).getPropertyValue('--single').trim() === '1'
    const opening = !old
    const leaf = document.createElement('div')
    leaf.className = 'turning-sheet'
    leaf.inert = true
    leaf.setAttribute('aria-hidden','true')
    const side = forward ? 'right' : 'left'
    const other = forward ? 'left' : 'right'
    function face(parent, name, edge, content) {
      const piece = document.createElement('div')
      piece.className = name + ' ' + edge + '-leaf'
      piece.inert = true
      piece.setAttribute('aria-hidden','true')
      piece.append(content)
      parent.append(piece)
      return piece
    }
    let rest
    if (opening) {
      paper.inert = true
      spread.classList.add('book-opening')
      leaf.innerHTML = `<div class="sheet-front leather"><div>随笔</div>${signature}</div>`
      if (!single) face(leaf, 'sheet-back','left',paper.cloneNode(true))
    } else if (single) {
      if (!forward) rest = face(spread,'resting-sheet',other,old)
      face(leaf,'sheet-front',side,forward ? old : paper.cloneNode(true))
    } else {
      rest = face(spread,'resting-sheet',other,old.cloneNode(true))
      face(leaf,'sheet-front',side,old)
      face(leaf,'sheet-back',other,paper.cloneNode(true))
    }
    spread.dataset.turn = forward ? 'next' : 'prev'
    spread.append(leaf)
    const fallback = setTimeout(finish, opening ? 2700 : 950)
    function finish() {
      if (!leaf.parentNode) return
      clearTimeout(fallback)
      paper.inert = false
      leaf.remove()
      rest?.remove()
      spread.classList.remove('book-opening')
      delete spread.dataset.turn
      done()
    }
    leaf.onanimationend = leaf.onanimationcancel = e => { if (e.target === leaf && !e.pseudoElement) finish() }
    return finish
  }

  window.closeNotebook = root => {
    dispose?.()
    dispose = null
    root.replaceChildren()
  }
  const tools = `<div class="reading-tools">
    <button type="button" class="book-options" aria-expanded="false" aria-controls="reading-settings">阅读设置</button>
    <div id="reading-settings" role="group" aria-label="阅读设置" hidden>
      <div class="book-type">
        <span>字号</span>
        <button type="button" class="book-smaller" aria-label="减小字号">A−</button>
        <output aria-label="当前字号"></output>
        <button type="button" class="book-larger" aria-label="增大字号">A+</button>
      </div>
      <button type="button" class="book-scroll" role="switch" aria-checked="false">连续滚动</button>
    </div>
    <button type="button" class="copy-post" aria-label="复制文章链接" title="复制文章链接">
      <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m9 15 6-6m-7 1-3 3a4.25 4.25 0 0 0 6 6l3-3m-4-8 3-3a4.25 4.25 0 0 1 6 6l-3 3"/></svg>
      <span>复制链接</span>
    </button>
    <div class="book-share" hidden><span role="status"></span><input type="text" readonly aria-label="文章链接" hidden></div>
  </div>`

  function article(paper, post, controls, onChange, signal, beforeReflow) {
    paper.innerHTML = `<article class="essay"><div class="book-window"><div class="book-columns"><h1></h1><div class="meta"></div><div class="prose"></div></div></div></article>`
    paper.querySelector('h1').textContent = post.title
    paper.querySelector('.meta').textContent = post.date.replaceAll('-','.')
    paper.querySelector('.prose').innerHTML = post.html
    const view = paper.querySelector('.book-window')
    const spread = paper.parentElement
    const options = controls.querySelector('.book-options')
    const panel = controls.querySelector('#reading-settings')
    const smaller = panel.querySelector('.book-smaller')
    const larger = panel.querySelector('.book-larger')
    const toggle = panel.querySelector('.book-scroll')
    const output = panel.querySelector('output')
    const share = controls.querySelector('.book-share')
    const input = share.querySelector('input')
    const count = controls.querySelector('.page-count')
    const prefs = load(preferences)
    let scrolling = prefs?.scrolling === true
    let size = [-2,0,2,4,6].includes(prefs?.size) ? prefs.size : 0
    let timer
    function displaySize() {
      output.textContent = Math.round(parseFloat(getComputedStyle(view).fontSize)) + ' px'
    }
    function layout() {
      spread.classList.toggle('is-scrolling',scrolling)
      view.style.setProperty('--adjust', size + 'px')
      if (scrolling) view.tabIndex = 0
      else view.removeAttribute('tabindex')
      count.setAttribute('aria-live', scrolling ? 'off' : 'polite')
      smaller.disabled = size <= -2
      larger.disabled = size >= 6
      toggle.setAttribute('aria-checked',String(scrolling))
      displaySize()
    }
    layout()
    const pager = createBookPages(view, onChange, {
      scrolling, position:bookmark(post),
      save:mark => store(key(post), mark && {...mark, digest:post.digest})
    })
    function apply() {
      beforeReflow()
      pager.reflow(scrolling, layout)
      store(preferences, {size, scrolling})
    }
    smaller.onclick = () => { size -= 2; apply() }
    larger.onclick = () => { size += 2; apply() }
    toggle.onclick = () => { scrolling = !scrolling; apply() }
    window.addEventListener('resize', displaySize, {signal})

    function dismiss() {
      panel.hidden = share.hidden = true
      options.setAttribute('aria-expanded','false')
      clearTimeout(timer)
    }
    options.onclick = () => {
      const show = panel.hidden
      dismiss()
      panel.hidden = !show
      options.setAttribute('aria-expanded', String(show))
    }
    function outside(e) {
      if (!e.target.closest('.reading-tools')) dismiss()
    }
    document.addEventListener('pointerdown',outside,{signal})
    document.addEventListener('focusin',outside,{signal})
    document.addEventListener('keydown',e => {
      if (e.key === 'Escape' && (!panel.hidden || !share.hidden)) {
        e.preventDefault()
        const focus = panel.hidden ? controls.querySelector('.copy-post') : options
        dismiss()
        focus.focus()
      }
    },{signal})
    controls.querySelector('.copy-post').onclick = async () => {
      dismiss()
      const id = encodeURIComponent(post.id)
      const url = new URL(post.share ? 'posts/' + id + '/' : '#post/' + id, document.baseURI).href
      try {
        await navigator.clipboard.writeText(url)
        if (signal.aborted) return
        input.hidden = true
        share.hidden = false
        share.firstElementChild.textContent = '链接已复制'
        timer = setTimeout(() => { share.hidden = true }, 2000)
      } catch {
        if (signal.aborted) return
        input.value = url
        share.hidden = input.hidden = false
        share.firstElementChild.textContent = '请手动复制链接'
        input.select()
      }
    }
    signal.addEventListener('abort',dismiss,{once:true})
    return pager
  }
  window.renderNotebook = (root, {post,posts,selected}) => {
    const previous = root.querySelector('.book-spread > .book-surface')
    const opening = !post && !previous
    const leavingEssay = previous?.querySelector('.book-window')
    const wasScrolling = previous?.parentElement.classList.contains('is-scrolling')
    closeNotebook(root)
    const events = new AbortController()
    const {signal} = events
    root.innerHTML = `<div class="book-spread">
      <div class="book-surface"></div>
    </div>
    <div class="book-controls">
      ${post ? '<a href="#posts" class="book-index"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h2m3 0h13M3 12h2m3 0h13M3 19h2m3 0h13"/></svg>目录</a>' : ''}
      <button class="page-prev" type="button" aria-label="上一页">${arrow}上一页</button>
      <span class="page-count" aria-live="polite" aria-atomic="true"></span>
      <button class="page-next" type="button" aria-label="下一页">下一页${arrow}</button>
      ${post ? tools : ''}
    </div>`
    const spread = root.firstElementChild
    const paper = spread.firstElementChild
    const controls = root.lastElementChild
    const prev = controls.querySelector('.page-prev')
    const next = controls.querySelector('.page-next')
    const count = controls.querySelector('.page-count')
    let state, finish
    function update({page,pages,visible,scroll}) {
      prev.hidden = next.hidden = scroll != null
      if (scroll != null) {
        state = null
        delete spread.dataset.page
        delete spread.dataset.pages
        count.textContent = Math.round(scroll * 100) + '%'
        count.style.setProperty('--read',scroll)
        return
      }
      state = {page,pages,visible}
      spread.dataset.page = page+1
      spread.dataset.pages = pages
      prev.disabled = page === 0
      next.disabled = page+visible >= pages
      controls.hidden = !post && pages === 1
      const end = Math.min(page+visible,pages)
      const range = end > page+1 ? `${page+1}–${end}` : page+1
      count.textContent = `${range} / ${pages}`
      count.style.setProperty('--read', end / pages)
    }
    let pager
    if (post) {
      pager = article(paper,post,controls,update,signal,() => finish?.())
    } else pager = contents(paper,posts,selected,update)
    // Three extra copies of a long article would have to reflow on every turn.
    // Keep the paper still during fast repeats or when either spread is expensive.
    function turn(old, forward, quick) {
      if (reduced.matches) return
      const done = () => { finish = null }
      if (!quick) {
        finish = animate(spread,old,forward,done)
        return
      }
      const ink = paper.querySelector('.book-window,.toc-list')
      const fade = ink.animate([
        {opacity:.75, transform:`translateX(${forward ? 4 : -4}px)`},
        {opacity:1, transform:'translateX(0)'}
      ],{duration:145,easing:'ease-out'})
      fade.onfinish = done
      finish = () => { fade.onfinish = null; fade.cancel(); done() }
    }
    const long = post?.html.length > 10000
    if (long) paper.dataset.long = ''
    if (opening || (post && previous) || leavingEssay) {
      turn(previous, Boolean(post) || opening, long || previous?.hasAttribute('data-long') || wasScrolling || !state)
    }

    function move(delta, repeat = false) {
      if (!state) return
      const target = state.page + state.visible * delta
      if (target < 0 || target >= state.pages) return
      const quick = long || repeat || Boolean(finish)
      finish?.()
      const old = reduced.matches || quick ? null : paper.cloneNode(true)
      pager.jump(target)
      turn(old,delta > 0,quick)
    }
    prev.onclick = () => move(-1)
    next.onclick = () => move(1)
    spread.onclick = e => {
      if (spread.classList.contains('book-opening')) return finish?.()
      if (!post || !state || e.target.closest('a') || !getSelection().isCollapsed) return
      const rect = spread.getBoundingClientRect()
      move(e.clientX < rect.left + rect.width/2 ? -1 : 1)
    }
    document.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || document.querySelector('.mast.expanded')) return
      if (e.key === 'Escape') {
        if (post) controls.querySelector('.book-index').click()
        else finish?.()
        return
      }
      if (e.target.matches('input')) return
      if (!state) {
        if (e.key === 'PageUp' || e.key === 'PageDown') {
          e.preventDefault()
          const view = paper.querySelector('.book-window')
          view.scrollBy(0,view.clientHeight * (e.key === 'PageUp' ? -.9 : .9))
        }
        return
      }
      const direction = {ArrowRight:1, PageDown:1, ArrowLeft:-1, PageUp:-1}[e.key]
      if (!direction) return
      e.preventDefault()
      move(direction,e.repeat)
    },{signal})
    window.addEventListener('resize', () => finish?.(),{signal})
    reduced.addEventListener('change', () => finish?.(),{signal})
    dispose = () => {
      events.abort()
      pager.destroy()
      finish?.()
    }
  }
})()
