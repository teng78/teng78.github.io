// The first spread is the index. Its rows, like the article's columns, fit the paper.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const signature = '<svg aria-hidden="true" viewBox="0 0 132 54"><use href="#wave"/></svg>'
  const arrow = '<svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>'
  let dispose

  function contents(surface, posts, selected, onChange) {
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
    let start = Math.max(0,selected), size
    function jump(page) {
      const pages = Math.max(1,Math.ceil(posts.length / size))
      page = Math.min(pages-1, Math.max(0,page))
      start = size * page
      list.replaceChildren()
      for (const [i, post] of posts.slice(start,start+size).entries()) {
        const link = document.createElement('a')
        link.href = '#post/' + encodeURIComponent(post.id)
        if (start+i === selected) link.setAttribute('aria-current','page')
        link.innerHTML = '<span></span><strong></strong><i></i><time></time>'
        link.querySelector('span').textContent = String(start+i+1).padStart(2,'0')
        link.querySelector('strong').textContent = link.title = post.title
        link.querySelector('time').textContent = post.date.replaceAll('-','.')
        if (posts.length === 1 && post.intro && size >= 4) {
          const extract = document.createElement('span')
          extract.className = 'toc-extract'
          extract.textContent = post.intro
          link.append(extract)
          link.insertAdjacentHTML('beforeend','<span class="read-essay">翻开此篇' + arrow + '</span>')
        }
        list.append(link)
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
  window.renderNotebook = (root, {post,posts,selected}) => {
    const previous = root.querySelector('.book-spread > .book-surface')
    const opening = !post && !previous
    const leavingEssay = previous?.querySelector('.book-window')
    closeNotebook(root)
    const events = new AbortController()
    const {signal} = events
    root.innerHTML = `<div class="book-spread">
      <div class="book-surface"></div>
    </div>
    <div class="book-controls">
      ${post ? '<a href="#posts" class="book-index"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h2m3 0h13M3 12h2m3 0h13M3 19h2m3 0h13"/></svg>目录</a>' : ''}
      <button class="page-prev" type="button">${arrow}上一页</button>
      <span class="page-count" aria-live="polite" aria-atomic="true"></span>
      <button class="page-next" type="button">下一页${arrow}</button>
    </div>`
    const spread = root.firstElementChild
    const paper = spread.firstElementChild
    const controls = root.lastElementChild
    const prev = controls.querySelector('.page-prev')
    const next = controls.querySelector('.page-next')
    const count = controls.querySelector('.page-count')
    let state, finish
    function update({page,pages,visible}) {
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
      paper.innerHTML = `<article class="essay"><div class="book-window"><div class="book-columns"><h1></h1><div class="meta"></div><div class="prose"></div></div></div></article>`
      paper.querySelector('h1').textContent = post.title
      paper.querySelector('.meta').textContent = post.date.replaceAll('-','.')
      paper.querySelector('.prose').innerHTML = post.html
      pager = createBookPages(paper.querySelector('.book-window'), update)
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
      turn(previous, Boolean(post) || opening, long || previous?.hasAttribute('data-long'))
    }

    function move(delta, repeat = false) {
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
      if (!post || e.target.closest('a') || !getSelection().isCollapsed) return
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
